/* remove-redundant-ui-v1 */
(function(){
"use strict";
function norm(s){return (s||"").replace(/\s+/g," ").trim().toUpperCase()}
function hide(el){if(el&&!el.classList.contains("ad-redundant-hidden"))el.classList.add("ad-redundant-hidden")}
function visible(el){return el&&!el.classList.contains("ad-redundant-hidden")&&el.offsetParent!==null}
function key(el){
 var a=el.getAttribute("href")||el.getAttribute("data-nav")||el.getAttribute("data-af")||el.getAttribute("data-header-af")||el.getAttribute("data-catlink")||el.getAttribute("data-tab")||"";
 return norm(el.textContent)+"|"+a;
}
function dedupeWithin(root,selector){
 if(!root)return;var seen={};
 root.querySelectorAll(selector).forEach(function(el){
  if(el.closest("table,.product-card,.acc-card,.combo-card"))return;
  var k=key(el);if(!k||k==="|")return;
  if(seen[k])hide(el);else seen[k]=el;
 });
}
function clean(){
 /* Role badges: keep exactly one ADMIN/SELLER in each header/account chip. */
 document.querySelectorAll("header,.topbar,.header,.account-chip,.user-chip,#userChip").forEach(function(root){
  var seen={};
  root.querySelectorAll(".af-role-badge,.admin-badge,.role-badge,[data-role-badge]").forEach(function(el){var t=norm(el.textContent);if(t!=="ADMIN"&&t!=="SELLER")return;if(seen.role)el.remove();else seen.role=el;}); /* duplicate-admin-root-v1 */
 });
 /* Duplicate nav/menu entries only within the same navigation container. */
 document.querySelectorAll("nav,.nav,.sidebar,.admin-sidebar,.seller-sidebar,.account-dropdown,.af-menu,.nav-group,.bottom-nav").forEach(function(root){
  dedupeWithin(root,"a,button,[role='menuitem']");
 });
 /* Dead/removed account-menu item; voucher buying/admin remains untouched. */
 document.querySelectorAll("[data-af='voucher'],[data-header-af='voucher']").forEach(hide);
 document.querySelectorAll(".af-menu button,.account-dropdown button").forEach(function(el){
  if(norm(el.textContent)==="MÃ GIẢM GIÁ")hide(el);
 });
 /* Account placeholder: open profile instead of leaving an empty instruction panel. */
 var panel=document.getElementById("afPanel");
 if(panel&&norm(panel.textContent)==="CHỌN MỤC ĐỂ XEM."){
  var profile=document.querySelector("#afWrap [data-af='profile']");
  if(profile&&!panel.dataset.adDefaultProfile){panel.dataset.adDefaultProfile="1";profile.click()}
  else hide(panel);
 }
 /* If account menu already has logout, hide duplicate logout in profile card. */
 var menuLogout=document.querySelector(".af-menu [data-af='logout'],.account-dropdown [data-header-af='logout']");
 if(menuLogout){
  document.querySelectorAll("#view-account button,#view-account a").forEach(function(el){
   if(norm(el.textContent)==="ĐĂNG XUẤT")hide(el);
  });
 }
 /* Repeated labels/hints in cards and section heads; keep product title/price/actions. */
 document.querySelectorAll(".product-card,.acc-card,.combo-card,.shop-card,.seller-shop-card,section,.card,.panel").forEach(function(root){
  var seen={};
  root.querySelectorAll(":scope .badge,:scope .eyebrow,:scope small,:scope .hint,:scope .sub,:scope .shop-label,:scope .gian-hang-label").forEach(function(el){
   var t=norm(el.textContent);if(!t)return;
/* sold-badge-dedupe-fix-v1: badge trong bang la trang thai tung dong, khong dedupe/an. */
if(el.closest&&el.closest("table")){el.classList.remove("ad-redundant-hidden");return;}
   if(seen[t]||/^GIAN HÀNG\s*[·:-]/.test(t)||/^GIAN HÀNG:/.test(t))hide(el);
   seen[t]=el;
  });
 });
 /* Inside an opened shop, shop-name badge on every product repeats the shop header. */
 if(document.querySelector(".seller-shop-head,.shop-head,[data-current-shop]")){
  document.querySelectorAll(".product-card .badge-shop,.acc-card .badge-shop,.combo-card .badge-shop").forEach(hide);
 }
 /* Duplicate floating controls from layered patches: keep first bell/chat. */
 [[".af-bell","#afBell"],[".chat-fab",".store-chat-button","#smButton"]].forEach(function(selectors){
  var found=[];
  selectors.forEach(function(s){document.querySelectorAll(s).forEach(function(el){if(found.indexOf(el)<0)found.push(el)})});
  found.slice(1).forEach(hide);
 });
 /* Empty hint/panel shells with no controls or meaningful text. */
 document.querySelectorAll(".hint,.empty-hint,.panel-empty").forEach(function(el){
  if(!norm(el.textContent)&&!el.querySelector("button,a,input,select,textarea"))hide(el);
 });
}
var scheduled=false;
function queue(){if(scheduled)return;scheduled=true;requestAnimationFrame(function(){scheduled=false;clean()})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",queue);else queue();
(function(){var t=0;new MutationObserver(function(){if(document.hidden||t)return;t=setTimeout(function(){t=0;if(!document.hidden)(queue)()},700)}).observe(document.documentElement,{childList:true,subtree:true})})()/*admin-perf-throttle-v1*/;
})();
