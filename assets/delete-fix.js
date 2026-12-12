/* delete-functions-fix-v1: DELETE bị proxy/host chặn -> POST .../delete; confirm thiếu; seller xoá acc của mình */
(function(){
 if(window.__deleteFix)return;window.__deleteFix=1;
 var of=window.fetch;
 window.fetch=function(input,init){
  init=init||{};var url=typeof input==="string"?input:(input&&input.url)||"";
  var method=(init.method||(input&&input.method)||"GET").toUpperCase();
  if(method!=="DELETE"||url.indexOf("/api/")<0)return of.apply(this,arguments);
  var self=this,args=arguments;
  function post(){var u=url.replace(/\?.*$/,"").replace(/\/$/,"")+"/delete";
   var o=Object.assign({},init,{method:"POST",headers:Object.assign({"Content-Type":"application/json"},init.headers||{}),body:init.body||"{}"});
   return of.call(self,u,o);}
  return of.apply(this,args).then(function(r){
   if([403,404,405,501].indexOf(r.status)>=0)return post();return r;
  }).catch(function(){return post();});
 };
 document.addEventListener("click",function(ev){
  var b=ev.target.closest("button");if(!b)return;
  var t=(b.textContent||"").trim();
  if((b.dataset&&b.dataset.del&&b.closest(".af-notis"))&&!confirm("Xóa thông báo này?")){ev.preventDefault();ev.stopImmediatePropagation();}
  if(t==="Thu hồi"&&b.closest(".smGrantRow")&&!confirm("Thu hồi quyền nhắn tin này?")){ev.preventDefault();ev.stopImmediatePropagation();}
 },true);
 function sellerButtons(){
  if(!/seller\.html/.test(location.pathname))return;
  document.querySelectorAll("#listingsOut tbody tr").forEach(function(tr){
   if(tr.querySelector(".del-listing"))return;
   var code=(tr.cells[0]&&tr.cells[0].textContent||"").trim();if(!code)return;
   var td=document.createElement("td"),b=document.createElement("button");
   b.type="button";b.className="del-listing";b.textContent="Xóa";
   b.style.cssText="color:#b42318;border:1px solid #f0b8b2;background:#fff;border-radius:8px;padding:6px 10px;cursor:pointer";
   b.onclick=function(){
    if(!confirm("Xóa acc "+code+" khỏi gian hàng? Acc đã bán không xóa được."))return;
    b.disabled=true;
    var tok="";try{tok=window.__anhdevToken?window.__anhdevToken():""}catch(e){}
    fetch("https://api-shoplq.duckdns.org/api/seller/listings/"+encodeURIComponent(code)+"/delete",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tok},body:"{}"})
     .then(function(r){return r.json().catch(function(){return{}}).then(function(d){if(!r.ok||d.ok===false)throw new Error(d.message||"Xóa thất bại");tr.remove();alert("Đã xóa "+code);});})
     .catch(function(e){b.disabled=false;alert(e.message);});
   };
   td.appendChild(b);tr.appendChild(td);
  });
 }
 new MutationObserver(function(){sellerButtons()}).observe(document.documentElement,{childList:true,subtree:true});
 sellerButtons();
})();
