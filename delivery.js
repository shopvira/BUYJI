/* BUYJI Delivery Partner workflow. Firestore rules must enforce every role and order transition server-side. */
(function(){
  const $=id=>document.getElementById(id);
  const esc=s=>window.esc?window.esc(s):String(s||"");
  const money=n=>window.money?window.money(n):"₹"+Number(n||0).toLocaleString("en-IN");
  async function isAdmin(){
    const u=window.auth&&window.auth.currentUser;if(!u)return false;
    const d=await window.db.collection("users").doc(u.uid).get();
    return d.exists&&d.data().role==="admin";
  }
  window.svRenderDeliveryArea=async function(){
    const box=$("deliveryArea");if(!box)return;
    const user=window.auth&&window.auth.currentUser;
    if(!user){box.innerHTML='<div class="panel"><h3>BUYJI Delivery Partner</h3><p class="muted">Delivery Partner बनने या अपनी डिलीवरी देखने के लिए Login करें।</p><button onclick="setAuthMode(\'login\');showTab(\'auth\')">Login करें</button></div>';return;}
    box.innerHTML='<div class="panel"><div class="empty">आपकी जानकारी लोड हो रही है...</div></div>';
    try{
      const [profileDoc,appDoc]=await Promise.all([
        window.db.collection("users").doc(user.uid).get(),
        window.db.collection("deliveryApplications").doc(user.uid).get()
      ]);
      const profile=profileDoc.exists?profileDoc.data():{};
      if(profile.role==="delivery"&&profile.deliveryStatus!=="suspended"){
        const snap=await window.db.collection("orders").where("deliveryUid","==",user.uid).get();
        const jobs=snap.docs.map(d=>({...d.data(),firestoreId:d.id})).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
        box.innerHTML='<div class="panel"><div class="sectionhead"><h3>मेरी डिलीवरी</h3><button class="secondary smallbtn" onclick="svRenderDeliveryArea()">Refresh</button></div><p class="muted">ऑर्डर उठाने और ग्राहक तक पहुँचाने के बाद स्थिति अपडेट करें।</p>'+
          (jobs.length?jobs.map(o=>{
            const state=o.deliveryStatus||"assigned";
            const action=state==="assigned"?'<button onclick="svUpdateDeliveryStatus(\''+esc(o.firestoreId)+'\',\'picked_up\')">सामान उठा लिया</button>':state==="picked_up"?'<button onclick="svUpdateDeliveryStatus(\''+esc(o.firestoreId)+'\',\'delivered\')">डिलीवरी पूरी करें</button>':'<span class="pill">डिलीवरी पूरी</span>';
            return '<div class="orderline"><div class="grow"><b>'+esc(o.id||o.firestoreId)+'</b><div class="muted">'+esc(o.name||"ग्राहक")+' · '+esc(o.phone||"")+'</div><div class="muted">'+esc(o.address||"")+'</div><div class="muted">'+(o.items||[]).map(i=>esc(i.name)+" × "+Number(i.qty||0)).join(", ")+'</div><div class="pill">'+(state==="assigned"?"नया असाइनमेंट":state==="picked_up"?"सामान रास्ते में":"पूरा हुआ")+'</div></div><div>'+action+'</div></div>';
          }).join(""):'<div class="empty">अभी कोई डिलीवरी असाइन नहीं हुई है।</div>')+'</div>';
        return;
      }
      if(profile.role==="delivery"&&profile.deliveryStatus==="suspended"){
        box.innerHTML='<div class="panel"><h3>Delivery Partner खाता रोक दिया गया है</h3><p class="muted">कृपया BUYJI Admin से संपर्क करें।</p></div>';return;
      }
      const a=appDoc.exists?appDoc.data():{};
      if(a.status==="pending"){
        box.innerHTML='<div class="panel"><h3>आवेदन जाँच में है</h3><p class="muted">आपका Delivery Partner आवेदन Admin की मंजूरी का इंतजार कर रहा है।</p></div>';return;
      }
      box.innerHTML='<div class="panel"><h3>BUYJI Delivery Partner बनें</h3><p class="muted">अपनी जानकारी भेजें। Admin की मंजूरी के बाद आपको डिलीवरी असाइन की जा सकेगी।</p><div class="formgrid"><div><label>पूरा नाम</label><input id="dpName" value="'+esc(profile.name||"")+'" placeholder="आपका नाम"></div><div><label>मोबाइल नंबर</label><input id="dpPhone" value="'+esc(profile.phone||"")+'" maxlength="10" inputmode="numeric" placeholder="10 अंकों का नंबर"></div><div><label>शहर / क्षेत्र</label><input id="dpCity" placeholder="जैसे Patna"></div><div><label>वाहन</label><select id="dpVehicle"><option value="बाइक">बाइक</option><option value="साइकिल">साइकिल</option><option value="ई-रिक्शा">ई-रिक्शा</option><option value="अन्य">अन्य</option></select></div></div><button style="margin-top:12px" onclick="svSubmitDeliveryApplication()">आवेदन भेजें</button><p class="muted" id="dpMessage"></p></div>';
    }catch(e){box.innerHTML='<div class="panel"><div class="empty">Delivery जानकारी लोड नहीं हुई: '+esc(e.message)+'</div></div>';}
  };
  window.svSubmitDeliveryApplication=async function(){
    const u=window.auth&&window.auth.currentUser;if(!u){showTab("auth");return;}
    const name=($("dpName")?.value||"").trim(),phone=($("dpPhone")?.value||"").trim(),city=($("dpCity")?.value||"").trim(),vehicle=$("dpVehicle")?.value||"";
    const msg=$("dpMessage");
    if(!name||!/^[0-9]{10}$/.test(phone)||!city){if(msg)msg.textContent="नाम, सही 10 अंकों का मोबाइल और शहर भरें।";return;}
    try{
      await window.db.collection("deliveryApplications").doc(u.uid).set({uid:u.uid,email:u.email||"",name,phone,city,vehicle,status:"pending",submittedAt:firebase.firestore.FieldValue.serverTimestamp()});
      if(msg)msg.textContent="आवेदन भेज दिया गया है। Admin की मंजूरी का इंतजार करें।";
      await window.svRenderDeliveryArea();
    }catch(e){if(msg)msg.textContent="आवेदन नहीं भेजा गया: "+e.message;}
  };
  window.svUpdateDeliveryStatus=async function(id,next){
    const u=window.auth&&window.auth.currentUser;if(!u)return;
    try{
      const ref=window.db.collection("orders").doc(id),snap=await ref.get();
      if(!snap.exists)throw new Error("ऑर्डर नहीं मिला।");
      const o=snap.data();if(o.deliveryUid!==u.uid)throw new Error("यह ऑर्डर आपको असाइन नहीं है।");
      const current=o.deliveryStatus||"assigned";
      if(!((current==="assigned"&&next==="picked_up")||(current==="picked_up"&&next==="delivered")))throw new Error("डिलीवरी का क्रम सही नहीं है।");
      const eventStatus=next==="picked_up"?"सामान उठा लिया":"डिलीवरी पूरी हुई";
      const update={deliveryStatus:next,status:next==="picked_up"?"डिलीवरी में":"पूरा हुआ",updatedAt:firebase.firestore.FieldValue.serverTimestamp(),statusHistory:firebase.firestore.FieldValue.arrayUnion({status:eventStatus,byRole:"delivery",byUid:u.uid,at:new Date().toISOString()})};
      if(next==="picked_up")update.pickedUpAt=firebase.firestore.FieldValue.serverTimestamp();
      if(next==="delivered")update.deliveredAt=firebase.firestore.FieldValue.serverTimestamp();
      await ref.update(update);
      await window.svRenderDeliveryArea();
    }catch(e){alert("डिलीवरी अपडेट नहीं हुई: "+e.message);}
  };
  window.svRenderAdminDelivery=async function(){
    const box=$("adminExtra");box.innerHTML='<div class="empty">Delivery records लोड हो रहे हैं...</div>';
    try{
      if(!await isAdmin())throw new Error("यह सुविधा केवल Admin के लिए है।");
      const [appsSnap,usersSnap,ordersSnap]=await Promise.all([
        window.db.collection("deliveryApplications").get(),
        window.db.collection("users").get(),
        window.db.collection("orders").get()
      ]);
      const apps=appsSnap.docs.map(d=>({...d.data(),uid:d.id}));
      const users=usersSnap.docs.map(d=>({...d.data(),uid:d.id}));
      const drivers=users.filter(x=>x.role==="delivery"&&x.deliveryStatus!=="suspended");
      const pending=apps.filter(x=>x.status==="pending");
      const appHtml=apps.map(a=>{
        const status=a.status||"pending";
        const actions=status==="pending"?'<button class="smallbtn" onclick="svReviewDeliveryApplication(\''+esc(a.uid)+'\',\'approved\')">Approve</button><button class="smallbtn" onclick="svReviewDeliveryApplication(\''+esc(a.uid)+'\',\'rejected\')">Reject</button>':"";
        return '<div class="orderline"><div class="grow"><b>'+esc(a.name||"Delivery Partner")+'</b><div class="muted">'+esc(a.phone||"")+' · '+esc(a.city||"")+' · '+esc(a.vehicle||"")+'</div><span class="pill">'+esc(status)+'</span></div>'+actions+'</div>';
      }).join("")||'<div class="empty">अभी कोई Delivery आवेदन नहीं है।</div>';
      const ready=ordersSnap.docs.map(d=>({...d.data(),firestoreId:d.id})).filter(o=>o.status==="तैयार है"&&(o.sellerUids||[]).length===1&&!o.deliveryUid);
      const driverOptions=drivers.map(d=>'<option value="'+esc(d.uid)+'">'+esc(d.name||d.email||d.uid)+' · '+esc(d.phone||"")+'</option>').join("");
      const readyHtml=ready.map(o=>'<div class="orderline"><div class="grow"><b>'+esc(o.id||o.firestoreId)+' · '+esc(o.name||"ग्राहक")+'</b><div class="muted">'+esc(o.address||"")+' · '+esc(o.phone||"")+'</div></div><div style="min-width:170px"><select id="dpAssign_'+esc(o.firestoreId)+'"><option value="">Delivery Boy चुनें</option>'+driverOptions+'</select><button class="smallbtn" style="margin-top:6px" onclick="svAssignDelivery(\''+esc(o.firestoreId)+'\',document.getElementById(\'dpAssign_'+esc(o.firestoreId)+'\').value)">Assign करें</button></div></div>').join("")||'<div class="empty">अभी कोई तैयार और unassigned ऑर्डर नहीं है। Single-seller ऑर्डर ही इस चरण में assign होंगे।</div>';
      const driverHtml=drivers.map(d=>'<div class="orderline"><div class="grow"><b>'+esc(d.name||"Delivery Partner")+'</b><div class="muted">'+esc(d.phone||"")+' · '+esc(d.email||"")+'</div><label>Delivery PIN Codes (comma separated)</label><input id="dpPins_'+esc(d.uid)+'" value="'+esc((d.deliveryPincodes||[]).join(", "))+'" placeholder="854311, 854312"><button class="smallbtn secondary" onclick="svSaveDriverPincodes(\''+esc(d.uid)+'\')">Area सेव करें</button></div><span class="pill">Active</span><button class="smallbtn" onclick="svSuspendDelivery(\''+esc(d.uid)+'\')">Suspend</button></div>').join("")||'<div class="empty">अभी कोई Active Delivery Partner नहीं है।</div>';
      box.innerHTML='<div class="admin-card"><div class="admin-card-head"><div><h3>Delivery Partner आवेदन</h3><p>'+pending.length+' आवेदन मंजूरी के इंतजार में</p></div><button class="secondary" onclick="svRenderAdminDelivery()">Refresh</button></div>'+appHtml+'</div><div class="admin-card" style="margin-top:12px"><div class="admin-card-head"><div><h3>Active Delivery Boys</h3><p>मंजूर किए गए Delivery Partners</p></div></div>'+driverHtml+'</div><div class="admin-card" style="margin-top:12px"><div class="admin-card-head"><div><h3>Ready Orders — Assign Delivery</h3><p>Seller द्वारा सामान तैयार बताने के बाद assign करें।</p></div></div>'+readyHtml+'</div>';
    }catch(e){box.innerHTML='<div class="admin-card empty">'+esc(e.message)+'</div>';}
  };
  window.svReviewDeliveryApplication=async function(uid,status){
    if(!await isAdmin())return alert("केवल Admin यह बदलाव कर सकता है।");
    try{
      const ref=window.db.collection("deliveryApplications").doc(uid),snap=await ref.get();
      if(!snap.exists)throw new Error("आवेदन नहीं मिला।");
      const a=snap.data();
      if(status==="approved")await window.db.collection("users").doc(uid).set({role:"delivery",deliveryStatus:"active",name:a.name,phone:a.phone,city:a.city,vehicle:a.vehicle},{merge:true});
      await ref.update({status,reviewedAt:firebase.firestore.FieldValue.serverTimestamp(),reviewedBy:window.auth.currentUser.uid});
       await window.buyjiLogAdminActivity?.("Delivery application "+status,uid,"Delivery Partner application reviewed");
      await window.svRenderAdminDelivery();
    }catch(e){alert("आवेदन अपडेट नहीं हुआ: "+e.message);}
  };
  window.svAssignDelivery=async function(orderId,driverUid){
    if(!await isAdmin())return alert("केवल Admin ऑर्डर असाइन कर सकता है।");
    if(!driverUid)return alert("पहले Delivery Boy चुनें।");
    try{
      const [orderSnap,driverSnap]=await Promise.all([window.db.collection("orders").doc(orderId).get(),window.db.collection("users").doc(driverUid).get()]);
      if(!orderSnap.exists||!driverSnap.exists||driverSnap.data().role!=="delivery"||driverSnap.data().deliveryStatus==="suspended")throw new Error("ऑर्डर या Active Delivery Boy नहीं मिला।");
      const o=orderSnap.data();if(o.status!=="तैयार है"||(o.sellerUids||[]).length!==1||o.deliveryUid)throw new Error("यह ऑर्डर अभी असाइन करने योग्य नहीं है।");
      const d=driverSnap.data();
      const driverPins=Array.isArray(d.deliveryPincodes)?d.deliveryPincodes.map(String):[];
      if(!o.pincode||!driverPins.includes(String(o.pincode)))throw new Error("इस Delivery Boy को Order का PIN Code असाइन नहीं है। पहले Delivery Area सेट करें।");
      await window.db.collection("orders").doc(orderId).update({deliveryUid:driverUid,deliveryName:d.name||"",deliveryPhone:d.phone||"",deliveryStatus:"assigned",assignedAt:firebase.firestore.FieldValue.serverTimestamp(),status:"डिलीवरी असाइन हुई",updatedAt:firebase.firestore.FieldValue.serverTimestamp(),statusHistory:firebase.firestore.FieldValue.arrayUnion({status:"Delivery Boy assign हुआ",byRole:"admin",byUid:window.auth.currentUser.uid,byName:window.auth.currentUser.displayName||"Admin",at:new Date().toISOString()})});
       await window.buyjiLogAdminActivity?.("Delivery partner assigned",orderId,"Assigned to "+(d.name||driverUid));
      await window.svRenderAdminDelivery();
    }catch(e){alert("Delivery assign नहीं हुई: "+e.message);}
  };
  window.svSaveDriverPincodes=async function(uid){
    if(!await isAdmin())return alert("केवल Admin यह बदलाव कर सकता है।");
    const raw=$("dpPins_"+uid)?.value||"",pins=[...new Set(raw.split(",").map(x=>x.trim()).filter(Boolean))];
    if(pins.some(x=>!/^\\d{6}$/.test(x)))return alert("हर PIN Code 6 अंकों का होना चाहिए।");
    try{await window.db.collection("users").doc(uid).update({deliveryPincodes:pins});alert("Delivery Area सेव हो गया।");await window.svRenderAdminDelivery();}catch(e){alert("Delivery Area सेव नहीं हुआ: "+e.message);}
  };
  window.svSuspendDelivery=async function(uid){
    if(!await isAdmin()||!confirm("क्या इस Delivery Partner को Suspend करना है?"))return;
    try{await window.db.collection("users").doc(uid).update({deliveryStatus:"suspended"});await window.buyjiLogAdminActivity?.("Delivery partner suspended",uid,"Delivery account suspended by Admin");await window.svRenderAdminDelivery();}
    catch(e){alert("Suspend नहीं हुआ: "+e.message);}
  };
  const oldShow=window.showTab;
  if(typeof oldShow==="function")window.showTab=function(tab){
    let target=tab;
    oldShow(target);
    const panel=$("delivery");if(panel)panel.classList.toggle("hide",target!=="delivery");
    if(target==="delivery")window.svRenderDeliveryArea();
  };
  const oldAdmin=window.renderBUYJIAdminExtra;
  if(typeof oldAdmin==="function")window.renderBUYJIAdminExtra=function(view){if(view==="delivery")return window.svRenderAdminDelivery();return oldAdmin(view);};
  const oldAdminView=window.adminView;
  if(typeof oldAdminView==="function")window.adminView=function(view,button){oldAdminView(view,button);if(view==="delivery")$("adminPageTitle").textContent="Delivery Management";};
  document.addEventListener("DOMContentLoaded",function(){
    const nav=document.querySelector(".nav");
    if(nav&&!document.getElementById("nav-delivery"))nav.insertAdjacentHTML("beforeend",'<button id="nav-delivery" onclick="showTab(\'delivery\')">🚚 Delivery Partner</button>');
    const side=document.querySelector(".admin-side");
    if(side&&!document.getElementById("admin-delivery-link"))side.insertAdjacentHTML("beforeend",'<button id="admin-delivery-link" class="admin-link" onclick="adminView(\'delivery\',this)">🚚 <span>Delivery Management</span></button>');
  });
  if(window.auth&&window.auth.onAuthStateChanged)window.auth.onAuthStateChanged(function(user){
    if(user&&$("delivery")&&!$("delivery").classList.contains("hide"))window.svRenderDeliveryArea();
  });
})();