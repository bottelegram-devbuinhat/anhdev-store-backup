/* admin-wheel-voucher-toast-v3
   v3 fixes (2026-12-15):
   - Wheel save bar is STATIC at the end of #sec-wheel (v2 sticky bar
     stayed glued to the viewport bottom while scrolling and slid under
     the floating chat/bell buttons, admin: "treo mắc 1 chỗ"). Bar keeps
     112px right reserve so the button never sits under chat/bell.
   - Toast follows the real #afWheelMsg result via MutationObserver
     instead of a fixed 900ms guess (slow API => v1 toasted success
     before the server answered, or missed the error).
   - Category explainer is only removed once #categoryManager is
     actually visible; v1 removed it while the manager was hidden,
     leaving #sec-category completely blank. */
(function(){"use strict";if(window.__anhdevWVT)return;window.__anhdevWVT=3;
function toast(m,ok){var t=document.getElementById("toast");if(!t){t=document.createElement("div");t.id="toast";t.setAttribute("aria-live","polite");document.body.appendChild(t)}
 t.textContent=m;t.className="show "+(ok===false?"err":"ok");t.style.cssText="position:fixed;right:16px;bottom:88px;z-index:9999;background:"+(ok===false?"#7f1d1d":"#064e3b")+";color:#fff;padding:12px 16px;border-radius:12px;max-width:90vw;box-shadow:0 8px 24px rgba(0,0,0,.25)";
 clearTimeout(t._h);t._h=setTimeout(function(){t.className="";t.textContent=""},4200)}
window.anhdevToast=toast;
function copyBtn(code){var b=document.createElement("button");b.type="button";b.className="af-btn";b.textContent="Sao chép voucher";b.onclick=function(){(navigator.clipboard?navigator.clipboard.writeText(code):Promise.reject()).then(function(){toast("Đã sao chép voucher "+code)}).catch(function(){toast("Không sao chép được, mã: "+code,false)})};return b}
var savePending=false,saveTimer=0;
function watchWheelMsg(){
 var m=document.getElementById("afWheelMsg");
 if(!m||m._wvtObs)return;m._wvtObs=1;
 new MutationObserver(function(){
  var s=(m.textContent||"").trim();
  if(!savePending||!s)return;
  savePending=false;clearTimeout(saveTimer);
  toast(s,/lỗi|không hợp lệ|HTTP|401|403|FORBIDDEN/i.test(s)?false:true);
 }).observe(m,{childList:true,characterData:true,subtree:true});
}
function mountSaveBar(sec,save){
 var bar=document.getElementById("afSaveWheelBar");
 if(!bar){
  bar=document.createElement("div");bar.id="afSaveWheelBar";
  bar.style.cssText="position:static;display:flex;gap:12px;align-items:center;justify-content:flex-end;box-sizing:border-box;padding:14px min(112px,24vw) 14px 0;margin-top:16px;background:var(--card,#fff);border-top:1px solid rgba(0,0,0,.12)";
 }
 if(bar.parentNode!==sec)sec.appendChild(bar);
 if(save.parentNode!==bar)bar.appendChild(save);
 save.style.cssText="display:inline-block;padding:12px 24px;font-weight:700;min-height:44px";
 if(!save._wvt){save._wvt=1;
  save.addEventListener("click",function(){
   watchWheelMsg();
   savePending=true;clearTimeout(saveTimer);
   toast("Đang lưu vòng quay…");
   saveTimer=setTimeout(function(){
    if(!savePending)return;savePending=false;
    var m=document.getElementById("afWheelMsg");
    var s=m?(m.textContent||"").trim():"";
    toast(s||"Đã gửi lưu vòng quay, chưa thấy phản hồi — kiểm tra lại.",
          s&&!/lỗi|không hợp lệ|HTTP|401|403|FORBIDDEN/i.test(s)?true:false);
   },8000);
  },true);
 }
}
function tick(){
 var sec=document.getElementById("sec-wheel");
 var save=document.getElementById("afSaveWheel");
 if(sec&&save)mountSaveBar(sec,save);
 watchWheelMsg();
 var cat=document.getElementById("sec-category");
 var mgr=document.getElementById("categoryManager");
 var mgrVisible=!!(mgr&&!mgr.hidden&&mgr.textContent.trim());
 if(cat&&!mgrVisible&&!document.getElementById("catExplain")){
  var d=document.createElement("div");d.id="catExplain";
  d.innerHTML="<h3>Danh mục sản phẩm</h3><p>Danh mục là nhóm phân loại acc/combo trong shop (vd ACC SẴN THÔNG TIN). Đang tải danh mục… nếu trống lâu hãy tải lại trang (Ctrl+F5) và đăng nhập lại admin.</p>";
  cat.appendChild(d);
 }
 var ex=document.getElementById("catExplain");
 if(mgrVisible&&ex)ex.remove();
 var msg=document.getElementById("afMsg");
 if(msg&&msg.textContent&&!msg._wvt){var m2=msg.textContent.match(/Mã\s+([A-Z0-9_-]{4,})/i);if(m2){msg._wvt=1;msg.appendChild(document.createTextNode(" "));msg.appendChild(copyBtn(m2[1]));toast("Chúc mừng! Trúng voucher "+m2[1]+" — bấm Sao chép để dùng khi mua hàng.")}}
 document.querySelectorAll("td").forEach(function(td){if(td._wvt)return;var s=td.textContent.trim();if(/^(VOUCHER|WHEEL|AF)[A-Z0-9_-]{3,}$/i.test(s)){td._wvt=1;td.appendChild(document.createTextNode(" "));td.appendChild(copyBtn(s))}});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",tick);else tick();
var _t=0;new MutationObserver(function(){if(_t)return;_t=setTimeout(function(){_t=0;tick()},600)}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button");if(!b)return;if(b.id==="afSaveWheel")return;var s=(b.textContent||"").trim();
 if(/^(Lưu|Gửi|Tạo|Tặng|Cập nhật|Xoá|Xóa)/.test(s))setTimeout(function(){var done=document.querySelector("#afWheelMsg,#afSystemMsg,#afNotifyMsg");if(!done||!done.textContent)toast("Đã thực hiện: "+s)},1200)},true);
})();
