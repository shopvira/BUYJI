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
  const oldShowTab=window.showTab;
  if(typeof oldShowTab==="function")window.showTab=function(tab){oldShowTab(tab);if(tab==="wishlist")window.svRenderWishlist();if(tab==="account")window.svRenderCustomerAccount();};
  if(window.auth?.onAuthStateChanged)window.auth.onAuthStateChanged(user=>{if(user&&document.getElementById("account")&&!document.getElementById("account").classList.contains("hide"))window.svRenderCustomerAccount();});
})();