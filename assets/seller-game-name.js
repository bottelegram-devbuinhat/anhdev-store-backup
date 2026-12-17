/* product-card-game-label-v1: seller sets game name for acc listings. */
(function(){
  "use strict";
  if(!/seller\.html/.test(location.pathname))return;
  var API=(window.API_BASE_URL||window.API_BASE||"https://api-shoplq.duckdns.org").replace(/\/$/,"");
  var loadedToken="",loadingToken="";
  function jwt(v){var m=String(v||"").match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);return m?m[0]:"";}
  function token(){
    try{if(!!window.AnhDevAuth){var t=jwt((window.AnhDevAuth&&window.AnhDevAuth.claims?JSON.stringify(window.AnhDevAuth.claims()):''));if(t)return t;}}catch(e){}
    var keys=["anhdev_seller_token","seller_token","anhdev_web_token","web_token","token","jwt"],stores=[];
    try{stores.push(sessionStorage);}catch(e){} try{stores.push(localStorage);}catch(e){}
    for(var i=0;i<stores.length;i++)for(var k=0;k<keys.length;k++){
      var v="";try{v=stores[i].getItem(keys[k])||"";}catch(e){}
      var f=jwt(v);if(f)return f;
    }return "";
  }
  function clean(v){return String(v||"").replace(/\s+/g," ").trim();}
  function valid(v){v=clean(v);return v.length>=2&&v.length<=60&&!/[<>\u0000-\u001f\u007f]/.test(v);}
  function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
  var input=el("input","input");input.id="sellerGameName";input.type="text";input.maxLength=60;
  input.placeholder="Vd: FC Mobile, Liên Quân, Free Fire";input.autocomplete="off";
  var wrap=el("label","");wrap.id="sellerGameNameWrap";wrap.style.display="block";wrap.style.margin="12px 0";
  var lab=el("span","","Tên game *");lab.style.display="block";lab.style.fontWeight="700";lab.style.marginBottom="6px";
  var hint=el("small","","Seller tự nhập tên game cho acc sắp đăng. Card sản phẩm sẽ hiện đúng tên này.");
  hint.style.display="block";hint.style.marginTop="5px";hint.style.opacity=".75";
  wrap.appendChild(lab);wrap.appendChild(input);wrap.appendChild(hint);
  window.__sellerGameNameValue=function(){return clean(input.value);};
  function mountInput(){
    if(document.getElementById("sellerGameNameWrap"))return true;
    var anchor=document.getElementById("listChat")||document.getElementById("listJson")||
      document.getElementById("listChatBtn")||document.getElementById("listJsonBtn");
    if(!anchor)return false;
    var host=anchor.closest("section,form,.card,.panel")||anchor.parentNode;
    if(!host)return false;
    host.insertBefore(wrap,host.firstChild);return true;
  }
  document.addEventListener("click",function(e){
    if(!e.target.closest||!e.target.closest("#listChatBtn,#listJsonBtn"))return;
    if(!valid(input.value)){
      e.preventDefault();e.stopImmediatePropagation();
      input.focus();input.setAttribute("aria-invalid","true");
      alert("Nhập Tên game (2–60 ký tự) trước khi đăng acc.");
    }else input.removeAttribute("aria-invalid");
  },true);

  var box=el("section","");box.id="sellerGameNameManager";box.hidden=true;
  box.style.cssText="margin:18px 0;padding:16px;border:1px solid #e5e7eb;border-radius:16px;background:#fff;color:#17233b";
  box.appendChild(el("h2","","Tên game của acc đã đăng"));
  box.appendChild(el("p","","Sửa tên game từng acc. Để trống không được lưu; tối đa 60 ký tự."));
  var msg=el("div","");box.appendChild(msg);
  var list=el("div","","Đang tải…");box.appendChild(list);
  function say(t){msg.textContent=t||"";}
  function req(path,opts){
    opts=opts||{};opts.headers=Object.assign({Authorization:"Bearer "+token()},opts.headers||{});
    if(opts.body&&typeof opts.body==="object"){opts.headers["Content-Type"]="application/json";opts.body=JSON.stringify(opts.body);}
    return fetch(API+path,opts).then(function(r){return r.json().catch(function(){return{ok:false};}).then(function(d){d._status=r.status;return d;});});
  }
  function dashboardVisible(){
    var d=document.querySelector("#dashSec"),l=document.querySelector("#loginSec");
    return !!(d&&!d.hidden&&!d.classList.contains("hidden")&&(!l||l.hidden||l.classList.contains("hidden")));
  }
  function mount(){
    mountInput();
    var dash=document.querySelector("#dashSec");if(!dash)return false;
    if(!dash.contains(box))dash.appendChild(box);return true;
  }
  function hide(){if(!box.hidden){box.hidden=true;loadedToken="";list.textContent="";say("");}}
  function render(items){
    list.textContent="";
    if(!items.length){list.appendChild(el("p","","Chưa có acc đang bán."));return;}
    items.forEach(function(a){
      var row=el("div","");row.style.cssText="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0";
      var code=el("strong","",a.code);code.style.minWidth="90px";row.appendChild(code);
      var inp=el("input","input");inp.type="text";inp.maxLength=60;inp.value=a.game_name||"";
      inp.placeholder="Tên game";inp.style.flex="1 1 220px";row.appendChild(inp);
      var btn=el("button","btn btn-secondary","Lưu tên game");btn.type="button";
      btn.onclick=function(){
        if(!valid(inp.value)){say("Tên game phải từ 2 đến 60 ký tự.");inp.focus();return;}
        btn.disabled=true;
        req("/api/seller/listings/"+encodeURIComponent(a.code)+"/game-name",{method:"PATCH",body:{game_name:clean(inp.value)}})
          .then(function(r){say(r.ok?"Đã lưu tên game cho "+a.code+".":(r.message||"Lưu thất bại."));if(r.ok)a.game_name=clean(inp.value);})
          .catch(function(){say("Lỗi mạng khi lưu tên game.");})
          .finally(function(){btn.disabled=false;});
      };
      row.appendChild(btn);list.appendChild(row);
    });
  }
  function load(force){
    var t=token();if(!t||!dashboardVisible()){hide();return;}
    if(loadingToken===t||(!force&&loadedToken===t))return;
    loadingToken=t;box.hidden=false;
    req("/api/seller/me").then(function(d){
      if(token()!==t||!dashboardVisible()){hide();return;}
      if(!d.ok){if(d._status===401)hide();else{list.textContent=d.message||"Không tải được acc.";loadedToken=t;}return;}
      render(d.listings||d.accounts||[]);loadedToken=t;
    }).catch(function(){list.textContent="Lỗi mạng khi tải acc.";})
      .finally(function(){if(loadingToken===t)loadingToken="";});
  }
  var timer=null,obs=null,boot=null;
  function schedule(){if(timer)return;timer=setTimeout(function(){timer=null;observe();mount();load(false);},50);}
  function observe(){
    if(!window.MutationObserver)return;
    var d=document.querySelector("#dashSec"),l=document.querySelector("#loginSec");
    if(d&&l){if(boot){boot.disconnect();boot=null;}
      if(!obs){obs=new MutationObserver(schedule);
        obs.observe(d,{attributes:true,attributeFilter:["class","hidden"]});
        obs.observe(l,{attributes:true,attributeFilter:["class","hidden"]});}
    }else if(!boot&&document.body){boot=new MutationObserver(schedule);boot.observe(document.body,{childList:true});}
  }
  mount();observe();load(false);
  document.addEventListener("anhdev:auth",schedule);
  window.addEventListener("storage",schedule);
})();
/* product-card-game-label-v1 */
