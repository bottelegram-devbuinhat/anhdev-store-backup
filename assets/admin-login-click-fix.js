/* admin-login-click-fix-v1: no invisible overlay may block admin login */
(function(){"use strict";
function loginVisible(){
 var login=document.getElementById("loginSec"),dash=document.getElementById("dashSec");
 if(!login||!dash)return false;
 return !login.classList.contains("hidden")&&dash.classList.contains("hidden")&&!document.body.classList.contains("admin-authed");
}
function setStyle(el,prop,value){if(el&&el.style.getPropertyValue(prop)!==value)el.style.setProperty(prop,value,"important")}
function fix(){
 if(!loginVisible())return;
 document.body.classList.remove("sidebar-open");
 document.body.classList.add("logged-out");
 var login=document.getElementById("loginSec");
 [login,login.parentElement,document.querySelector(".main-wrap"),document.querySelector("main.content")].forEach(function(el){
  if(!el)return;
  if(el.hasAttribute("inert"))el.removeAttribute("inert");
  if(el.getAttribute("aria-hidden")==="true")el.removeAttribute("aria-hidden");
  setStyle(el,"pointer-events","auto");
 });
 setStyle(login,"position","relative");setStyle(login,"z-index","50");
 ["loginUser","loginPass","loginBtn"].forEach(function(id){
  var el=document.getElementById(id);if(!el)return;
  if(el.disabled&&!el.dataset.submitting)el.disabled=false;
  if(id!=="loginBtn"&&el.readOnly)el.readOnly=false;
  el.removeAttribute("inert");el.removeAttribute("aria-hidden");
  setStyle(el,"pointer-events","auto");setStyle(el,"position","relative");setStyle(el,"z-index","51");
  setStyle(el,"opacity","1");setStyle(el,"visibility","visible");
 });
 document.querySelectorAll("#sidebarOverlay,.sidebar-overlay,.sidebar,.af-notis:not(.open),.store-chat-panel:not(.open),.modal-wrap:not(.open),#announcementModal[hidden],#ohModal[hidden]").forEach(function(el){
  if(el.id==="sidebarOverlay"||el.classList.contains("sidebar-overlay"))el.classList.add("hidden");
  setStyle(el,"pointer-events","none");
 });
}
var queued=false;
function queue(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;fix()})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",queue);else queue();
(function(){var t=0;new MutationObserver(function(){if(document.hidden||t)return;t=setTimeout(function(){t=0;if(!document.hidden)(queue)()},400)}).observe(document.documentElement,{childList:true,subtree:true})})()/*admin-perf-throttle-v1*/;
})();
