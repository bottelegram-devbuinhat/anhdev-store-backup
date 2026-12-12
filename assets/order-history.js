(function(){"use strict";
var API=(window.ANHDEV_BACKEND_URL||"https://api-shoplq.duckdns.org").replace(/\/$/,""),
    admin=/admin\.html/.test(location.pathname),page=1,pageSize=10;
function token(){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){return""}}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function money(n){return Number(n||0).toLocaleString("vi-VN")+"đ"}
function api(p,o){o=o||{};var h={};if(token())h.Authorization="Bearer "+token();if(o.body)h["Content-Type"]="application/json";
 return fetch(API+p,{method:o.method||"GET",headers:h,credentials:"include",cache:"no-store",body:o.body?JSON.stringify(o.body):undefined}).then(function(r){
  if(o.blob){if(!r.ok)throw new Error("HTTP "+r.status);return r.blob()}
  return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.message||d.error||("HTTP "+r.status));return d})})}
function base(){return admin?"/api/admin/order-history":"/api/order-history"}
function copyText(t,btn){
 function done(){var old=btn.textContent;btn.textContent="Đã chép";setTimeout(function(){btn.textContent=old},1200)}
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done).catch(function(){fallback()})}else fallback();
 function fallback(){var ta=document.createElement("textarea");ta.value=t;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();
  try{document.execCommand("copy");done()}catch(e){alert("Không sao chép được, hãy chép thủ công.")}ta.remove()}}
function render(box){
 box.innerHTML=
  '<div class="oh-head"><h3>'+(admin?"Đơn đã mua":"Lịch sử đơn hàng")+'</h3></div>'+
  '<div class="oh-controls"><label class="oh-show">Hiển thị '+
  '<select id="ohSize" aria-label="Số dòng hiển thị">'+
  [10,20,50,100].map(function(n){return '<option value="'+n+'"'+(n===pageSize?" selected":"")+'>'+n+'</option>'}).join("")+
  '</select> dòng</label>'+
  '<label class="oh-search">Tìm kiếm: <input id="ohQ" type="search" placeholder="Mã giao dịch / sản phẩm"></label></div>'+
  '<div id="ohBody">Đang tải…</div>'+
  '<div class="oh-pager"><button id="ohPrev">Trước</button><span id="ohPage"></span><button id="ohNext">Sau</button></div>'+
  '<div id="ohModal" hidden></div>';
 var timer=null;
 function load(){
  var q=box.querySelector("#ohQ").value.trim();
  api(base()+"?page="+page+"&page_size="+pageSize+(q?"&q="+encodeURIComponent(q):"")).then(function(d){
   var rows=d.items.map(function(x,i){
    return '<tr><td data-l="#">'+((d.page-1)*d.page_size+i+1)+'</td>'+
     '<td data-l="Mã giao dịch"><span class="oh-code">'+esc(x.transaction_code)+'</span>'+
     (admin?'<div class="oh-muted">'+esc(x.buyer)+'</div>':"")+'</td>'+
     '<td data-l="Sản phẩm">'+esc(x.product)+'<div class="oh-muted">'+esc(x.status)+'</div></td>'+
     '<td data-l="Số lượng">'+x.quantity+'</td>'+
     '<td data-l="Thanh toán"><b>'+money(x.amount)+'</b></td>'+
     '<td data-l="Thời gian">'+esc(x.created_at)+'</td>'+
     '<td data-l="Thao tác"><div class="oh-actions">'+
     '<button class="oh-view" data-view="'+x.id+'">Xem</button>'+
     '<button class="oh-down" data-down="'+x.id+'">Tải</button>'+
     '<button class="oh-del" data-del="'+x.id+'">Xoá</button>'+
     '</div></td></tr>'}).join("");
   box.querySelector("#ohBody").innerHTML=
    '<table class="oh-table"><thead><tr><th>#</th><th>Mã giao dịch</th><th>Sản phẩm</th><th>Số lượng</th><th>Thanh toán</th><th>Thời gian</th><th>Thao tác</th></tr></thead><tbody>'+
    (rows||'<tr><td colspan="7">Chưa có đơn hàng</td></tr>')+"</tbody></table>";
   box.querySelector("#ohPage").textContent="Trang "+d.page+"/"+d.pages+" · "+d.total+" đơn";
   box.querySelector("#ohPrev").disabled=d.page<=1;
   box.querySelector("#ohNext").disabled=d.page>=d.pages;
  }).catch(function(e){box.querySelector("#ohBody").textContent=e.message});
 }
 function showDetail(d){
  var x=d.order,m=box.querySelector("#ohModal");
  var rows=(d.resources||[]).map(function(r,i){
   var cell=r.locked||!r.resource
     ? '<span class="oh-muted">'+esc(r.note||"Chưa mở được thông tin tài nguyên")+'</span>'
     : '<code class="oh-resource"></code>';
   var act=r.locked||!r.resource?""
     : '<button class="oh-copy" data-copy="'+i+'">Sao Chép</button>';
   return '<tr><td data-l="#">'+i+'</td><td data-l="Thông tin tài nguyên">'+cell+
     '<div class="oh-muted">'+esc(r.code)+'</div></td>'+
     '<td data-l="Thao tác">'+act+'</td></tr>'}).join("");
  m.hidden=false;
  m.innerHTML='<div class="oh-dialog" role="dialog" aria-modal="true">'+
   '<button class="oh-close" aria-label="Đóng">×</button>'+
   '<h3>Chi tiết đơn '+esc(x.transaction_code)+'</h3>'+
   '<p class="oh-muted">'+esc(x.product)+' · '+x.quantity+' acc · '+money(x.amount)+' · '+esc(x.created_at)+'</p>'+
   '<table class="oh-table oh-detail"><thead><tr><th>#</th><th>Thông tin tài nguyên</th><th>Thao tác</th></tr></thead><tbody>'+
   (rows||'<tr><td colspan="3">Chưa có tài nguyên</td></tr>')+"</tbody></table></div>";
  /* Resource text via textContent only (never innerHTML). */
  var codes=m.querySelectorAll(".oh-resource");
  (d.resources||[]).filter(function(r){return !r.locked&&r.resource})
    .forEach(function(r,i){if(codes[i])codes[i].textContent=r.resource});
  m.querySelector(".oh-close").onclick=function(){m.hidden=true;m.innerHTML=""};
  m.onclick=function(ev){
   if(ev.target===m){m.hidden=true;m.innerHTML="";return}
   var b=ev.target.closest("[data-copy]");if(!b)return;
   var r=(d.resources||[])[Number(b.dataset.copy)];
   if(r&&r.resource)copyText(r.resource,b);};
 }
 box.querySelector("#ohSize").onchange=function(e){pageSize=Number(e.target.value)||10;page=1;load()};
 box.querySelector("#ohQ").addEventListener("input",function(){
  clearTimeout(timer);timer=setTimeout(function(){page=1;load()},300)});
 box.querySelector("#ohQ").addEventListener("keydown",function(e){
  if(e.key==="Enter"){clearTimeout(timer);page=1;load()}});
 box.querySelector("#ohPrev").onclick=function(){if(page>1){page--;load()}};
 box.querySelector("#ohNext").onclick=function(){page++;load()};
 box.onclick=function(ev){
  var b=ev.target.closest("button");if(!b)return;
  if(b.dataset.view)api(base()+"/"+b.dataset.view).then(showDetail)
    .catch(function(e){alert(e.message)});
  if(b.dataset.down)api(base()+"/"+b.dataset.down+"/receipt",{blob:true})
    .then(function(blob){var a=document.createElement("a");
     a.href=URL.createObjectURL(blob);
     a.download="anhdev-order-"+b.dataset.down+".txt";a.click();
     setTimeout(function(){URL.revokeObjectURL(a.href)},1000)})
    .catch(function(e){alert(e.message)});
  if(b.dataset.del&&confirm(admin
      ?"Ẩn mềm đơn khỏi lịch sử admin? Dữ liệu tài chính vẫn giữ."
      :"Ẩn đơn khỏi lịch sử của bạn? Đơn vẫn được hệ thống giữ."))
   api(base()+"/"+b.dataset.del+(admin?"/delete":"/hide"),
       {method:"POST",body:{}}).then(load)
     .catch(function(e){alert(e.message)});};
 load();
}
function mount(){
 if(document.getElementById("ohWrap")||!token())return;
 var heads=[].slice.call(document.querySelectorAll("h1,h2,h3")),target=null;
 for(var i=0;i<heads.length;i++){var t=heads[i].textContent||"";
  if(admin?/đơn đã mua|đơn hàng đã bán|lịch sử mua/i.test(t)
          :/đơn hàng của tôi|lịch sử mua|đơn hàng/i.test(t)){target=heads[i];break}}
 var wrap=document.createElement("section");wrap.id="ohWrap";wrap.className="oh-wrap";
 if(target&&target.parentElement){
  var sec=target.closest("section,main,div")||target.parentElement;
  sec.appendChild(wrap);
  [].slice.call(sec.children).forEach(function(el){
   if(el!==wrap&&el!==target&&!el.contains(target)
      &&/order|đơn/i.test((el.id||"")+" "+(el.className||"")))
    el.style.display="none"});
 }else{(document.querySelector("main")||document.body).appendChild(wrap)}
 render(wrap);
}
new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener("DOMContentLoaded",mount);mount();
})();
