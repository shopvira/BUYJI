/* BUYJI customer features */
(function(){
  const key="buyji_wishlist_v1";
  const getWishlist=()=>{try{return JSON.parse(localStorage.getItem(key)||"[]").map(String)}catch(_){return []}};
  const setWishlist=list=>localStorage.setItem(key,JSON.stringify([...new Set(list.map(String))]));
  window.svToggleWishlist=function(id){
    const list=getWishlist(), value=String(id), exists=list.includes(value);
    setWishlist(exists?list.filter(x=>x!==value):[...list,value]);
    if(typeof window.svRenderWishlist==="function")window.svRenderWishlist();
    if(typeof window.renderProducts==="function")window.renderProducts();
    alert(exists?"Wishlist से हटाया गया।":"Wishlist में जोड़ दिया गया।");
  };
  window.svRenderWishlist=function(){
    const box=document.getElementById("customerWishlist"); if(!box)return;
    const list=getWishlist(), catalogue=(typeof products!=="undefined"?products:[]);
    const saved=catalogue.filter(p=>list.includes(String(p.id)));
    box.innerHTML=saved.length?saved.map(p=>'<div class="cartline"><div class="grow"><b>'+String(p.emoji||"🛍️")+' '+window.esc(p.name||p.title||"Product")+'</b><div class="muted">'+window.money(p.price)+'</div></div><button onclick="addToCart('+Number(p.id)+')">कार्ट में डालें</button><button class="secondary smallbtn" onclick="svToggleWishlist('+Number(p.id)+')">हटाएँ</button></div>').join(""):'<div class="empty">आपकी Wishlist खाली है।</div>';
  };
  window.svSendSupport=async function(){
    const status=document.getElementById("svSupportStatus"), message=(document.getElementById("svSupportMessage")?.value||"").trim(), topic=document.getElementById("svSupportTopic")?.value||"अन्य", user=window.auth?.currentUser;
    if(!user){if(status)status.textContent="सहायता अनुरोध भेजने के लिए पहले Login करें।";window.showTab("auth");return;}
    if(message.length<8){if(status)status.textContent="कृपया समस्या कम से कम 8 अक्षरों में लिखें।";return;}
    try{
      await window.db.collection("supportTickets").add({uid:user.uid,email:user.email||"",topic,message,status:"open",createdAt:firebase.firestore.FieldValue.serverTimestamp()});
      document.getElementById("svSupportMessage").value="";
      if(status)status.textContent="आपका सहायता अनुरोध भेज दिया गया है।";
      await window.svRenderMySupport();
    }catch(error){if(status)status.textContent="अनुरोध नहीं भेजा गया: "+error.message;}
  };
  window.svRenderMySupport=async function(){
    const box=document.getElementById("svMySupport"), user=window.auth?.currentUser;if(!box||!user)return;
    try{const snap=await window.db.collection("supportTickets").where("uid","==",user.uid).get();box.innerHTML=snap.empty?'<p class="muted">अभी कोई सहायता अनुरोध नहीं है।</p>':snap.docs.map(d=>{const x=d.data();return '<div class="orderline"><div class="grow"><b>'+window.esc(x.topic||"सहायता")+'</b><div class="muted">'+window.esc(x.message||"")+'</div></div><span class="pill">'+window.esc(x.status||"open")+'</span></div>'}).join("");}catch(e){box.textContent="सहायता अनुरोध लोड नहीं हुए: "+e.message;}
  };
  window.svRenderCustomerAccount=async function(){
    const user=window.auth?.currentUser, profileBox=document.getElementById("customerProfile"), addressBox=document.getElementById("customerAddresses"), ordersBox=document.getElementById("customerAccountOrders");
    if(!user){if(profileBox)profileBox.innerHTML='<div class="empty">प्रोफाइल देखने के लिए Login करें।</div>';if(addressBox)addressBox.innerHTML="";if(ordersBox)ordersBox.innerHTML="";return;}
    try{
      const doc=await window.db.collection("users").doc(user.uid).get(), p=doc.exists?doc.data():{};
      if(profileBox)profileBox.innerHTML='<b>' + window.esc(p.name||"BUYJI Customer") + '</b><p class="muted">'+window.esc(user.email||"")+'</p><p class="muted">मोबाइल: '+window.esc(p.phone||"जोड़ा नहीं गया")+'</p>';
      if(addressBox)addressBox.innerHTML='<b>डिलीवरी पता</b><p class="muted">ऑर्डर करते समय पूरा पता भरें। सेव किए गए पते का प्रबंधन जल्द उपलब्ध होगा।</p>';
      const snap=await window.db.collection("orders").where("uid","==",user.uid).get();
      if(ordersBox)ordersBox.innerHTML=snap.empty?'<div class="empty">अभी कोई ऑर्डर नहीं है।</div>':snap.docs.map(d=>{const o=d.data();return '<div class="orderline"><div class="grow"><b>'+window.esc(o.id||d.id)+'</b><div class="muted">'+window.esc(o.date||"")+' · '+(o.items||[]).map(i=>window.esc(i.name)+" × "+Number(i.qty||0)).join(", ")+'</div></div><div><b>'+window.money(o.total||0)+'</b><div class="pill">'+window.esc(o.status||"नया ऑर्डर")+'</div></div></div>'}).join("");
    }catch(e){if(profileBox)profileBox.textContent="अकाउंट जानकारी लोड नहीं हुई: "+e.message;}
    await window.svRenderMySupport();
  };
  window.svUpdateDeliveryAddressLabel?.();
  const oldShowTab=window.showTab;
  if(typeof oldShowTab==="function")window.showTab=function(tab){oldShowTab(tab);if(tab==="wishlist")window.svRenderWishlist();if(tab==="account")window.svRenderCustomerAccount();};
  if(window.auth?.onAuthStateChanged)window.auth.onAuthStateChanged(user=>{if(user&&document.getElementById("account")&&!document.getElementById("account").classList.contains("hide"))window.svRenderCustomerAccount();});
})();
/* BUYJI customer account dashboard interactions */
(function(){
 const prefKey='buyji_customer_prefs_v1',addrKey='buyji_saved_addresses_v1',recentKey='buyji_recent_stores_v1';
 const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(d))}catch(_){return d}};
 const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 window.svAccountToggle=id=>document.getElementById(id)?.classList.toggle('hide');
 window.svAccountJump=id=>{document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'});};
 window.svTrackRecentlyViewed=name=>{const n=String(name||'BUYJI Store').trim();if(!n)return;let a=read(recentKey,[]).filter(x=>x!==n);a.unshift(n);write(recentKey,a.slice(0,8));const b=document.getElementById('customerRecentStores');if(b)window.svRenderCustomerAccount?.();};
 window.svSaveProfile=async()=>{const u=window.auth?.currentUser;if(!u){alert('पहले Login करें।');return;}const name=(document.getElementById('svEditName')?.value||'').trim(),phone=(document.getElementById('svEditPhone')?.value||'').trim(),status=document.getElementById('svProfileStatus');if(!name){status.textContent='नाम भरें।';return;}if(phone&&!/^\d{10}$/.test(phone)){status.textContent='10 अंकों का सही मोबाइल नंबर भरें।';return;}try{await window.db.collection('users').doc(u.uid).set({name,phone},{merge:true});status.textContent='प्रोफाइल सेव हो गई।';const g=document.getElementById('customerGreeting');if(g)g.textContent='Hey, '+name;}catch(e){status.textContent='सेव नहीं हुआ: '+e.message;}};
 window.svSaveAddress=()=>{const label=(document.getElementById('svAddressLabel')?.value||'घर').trim()||'घर',address=(document.getElementById('svAddressText')?.value||'').trim();if(address.length<10){alert('कृपया पूरा डिलीवरी पता लिखें।');return;}const a=read(addrKey,[]),entry={label,address,createdAt:Date.now()};a.push(entry);write(addrKey,a);write('buyji_selected_address_v1',entry);document.getElementById('svAddressText').value='';window.svRenderCustomerAccount?.();window.svUpdateDeliveryAddressLabel?.();};
 window.svDeleteAddress=i=>{const a=read(addrKey,[]),removed=a[i];a.splice(i,1);write(addrKey,a);const selected=read('buyji_selected_address_v1',null);if(selected&&removed&&selected.createdAt===removed.createdAt)write('buyji_selected_address_v1',a[0]||null);window.svRenderCustomerAccount?.();window.svUpdateDeliveryAddressLabel?.();};
 const selectedAddress=()=>read('buyji_selected_address_v1',null);
 window.svUpdateDeliveryAddressLabel=()=>{const b=document.querySelector('.sv-location span'),a=selectedAddress();if(b)b.textContent=a&&a.address?'डिलीवरी: '+a.address:'डिलीवरी पता चुनें';};
 window.svApplySelectedAddressToCheckout=()=>{const a=selectedAddress(),field=document.getElementById('caddress');if(a&&field&&!field.value.trim())field.value=a.address;};
 window.svChooseDeliveryAddress=i=>{const a=read(addrKey,[]),entry=a[i];if(!entry)return;write('buyji_selected_address_v1',entry);window.svUpdateDeliveryAddressLabel?.();const field=document.getElementById('caddress');if(field)field.value=entry.address;window.svCloseDeliveryAddressPicker?.();};
 window.svOpenDeliveryAddressPicker=()=>{window.svUpdateDeliveryAddressLabel?.();let modal=document.getElementById('svDeliveryAddressModal');if(!modal){modal=document.createElement('div');modal.id='svDeliveryAddressModal';modal.style.cssText='position:fixed;inset:0;z-index:10000;background:#160d2c99;display:flex;align-items:flex-end;justify-content:center;padding:12px';modal.onclick=e=>{if(e.target===modal)window.svCloseDeliveryAddressPicker();};document.body.appendChild(modal);}const addresses=read(addrKey,[]),selected=selectedAddress();modal.innerHTML='<div role="dialog" aria-modal="true" aria-label="डिलीवरी पता चुनें" style="background:#fff;width:min(560px,100%);max-height:85vh;overflow:auto;border-radius:20px;padding:18px;box-shadow:0 12px 40px #0003"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h3 style="margin:0">📍 डिलीवरी पता चुनें</h3><button class="secondary smallbtn" onclick="svCloseDeliveryAddressPicker()">बंद करें</button></div><p class="muted">जहाँ आपका ऑर्डर पहुँचाना है, वह पता चुनें।</p>'+(addresses.length?addresses.map((a,i)=>'<button onclick="svChooseDeliveryAddress('+i+')" style="display:block;width:100%;text-align:left;margin:8px 0;padding:12px;border:1px solid '+(selected&&selected.createdAt===a.createdAt?'#5b35d5':'#e8e3f0')+';background:'+(selected&&selected.createdAt===a.createdAt?'#f3efff':'#fff')+';color:#30234d;border-radius:12px"><b>'+window.esc(a.label||'घर')+(selected&&selected.createdAt===a.createdAt?' ✓':'')+'</b><div style="font-size:13px;margin-top:4px">'+window.esc(a.address)+'</div></button>').join(''):'<div class="empty">अभी कोई पता सेव नहीं है। नीचे नया पता जोड़ें।</div>')+'<hr style="border:0;border-top:1px solid #eee;margin:14px 0"><b>नया पता जोड़ें</b><label style="display:block;margin-top:8px">पते का नाम</label><input id="svPickerAddressLabel" placeholder="घर / ऑफिस"><label style="display:block;margin-top:8px">पूरा पता</label><textarea id="svPickerAddressText" rows="3" placeholder="मकान/गाँव, मोहल्ला, पोस्ट, जिला, राज्य, पिन कोड" style="width:100%;box-sizing:border-box"></textarea><button onclick="svSaveAddressFromPicker()" style="width:100%;margin-top:10px">पता सेव करके चुनें</button></div>';modal.style.display='flex';};
 window.svCloseDeliveryAddressPicker=()=>{const m=document.getElementById('svDeliveryAddressModal');if(m)m.style.display='none';};
 window.svSaveAddressFromPicker=()=>{const label=(document.getElementById('svPickerAddressLabel')?.value||'घर').trim()||'घर',address=(document.getElementById('svPickerAddressText')?.value||'').trim();if(address.length<10){alert('कृपया पूरा पता लिखें।');return;}const a=read(addrKey,[]),entry={label,address,createdAt:Date.now()};a.push(entry);write(addrKey,a);write('buyji_selected_address_v1',entry);window.svUpdateDeliveryAddressLabel?.();const field=document.getElementById('caddress');if(field)field.value=address;window.svCloseDeliveryAddressPicker();window.svRenderCustomerAccount?.();};
 window.svSavePreference=(k,v)=>{const p=read(prefKey,{});p[k]=v;write(prefKey,p);const s=document.getElementById('svLanguageStatus');if(s)s.textContent='भाषा की पसंद सेव हो गई। पूरे ऐप का अनुवाद अभी लागू नहीं है।';};
 window.svSaveNotifications=()=>{const p=read(prefKey,{});p.notifyOrders=!!document.getElementById('svNotifyOrders')?.checked;p.notifyOffers=!!document.getElementById('svNotifyOffers')?.checked;write(prefKey,p);};
 const original=window.svRenderCustomerAccount;
 window.svRenderCustomerAccount=async function(){await original?.();const u=window.auth?.currentUser,prefs=read(prefKey,{}),g=document.getElementById('customerGreeting');if(!u){if(g)g.textContent='Hey, Customer';return;}try{const d=await window.db.collection('users').doc(u.uid).get(),p=d.exists?d.data():{};if(g)g.textContent='Hey, '+(p.name||u.displayName||'Customer');const n=document.getElementById('svEditName'),ph=document.getElementById('svEditPhone');if(n)n.value=p.name||u.displayName||'';if(ph)ph.value=p.phone||'';}catch(_){}const addresses=read(addrKey,[]),ab=document.getElementById('customerAddresses');if(ab)ab.innerHTML=addresses.length?addresses.map((x,i)=>'<div class="orderline"><div class="grow"><b>'+window.esc(x.label)+'</b><div class="muted">'+window.esc(x.address)+'</div></div><button class="smallbtn" onclick="svChooseDeliveryAddress('+i+')">चुनें</button><button class="secondary smallbtn" onclick="svDeleteAddress('+i+')">हटाएँ</button></div>').join(''):'<p class="muted">अभी कोई पता सेव नहीं है।</p>';const stores=read(recentKey,[]),rb=document.getElementById('customerRecentStores');if(rb)rb.innerHTML=stores.length?stores.map(x=>'<div class="orderline"><span>🏪</span><b>'+window.esc(x)+'</b></div>').join(''):'<p class="muted">अभी कोई स्टोर नहीं देखा गया है। प्रोडक्ट कार्ड पर टैप करने से स्टोर यहाँ दिखेगा।</p>';const act=document.getElementById('customerActivity');if(act)act.innerHTML='<p class="muted">आपकी हाल की BUYJI गतिविधियाँ यहाँ दिखाई देंगी।</p>';const lang=document.getElementById('svLanguage');if(lang)lang.value=prefs.language||'hi';const no=document.getElementById('svNotifyOrders'),of=document.getElementById('svNotifyOffers');if(no)no.checked=prefs.notifyOrders!==false;if(of)of.checked=prefs.notifyOffers!==false;};
})();
