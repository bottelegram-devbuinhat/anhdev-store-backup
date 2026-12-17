(function(){
var MAP=[
[/ban can dang nhap truoc\.?/i,'Bạn cần đăng nhập trước. [AUTH_REQUIRED]'],
[/you need to log ?in first\.?/i,'Bạn cần đăng nhập trước. [AUTH_REQUIRED]'],
[/unauthorized|forbidden/i,'Bạn không có quyền thực hiện thao tác này. [FORBIDDEN]'],
[/network error|failed to fetch/i,'Lỗi kết nối mạng, thử lại sau. [NETWORK_ERROR]'],
[/internal server error/i,'Lỗi máy chủ, thử lại sau. [SERVER_ERROR]'],
[/not found/i,'Không tìm thấy dữ liệu. [NOT_FOUND]'],
[/invalid/i,'Dữ liệu không hợp lệ. [INVALID_DATA]'],
[/timeout/i,'Hết thời gian chờ, thử lại sau. [TIMEOUT]']
];
function tr(s){for(var i=0;i<MAP.length;i++)if(MAP[i][0].test(s))return s.replace(MAP[i][0],MAP[i][1]);return s}
function fix(root){
 (root.querySelectorAll?root.querySelectorAll('body *'):[]).forEach(function(el){
  if(el.children.length===0&&el.textContent){var n=tr(el.textContent.trim());if(n!==el.textContent.trim())el.textContent=n}
 });
 // intermittent check sections: ensure active section visible
 var h=location.hash.replace('#','');
 if(h){var sec=document.getElementById(h);if(sec){sec.hidden=false;sec.style.display='';sec.style.visibility='visible';sec.style.opacity='1'}}
}
window.adToast=function(msg,type){
 var d=document.createElement('div');d.className='ad-toast ad-toast-'+(type||'error');d.setAttribute('role','alert');d.textContent=tr(String(msg||'Đã xảy ra lỗi. [UNKNOWN]'));
 document.body.appendChild(d);setTimeout(function(){d.remove()},5000);
};
var origAlert=window.alert;
window.alert=function(m){window.adToast(m,/thành công|success/i.test(String(m))?'success':'error')};
document.addEventListener('DOMContentLoaded',function(){fix(document);
 new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1)fix(n)})})}).observe(document.body,{childList:true,subtree:true});
 window.addEventListener('hashchange',function(){fix(document)});
});
})();
