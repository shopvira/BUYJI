/* BUYJI seller panel enhancements */
(function(){
  window.svRefreshSellerPanel=async function(){
    if(typeof window.renderSeller==="function") await window.renderSeller();
  };
})();