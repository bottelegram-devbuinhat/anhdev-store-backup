/* ui-ux-upgrade-v1 */
(function(){
"use strict";
/* Reduce chat/notification polling pressure without changing endpoints/logic:
   intervals below 3s become 3s; hidden tabs skip non-critical timer callbacks. */
var nativeSetInterval=window.setInterval.bind(window);
window.setInterval=function(fn,delay){
 var args=[].slice.call(arguments,2),d=Number(delay)||0;
 if(d>0&&d<3000)d=3000;
 return nativeSetInterval(function(){if(document.hidden&&d>=10000)return;return fn.apply(null,args)},d);
};
function ready(fn){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",fn):fn()}
ready(function(){
 var token=localStorage.getItem("anhdev_token")||sessionStorage.getItem("anhdev_token")||localStorage.getItem("token")||sessionStorage.getItem("token");
 if(token)document.body.classList.add("ad-authenticated");
 document.querySelectorAll("button:not([aria-label])").forEach(function(b){
  var t=(b.textContent||"").trim();if(!t&&b.title)b.setAttribute("aria-label",b.title);
 });
 /* Only one floating panel open; Escape closes panels/menus. */
 document.addEventListener("click",function(e){
  var opener=e.target.closest&&e.target.closest(".af-bell,.chat-fab,.store-chat-button,[data-account-menu]");
  if(opener){document.querySelectorAll(".af-notis.open,.store-chat-panel.open,.account-dropdown.open").forEach(function(p){
   if(!opener.classList.contains("af-bell")&&p.classList.contains("af-notis"))p.classList.remove("open");
   if(!opener.classList.contains("chat-fab")&&!opener.classList.contains("store-chat-button")&&p.classList.contains("store-chat-panel"))p.classList.remove("open");
  });}
 },true);
 document.addEventListener("keydown",function(e){
  if(e.key!=="Escape")return;
  document.querySelectorAll(".af-notis.open,.store-chat-panel.open,.account-dropdown.open").forEach(function(p){p.classList.remove("open")});
 });
 /* Hide repeated shop labels inside product cards, keep title/game/type/price. */
 var scheduled=false;
 function dedupe(){
  scheduled=false;
  document.querySelectorAll(".product-card,.acc-card,.combo-card").forEach(function(card){
   var seen={};
   card.querySelectorAll("small,.eyebrow,.shop-label,.gian-hang-label").forEach(function(el){
    var t=(el.textContent||"").trim().toUpperCase().replace(/\s+/g," ");
    if(!t)return;
    if(seen[t]||/^GIAN HÀNG\s*[·:-]/.test(t)||/^GIAN HÀNG:/.test(t))el.classList.add("ad-hide-duplicate");
    seen[t]=1;
   });
  });
 }
 function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(dedupe)}}
 queue();(function(){var t=0;new MutationObserver(function(){if(document.hidden||t)return;t=setTimeout(function(){t=0;if(!document.hidden)(queue)()},700)}).observe(document.documentElement,{childList:true,subtree:true})})()/*admin-perf-throttle-v1*/;
});
})();
