/* wheel-purchase-spins-v2: admin config fields + user wording. Code/admin grant unchanged. */
(function(){"use strict";
var API=(window.ANHDEV_BACKEND_URL||"https://api-shoplq.duckdns.org").replace(/\/$/,"");
function token(){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){return""}}
function api(p,o){o=o||{};var h={"Content-Type":"application/json"};if(token())h.Authorization="Bearer "+token();
 return fetch(API+p,{method:o.method||"GET",headers:h,credentials:"include",body:o.body?JSON.stringify(o.body):undefined}).then(function(r){
  return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.message||d.error||("HTTP "+r.status));return d})})}
var USER_TEXT="Mua hàng từ 3.000đ được cộng lượt quay (mua lẻ +1, combo +1/acc tối đa 5/đơn). Ngoài ra lượt quay còn nhận bằng mã hoặc admin cộng.";
function fixText(root){
 (root||document).querySelectorAll("p,div,span,small").forEach(function(el){
  if(el.children.length===0&&/Lượt quay chỉ nhận bằng mã hoặc admin cộng/.test(el.textContent)&&el.textContent.indexOf("Mua hàng")<0){
   el.textContent=USER_TEXT;}});}
function num(id,d){var e=document.getElementById(id);var v=e?Number(e.value):NaN;return isNaN(v)?d:v}
function mountAdmin(){
 var sec=document.getElementById("sec-wheel");
 if(!sec||document.getElementById("wpBox"))return;
 var save=document.getElementById("afSaveWheel");if(!save)return;
 var box=document.createElement("div");box.id="wpBox";
 box.innerHTML='<h4>Lượt quay khi mua hàng</h4>'
  +'<label><input type="checkbox" id="wpEnabled"> Cộng lượt khi mua hàng</label>'
  +'<label>Mua lẻ cộng (lượt)<input type="number" id="wpSingle" min="0" max="20" value="1"></label>'
  +'<label>Combo cộng mỗi acc (lượt)<input type="number" id="wpComboPer" min="0" max="20" value="1"></label>'
  +'<label>Combo tối đa mỗi đơn (lượt)<input type="number" id="wpComboMax" min="0" max="50" value="5"></label>'
  +'<label>Đơn tối thiểu để cộng (đ)<input type="number" id="wpMin" min="0" value="3000"></label>'
  +'<p>Đơn dưới mức tối thiểu không cộng. Hoàn tiền sẽ thu hồi lượt chưa dùng của đơn đó.</p>';
 save.parentNode.insertBefore(box,save);
 api("/api/admin/wheel/config").then(function(d){var c=d.config||{};
  document.getElementById("wpEnabled").checked=c.purchase_enabled!==false;
  document.getElementById("wpSingle").value=(c.single_spins!=null?c.single_spins:1);
  document.getElementById("wpComboPer").value=(c.combo_spins_per_acc!=null?c.combo_spins_per_acc:1);
  document.getElementById("wpComboMax").value=(c.combo_max_spins!=null?c.combo_max_spins:5);
  document.getElementById("wpMin").value=(c.purchase_min_amount!=null?c.purchase_min_amount:3000);
 }).catch(function(){});
 /* Take over save so purchase fields are sent with the rest of wheel config. */
 save.addEventListener("click",function(ev){
  ev.preventDefault();ev.stopImmediatePropagation();
  var msg=document.getElementById("afWheelMsg");
  function v(id){var e=document.getElementById(id);return e?e.value:""}
  var prizes;
  try{prizes=JSON.parse(v("afPrizes"))}catch(e){if(msg)msg.textContent="Giải vòng quay không hợp lệ.";return}
  api("/api/admin/wheel/config",{method:"POST",body:{
   enabled:document.getElementById("afWheelEnabled").checked,
   free_per_day:0,
   single_spins:num("wpSingle",1),combo_spins_per_acc:num("wpComboPer",1),
   combo_max_spins:num("wpComboMax",5),purchase_min_amount:num("wpMin",3000),
   purchase_enabled:document.getElementById("wpEnabled").checked,
   spins_per_order:num("wpSingle",1),spin_order_min_amount:num("wpMin",3000),
   daily_spin_limit:num("afDaily",20),prizes:prizes
  }}).then(function(){if(msg)msg.textContent="Đã lưu."})
    .catch(function(e){if(msg)msg.textContent=e.message});
 },true);
}
function tick(){fixText(document);mountAdmin()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",tick);else tick();
var _t=0;new MutationObserver(function(){if(document.hidden||_t)return;_t=setTimeout(function(){_t=0;if(!document.hidden)tick()},700)}).observe(document.documentElement,{childList:true,subtree:true});/*admin-perf-throttle-v1*/
})();
