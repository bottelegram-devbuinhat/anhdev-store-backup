
/* procurveux-v1 */
(function(){"use strict";
var STATUS={delivered:"Đã giao",pending:"Đang chờ",paid:"Đã thanh toán",cancelled:"Đã hủy",canceled:"Đã hủy",refunded:"Đã hoàn tiền",failed:"Thất bại",expired:"Đã hết hạn",success:"Thành công",sold:"Đã bán"};
function localize(root){(root||document).querySelectorAll("td,.badge,.status,[class*=status]").forEach(function(e){if(e.children.length)return;var t=e.textContent.trim().toLowerCase();if(STATUS[t])e.textContent=STATUS[t];});}
function skip(){if(document.querySelector(".pc-skip"))return;var m=document.getElementById("main-content");if(!m)return;var a=document.createElement("a");a.className="pc-skip";a.href="#main-content";a.textContent="Bỏ qua tới nội dung chính";document.body.insertBefore(a,document.body.firstChild);}
function gotoPage(){document.querySelectorAll("[data-stock-page],[data-shop-page]").forEach(function(b){var p=b.parentElement;if(!p||p.querySelector(".pc-goto"))return;var f=document.createElement("form");f.className="pc-goto";f.innerHTML='<label>Đến trang <input type="number" min="1" inputmode="numeric" aria-label="Số trang"></label><button type="submit">Đi</button>';f.addEventListener("submit",function(ev){ev.preventDefault();var n=parseInt(f.querySelector("input").value,10);if(!n||n<1)return;var t=p.querySelector('[data-stock-page="'+n+'"],[data-shop-page="'+n+'"]');if(t)t.click();});p.appendChild(f);});}
function confirmHighImpact(){document.addEventListener("submit",function(e){var f=e.target;if(!f.matches||!f.matches("[data-confirm]"))return;if(!window.confirm(f.getAttribute("data-confirm"))){e.preventDefault();return;}var b=f.querySelector('[type="submit"],button');if(b){b.disabled=true;b.setAttribute("aria-busy","true");}},true);}
function sellerReason(){document.querySelectorAll("select option:disabled").forEach(function(o){if(o.title)return;o.title="Không đủ acc đủ điều kiện cho lựa chọn này";});}
function musicNotice(){var fab=document.getElementById("mpFab");if(fab&&!fab.getAttribute("aria-label"))fab.setAttribute("aria-label","Nhạc nền: bấm để phát hoặc tạm dừng");}
function run(){skip();localize(document);gotoPage();sellerReason();musicNotice();}
confirmHighImpact();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();
new MutationObserver(function(){localize(document);gotoPage();}).observe(document.documentElement,{childList:true,subtree:true});
window.ProCurveUX={statusLabel:function(s){return STATUS[String(s||"").toLowerCase()]||String(s||"");}};
})();
