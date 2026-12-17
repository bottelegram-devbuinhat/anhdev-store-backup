/* admin-data-consistency-v1: polling 30s, backoff, last-updated, manual refresh */
(function(){var delay=30000,timer=null,busy=false;
function bar(secId,outId,fn){var sec=document.getElementById(secId);if(!sec||sec.querySelector('.adc-bar'))return;
 var d=document.createElement('div');d.className='adc-bar';
 var b=document.createElement('button');b.type='button';b.className='btn btn-secondary btn-sm';b.textContent='Làm mới';
 var s=document.createElement('span');s.className='note adc-updated';s.textContent='Tự làm mới 30s · giờ VN (UTC+7)';
 b.onclick=function(){refresh(true)};d.appendChild(b);d.appendChild(s);
 var out=document.getElementById(outId);if(out&&out.parentNode)out.parentNode.insertBefore(d,out);else sec.appendChild(d);} /* admin-auth-bridge-fix-v1 */
function stamp(ok){document.querySelectorAll('.adc-updated').forEach(function(e){
 e.textContent=(ok?'Cập nhật ':'Lỗi làm mới, giữ dữ liệu cũ · ')+new Date().toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+' giờ VN (UTC+7) · tự làm mới 30s';
 e.classList.toggle('adc-stale',!ok);});}
async function refresh(manual){if(busy||document.hidden&&!manual)return;
 if(!((window.AnhDevAuth&&window.AnhDevAuth.hasSession&&window.AnhDevAuth.hasSession())||(window.__anhdevToken&&window.__anhdevToken())))return;busy=true; /* admin-auth-bridge-fix-v1 */
 try{var jobs=[];['loadSold','loadCheckLog','loadOrders'].forEach(function(n){if(typeof window[n]==='function')jobs.push(window[n]())});
  await Promise.all(jobs);delay=30000;stamp(true);}
 catch(e){delay=Math.min(delay*2,240000);stamp(false);}
 finally{busy=false;clearTimeout(timer);timer=setTimeout(refresh,delay);}}
function init(){bar('sec-sold','soldOut');bar('sec-checklog','checkLogOut');bar('sec-orders','ordOut');
 clearTimeout(timer);timer=setTimeout(refresh,30000);}
document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh(false)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
window.__adcRefresh=refresh;})();
