/* BUYJI extended admin workspace. Firestore rules must restrict these collections to admins. */
(function(){
  const $=id=>document.getElementById(id);
  const safe=s=>typeof window.esc==="function"?window.esc(s):String(s||"");
  window.buyjiLogAdminActivity=async function(action,targetId,details){
    try{const u=window.auth?.currentUser;if(!u)return;await window.db.collection("adminActivity").add({action:String(action||"Admin action").slice(0,120),targetId:String(targetId||"").slice(0,160),details:String(details||"").slice(0,500),adminUid:u.uid,adminEmail:u.email||"",createdAt:firebase.firestore.FieldValue.serverTimestamp()});}
    catch(e){console.warn("Admin activity log could not be saved:",e.message);}
  };
  async function adminOnly(){
    const u=window.auth?.currentUser;if(!u)return false;
    const d=await window.db.collection("users").doc(u.uid).get();
    return d.exists&&d.data().role==="admin";
  }
  function frame(title,subtitle,body){$("adminExtra").classList.remove("hide");$("adminAccess").classList.add("hide");$("adminExtra").innerHTML='<div class="admin-card"><div class="admin-card-head"><div><h3>'+safe(title)+'</h3><p>'+safe(subtitle||"BUYJI management")+'</p></div><button class="secondary" onclick="adminView(\'overview\')">Dashboard</button></div>'+body+'</div>';}
  async function rows(collection, render, empty){
    const snap=await window.db.collection(collection).get();
    return snap.empty?'<div class="empty">'+empty+'</div>':snap.docs.map(d=>render(d.data(),d.id)).join("");
  }
  window.renderBUYJIAdminExtra=async function(view){
    const box=$("adminExtra");box.classList.remove("hide");box.innerHTML='<div class="empty">डेटा लोड हो रहा है...</div>';
    try{
      if(!await adminOnly()){frame("Admin access","यह सुविधा केवल Admin के लिए है",'<div class="empty">कृपया Admin अकाउंट से Login करें।</div>');return;}
      if(view==="delivery"){return window.svRenderAdminDelivery?.();}
      if(view==="orders"){
        if(window.buyjiAdminOrdersUnsubscribe){window.buyjiAdminOrdersUnsubscribe();window.buyjiAdminOrdersUnsubscribe=null;}
        frame("सभी Orders","Live monitoring · हर गतिविधि की तारीख और समय सहित",'<div id="buyjiAdminLiveOrders"><div class="empty">Live Orders लोड हो रहे हैं...</div></div>');
        const fmtTime=value=>{
          if(!value)return "समय उपलब्ध नहीं";
          let date=value&&typeof value.toDate==="function"?value.toDate():new Date(value);
          return Number.isNaN(date.getTime())?"समय उपलब्ध नहीं":date.toLocaleString("hi-IN",{dateStyle:"medium",timeStyle:"short",hour12:true});
        };
        let firstSnapshot=true;const knownIds=new Set();
        window.buyjiAdminOrdersUnsubscribe=window.db.collection("orders").onSnapshot(async snap=>{
          const list=snap.docs.map(d=>({...d.data(),firestoreId:d.id})).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
          const newOrders=list.filter(o=>!knownIds.has(o.firestoreId));
          const sellerUids=[...new Set(list.flatMap(o=>o.sellerUids||[]))];
          const sellerDocs=await Promise.all(sellerUids.map(uid=>window.db.collection("users").doc(uid).get().catch(()=>null)));
          const sellerNames={};sellerDocs.forEach((d,n)=>{if(d&&d.exists){const p=d.data();sellerNames[sellerUids[n]]=p.shopName||p.name||p.email||sellerUids[n];}});
          const target=document.getElementById("buyjiAdminLiveOrders");if(!target)return;
          const notice=!firstSnapshot&&newOrders.length?'<div class="admin-note" style="background:#eaf8ef;color:#176b43;font-weight:800">🔔 नया Order प्राप्त हुआ: '+newOrders.map(o=>safe(o.id||o.firestoreId)).join(", ")+'</div>':"";
          list.forEach(o=>knownIds.add(o.firestoreId));firstSnapshot=false;
          target.innerHTML=notice+(list.map(o=>{
            const sellers=(o.sellerUids||[]).map(uid=>sellerNames[uid]||uid).join(", ")||"Seller निर्धारित नहीं";
            const items=(o.items||[]).map(i=>safe(i.name)+' × '+Number(i.qty||0)).join(", ");
            const history=(Array.isArray(o.statusHistory)?o.statusHistory:[]);
            if(!history.length&&o.createdAt)history.push({status:"Order बनाया गया",byRole:"customer",at:o.createdAt});
            if(o.assignedAt&&!history.some(e=>e.status==="Delivery Boy assign हुआ"))history.push({status:"Delivery Boy assign हुआ",byRole:"admin",at:o.assignedAt});
            if(o.pickedUpAt&&!history.some(e=>e.status==="सामान उठा लिया"))history.push({status:"सामान उठा लिया",byRole:"delivery",at:o.pickedUpAt});
            if(o.deliveredAt&&!history.some(e=>e.status==="डिलीवरी पूरी हुई"))history.push({status:"डिलीवरी पूरी हुई",byRole:"delivery",at:o.deliveredAt});
            const timeline=history.slice().sort((a,b)=>new Date(a.at&&a.at.toDate?a.at.toDate():a.at||0)-new Date(b.at&&b.at.toDate?b.at.toDate():b.at||0)).map(e=>'<div class="muted" style="padding:3px 0">• <b>'+safe(e.status||"अपडेट")+'</b> — '+safe(({customer:"Customer",seller:"Seller",admin:"Admin",delivery:"Delivery Boy"}[e.byRole]||e.byRole||"System"))+' · '+safe(fmtTime(e.at))+'</div>').join("");
            const delivery=o.deliveryName?'<div class="muted">Delivery: '+safe(o.deliveryName)+'</div>':'';
            return '<div class="orderline" style="align-items:flex-start"><div class="grow"><b>'+safe(o.id||o.firestoreId)+' · '+safe(o.name||"Customer")+'</b><div class="muted">Seller: <b>'+safe(sellers)+'</b></div><div class="muted">'+safe(o.phone||"")+' · '+safe(o.address||"")+'</div><div class="muted">'+items+'</div>'+delivery+'<div style="margin-top:9px;padding:8px;background:rgba(120,120,120,.07);border-radius:8px"><b>Order Activity Timeline</b><div class="muted">Order time: '+safe(fmtTime(o.createdAt||o.date))+'</div>'+(timeline||'<div class="muted">पुराने Order की गतिविधियों का रिकॉर्ड उपलब्ध नहीं है।</div>')+'</div></div><div><b>'+window.money(o.total||0)+'</b><div class="pill">'+safe(o.status||"नया ऑर्डर")+'</div><small class="muted">Delivery: '+safe(o.deliveryStatus||"अभी assign नहीं")+'</small></div></div>';
          }).join("")||'<div class="empty">अभी कोई ऑर्डर नहीं है।</div>');
        },error=>{const target=document.getElementById("buyjiAdminLiveOrders");if(target)target.innerHTML='<div class="empty">Live Orders नहीं खुले: '+safe(error.message)+'</div>';});
        return;
      }
      if(view==="areas"){return window.buyjiRenderDeliveryAreas();}
      if(view==="security"){
        const snap=await window.db.collection("settings").doc("security").get(),x=snap.exists?snap.data():{};
        const enabled=x.requireCustomerOtp===true;
        frame("Security & Login","Customer registration verification को नियंत्रित करें",
          '<div class="setting-row"><span><b>Customer OTP Verification</b><br><small>नए Customer Register करते समय मोबाइल OTP अनिवार्य करें।</small></span><label style="display:flex;align-items:center;gap:8px;margin:0"><input id="buyjiCustomerOtpToggle" type="checkbox" '+(enabled?"checked":"")+' onchange="buyjiSaveCustomerOtpSetting(this.checked)"><b>'+(enabled?"ON":"OFF")+'</b></label></div>'+
          '<p class="admin-note">अभी OFF रखने पर ग्राहक नाम, मोबाइल, ईमेल और पासवर्ड से Register कर सकेंगे। Seller, Delivery Partner और Admin की Login व्यवस्था इससे नहीं बदलेगी।</p>'+
          '<button onclick="buyjiSaveCustomerOtpSetting(document.getElementById(\'buyjiCustomerOtpToggle\').checked)">सेटिंग सेव करें</button>');
        return;
      }
      if(view==="marketplace"){
        const [m,s]=await Promise.all([window.db.collection("settings").doc("marketplace").get(),window.db.collection("settings").doc("shipping").get()]);
        const x=m.exists?m.data():{},y=s.exists?s.data():{};
        frame("Marketplace Settings","Commission और delivery configuration",
          '<label>Seller commission (%)</label><input id="buyjiCommission" type="number" min="0" max="100" step="0.1" value="'+(Number.isFinite(Number(x.commissionRate))?Number(x.commissionRate):5)+'">'+
          '<label>Delivery fee (₹)</label><input id="buyjiMarketFee" type="number" min="0" value="'+Number(y.deliveryFee||0)+'">'+
          '<label>Free delivery above (₹) — 0 = बंद</label><input id="buyjiMarketFree" type="number" min="0" value="'+Number(y.freeAbove||0)+'">'+
          '<label>Delivery estimate</label><input id="buyjiMarketEta" value="'+safe(y.deliveryEstimate||"")+'" placeholder="जैसे 2–4 दिन">'+
          '<div class="setting-row"><span>Customer payment</span><b>Cash on Delivery only</b></div>'+
          '<div class="setting-row"><span>Online Payment Gateway</span><b class="setting-status">OFF · अभी बंद</b></div>'+
          '<p class="admin-note">Online payment अभी ग्राहकों के लिए बंद है। Gateway को चालू करने से पहले payment callback, server-side verification और refund flow की जाँच जरूरी है।</p><button onclick="buyjiSaveMarketplace()">सभी Settings सेव करें</button>');
        return;
      }
      if(view==="shipping"){
        const d=await window.db.collection("settings").doc("shipping").get(),x=d.exists?d.data():{};
        frame("Delivery settings","डिलीवरी शुल्क और अनुमानित समय सेट करें",'<label>Delivery fee (₹)</label><input id="buyjiFee" type="number" min="0" value="'+Number(x.deliveryFee||0)+'"><label>Free delivery above (₹) — 0 = बंद</label><input id="buyjiFree" type="number" min="0" value="'+Number(x.freeAbove||0)+'"><label>Delivery estimate</label><input id="buyjiEta" value="'+safe(x.deliveryEstimate||"")+'" placeholder="जैसे 2–4 दिन"><button onclick="buyjiSaveShipping()">सेव करें</button>');return;
      }
      if(view==="categories"){
        const list=await rows("categories",(x,id)=>'<div class="orderline"><b class="grow">'+safe(x.name||"")+'</b><button class="smallbtn" onclick="buyjiDeleteDoc(\'categories\',\''+safe(id)+'\',\'categories\')">हटाएँ</button></div>',"अभी कोई अतिरिक्त Category नहीं है।");
        frame("Categories","नई product category जोड़ें",'<label>Category का नाम</label><input id="buyjiCategoryName" placeholder="जैसे साग"><button onclick="buyjiAddCategory()">Category जोड़ें</button>'+list);return;
      }
      if(view==="visibility"){
        const snap=await window.db.collection("settings").doc("publicVisibility").get(),v=snap.exists?snap.data():{},hiddenCats=Array.isArray(v.hiddenCategories)?v.hiddenCategories:[],hiddenFeatures=Array.isArray(v.hiddenFeatures)?v.hiddenFeatures:[];
        const categorySnap=await window.db.collection("categories").get(),productCats=(typeof products!=="undefined"?products.map(p=>window.svProductCategory?.(p)||p.cat||p.category||""):[]),allCategories=[...new Set([...(typeof cats!=="undefined"?cats:[]),...productCats,...categorySnap.docs.map(d=>d.data().name||"")])].filter(c=>c&&c!=="सभी");
        const categoryOptions=allCategories.map(c=>'<label class="setting-row"><span>'+safe(c)+'</span><input type="checkbox" '+(hiddenCats.includes(c)?"checked":"")+' onchange="buyjiSetVisibility(\'category\','+JSON.stringify(c).replace(/"/g,"&quot;")+',this.checked)"><b>'+(hiddenCats.includes(c)?"छिपी हुई":"दिख रही है")+'</b></label>').join("");
        const featureOptions=(window.svVisibilityFeatures||[]).map(f=>'<label class="setting-row"><span>'+safe(f.label)+'</span><input type="checkbox" '+(hiddenFeatures.includes(f.id)?"checked":"")+' onchange="buyjiSetVisibility(\'feature\','+JSON.stringify(f.id).replace(/"/g,"&quot;")+',this.checked)"><b>'+(hiddenFeatures.includes(f.id)?"छिपा हुआ":"दिख रहा है")+'</b></label>').join("");
        frame("Storefront visibility","ग्राहक की वेबसाइट पर Category और सुविधाएँ छिपाएँ या दोबारा दिखाएँ।",'<h4>Categories</h4><p class="muted">चेक करने पर Category और उसके Products ग्राहकों से छिप जाएंगे।</p>'+categoryOptions+'<h4 style="margin-top:22px">Homepage features</h4><p class="muted">चेक करने पर सुविधा Home Page से छिप जाएगी।</p>'+featureOptions+'<p class="admin-note">बदलाव सेव होते ही ग्राहक की वेबसाइट पर लागू होंगे।</p>');return;
      }
      if(view==="coupons"){
        const list=await rows("coupons",(x,id)=>'<div class="orderline"><div class="grow"><b>'+safe(x.code||"")+'</b><div class="muted">'+safe(x.type||"")+' · '+Number(x.value||0)+' · '+safe(x.status||"active")+'</div></div><button class="smallbtn" onclick="buyjiDeleteDoc(\'coupons\',\''+safe(id)+'\',\'coupons\')">हटाएँ</button></div>',"अभी कोई Coupon नहीं है।");
        frame("Coupons & Offers","Coupon बनाएं; checkout में लागू करना अलग से configure करना होगा",'<label>Coupon code</label><input id="buyjiCouponCode" placeholder="WELCOME10"><label>Discount type</label><select id="buyjiCouponType"><option value="percent">Percentage</option><option value="flat">Flat ₹</option></select><label>Discount value</label><input id="buyjiCouponValue" type="number" min="1"><button onclick="buyjiAddCoupon()">Coupon जोड़ें</button>'+list);return;
      }
      if(view==="banners"){
        const list=await rows("banners",(x,id)=>'<div class="orderline"><div class="grow"><b>'+safe(x.title||"Banner")+'</b><div class="muted">'+safe(x.subtitle||"")+' · '+safe(x.imageUrl||"")+'</div></div><button class="smallbtn" onclick="buyjiDeleteDoc(\'banners\',\''+safe(id)+'\',\'banners\')">हटाएँ</button></div>',"अभी कोई Banner नहीं है।");
        frame("Homepage banners","Banner records; storefront display integration आवश्यक है",'<label>Title</label><input id="buyjiBannerTitle"><label>Subtitle</label><input id="buyjiBannerSubtitle"><label>Image URL</label><input id="buyjiBannerImage" type="url"><button onclick="buyjiAddBanner()">Banner सेव करें</button>'+list);return;
      }
      if(view==="returns"||view==="reviews"){
        const collection=view==="returns"?"returns":"reviews";
        const list=await rows(collection,(x,id)=>'<div class="orderline"><div class="grow"><b>'+safe(x.orderId||x.productName||x.title||id)+'</b><div class="muted">'+safe(x.reason||x.comment||x.message||"")+'</div></div><span class="pill">'+safe(x.status||"प्राप्त")+'</span></div>',"अभी कोई रिकॉर्ड नहीं है।");
        frame(view==="returns"?"Returns / Refunds":"Customer reviews","रिकॉर्ड सूची",list);return;
      }
      if(view==="payments"){
        const [orderSnap,userSnap]=await Promise.all([window.db.collection("orders").get(),window.db.collection("users").get()]);
        const orders=orderSnap.docs.map(d=>({...d.data(),firestoreId:d.id})),users=userSnap.docs.map(d=>({...d.data(),uid:d.id}));
        const sellers=users.filter(u=>u.role==="seller"||u.sellerStatus==="suspended"),total=orders.reduce((a,o)=>a+Number(o.total||0),0);
        const completed=orders.filter(o=>["पूरा हुआ","delivered","completed"].includes(String(o.status||"").toLowerCase()));
        const completedValue=completed.reduce((a,o)=>a+Number(o.total||0),0);
        const sellerRows=sellers.map(s=>{const related=orders.filter(o=>(Array.isArray(o.sellerUids)&&o.sellerUids.includes(s.uid))||(Array.isArray(o.items)&&o.items.some(item=>item.sellerUid===s.uid))),value=related.reduce((a,o)=>a+Number(o.total||0),0);return '<div class="orderline"><div class="grow"><b>'+safe(s.shopName||s.name||s.email||s.uid)+'</b><div class="muted">'+related.length+' linked orders · '+window.money(value)+' order value</div></div><span class="pill">'+safe(s.sellerStatus||"active")+'</span></div>';}).join("")||'<div class="empty">अभी कोई Seller account नहीं है।</div>';
        frame("Payments / Seller Payout Overview","Order-based summary · वास्तविक payout status अभी दर्ज नहीं है",'<div class="stats"><div class="stat"><span>Total orders</span><b>'+orders.length+'</b></div><div class="stat"><span>Recorded order value</span><b>'+window.money(total)+'</b></div><div class="stat"><span>Completed order value</span><b>'+window.money(completedValue)+'</b></div></div><h4>Seller-wise order summary</h4>'+sellerRows+'<p class="admin-note">यह रिपोर्ट order value दिखाती है, इसे paid/unpaid payout न समझें। अभी Seller payout status, transfer reference और भुगतान की तारीख रिकॉर्ड करने की सुविधा नहीं है। Online payment gateway बंद है; COD collection और वास्तविक seller settlement अलग से reconcile करें।</p>');return;
      }
      if(view==="activity"){
        let snap;
        try{snap=await window.db.collection("adminActivity").orderBy("createdAt","desc").limit(100).get();}
        catch(queryError){console.warn("Activity ordered query failed; retrying basic read:",queryError);snap=await window.db.collection("adminActivity").limit(100).get();}
        const activityDocs=snap.docs.slice().sort((a,b)=>{const x=a.data().createdAt,y=b.data().createdAt;const tx=x&&typeof x.toMillis==="function"?x.toMillis():new Date(x||0).getTime(),ty=y&&typeof y.toMillis==="function"?y.toMillis():new Date(y||0).getTime();return ty-tx;});
        const items=activityDocs.map(d=>{const x=d.data(),v=x.createdAt,dt=v&&typeof v.toDate==="function"?v.toDate():v?new Date(v):null,when=dt&&!Number.isNaN(dt.getTime())?dt.toLocaleString("hi-IN",{dateStyle:"medium",timeStyle:"short"}):"समय उपलब्ध नहीं";return '<div class="orderline"><div class="grow"><b>'+safe(x.action||"Admin action")+'</b><div class="muted">'+safe(x.details||"")+'</div><div class="muted">Target: '+safe(x.targetId||"—")+' · '+safe(x.adminEmail||x.adminUid||"Admin")+'</div></div><small class="muted">'+safe(when)+'</small></div>';}).join("");
        frame("Admin Activity Log","हाल में दर्ज Admin बदलाव · अधिकतम 100 रिकॉर्ड",items||'<div class="empty">अभी कोई Activity रिकॉर्ड नहीं है। नए समर्थित Admin बदलाव होने पर यहाँ दिखेंगे।</div>');return;
      }
      if(view==="staff"){
        frame("Admin & Staff","सुरक्षा",'<p>Admin अधिकार किसी ग्राहक को इस पेज से नहीं दिए जा सकते। यह बदलाव केवल सुरक्षित Firebase Admin SDK / trusted server से करें।</p>');return;
      }
      if(view==="reports"){
        const [os,ps]=await Promise.all([window.db.collection("orders").get(),window.db.collection("products").get()]);
        const orders=os.docs.map(d=>d.data()),revenue=orders.reduce((a,o)=>a+Number(o.total||0),0);
        frame("Reports","Marketplace summary",'<div class="stats"><div class="stat"><span>Orders</span><b>'+orders.length+'</b></div><div class="stat"><span>Products</span><b>'+ps.size+'</b></div><div class="stat"><span>Revenue</span><b>'+window.money(revenue)+'</b></div></div>');return;
      }
      frame("Marketplace tools","यह सेक्शन चुना गया",'<div class="empty">इस सेक्शन का डेटा उपलब्ध नहीं है।</div>');
    }catch(e){frame("लोडिंग में समस्या","Firebase data access",'<div class="empty">'+safe(e.message)+'</div>');}
  };
  window.buyjiSetVisibility=async function(kind,key,hidden){
    try{
      if(!["category","feature"].includes(kind))throw new Error("Invalid visibility setting");
      if(!await adminOnly())throw new Error("केवल Admin यह बदलाव कर सकता है।");
      const ref=window.db.collection("settings").doc("publicVisibility");
      const snap=await ref.get(),data=snap.exists?snap.data():{};
      const field=kind==="category"?"hiddenCategories":"hiddenFeatures";
      const values=Array.isArray(data[field])?data[field]:[];
      const next=hidden?[...new Set([...values,String(key)])]:values.filter(x=>x!==String(key));
      await ref.set({[field]:next,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
      await window.renderBUYJIAdminExtra("visibility");
    }catch(e){
      console.error("BUYJI visibility save failed:",e);
      alert("बदलाव सेव नहीं हुआ: "+(e.message||"Firebase अनुमति/कनेक्शन जाँचें।"));
      await window.renderBUYJIAdminExtra("visibility");
    }
  };
  window.buyjiRenderDeliveryAreas=async function(){
    const snap=await window.db.collection("settings").doc("deliveryAreas").get(),areas=snap.exists&&Array.isArray(snap.data().areas)?snap.data().areas:[];
    const list=areas.map(a=>'<div class="setting-row"><span><b>'+safe(a.pincode)+'</b><br><small>'+safe(a.district)+' · '+(a.enabled?'Delivery ON':'Delivery OFF')+'</small></span><span><button class="smallbtn secondary" onclick="buyjiToggleDeliveryArea(\\''+safe(a.pincode)+'\\')">'+(a.enabled?'OFF करें':'ON करें')+'</button> <button class="smallbtn secondary" onclick="buyjiDeleteDeliveryArea(\\''+safe(a.pincode)+'\\')">हटाएँ</button></span></div>').join("")||'<div class="empty">अभी कोई PIN Code नहीं जोड़ा गया है।</div>';
    frame("Delivery PIN & District","केवल ON किए गए PIN Code में Customer Order कर पाएँगे",'<label>6 अंकों का PIN Code</label><input id="buyjiAreaPin" inputmode="numeric" maxlength="6" placeholder="जैसे 854311"><label>District</label><input id="buyjiAreaDistrict" placeholder="जैसे Araria"><button onclick="buyjiAddDeliveryArea()">PIN Code जोड़ें</button><p class="admin-note">एक-एक PIN Code जोड़ें। Delivery OFF करने पर नए Orders रुक जाएँगे।</p><h4>Serviceable PIN Codes</h4>'+list);
  };
  async function buyjiChangeAreas(change){if(!await adminOnly())throw new Error("केवल Admin यह सेटिंग बदल सकता है।");const ref=window.db.collection("settings").doc("deliveryAreas"),snap=await ref.get(),areas=snap.exists&&Array.isArray(snap.data().areas)?snap.data().areas:[];await ref.set({areas:change(areas),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:window.auth.currentUser.uid},{merge:true});await window.buyjiLogAdminActivity?.("Delivery area settings updated","deliveryAreas","PIN Code list changed");await window.buyjiRenderDeliveryAreas();}
  window.buyjiAddDeliveryArea=async function(){const pin=String($("buyjiAreaPin")?.value||"").trim(),district=String($("buyjiAreaDistrict")?.value||"").trim();if(!/^[0-9]{6}$/.test(pin)||!district)return alert("सही 6 अंकों का PIN Code और District भरें।");try{await buyjiChangeAreas(areas=>areas.some(a=>String(a.pincode)===pin)?areas.map(a=>String(a.pincode)===pin?{...a,district,enabled:true}:a):[...areas,{pincode:pin,district,enabled:true}]);}catch(e){alert("PIN Code सेव नहीं हुआ: "+e.message);}};
  window.buyjiToggleDeliveryArea=async function(pin){try{await buyjiChangeAreas(areas=>areas.map(a=>String(a.pincode)===String(pin)?{...a,enabled:a.enabled!==true}:a));}catch(e){alert("सेटिंग नहीं बदली: "+e.message);}};
  window.buyjiDeleteDeliveryArea=async function(pin){if(!confirm("इस PIN Code को हटाना चाहते हैं?"))return;try{await buyjiChangeAreas(areas=>areas.filter(a=>String(a.pincode)!==String(pin)));}catch(e){alert("PIN Code नहीं हटाया गया: "+e.message);}};
  window.buyjiSaveCustomerOtpSetting=async function(enabled){
    try{
      if(!await adminOnly())throw new Error("केवल Admin यह सेटिंग बदल सकता है।");
      await window.db.collection("settings").doc("security").set({
        requireCustomerOtp:!!enabled,
        updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
        updatedBy:window.auth.currentUser.uid
      },{merge:true});
      alert("Customer OTP Verification "+(enabled?"ON":"OFF")+" कर दिया गया।");
      await window.renderBUYJIAdminExtra("security");
    }catch(error){
      alert("सेटिंग सेव नहीं हुई: "+(error.message||"Firebase अनुमति जाँचें।"));
      await window.renderBUYJIAdminExtra("security");
    }
  };
  window.buyjiSaveMarketplace=async function(){
    if(!await adminOnly()){alert("केवल Admin यह बदलाव कर सकता है।");return;}
    const commissionRate=Number($("buyjiCommission").value);
    const deliveryFee=Number($("buyjiMarketFee").value);
    const freeAbove=Number($("buyjiMarketFree").value);
    const deliveryEstimate=$("buyjiMarketEta").value.trim();
    if(!Number.isFinite(commissionRate)||commissionRate<0||commissionRate>100||!Number.isFinite(deliveryFee)||deliveryFee<0||!Number.isFinite(freeAbove)||freeAbove<0){
      alert("कृपया सही मान भरें। Commission 0 से 100 के बीच होना चाहिए।");return;
    }
    await window.db.collection("settings").doc("marketplace").set({commissionRate,onlinePaymentEnabled:false,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
    await window.db.collection("settings").doc("shipping").set({deliveryFee,freeAbove,deliveryEstimate,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
    window.svMarketplaceConfig={commissionRate};
    window.svShippingConfig={deliveryFee,freeAbove,deliveryEstimate};
    window.svShippingLoaded=true;
    alert("Marketplace Settings सेव हो गईं।");
    await window.renderBUYJIAdminExtra("marketplace");
  };
  window.buyjiSaveShipping=async function(){
    if(!await adminOnly()){alert("केवल Admin यह बदलाव कर सकता है।");return;}
    const deliveryFee=Math.max(0,Number($("buyjiFee").value)||0),freeAbove=Math.max(0,Number($("buyjiFree").value)||0),deliveryEstimate=$("buyjiEta").value.trim();
    await window.db.collection("settings").doc("shipping").set({deliveryFee,freeAbove,deliveryEstimate,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
    window.svShippingConfig={deliveryFee,freeAbove,deliveryEstimate};window.svShippingLoaded=true;alert("Delivery settings सेव हो गईं।");
  };
  window.buyjiAddCategory=async function(){
    try{
      if(!await adminOnly())throw new Error("केवल Admin Category जोड़ सकता है।");
      const name=$("buyjiCategoryName").value.trim().replace(/\\s+/g," ");
      if(!name)throw new Error("Category का नाम लिखें।");
      if(name.length>40)throw new Error("Category का नाम 40 अक्षरों से छोटा रखें।");
      if(name==="सभी")throw new Error("यह नाम सुरक्षित है और इस्तेमाल नहीं किया जा सकता।");
      const snap=await window.db.collection("categories").get();
      if(snap.docs.some(d=>String(d.data().name||"").trim().toLowerCase()===name.toLowerCase()))throw new Error("यह Category पहले से मौजूद है।");
      await window.db.collection("categories").add({name,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
      $("buyjiCategoryName").value="";
      await window.renderBUYJIAdminExtra("categories");
    }catch(error){console.error("BUYJI category save failed:",error);alert("Category सेव नहीं हुई: "+(error.message||"Firebase अनुमति जाँचें।"));}
  };
  window.buyjiAddCoupon=async function(){
    if(!await adminOnly())return;const code=$("buyjiCouponCode").value.trim().toUpperCase(),value=Number($("buyjiCouponValue").value),type=$("buyjiCouponType").value;
    if(!code||!Number.isFinite(value)||value<=0)return alert("Coupon code और सही discount भरें।");
    await window.db.collection("coupons").add({code,value,type,status:"active",createdAt:firebase.firestore.FieldValue.serverTimestamp()});
    await window.renderBUYJIAdminExtra("coupons");
  };
  window.buyjiAddBanner=async function(){
    if(!await adminOnly())return;const title=$("buyjiBannerTitle").value.trim(),subtitle=$("buyjiBannerSubtitle").value.trim(),imageUrl=$("buyjiBannerImage").value.trim();
    if(!title)return alert("Banner title लिखें।");
    await window.db.collection("banners").add({title,subtitle,imageUrl,active:true,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
    await window.renderBUYJIAdminExtra("banners");
  };
  window.buyjiDeleteDoc=async function(collection,id,view){
    if(!await adminOnly()||!confirm("क्या आप यह रिकॉर्ड हटाना चाहते हैं?"))return;
    await window.db.collection(collection).doc(id).delete();await window.renderBUYJIAdminExtra(view);
  };
})();