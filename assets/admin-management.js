"use strict";
/* admin-management-deposits-v1: deposits/orders/balance/audit. Uses admin.js helpers. */
(function(){
var state={dep:1,ord:1,bal:1,aud:1};
function v(id){var n=el(id);return n?n.value.trim():"";}
function qs(o){var p=[];Object.keys(o).forEach(function(k){if(o[k]!==""&&o[k]!=null)p.push(encodeURIComponent(k)+"="+encodeURIComponent(o[k]));});return p.length?"?"+p.join("&"):"";}
function when(ts){if(!ts)return"—";if(typeof ts==="number")return new Date(ts*1000).toLocaleString("vi-VN");return fmtTime(ts);}
function money(n){return n==null?"—":fmt(n)+"đ";}
function pager(host,key,data,load){
 var w=ce("div","mgmt-actions");
 var prev=ce("button","btn btn-secondary btn-sm","← Trước");prev.type="button";prev.disabled=data.page<=1;
 var next=ce("button","btn btn-secondary btn-sm","Tiếp →");next.type="button";next.disabled=data.page>=data.pages;
 prev.onclick=function(){state[key]--;load();};next.onclick=function(){state[key]++;load();};
 w.appendChild(prev);w.appendChild(ce("span","note","Trang "+data.page+"/"+data.pages+" · "+fmt(data.total)+" dòng"));w.appendChild(next);host.appendChild(w);
}
function depBadge(s){return badge({credited:"Đã cộng",pending:"Đang chờ",expired:"Hết hạn",failed:"Thất bại"}[s]||s,
 s==="credited"?"success":s==="pending"?"warning":s==="expired"?"gray":"danger");}
async function loadDeposits(){
 if(!T)return;var o=el("depOut");skel("depOut",3);
 try{
  var d=await api("/api/admin/deposits"+qs({q:v("depQ"),status:v("depStatus"),target:v("depTarget"),
   from:v("depFrom"),to:v("depTo"),min_amount:v("depMin"),max_amount:v("depMax"),page:state.dep,page_size:25}),{noCache:true});
  clr(o);var sum=ce("div","mgmt-summary");
  Object.keys(d.totals||{}).forEach(function(k){var t=d.totals[k];sum.appendChild(badge(k+": "+fmt(t.count)+" · "+money(t.amount),k==="credited"?"success":"gray"));});
  o.appendChild(sum);
  if(!d.items.length){o.appendChild(emptyBox("Không có giao dịch nạp khớp bộ lọc."));return;}
  o.appendChild(tbl([{t:"Mã"},{t:"User"},{t:"Số tiền"},{t:"Trạng thái"},{t:"Ví"},{t:"Tạo"},{t:"Hết hạn/cộng"},{t:""}],
   d.items.map(function(x){
    var b=ce("button","btn btn-secondary btn-sm","Chi tiết");b.type="button";b.onclick=function(){depDetail(x.code);};
    return [{e:codeCell(x.code),c:"code"},{t:x.username+" (#"+x.user_id+")"},{t:money(x.amount),c:"mono"},
     {e:depBadge(x.status)},{t:x.target==="bot"?"Bot":"Web"},{t:when(x.created_at),c:"mono"},
     {t:when(x.credited_at||x.expires_at),c:"mono"},{e:b,c:"act"}];
   })));
  pager(o,"dep",d,loadDeposits);
 }catch(e){clr(o);o.appendChild(ce("p","err","Không tải giao dịch nạp: "+e.message));}
}
async function depDetail(code){
 var o=el("depDetail");clr(o);o.appendChild(ce("p","note","Đang tải "+code+"…"));
 try{
  var d=await api("/api/admin/deposits/"+encodeURIComponent(code),{noCache:true}),x=d.deposit;
  clr(o);o.appendChild(tbl(null,kv([
   ["Mã giao dịch",x.code,"code"],["User",x.username+" (#"+x.user_id+")"],["Số tiền",money(x.amount),"mono"],
   ["Trạng thái",x.status],["Ví đích",x.target],["Tạo",when(x.created_at),"mono"],
   ["Hết hạn",when(x.expires_at),"mono"],["Cộng lúc",when(x.credited_at),"mono"],
   ["Số tiền đã cộng",money(x.credited_amount),"mono"],["Mã đối soát",x.txn_id||"—","mono"],
   ["Telegram bot",x.bot_telegram_id||"—"],["Bot đã nhận",when(x.bot_claimed_at),"mono"]])));
  if(d.transactions&&d.transactions.length){
   o.appendChild(ce("h4","","Webhook/đối soát liên quan"));
   o.appendChild(tbl([{t:"Mã ngân hàng"},{t:"Số tiền"},{t:"Kết quả"},{t:"Thời gian"}],
    d.transactions.map(function(t){return[{t:t.txn_id,c:"mono"},{t:money(t.amount),c:"mono"},{t:t.result},{t:when(t.created_at),c:"mono"}];})));
  }
  if(x.target==="web"&&(x.status==="pending"||x.status==="expired")){
   var w=ce("div","mgmt-actions"),reason=ce("input","input");reason.placeholder="Lý do đã kiểm tra ngân hàng";
   var confirm=ce("input","input mono");confirm.placeholder="Nhập lại "+x.code;
   var b=ce("button","btn btn-primary","Cộng tay 1 lần");b.type="button";
   b.onclick=async function(){
    if(!window.confirm("Chỉ cộng khi tiền thật đã vào tài khoản. Cộng "+money(x.amount)+" cho "+x.username+"?"))return;
    lock(b,true);
    try{var r=await api("/api/admin/deposits/"+encodeURIComponent(x.code)+"/manual-credit",
      {method:"POST",body:{confirm_code:confirm.value.trim(),reason:reason.value.trim()}});
     toast("Đã cộng "+money(r.credited_amount)+", số dư "+money(r.balance)+".",true);loadDeposits();depDetail(x.code);
    }catch(e){toast(e.message,false);}finally{lock(b,false);}
   };
   w.appendChild(reason);w.appendChild(confirm);w.appendChild(b);o.appendChild(w);
   o.appendChild(ce("p","note","Không dùng cho giao dịch mô phỏng/chưa nhận tiền. Hệ thống khóa chống cộng trùng và ghi nhật ký."));
  }
 }catch(e){clr(o);o.appendChild(ce("p","err",e.message));}
}
async function loadOrders(){
 if(!T)return;var o=el("ordOut");if(!o.querySelector("table"))skel("ordOut",3);
 try{
  var d=await api("/api/admin/orders"+qs({q:v("ordQ"),status:v("ordStatus"),check_status:v("ordCheck"),
   type:v("ordType"),from:v("ordFrom"),to:v("ordTo"),min_amount:v("ordMin"),max_amount:v("ordMax"),
   page:state.ord,page_size:25}),{noCache:true});
  clr(o);o.appendChild(ce("p","ao-summary","Tổng "+fmt(d.totals.count)+" đơn · "+money(d.totals.amount)+" · hoàn tiền "+fmt(d.totals.refunded)));
  if(!d.items.length){o.appendChild(emptyBox("Không có đơn khớp bộ lọc. Thử xoá bộ lọc rồi tải lại."));
   var cf=ce("button","btn btn-secondary","Xoá bộ lọc");cf.type="button";
   cf.onclick=function(){["ordQ","ordStatus","ordCheck","ordType","ordFrom","ordTo","ordMin","ordMax"].forEach(function(i){var n=el(i);if(n)n.value="";});state.ord=1;loadOrders();};
   o.appendChild(cf);return;}
  o.appendChild(tbl([{t:"Đơn"},{t:"Mã acc"},{t:"Người mua"},{t:"Số tiền"},{t:"Trạng thái"},{t:"Check"},{t:"Hoàn"},{t:"Thời gian"},{t:""}],
   d.items.map(function(x){
    var b=ce("button","btn btn-secondary btn-sm","Chi tiết");b.type="button";
    b.setAttribute("aria-label","Xem chi tiết đơn #"+x.id+" "+(x.code||""));b.onclick=function(){orderDetail(x.id);};
    var st={delivered:["Đã giao","success"],refunded:["Hoàn tiền","danger"],cancelled:["Đã hủy","gray"],pending:["Đang chờ","warning"]}[x.status]||[x.status||"—","gray"];
    return [{t:"#"+x.id,c:"mono"},{e:codeCell(x.code),c:"code"},{t:(x.buyer||"—")+" (#"+x.user_id+")"},
     {t:money(x.amount),c:"mono"},{e:badge(st[0]+(x.combo_name?" · "+x.combo_name:""),st[1])},
     {e:checkBadge(x.check_status,x)},{t:money(x.refund_amount),c:"mono"},{t:when(x.created_at),c:"mono"},{e:b,c:"act"}];
   })));
  pager(o,"ord",d,loadOrders);
 }catch(e){if(o.querySelector("table")){toast("Lỗi làm mới đơn, giữ dữ liệu cũ: "+e.message,false);return;}clr(o);o.appendChild(ce("p","err","Không tải đơn: "+e.message));}
}
async function orderDetail(id){
 var o=el("ordDetail");clr(o);o.appendChild(ce("p","note","Đang tải đơn #"+id+"…"));
 try{
  var d=await api("/api/admin/orders/"+id,{noCache:true}),x=d.order;clr(o);
  o.appendChild(tbl(null,kv([
   ["Đơn","#"+x.id,"mono"],["Mã acc",x.code,"code"],["Người mua",(x.buyer||"—")+" (#"+x.user_id+")"],
   ["Số tiền",money(x.amount),"mono"],["Trạng thái",x.status],["Combo",x.combo_name||"—"],
   ["Nhóm combo",x.combo_group||"—","mono"],["Check",x.check_status||"—"],
   ["Lỗi check",x.check_error_code||"—"],["Bỏ check",when(x.check_waived_at),"mono"],
   ["Đã xem thông tin acc",when(x.credentials_revealed_at),"mono"],["Tạo",when(x.created_at),"mono"]])));
  if(d.combo_items&&d.combo_items.length>1){
   o.appendChild(ce("h4","","Các acc trong combo"));
   o.appendChild(tbl([{t:"Đơn"},{t:"Mã"},{t:"Giá"},{t:"Trạng thái"},{t:"Check"}],
    d.combo_items.map(function(i){return[{t:"#"+i.id,c:"mono"},{t:i.code,c:"code"},{t:money(i.amount),c:"mono"},{t:i.status},{t:i.check_status||"—"}];})));
  }
  if(d.check_logs&&d.check_logs.length){
   o.appendChild(ce("h4","","Lịch sử check/hoàn tiền"));
   o.appendChild(tbl([{t:"Nguồn"},{t:"Kết quả"},{t:"Hoàn"},{t:"Thời gian"}],
    d.check_logs.map(function(i){return[{t:i.source},{t:i.result},{t:money(i.refund_amount),c:"mono"},{t:when(i.created_at),c:"mono"}];})));
  }
 }catch(e){clr(o);o.appendChild(ce("p","err",e.message));}
}
async function loadBalance(){
 if(!T)return;var o=el("balHistOut");skel("balHistOut",3);
 try{
  var d=await api("/api/admin/balance-history"+qs({q:v("balHistQ"),action:v("balHistAction"),
   from:v("balHistFrom"),to:v("balHistTo"),page:state.bal,page_size:25}),{noCache:true});
  clr(o);
  if(!d.items.length){o.appendChild(emptyBox("Không có biến động số dư khớp bộ lọc."));return;}
  o.appendChild(tbl([{t:"Thời gian"},{t:"User"},{t:"Hành động"},{t:"Nguồn"},{t:"Số tiền"},{t:"Trước → sau"},{t:"Ghi chú"}],
   d.items.map(function(x){return[{t:when(x.created_at),c:"mono"},{t:x.username},{t:x.action},{t:x.source},
    {t:money(x.amount),c:"mono"},{t:money(x.old_balance)+" → "+money(x.new_balance),c:"mono"},{t:x.note||"—"}];})));
  pager(o,"bal",d,loadBalance);
 }catch(e){clr(o);o.appendChild(ce("p","err",e.message));}
}
async function loadAudit(){
 if(!T)return;var o=el("audOut");skel("audOut",3);
 try{
  var d=await api("/api/admin/audit-log"+qs({q:v("audQ"),admin:v("audAdmin"),action:v("audAction"),
   result:v("audResult"),from:v("audFrom"),to:v("audTo"),page:state.aud,page_size:25}),{noCache:true});
  clr(o);
  if(!d.items.length){o.appendChild(emptyBox("Chưa có nhật ký hành vi admin khớp bộ lọc."));return;}
  o.appendChild(tbl([{t:"Thời gian"},{t:"Admin"},{t:"Hành động"},{t:"Đối tượng"},{t:"Kết quả"},{t:"IP"},{t:"Chi tiết"}],
   d.items.map(function(x){return[{t:when(x.created_at),c:"mono"},{t:x.admin_username},
    {t:x.action},{t:x.target||x.target_username||"—"},
    {e:badge(x.result||"—",x.result==="success"?"success":x.result==="failed"?"danger":"gray")},
    {t:x.ip||"—",c:"mono"},{t:x.detail||"—"}];})));
  pager(o,"aud",d,loadAudit);
 }catch(e){clr(o);o.appendChild(ce("p","err",e.message));}
}
function bind(btn,key,load){var b=el(btn);if(b)b.addEventListener("click",function(){state[key]=1;load();});}
bind("depLoadBtn","dep",loadDeposits);bind("ordLoadBtn","ord",loadOrders);
bind("balHistLoadBtn","bal",loadBalance);bind("audLoadBtn","aud",loadAudit);
window.loadAdminManagement=function(){loadDeposits();loadOrders();loadBalance();loadAudit();};
})();
/* Biến: state=trang hiện tại từng bảng; v=giá trị input; qs=query string;
   when/money=định dạng thời gian/tiền; pager=phân trang; depBadge=trạng thái nạp. */
