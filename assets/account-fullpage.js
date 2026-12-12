/* account-fullpage-v1: Tài khoản = separate full page in #view-account,
   replacing shop views (not drawer/overlay). Real handlers/data kept.
   Existing bottom navigation markup/style is not changed. */
(function(){
"use strict";
var placing=false;
function root(){return document.getElementById("anhdevAccountPanel");}
function view(){return document.getElementById("view-account");}
function place(){
 var r=root(),v=view();if(!r||!v||r.hidden)return;
 placing=true;
 var panel=v.querySelector(".panel")||v;
 if(r.parentNode!==panel)panel.appendChild(r);
 document.querySelectorAll(".view").forEach(function(x){x.classList.toggle("active",x===v);});
 document.querySelectorAll('[data-nav]').forEach(function(b){
   if(b.closest(".bottom-nav"))b.classList.toggle("active",b.dataset.nav==="account");
 });
 var d=r.querySelector(".aap-drawer");if(d)d.setAttribute("aria-modal","false");
 document.body.classList.remove("aap-open");document.body.classList.add("afp-open");
 placing=false;frame();
}
function frame(){
 var v=view();if(!v)return;
 v.querySelectorAll(".aap-body table").forEach(function(t){
   if(t.parentNode&&t.parentNode.classList.contains("afp-scroll"))return;
   var w=document.createElement("div");w.className="afp-scroll";
   t.parentNode.insertBefore(w,t);w.appendChild(t);
 });
 v.querySelectorAll(".aap-body ul,.aap-body ol,.aap-body .af-list,.aap-body .af-items,.aap-body .aw-meta").forEach(function(n){
   if(n.scrollHeight>540)n.classList.add("afp-scroll-list");
 });
}
function leave(){
 var v=view();if(v)v.classList.remove("active");
 document.body.classList.remove("afp-open","aap-open");
 if(window.__anhdevCloseAccountPanel)window.__anhdevCloseAccountPanel({keepHash:true});
}
function wrap(){
 if(window.__afpWrapped||!window.__anhdevOpenAccountPanel)return;
 window.__afpWrapped=true;
 var open=window.__anhdevOpenAccountPanel;
 window.__anhdevOpenAccountPanel=function(kind,opts){open(kind,opts);place();window.scrollTo(0,0);};
 var close=window.__anhdevCloseAccountPanel;
 if(close)window.__anhdevCloseAccountPanel=function(opts){close(opts);document.body.classList.remove("afp-open");var v=view();if(v&&!(opts&&opts.keepView))v.classList.remove("active");};
}
document.addEventListener("click",function(ev){
 var nav=ev.target.closest&&ev.target.closest("[data-nav]");
 if(nav&&nav.dataset.nav==="account"){setTimeout(function(){wrap();place();window.scrollTo(0,0);},0);return;}
 if(nav&&nav.dataset.nav!=="account"&&document.body.classList.contains("afp-open"))leave();
 var item=ev.target.closest&&ev.target.closest("#afHeaderMenu [data-af],a[href*='tai-khoan']");
 if(item)setTimeout(function(){wrap();place();window.scrollTo(0,0);},0);
},true);
window.addEventListener("hashchange",function(){setTimeout(place,0);});
window.addEventListener("popstate",function(){setTimeout(place,0);});
new MutationObserver(function(){wrap();if(!placing)place();}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","class"]});
wrap();place();
})();
