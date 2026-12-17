/* procurveux-remaining-v1 prompts 11,12,14,17,18,20,21,22 */
(function(){"use strict";
function ready(f){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f();}
ready(function(){
 // 21: announce dynamic empty/loading/error regions
 document.querySelectorAll(".empty,.empty-box,[class*=empty]").forEach(function(e){e.setAttribute("role","status");e.setAttribute("aria-live","polite");});
 // 22: lazy non-hero images, async decode
 document.querySelectorAll("img:not([fetchpriority=high])").forEach(function(i){if(!i.loading)i.loading="lazy";i.decoding="async";});
 // 14: prevent duplicate purchase/topup submits, explicit pending label
 document.addEventListener("submit",function(ev){var f=ev.target;if(f.dataset.pcPending)return;f.dataset.pcPending="1";f.querySelectorAll("button[type=submit],button:not([type])").forEach(function(b){b.disabled=true;b.setAttribute("aria-busy","true");});setTimeout(function(){delete f.dataset.pcPending;f.querySelectorAll("button[aria-busy]").forEach(function(b){b.disabled=false;b.removeAttribute("aria-busy");});},8000);},true);
 // 11: confirm high-impact actions with record context
 document.addEventListener("click",function(ev){var b=ev.target.closest("[data-confirm],button");if(!b)return;var t=(b.textContent||"").trim();if(/^(Xóa|Xoá|Đặt số dư|Cộng|Trừ|Duyệt|Khóa|Khoá)/.test(t)&&!b.dataset.pcConfirmed){var row=b.closest("tr,li,.card");var ctx=row?row.textContent.trim().slice(0,160):t;if(!confirm("Xác nhận: "+t+"\n"+ctx)){ev.preventDefault();ev.stopPropagation();}else{b.dataset.pcConfirmed="1";setTimeout(function(){delete b.dataset.pcConfirmed;},3000);}}},true);
 // 17/18: explain disabled seller options + tab semantics
 document.querySelectorAll("option:disabled").forEach(function(o){if(!o.title)o.title="Chưa đủ acc đủ điều kiện cho lựa chọn này";});
 document.querySelectorAll("[role=tablist],.tabs").forEach(function(t){t.querySelectorAll("button").forEach(function(b){b.setAttribute("role","tab");b.setAttribute("aria-selected",b.classList.contains("active")?"true":"false");});});
 // 20: messaging live region
 document.querySelectorAll("[class*=chat],[id*=chat],[class*=msg]").forEach(function(e){if(!e.getAttribute("aria-live"))e.setAttribute("aria-live","polite");});
});
})();
