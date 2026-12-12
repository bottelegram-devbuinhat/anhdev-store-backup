/* admin-hide-before-login-v1: only login form until admin session confirmed */
(function(){"use strict";
if(!document.getElementById("loginSec")||!document.getElementById("dashSec"))return;
var wasIn=false;
function loggedIn(){var d=document.getElementById("dashSec");return d&&!d.classList.contains("hidden")&&!document.body.classList.contains("logged-out")}
function clearAdmin(){
 document.querySelectorAll("main section:not(#loginSec) input,main section:not(#loginSec) textarea,main section:not(#loginSec) select").forEach(function(x){
  if(x.type==="checkbox"||x.type==="radio")x.checked=false;else x.value="";});
 document.querySelectorAll("main section:not(#loginSec) .out-block,main section:not(#loginSec) [id$='Out'],main section:not(#loginSec) [id$='Msg']").forEach(function(x){x.textContent=""});
 var p=document.getElementById("loginPass");if(p)p.value="";
}
function sync(){
 var inn=loggedIn();
 document.body.classList.toggle("admin-authed",inn);
 if(!inn){document.body.classList.add("logged-out");if(wasIn)clearAdmin();}
 wasIn=inn;
}
new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:["class"],subtree:true,childList:true});
document.addEventListener("DOMContentLoaded",sync);sync();
})();
