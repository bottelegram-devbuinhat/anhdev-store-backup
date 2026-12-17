
/* procurveux-auth-v1: narrow client, never returns raw token */
(function(){"use strict";
function claimsFrom(t){try{var p=JSON.parse(atob(t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));return{role:p.role||"",sub:p.sub||p.id||"",exp:p.exp||0};}catch(e){return{role:"",sub:"",exp:0};}}
window.__anhdevAuthClient=function(getToken){
 return Object.freeze({
  hasSession:function(){return !!getToken();},
  claims:function(){return claimsFrom(getToken()||"");},
  fetch:function(url,opts){opts=opts||{};var h=new Headers(opts.headers||{});var t=getToken();if(t)h.set("Authorization","Bearer "+t);return fetch(url,Object.assign({},opts,{headers:h,credentials:opts.credentials||"include"}));}
 });
};
})();
