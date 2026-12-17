(function(){"use strict";
var API=(window.ANHDEV_BACKEND_URL||"https://api-shoplq.duckdns.org").replace(/\/$/,"");
function token(){try{if(window.AnhDevAuth&&window.AnhDevAuth.hasSession&&window.AnhDevAuth.hasSession())return"session";return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){return""}} /* admin-bell-token-v1 admin-auth-bridge-fix-v1 */
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function money(n){return Number(n||0).toLocaleString("vi-VN")+"đ"}
function api(p,o){o=o||{};var h={"Content-Type":"application/json"};var _tk=token();if(_tk&&_tk!=="session")h.Authorization="Bearer "+_tk;
 return (window.AnhDevAuth&&window.AnhDevAuth.fetch?window.AnhDevAuth.fetch:fetch)(API+p,{method:o.method||"GET",headers:h,credentials:"include",body:o.body?JSON.stringify(o.body):undefined}).then(function(r){return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.message||d.error||("HTTP "+r.status));return d})})}
function table(head,rows){return '<table class="af-table"><thead><tr>'+head.map(function(h){return"<th>"+esc(h)+"</th>"}).join("")+"</tr></thead><tbody>"+(rows.join("")||'<tr><td colspan="'+head.length+'">Chưa có dữ liệu</td></tr>')+"</tbody></table>"}
function txTable(items,admin){return table(admin?["ID","Người dùng","Loại giao dịch","Số tiền","Số dư trước","Số dư sau","Mô tả","Thời gian"]:["ID","Loại giao dịch","Số tiền","Số dư trước","Số dư sau","Mô tả","Thời gian"],
 items.map(function(x){var cells=["#"+x.id];if(admin)cells.push(x.username);cells.push(x.type,money(x.amount),money(x.old_balance),money(x.new_balance),x.description||"",x.created_at||"");
 return"<tr>"+cells.map(function(c){return"<td>"+esc(c)+"</td>"}).join("")+"</tr>"}))}
function mountUser(){ /* account-hidden-page-v1: section lives on /tai-khoan only */
 var box=document.getElementById("accountBody");if(!box||document.getElementById("afWrap")||!token())return;
 var wrap=document.createElement("div");wrap.id="afWrap";wrap.className="af-wrap";
 wrap.innerHTML='<div class="af-head"><h3>Tài khoản & tiện ích</h3><button type="button" class="af-menu-toggle" id="afMenuToggle" aria-expanded="false" aria-controls="afMenu">☰ Tài khoản</button></div><div class="af-account-layout"><nav class="af-menu" id="afMenu" aria-label="Menu tài khoản" hidden>'+
 [["profile","Trang cá nhân",'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'],["password","Thay đổi mật khẩu",'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>'],["activity","Nhật ký hoạt động",'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>'],["balance","Biến động số dư",'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9.5c-.7-1-5.3-1-5.3 1 0 2.7 5.6 1.3 5.6 4 0 2-4.6 2-5.3 1"/></svg>'],["security","Bảo mật",'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6Z"/><path d="m9 12 2 2 4-4"/></svg>'],["wheel","Vòng quay may mắn",'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/></svg>'],["support","Hỗ trợ sự cố",'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4Z"/><path d="M8 10h8M8 13h5"/></svg>'],["logout","Đăng xuất",'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H5v14h5"/><path d="M14 8l4 4-4 4M18 12H9"/></svg>']].map(function(x){return'<button type="button" data-af="'+x[0]+'"><span class="af-icon">'+x[2]+'</span><span>'+x[1]+'</span></button>'}).join("")+
 '</nav><div class="af-panel" id="afPanel">Đang tải…</div></div>';box.appendChild(wrap);/* account-menu-ui-fix-v1 */
 var afMenu=wrap.querySelector('#afMenu'),afToggle=wrap.querySelector('#afMenuToggle');afToggle.addEventListener('click',function(){var open=afMenu.hidden;afMenu.hidden=!open;afToggle.setAttribute('aria-expanded',String(open))});document.addEventListener('click',function(ev){if(window.innerWidth<760&&!wrap.contains(ev.target)){afMenu.hidden=true;afToggle.setAttribute('aria-expanded','false')}});
 wrap.addEventListener("click",function(ev){var b=ev.target.closest("[data-af]");if(!b)return;
  wrap.querySelectorAll("[data-af]").forEach(function(x){x.classList.toggle("on",x===b)});if(window.innerWidth<760){afMenu.hidden=true;afToggle.setAttribute('aria-expanded','false')}if(b.dataset.af!=="logout"){try{history.replaceState(null,"","#"+b.dataset.af)}catch(e){}}show(b.dataset.af)});
 function afActivateFromHash(){var kind=(location.hash||"").replace(/^#/,"");var b=wrap.querySelector('[data-af="'+kind+'"]');if(!b)b=wrap.querySelector('[data-af="profile"]');if(b)b.click()}
 /* account-panel-v1: hash handled by account-panel.js */
 function panel(html){document.getElementById("afPanel").innerHTML=html}
 function show(kind){
  if(kind==="logout"){api("/api/auth/logout",{method:"POST"}).catch(function(){}).finally(function(){try{sessionStorage.removeItem("anhdev_web_token");localStorage.removeItem("anhdev_web_token")}catch(e){}location.href="login.html"});return}
  panel("Đang tải…");
  if(kind==="profile")api("/api/account-features/profile").then(function(d){var u=d.user;panel(table(["Mục","Thông tin"],[["Tên đăng nhập",u.username],["Vai trò",u.role],["Số dư",money(u.balance)],["Telegram",u.telegram_linked?"Đã liên kết":"Chưa liên kết"],["Ngày tạo",u.created_at||""]].map(function(r){return"<tr><td>"+esc(r[0])+"</td><td>"+esc(r[1])+"</td></tr>"}))) }).catch(err);
  else if(kind==="password"){panel('<label>Mật khẩu hiện tại<input class="af-input" id="afCur" type="password" autocomplete="current-password"></label><label>Mật khẩu mới<input class="af-input" id="afNew" type="password" autocomplete="new-password"></label><label>Nhập lại<input class="af-input" id="afCon" type="password" autocomplete="new-password"></label><button class="af-btn" id="afPw">Đổi mật khẩu</button><p id="afMsg"></p>');
   document.getElementById("afPw").onclick=function(){api("/api/account-features/change-password",{method:"POST",body:{current_password:val("afCur"),new_password:val("afNew"),confirm_password:val("afCon")}}).then(function(d){document.getElementById("afMsg").textContent=d.message;setTimeout(function(){location.href="login.html"},800)}).catch(function(e){document.getElementById("afMsg").textContent=e.message})}}
  else if(kind==="activity")api("/api/account-features/activity?page_size=50").then(function(d){panel("<h4>Nhật ký hoạt động</h4>"+table(["#","Hành động","Thời gian","Địa chỉ IP","Thiết bị"],d.items.map(function(x){return"<tr><td>"+x.id+"</td><td>"+esc(x.action)+(x.detail?'<div class="af-muted">'+esc(x.detail)+"</div>":"")+"</td><td>"+esc(x.created_at)+"</td><td>"+esc(x.ip)+"</td><td>"+esc(x.device)+"</td></tr>"})))}).catch(err);
  else if(kind==="balance")api("/api/account-features/transactions?page_size=50").then(function(d){panel("<h4>Lịch sử giao dịch gần đây</h4>"+txTable(d.items,false))}).catch(err);
  else if(kind==="security")api("/api/account-features/security").then(function(d){panel("<p>Telegram: <b>"+(d.telegram_linked?"Đã liên kết":"Chưa liên kết")+"</b></p><p>2FA: "+esc(d.two_factor==="not_available"?"Chưa hỗ trợ cho user thường":"OTP Telegram cho admin nếu đã bật")+'</p><button class="af-btn" id="afRevoke">Đăng xuất mọi thiết bị</button><h4>Đăng nhập gần đây</h4>'+table(["Kết quả","Thiết bị","IP","Thời gian"],d.recent_logins.map(function(x){return"<tr><td>"+(x.success?"Thành công":"Thất bại")+"</td><td>"+esc(x.device)+"</td><td>"+esc(x.ip)+"</td><td>"+esc(x.created_at)+"</td></tr>"})));
   document.getElementById("afRevoke").onclick=function(){api("/api/auth/revoke-sessions",{method:"POST"}).then(function(){alert("Đã thu hồi mọi phiên, đăng nhập lại.");location.href="login.html"}).catch(err)}}).catch(err);
  else if(kind==="wheel")api("/api/account-features/wheel").then(function(d){panel('<div class="af-wheel" id="afWheel">VÒNG QUAY<br>'+d.spins+' lượt</div>'+(d.enabled?'<p hidden aria-hidden="true" style="display:none">Giải: '+d.prizes.map(function(p){return esc(p.label)}).join(" · ")+'</p>':"<p>Vòng quay đang tắt, admin chưa mở.</p>")+'<button class="af-btn" id="afSpin" '+(d.enabled&&d.spins>0?"":"disabled")+'>Quay ngay</button><p class="af-muted">Lượt quay chỉ nhận bằng mã hoặc admin cộng.</p><input class="af-input" id="afSpinCode" placeholder="Nhập mã lượt quay"><button class="af-btn" id="afRedeemCode">Nhận lượt</button><p id="afMsg"></p><h4>Lịch sử quay</h4>'+table(["Giải","Mã voucher","Thời gian"],d.history.map(function(x){return"<tr><td>"+esc(x.prize_label)+"</td><td>"+esc(x.voucher_code||"")+"</td><td>"+esc(x.created_at)+"</td></tr>"})));
   var redeem=document.getElementById("afRedeemCode");if(redeem)redeem.onclick=function(){redeem.disabled=true;api("/api/account-features/wheel/redeem-code",{method:"POST",body:{code:val("afSpinCode")}}).then(function(r){document.getElementById("afMsg").textContent=r.message+" Hiện có "+r.spins+" lượt.";setTimeout(function(){show("wheel")},700)}).catch(function(e){document.getElementById("afMsg").textContent=e.message;redeem.disabled=false})};
   var btn=document.getElementById("afSpin");if(btn)btn.onclick=function(){btn.disabled=true;var _t0=Date.now(),_wait=function(fn){setTimeout(fn,Math.max(0,5000-(Date.now()-_t0)))}; /* wheel-horizontal-spin5s-v1: hold result until 5s spin ends */
    api("/api/account-features/wheel/spin",{method:"POST",body:{idempotency_key:Date.now()+"-"+Math.random().toString(16).slice(2)}}).then(function(r){var show=function(){document.getElementById("afMsg").textContent="Kết quả: "+r.result.prize_label+(r.result.voucher_code?" · Mã "+r.result.voucher_code:"")+" · Còn "+r.spins+" lượt"};if(window.__anhdevWheelLand)window.__anhdevWheelLand(r.result.prize_label,show);else _wait(show)}).catch(function(e){var showE=function(){document.getElementById("afMsg").textContent=e.message;btn.disabled=false};if(window.__anhdevWheelLand)window.__anhdevWheelLand(null,showE);else _wait(showE)}) /* sold-check-rootfix-v3 */}}).catch(err);
  else if(kind==="support")support(panel,err);
 }
 var afProfileBtn=wrap.querySelector('[data-af="profile"]');if(afProfileBtn)afProfileBtn.classList.add("on");show("profile");
 function val(id){return document.getElementById(id).value}
 function err(e){panel(esc(e.message||e))}
 function support(panel,err){
  Promise.all([api("/api/account-features/support/contact").catch(function(){return{}}),api("/api/account-features/support/tickets")]).then(function(all){var d=all[1];var tg=(all[0]&&/^https:\/\/t\.me\/[A-Za-z0-9_]{5,32}$/.test(all[0].telegram_url||""))?all[0].telegram_url:"https://t.me/koka113";panel('<h4>Hỗ trợ sự cố</h4><p><a class="af-btn" href="'+tg+'" target="_blank" rel="noopener noreferrer">Liên hệ admin (Telegram)</a> <button type="button" class="af-btn" id="afMsgAdmin">Nhắn tin admin</button></p><input class="af-input" id="afSubject" placeholder="Tiêu đề"><select class="af-input" id="afCat"><option value="order">Đơn hàng</option><option value="deposit">Nạp tiền</option><option value="account">Tài khoản</option><option value="general">Khác</option></select><textarea class="af-input" id="afBody" rows="4" placeholder="Mô tả sự cố"></textarea><button class="af-btn" id="afCreateTicket">Gửi yêu cầu</button><div id="afTickets">'+d.items.map(function(t){return'<div class="af-noti"><b>#'+t.id+" "+esc(t.subject)+"</b> · "+esc(t.status)+' <button class="af-btn" data-ticket="'+t.id+'">Xem</button></div>'}).join("")+'</div><div id="afTicketDetail"></div>');
   var afMsg=document.getElementById("afMsgAdmin");if(afMsg)afMsg.onclick=function(){var b=document.getElementById("smBtn");if(b)b.click();else location.hash="#messages"};document.getElementById("afCreateTicket").onclick=function(){api("/api/account-features/support/tickets",{method:"POST",body:{subject:val("afSubject"),category:val("afCat"),message:val("afBody")}}).then(function(){show("support")}).catch(err)};
   document.getElementById("afTickets").onclick=function(ev){var b=ev.target.closest("[data-ticket]");if(!b)return;api("/api/account-features/support/tickets/"+b.dataset.ticket).then(function(x){
    document.getElementById("afTicketDetail").innerHTML="<h4>#"+x.ticket.id+" "+esc(x.ticket.subject)+"</h4>"+x.messages.map(function(m){return'<div class="af-noti"><b>'+esc(m.sender_role)+"</b> "+esc(m.created_at)+"<br>"+esc(m.body)+"</div>"}).join("")+'<textarea class="af-input" id="afReply" rows="3"></textarea><button class="af-btn" id="afSendReply">Trả lời</button>';
    document.getElementById("afSendReply").onclick=function(){api("/api/account-features/support/tickets/"+b.dataset.ticket,{method:"POST",body:{message:val("afReply")}}).then(function(){show("support")}).catch(err)}}).catch(err)}}).catch(err)}
}
function bell(){/* admin-bell-badge-fix-v1: no bell in admin */
 if(/admin\.html$/.test(location.pathname))return;
 if(!token()||document.getElementById("afBell"))return;
 var b=document.createElement("button");b.id="afBell";b.className="af-bell";b.setAttribute("aria-label","Thông báo");b.setAttribute("aria-haspopup","dialog");b.setAttribute("aria-expanded","false");/* notification-close-x-v1 */b.innerHTML='🔔<span class="af-badge" id="afBadge" hidden>0</span>';document.body.appendChild(b);
 var box=document.createElement("div");box.className="af-notis";box.hidden=true;
 box.setAttribute("role","dialog");box.setAttribute("aria-label","Thông báo");
 box.innerHTML='<div class="af-row"><b>Thông báo</b><span class="af-notis-actions"><button class="af-btn af-notis-close" type="button" data-notis-close aria-label="Đóng thông báo" title="Đóng">×</button></span></div><p class="af-muted">Đang tải…</p>';
 document.body.appendChild(box);
 function closeNotis(focusBell){/* notification-close-x-v1 */
  if(box.hidden)return;
  box.hidden=true;
  b.setAttribute("aria-expanded","false");
  if(focusBell)b.focus();
 }
 box.addEventListener("click",function(ev){
  if(ev.target.closest&&ev.target.closest("[data-notis-close]")){
   ev.preventDefault();closeNotis(true);
  }
 });
 document.addEventListener("click",function(ev){
  if(!box.hidden&&!box.contains(ev.target)&&!b.contains(ev.target))closeNotis(false);
 });
 document.addEventListener("keydown",function(ev){
  if((ev.key==="Escape"||ev.key==="Esc")&&!box.hidden){
   ev.preventDefault();ev.stopPropagation();closeNotis(true);
  }
 },true);
 function load(){api("/api/account-features/notifications").then(function(d){var badge=document.getElementById("afBadge");badge.hidden=!d.unread;badge.textContent=d.unread;
  box.innerHTML='<div class="af-row"><b>Thông báo</b><span class="af-notis-actions"><button class="af-btn" id="afReadAll">Đọc tất cả</button><button class="af-btn af-notis-close" type="button" data-notis-close aria-label="Đóng thông báo" title="Đóng">×</button></span></div>'/* notification-close-x-v1 */+(d.items.map(function(n){return'<div class="af-noti '+(n.is_read?"":"unread")+'"><b>'+esc(n.title)+"</b><br>"+esc(n.body)+'<div class="af-muted">'+esc(n.created_at)+'</div><button class="af-btn" data-read="'+n.id+'">Đã đọc</button> <button class="af-btn" data-del="'+n.id+'">Xóa</button>'+((n.kind==="message"&&(/^(#messages)(\/\d+)?$/.test(n.link||"")||/^Tin nhắn mới từ /.test(n.title||"")))?' <button class="af-btn" data-open-chat="'+n.id+'" data-chat-link="'+esc(n.link||"")+'" data-chat-title="'+esc(n.title||"")+'">Mở</button>':(n.link?' <a href="'+esc(n.link)+'">Mở</a>':""))/* notification-open-chat-v1 */+"</div>"}).join("")||"<p>Chưa có thông báo.</p>");
  box.querySelector("#afReadAll").onclick=function(){api("/api/account-features/notifications/read-all",{method:"POST"}).then(load)};
  box.onclick=function(ev){var r=ev.target.closest("[data-read]"),del=ev.target.closest("[data-del]");
   var openChat=ev.target.closest("[data-open-chat]");
   if(openChat){/* notification-open-chat-v1 */
    ev.preventDefault();
    var chatLink=openChat.dataset.chatLink||"",chatTitle=openChat.dataset.chatTitle||"";
    var chatMatch=chatLink.match(/^#messages\/(\d+)$/);
    var sender=chatTitle.replace(/^Tin nhắn mới từ\s+/,"").trim();
    var attempt=function(){
     if(chatMatch&&window.__anhdevOpenChat)return window.__anhdevOpenChat(chatMatch[1]);
     if(sender&&window.__anhdevOpenChatForPeer)return window.__anhdevOpenChatForPeer(sender);
     return null;
    };
    var opened=attempt();
    if(!opened)opened=new Promise(function(resolve,reject){
     setTimeout(function(){var retry=attempt();if(retry)retry.then(resolve,reject);else reject(new Error("Chat chưa sẵn sàng"))},350);
    });
    Promise.resolve(opened).then(function(){
     box.hidden=true;
     return api("/api/account-features/notifications/"+openChat.dataset.openChat+"/read",{method:"POST"});
    }).then(load).catch(function(){box.hidden=false;load()});
    return;
   }

   if(r)api("/api/account-features/notifications/"+r.dataset.read+"/read",{method:"POST"}).then(load);
   if(del)api("/api/account-features/notifications/"+del.dataset.del,{method:"DELETE"}).then(load)}}).catch(function(){})}
 b.onclick=function(){box.hidden=!box.hidden;b.setAttribute("aria-expanded",box.hidden?"false":"true");if(!box.hidden)load()};/* notification-close-x-v1 */load();setInterval(load,60000);
}
function mountAdmin(){
 if(!document.querySelector('a[href="#sec-voucher"]')||document.getElementById("sec-wheel"))return;
 var nav=document.querySelector('a[href="#sec-voucher"]');
 [["sec-wheel","Vòng quay may mắn"],["sec-transactions","Lịch sử giao dịch"],["sec-system","Cài đặt hệ thống"],["sec-support","Hỗ trợ sự cố"],["sec-notify","Gửi thông báo"]].forEach(function(x){
  var a=document.createElement("a");a.className="nav-item";a.href="#"+x[0];a.dataset.nav=x[0];a.innerHTML="<span>"+x[1]+"</span>";nav.parentNode.insertBefore(a,nav.nextSibling);nav=a});
 var main=document.querySelector("main")||document.body;
 var sec=document.createElement("section");sec.className="card section-gap";sec.id="sec-wheel";
 sec.innerHTML='<h3>Vòng quay may mắn</h3><p class="sub">Giải/tỉ lệ/lượt do server quyết định. Mã giảm giá vẫn quản lí ở mục Voucher hiện có.</p><label><input type="checkbox" id="afWheelEnabled"> Bật vòng quay</label><p class="af-muted">Lượt quay chỉ nhận bằng mã hoặc admin cộng. Không tặng lượt miễn phí/theo đơn.</p><input type="hidden" id="afFree" value="0"><input type="hidden" id="afPerOrder" value="0"><input type="hidden" id="afMinOrder" value="0"><label>Giới hạn quay/ngày<input class="af-input" id="afDaily" type="number" min="1"></label><label>Giải JSON [{label,type:none|balance|voucher_fixed|voucher_percent,value,weight}]<textarea class="af-input" id="afPrizes" rows="8"></textarea></label><button class="af-btn" id="afSaveWheel">Lưu vòng quay</button><h4>Tạo mã lượt quay</h4><input class="af-input" id="afCodeCustom" placeholder="Mã tự đặt (để trống tự sinh)"><label>Số mã<input class="af-input" id="afCodeQty" type="number" value="1" min="1" max="500"></label><label>Lượt/mã<input class="af-input" id="afCodeSpins" type="number" value="1" min="1"></label><label>Tổng lần dùng/mã<input class="af-input" id="afCodeMaxUses" type="number" value="1" min="1"></label><label>Mỗi user dùng tối đa<input class="af-input" id="afCodePerUser" type="number" value="1" min="1"></label><label>Hết hạn sau số ngày (0 = không hết hạn)<input class="af-input" id="afCodeDays" type="number" value="0" min="0"></label><button class="af-btn" id="afCreateCodes">Tạo mã</button> <button class="af-btn" id="afLoadCodes">Xem mã</button><div id="afCodesOut"></div><h4>Admin cộng lượt</h4><input class="af-input" id="afGrantUser" placeholder="Username"><input class="af-input" id="afGrantN" type="number" value="1" min="1"><button class="af-btn" id="afGrant">Tặng lượt</button><p id="afWheelMsg"></p>';
 main.appendChild(sec);
 var sec2=document.createElement("section");sec2.className="card section-gap";sec2.id="sec-transactions";
 sec2.innerHTML='<h3>Lịch sử giao dịch gần đây</h3><div class="af-row"><input class="af-input" id="afTxQ" placeholder="Tìm user/loại/mô tả"><button class="af-btn" id="afTxLoad">Tải giao dịch</button></div><div id="afTxOut"></div>';main.appendChild(sec2);
 var sec3=document.createElement("section");sec3.className="card section-gap";sec3.id="sec-system";
 sec3.innerHTML='<h3>Cài đặt hệ thống</h3><label><input type="checkbox" id="afSupportOn"> Bật hỗ trợ</label><label>Telegram hỗ trợ<input class="af-input" id="afSupportTg"></label><label>Thông báo hệ thống<input class="af-input" id="afSiteNotice"></label><button class="af-btn" id="afSaveSystem">Lưu cài đặt</button><p id="afSystemMsg"></p>';main.appendChild(sec3);
 var sec4=document.createElement("section");sec4.className="card section-gap";sec4.id="sec-support";
 sec4.innerHTML='<h3>Hỗ trợ sự cố</h3><button class="af-btn" id="afSupportLoad">Tải ticket</button><div id="afSupportOut"></div><div id="afSupportDetail"></div>';main.appendChild(sec4);
 var sec5=document.createElement("section");sec5.className="card section-gap";sec5.id="sec-notify";
 sec5.innerHTML='<h3>Gửi thông báo</h3><input class="af-input" id="afNotifyUsers" placeholder="Username, cách nhau dấu phẩy"><label><input type="checkbox" id="afNotifyAll"> Gửi tất cả user</label><input class="af-input" id="afNotifyTitle" placeholder="Tiêu đề"><textarea class="af-input" id="afNotifyBody" placeholder="Nội dung"></textarea><input class="af-input" id="afNotifyLink" placeholder="Link https:// hoặc #account"><button class="af-btn" id="afNotifySend">Gửi thông báo</button><p id="afNotifyMsg"></p>';main.appendChild(sec5);
 function v(id){return document.getElementById(id).value}
 api("/api/admin/wheel/config").then(function(d){var c=d.config;document.getElementById("afWheelEnabled").checked=!!c.enabled;document.getElementById("afFree").value=c.free_per_day;document.getElementById("afPerOrder").value=c.spins_per_order;document.getElementById("afMinOrder").value=c.spin_order_min_amount;document.getElementById("afDaily").value=c.daily_spin_limit;document.getElementById("afPrizes").value=JSON.stringify(c.prizes,null,2)}).catch(function(){});
 document.getElementById("afSaveWheel").onclick=function(){try{api("/api/admin/wheel/config",{method:"POST",body:{enabled:document.getElementById("afWheelEnabled").checked,free_per_day:Number(v("afFree")),spins_per_order:Number(v("afPerOrder")),spin_order_min_amount:Number(v("afMinOrder")),daily_spin_limit:Number(v("afDaily")),prizes:JSON.parse(v("afPrizes"))}}).then(function(){document.getElementById("afWheelMsg").textContent="Đã lưu."}).catch(function(e){document.getElementById("afWheelMsg").textContent=e.message})}catch(e){document.getElementById("afWheelMsg").textContent="JSON giải không hợp lệ."}};
 document.getElementById("afGrant").onclick=function(){api("/api/admin/wheel/grant",{method:"POST",body:{username:v("afGrantUser"),spins:Number(v("afGrantN"))}}).then(function(d){document.getElementById("afWheelMsg").textContent="Đã tặng, "+d.username+" có "+d.spins+" lượt."}).catch(function(e){document.getElementById("afWheelMsg").textContent=e.message})};

 document.getElementById("afCreateCodes").onclick=function(){api("/api/admin/wheel/codes",{method:"POST",body:{code:v("afCodeCustom"),quantity:Number(v("afCodeQty")),spins:Number(v("afCodeSpins")),max_uses:Number(v("afCodeMaxUses")),per_user_limit:Number(v("afCodePerUser")),expires_days:Number(v("afCodeDays"))}}).then(function(d){document.getElementById("afCodesOut").innerHTML="<p>Đã tạo:</p><pre>"+esc(d.codes.join("\n"))+"</pre>"}).catch(function(e){document.getElementById("afWheelMsg").textContent=e.message})};
 document.getElementById("afLoadCodes").onclick=function(){api("/api/admin/wheel/codes").then(function(d){document.getElementById("afCodesOut").innerHTML=table(["Mã","Lượt","Đã dùng","Mỗi user","Hết hạn","Trạng thái",""],d.items.map(function(x){return"<tr><td>"+esc(x.code)+"</td><td>"+x.spins+"</td><td>"+x.used_count+"/"+x.max_uses+"</td><td>"+x.per_user_limit+"</td><td>"+esc(x.expires_at||"Không")+"</td><td>"+(x.active?"Bật":"Tắt")+'</td><td><button class="af-btn" data-code-toggle="'+x.id+'">'+(x.active?"Tắt":"Bật")+"</button></td></tr>"}))}).catch(function(e){document.getElementById("afWheelMsg").textContent=e.message})};
 document.getElementById("afCodesOut").onclick=function(ev){var b=ev.target.closest("[data-code-toggle]");if(b)api("/api/admin/wheel/codes/"+b.dataset.codeToggle+"/toggle",{method:"POST"}).then(function(){document.getElementById("afLoadCodes").click()})}; // wheel-code-admin-grant-v1
 document.getElementById("afTxLoad").onclick=function(){api("/api/admin/transactions?page_size=50&q="+encodeURIComponent(v("afTxQ"))).then(function(d){document.getElementById("afTxOut").innerHTML=txTable(d.items,true)}).catch(function(e){document.getElementById("afTxOut").textContent=e.message})};
 api("/api/admin/system-settings").then(function(d){document.getElementById("afSupportOn").checked=d.settings.support_enabled!=="0";document.getElementById("afSupportTg").value=d.settings.support_telegram||"@koka113";document.getElementById("afSiteNotice").value=d.settings.site_notice||""}).catch(function(){});
 document.getElementById("afSaveSystem").onclick=function(){api("/api/admin/system-settings",{method:"POST",body:{support_enabled:document.getElementById("afSupportOn").checked?"1":"0",support_telegram:v("afSupportTg"),site_notice:v("afSiteNotice")}}).then(function(){document.getElementById("afSystemMsg").textContent="Đã lưu."}).catch(function(e){document.getElementById("afSystemMsg").textContent=e.message})};
 document.getElementById("afSupportLoad").onclick=function(){api("/api/admin/support/tickets").then(function(d){document.getElementById("afSupportOut").innerHTML=d.items.map(function(t){return'<div class="af-noti"><b>#'+t.id+" "+esc(t.subject)+"</b> · "+esc(t.username)+" · "+esc(t.status)+' <button class="af-btn" data-admin-ticket="'+t.id+'">Xem</button></div>'}).join("")||"Chưa có ticket."}).catch(function(e){document.getElementById("afSupportOut").textContent=e.message})};
 document.getElementById("afSupportOut").onclick=function(ev){var b=ev.target.closest("[data-admin-ticket]");if(!b)return;api("/api/admin/support/tickets/"+b.dataset.adminTicket).then(function(x){
  document.getElementById("afSupportDetail").innerHTML="<h4>#"+x.ticket.id+" "+esc(x.ticket.subject)+"</h4>"+x.messages.map(function(m){return'<div class="af-noti"><b>'+esc(m.sender_role)+"</b> "+esc(m.created_at)+"<br>"+esc(m.body)+"</div>"}).join("")+'<textarea class="af-input" id="afAdminReply"></textarea><select class="af-input" id="afAdminStatus"><option value="answered">Đã trả lời</option><option value="open">Đang mở</option><option value="closed">Đã đóng</option></select><button class="af-btn" id="afAdminSend">Gửi</button>';
  document.getElementById("afAdminSend").onclick=function(){api("/api/admin/support/tickets/"+b.dataset.adminTicket,{method:"POST",body:{message:v("afAdminReply"),status:v("afAdminStatus")}}).then(function(){document.getElementById("afSupportLoad").click()})}})};
 document.getElementById("afNotifySend").onclick=function(){api("/api/admin/notifications/send",{method:"POST",body:{all:document.getElementById("afNotifyAll").checked,usernames:v("afNotifyUsers").split(",").map(function(x){return x.trim()}).filter(Boolean),title:v("afNotifyTitle"),body:v("afNotifyBody"),link:v("afNotifyLink")}}).then(function(d){document.getElementById("afNotifyMsg").textContent="Đã gửi "+d.sent+" người."}).catch(function(e){document.getElementById("afNotifyMsg").textContent=e.message})};
}
function init(){mountUser();mountAdmin();bell()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
new MutationObserver(function(){mountUser();bell()}).observe(document.documentElement,{childList:true,subtree:true});
})();
/* account-menu-clip-fix-v1 */

/* header-account-dropdown-v1 */
(function(){"use strict";
function afToken(){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){return""}}
function initHeaderAccount(){
 var chip=document.getElementById("userChip");if(!chip)return;chip.querySelectorAll(".af-role-badge,.admin-badge,.role-badge,[data-role-badge]").forEach(function(x,i){if(i)x.remove()});if(chip.dataset.afHeaderInit||document.getElementById("afHeaderMenu"))return;chip.dataset.afHeaderInit="1";
 chip.setAttribute("role","button");chip.setAttribute("tabindex","0");chip.setAttribute("aria-haspopup","menu");chip.setAttribute("aria-expanded","false");chip.setAttribute("aria-controls","afHeaderMenu");
 var icons={profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',password:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',activity:'<path d="M5 4h14v16H5z"/><path d="M9 8h6M9 12h6M9 16h4"/>',balance:'<circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9.5c-.7-1-5.3-1-5.3 1 0 2.7 5.6 1.3 5.6 4 0 2-4.6 2-5.3 1"/>',security:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6Z"/><path d="m9 12 2 2 4-4"/>',wheel:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/>',support:'<path d="M4 5h16v11H9l-5 4Z"/><path d="M8 10h8M8 13h5"/>',logout:'<path d="M10 5H5v14h5"/><path d="M14 8l4 4-4 4M18 12H9"/>'};
 var items=[["profile","Trang cá nhân"],["password","Thay đổi mật khẩu"],["activity","Nhật ký hoạt động"],["balance","Biến động số dư"],["security","Bảo mật"],["wheel","Vòng quay may mắn"],["support","Hỗ trợ sự cố"],["logout","Đăng xuất"]];
 var menu=document.createElement("nav");menu.id="afHeaderMenu";menu.className="af-header-menu";menu.setAttribute("role","menu");menu.setAttribute("aria-label","Menu tài khoản");menu.hidden=true;
 menu.innerHTML=items.map(function(x){return '<button type="button" role="menuitem" data-header-af="'+x[0]+'"><span class="af-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+icons[x[0]]+'</svg></span><span>'+x[1]+'</span></button>'}).join("");
 document.body.appendChild(menu);
 function place(){var r=chip.getBoundingClientRect(),w=Math.min(280,window.innerWidth-24);menu.style.top=Math.round(r.bottom+10)+"px";menu.style.left=Math.round(Math.max(12,Math.min(r.right-w,window.innerWidth-w-12)))+"px"}
 function close(){menu.hidden=true;chip.setAttribute("aria-expanded","false")}
 function toggle(){if(!afToken())return false;var open=menu.hidden;if(open)place();menu.hidden=!open;chip.setAttribute("aria-expanded",String(open));if(open){var first=menu.querySelector("button");if(first)first.focus()}return true}
 chip.addEventListener("click",function(ev){if(toggle()){ev.preventDefault();ev.stopImmediatePropagation()}},true);
 chip.addEventListener("keydown",function(ev){if((ev.key==="Enter"||ev.key===" ")&&afToken()){ev.preventDefault();toggle()}});
 document.addEventListener("click",function(ev){if(!menu.hidden&&!menu.contains(ev.target)&&!chip.contains(ev.target))close()});
 document.addEventListener("keydown",function(ev){if(ev.key==="Escape"&&!menu.hidden){close();chip.focus()}});
 var rafP=0;window.addEventListener("resize",function(){if(menu.hidden||rafP)return;rafP=requestAnimationFrame(function(){rafP=0;if(!menu.hidden)place()})});
 window.addEventListener("scroll",function(){if(!menu.hidden)close()},{passive:true});/* account-menu-lag-color-v1 */
 function openAccount(kind){ /* account-panel-v1 */
  document.dispatchEvent(new CustomEvent("anhdev:account-open",{detail:{kind:kind}}));
 }
 menu.addEventListener("click",function(ev){var b=ev.target.closest("[data-header-af]");if(!b)return;var kind=b.dataset.headerAf;close();openAccount(kind)});
 if(afToken()){
  var api=(window.ANHDEV_BACKEND_URL||"https://api-shoplq.duckdns.org").replace(/\/$/,"");
  fetch(api+"/api/account-features/profile",{headers:{Authorization:"Bearer "+afToken()},credentials:"include"}).then(function(r){return r.ok?r.json():null}).then(function(d){
   var role=d&&d.user&&d.user.role;if(role!=="admin"&&role!=="seller")return;
   chip.querySelectorAll(".af-role-badge,.admin-badge,.role-badge,[data-role-badge]").forEach(function(x){x.remove()});var badge=document.createElement("span");badge.className="af-role-badge"+(role==="seller"?" seller":"");badge.textContent=role.toUpperCase();badge.setAttribute("data-role-badge",role);chip.appendChild(badge);
  }).catch(function(){});
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initHeaderAccount);else initHeaderAccount();
})();
/* remove-discount-menu-v1 */
/* remove-discount-appjs-v1 */
/* duplicate-admin-default-profile-v1 */

/* duplicate-admin-root-v1: one role badge regardless of creator/order */
(function(){"use strict";if(window.__anhdevRoleBadgeGuard)return;window.__anhdevRoleBadgeGuard=1;
function clean(){var chip=document.getElementById("userChip");if(!chip)return;
 var seen=false;chip.querySelectorAll(".af-role-badge,.admin-badge,.role-badge,[data-role-badge]").forEach(function(el){
  var t=(el.textContent||"").replace(/\s+/g," ").trim().toUpperCase();
  if(t!=="ADMIN"&&t!=="SELLER")return;
  if(seen)el.remove();else{seen=true;el.setAttribute("data-role-badge",t.toLowerCase())}})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",clean);else clean();
new MutationObserver(clean).observe(document.documentElement,{childList:true,subtree:true});})();

/* contact-admin-fix-v1 */

/* messaging-auto-reply-v1 */
(function(){"use strict";
function tok(){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){return""}}
function api(path,opt){opt=opt||{};return fetch((window.ANHDEV_API_BASE||"https://api-shoplq.duckdns.org")+path,{method:opt.method||"GET",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tok()},body:opt.body?JSON.stringify(opt.body):undefined}).then(function(r){return r.json().then(function(d){if(!r.ok||d.ok===false)throw new Error(d.message||d.error||"Lỗi");return d})})}
var afAutoReplyTried=false; /* admin-system-flicker-v1 */
function mount(){
 var sec=document.getElementById("sec-system");if(!sec||document.getElementById("afAutoReplyBox")||afAutoReplyTried)return;afAutoReplyTried=true;
 var box=document.createElement("div");box.id="afAutoReplyBox";box.innerHTML='<h4>Tin nhắn tự động</h4><label><input type="checkbox" id="afAutoReplyOn"> Bật trả lời tự động</label><label>Tên shop<input class="af-input" id="afAutoReplyShop"></label><label>Link web<input class="af-input" id="afAutoReplySite"></label><label>Cooldown mỗi hội thoại (giờ)<input class="af-input" id="afAutoReplyCooldown" type="number" min="1" max="720"></label><label>Mẫu tin nhắn<textarea class="af-input" id="afAutoReplyTemplate" rows="7" maxlength="2000"></textarea></label><p class="sub">Chỗ trống: [Tên Shop], [Link web], {username}. Chỉ gửi 1 lần/hội thoại trong thời gian cooldown.</p><button class="af-btn" id="afAutoReplySave">Lưu tin nhắn tự động</button><p id="afAutoReplyMsg"></p>';
 sec.appendChild(box);
 api("/api/admin/messaging-auto-reply").then(function(d){var c=d.config;document.getElementById("afAutoReplyOn").checked=!!c.enabled;document.getElementById("afAutoReplyShop").value=c.shop_name||"";document.getElementById("afAutoReplySite").value=c.website||"";document.getElementById("afAutoReplyCooldown").value=c.cooldown_hours||24;document.getElementById("afAutoReplyTemplate").value=c.template||""}).catch(function(e){var m=document.getElementById("afAutoReplyMsg");if(m)m.textContent="Chưa tải được tin nhắn tự động: "+e.message;}); /* admin-system-flicker-v1: keep box, no observer remount loop */
 document.getElementById("afAutoReplySave").onclick=function(){var v=function(id){return document.getElementById(id).value};api("/api/admin/messaging-auto-reply",{method:"POST",body:{enabled:document.getElementById("afAutoReplyOn").checked,shop_name:v("afAutoReplyShop"),website:v("afAutoReplySite"),cooldown_hours:Number(v("afAutoReplyCooldown")),template:v("afAutoReplyTemplate")}}).then(function(){document.getElementById("afAutoReplyMsg").textContent="Đã lưu."}).catch(function(e){document.getElementById("afAutoReplyMsg").textContent=e.message})};
}
new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});mount();
})();
