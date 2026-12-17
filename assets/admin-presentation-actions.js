/* admin-presentation-actions-v1 */
(function(){
"use strict";
var ACTIONS=[
 ["Tất cả",""],
 ["Bảo trì bật","maintenance_on"],
 ["Bảo trì tắt","maintenance_off"],
 ["Check ban acc","stock_check_ban"],
 ["Seller đăng acc","seller_listing_add"],
 ["Duyệt seller","seller_request_approve"],
 ["Yêu cầu seller","seller_request_create"],
 ["Đổi quyền","change_role"],
 ["Đặt số dư","balance_set"],
 ["Cộng / trừ tiền","balance_add"],
 ["Nạp tiền","deposit"],
 ["Đơn hàng","order"],
 ["Voucher","voucher"],
 ["Combo","combo"],
 ["Cài đặt","settings"],
 ["Hỗ trợ","support"],
 ["Thông báo","notification"]
];
var BALANCE_ACTIONS=[["Tất cả",""],["Nạp tiền","deposit"],["Mua acc","buy"],["Hoàn tiền","refund"],["Đặt số dư","balance_set"],["Cộng / trừ tiền","balance_add"],["Vòng quay","wheel"],["Giới thiệu","referral"]];
function el(id){return document.getElementById(id)}
function enhanceAction(inputId,loadId,actions,hint){
 var input=el(inputId);
 if(!input||input.dataset.apActions==="1")return;
 input.dataset.apActions="1";
 input.setAttribute("list",inputId+"Suggestions");
 input.placeholder="Chọn gợi ý hoặc nhập mã hành động…";
 var list=document.createElement("datalist");
 list.id=inputId+"Suggestions";
 actions.forEach(function(x){
  if(!x[1])return;
  var o=document.createElement("option");o.value=x[1];o.label=x[0];list.appendChild(o);
 });
 input.insertAdjacentElement("afterend",list);
 var chips=document.createElement("div");
 chips.className="ap-action-chips";
 chips.setAttribute("role","group");
 chips.setAttribute("aria-label","Gợi ý hành động thường dùng");
 actions.forEach(function(x){
  var b=document.createElement("button");
  b.type="button";b.className="ap-action-chip";b.textContent=x[0];
  b.dataset.value=x[1];b.title=x[1]||"Xóa lọc hành động";
  b.setAttribute("aria-pressed",x[1]===input.value?"true":"false");
  if(x[1]===input.value)b.classList.add("ap-active");
  b.onclick=function(){
   input.value=x[1];
   chips.querySelectorAll(".ap-action-chip").forEach(function(c){
    var on=c===b;c.classList.toggle("ap-active",on);c.setAttribute("aria-pressed",on?"true":"false");
   });
   input.dispatchEvent(new Event("input",{bubbles:true}));
   input.dispatchEvent(new Event("change",{bubbles:true}));
   var load=el(loadId);if(load)load.click();
  };
  chips.appendChild(b);
 });
 list.insertAdjacentElement("afterend",chips);
 var note=document.createElement("span");
 note.className="ap-action-hint";note.textContent=hint;
 chips.insertAdjacentElement("afterend",note);
 input.addEventListener("input",function(){
  chips.querySelectorAll(".ap-action-chip").forEach(function(c){
   var on=c.dataset.value===input.value;
   c.classList.toggle("ap-active",on);c.setAttribute("aria-pressed",on?"true":"false");
  });
 });
}
function enhanceNotify(){
 var all=el("afNotifyAll"),users=el("afNotifyUsers"),sec=el("sec-notify");
 if(!all||!sec||all.dataset.apNotify==="1")return;
 all.dataset.apNotify="1";
 var label=all.closest("label");
 if(label)label.classList.add("ap-check-row");
 var hint=document.createElement("p");
 hint.className="ap-notify-hint";
 hint.id="afNotifyAllHint";
 var _nt=el("afNotifyTitle");if(_nt&&_nt.parentNode===sec)sec.insertBefore(hint,_nt);else sec.appendChild(hint); /* admin-auth-bridge-fix-v1 */
 function sync(){
  if(users){
   users.disabled=all.checked;
   users.classList.toggle("ap-users-disabled",all.checked);
   users.setAttribute("aria-disabled",all.checked?"true":"false");
  }
  hint.textContent=all.checked
   ?"Đang gửi cho toàn bộ user — ô username được tắt."
   :"Chưa tick gửi tất cả: chỉ gửi tới username nhập ở trên.";
 }
 all.addEventListener("change",sync);sync();
}
function enhanceSupport(){
 var sec=el("sec-support"),load=el("afSupportLoad");
 if(!sec||sec.dataset.apSupport==="1")return;
 sec.dataset.apSupport="1";
 var h=sec.querySelector("h3");
 if(h&&load){
  var head=document.createElement("div");head.className="ap-head";
  var left=document.createElement("div");
  h.parentNode.insertBefore(head,h);left.appendChild(h);
  var sub=document.createElement("p");
  sub.className="ap-subtitle";
  sub.textContent="Ticket của user, trạng thái xử lí và phản hồi của admin.";
  left.appendChild(sub);head.appendChild(left);head.appendChild(load);
 }
 var out=el("afSupportOut");
 if(out&&!out.textContent.trim()){
  var empty=document.createElement("div");
  empty.className="ap-empty";empty.textContent="Bấm “Tải ticket” để xem yêu cầu hỗ trợ.";
  out.appendChild(empty);
 }
}
function enhanceOrders(){
 var sec=el("sec-orders");
 if(sec)sec.classList.add("ap-orders-wide");
 var wrap=el("ohWrap");
 if(wrap&&sec&&wrap.parentElement!==sec)sec.appendChild(wrap);
}
function enhance(){
 enhanceAction("audAction","audLoadBtn",ACTIONS,"Bấm chip để lọc ngay; vẫn nhập tay được mã/đường dẫn hành động khác.");
 enhanceAction("balHistAction","balHistLoadBtn",BALANCE_ACTIONS,"Gợi ý biến động số dư thường gặp.");
 enhanceNotify();enhanceSupport();enhanceOrders();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",enhance);else enhance();
var scheduled=false;
new MutationObserver(function(){
 if(scheduled)return;scheduled=true;
 setTimeout(function(){scheduled=false;if(!document.hidden)enhance()},700);/*admin-perf-throttle-v1*/
}).observe(document.documentElement,{childList:true,subtree:true});
})();
