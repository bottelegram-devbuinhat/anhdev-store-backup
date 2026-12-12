/* account-layout-approved-v1: profile -> wallet/profile/referral cards; handlers untouched */
(function(){
"use strict";
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function money(n){return Number(n||0).toLocaleString("vi-VN")+"đ"}
function token(){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){return""}}
function rename(){
 document.querySelectorAll('.aap-body .af-menu button[data-af="profile"] span:last-child').forEach(function(s){
  if(s.textContent.trim()==="Trang cá nhân")s.textContent="Thông tin cá nhân";});
}
function referralNode(panel){
 var body=document.querySelector(".aap-body");if(!body)return null;
 var nodes=body.querySelectorAll("section,div");
 for(var i=0;i<nodes.length;i++){var n=nodes[i];
  if(panel.contains(n)||n.classList.contains("af-menu")||n.closest(".af-menu"))continue;
  var t=(n.textContent||"").toLowerCase();
  if(t.indexOf("hoa hồng")>-1&&t.length<1200&&!n.querySelector(".af-menu"))return n;}
 return null;
}
function totals(card){
 var t=token();if(!t)return;
 fetch("/api/account-features/transactions?page_size=50",{headers:{Authorization:"Bearer "+t}})
 .then(function(r){return r.ok?r.json():null}).then(function(d){
  if(!d||!Array.isArray(d.items))return;
  var nap=0,dung=0;
  d.items.forEach(function(x){var a=Number(x.amount||0);if(a>0)nap+=a;else dung+=-a});
  var g=card.querySelector(".aal-wallet-grid");
  if(g)g.innerHTML="<div>Tổng tiền nạp / cộng<b>"+money(nap)+"</b></div><div>Số dư đã sử dụng<b>"+money(dung)+"</b></div>";
 }).catch(function(){});
}
function enhance(){
 rename();
 var panel=document.getElementById("afPanel");if(!panel)return;
 var table=panel.querySelector("table.af-table");
 if(!table){delete panel.dataset.aalDone;return}
 if(panel.dataset.aalDone)return;
 var rows={};var order=[];
 table.querySelectorAll("tbody tr").forEach(function(tr){
  var td=tr.querySelectorAll("td");if(td.length<2)return;
  var k=td[0].textContent.trim();rows[k]=td[1].textContent.trim();order.push(k);});
 if(!rows["Tên đăng nhập"])return; /* only profile table */
 panel.dataset.aalDone="1";
 var balance=rows["Số dư"]||"0đ";
 var profileRows=order.filter(function(k){return k!=="Số dư"}).map(function(k){
  return "<tr><td>"+esc(k)+"</td><td>"+esc(rows[k])+"</td></tr>"}).join("");
 var html='<section class="aal-card"><h4>Ví của tôi</h4>'
  +'<div class="aal-wallet-now">Số dư hiện tại<b>'+esc(balance)+'</b></div>'
  +'<div class="aal-wallet-grid"><div>Tổng tiền nạp / cộng<b>…</b></div><div>Số dư đã sử dụng<b>…</b></div></div>'
  +'<p class="aal-note">Tổng nạp/đã dùng tính từ 50 giao dịch gần nhất.</p></section>'
  +'<section class="aal-card"><h4>Hồ sơ của bạn</h4><table class="aal-rows"><tbody>'+profileRows+"</tbody></table></section>";
 var ref=window.__aalRef||referralNode(panel);
 if(ref)window.__aalRef=ref;
 panel.innerHTML=html;
 totals(panel.querySelector(".aal-card"));
 if(ref){var card=document.createElement("section");card.className="aal-card";
  card.innerHTML="<h4>Hoa hồng &amp; giới thiệu</h4>";card.appendChild(ref);panel.appendChild(card);}
}
var timer=null;
function schedule(){clearTimeout(timer);timer=setTimeout(enhance,120)}
new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener("DOMContentLoaded",schedule);schedule();
})();
