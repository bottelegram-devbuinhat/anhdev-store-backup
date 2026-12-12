(function(){"use strict";
var API=(window.ANHDEV_BACKEND_URL||"https://api-shoplq.duckdns.org").replace(/\/$/,""),me=null,current=null,lastId=0,timer=null;
function token(){try{var t=typeof window.__anhdevToken==="function"?window.__anhdevToken():"";return t||sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(_){return""}}}/* seller-messaging-auth-v1 */
function api(p,o){o=o||{};var h={"Content-Type":"application/json"};if(token())h.Authorization="Bearer "+token();return fetch(API+p,{method:o.method||"GET",headers:h,credentials:"include",body:o.body?JSON.stringify(o.body):undefined}).then(function(r){return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.message||d.error||("HTTP "+r.status));return d})})}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function label(p){return p?((p.shop_name&&p.role!=="admin"?p.shop_name+" · "+p.username:p.username+(p.role==="admin"?" · Admin":p.role==="seller"?" · Gian hàng":"")))+(p.relation==="buyer_seller"?(p.role==="seller"?" · Đã mua hàng":" · Khách đã mua"):""):""}
/* buyer-seller-messaging-v1 */
var btn,panel,list,search,chat,msgs,input,note,title,back,badge;
function build(){if(document.getElementById("smBtn"))return;
 btn=el("button");btn.id="smBtn";btn.title="Tin nhắn";btn.setAttribute("aria-label","Tin nhắn");
 btn.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.9 2 11.7c0 2.7 1.4 5.1 3.7 6.6-.2 1.2-.7 2.6-1.5 3.7 2-.2 3.9-1 5.2-1.9.8.2 1.7.3 2.6.3 5.5 0 10-3.9 10-8.7S17.5 3 12 3Z"/></svg>';
 badge=el("span",null,"");badge.id="smBadge";btn.appendChild(badge);
 panel=el("section");panel.id="smPanel";
 var head=el("div","smHead");back=el("button","smIcon","‹");back.style.display="none";title=el("b",null,"Tin nhắn");
 var expand=el("button","smIcon","⛶");expand.title="Mở rộng";expand.onclick=function(){panel.style.width=panel.style.width==="min(560px,calc(100vw - 24px))"?"":"min(560px,calc(100vw - 24px))"};
 var close=el("button","smIcon","×");close.onclick=toggle;
 head.append(back,title,expand,close);
 var sw=el("div","smSearch");search=el("input");search.placeholder="Tìm người dùng...";search.type="search";search.autocomplete="off";search.oninput=debounce(function(){loadList()},300);search.onkeydown=function(e){if(e.key==="Enter"){e.preventDefault();loadList()}else if(e.key==="Escape"&&search.value){search.value="";loadList()}};sw.appendChild(search);
 note=el("div","smNote");list=el("div");list.id="smList";
 chat=el("div");chat.id="smChat";msgs=el("div");msgs.id="smMsgs";
 var comp=el("div","smComposer");input=el("textarea");input.rows=1;input.maxLength=2000;input.placeholder="Nhập tin nhắn...";
 var send=el("button","smSend","Gửi");send.onclick=sendMsg;
 input.onkeydown=function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMsg()}};
 comp.append(input,send);chat.append(msgs,comp);
 panel.append(head,sw,note,list,chat);document.body.append(btn,panel);
 btn.onclick=toggle;back.onclick=showList;
 if(location.hash==="#messages")setTimeout(function(){if(!panel.classList.contains("open"))toggle()},300);
 pollUnread();setInterval(pollUnread,15000);
}
function debounce(fn,ms){var t;return function(){clearTimeout(t);t=setTimeout(fn,ms)}}
function err(e){note.textContent=e.message||String(e);note.style.display="block";setTimeout(function(){note.style.display="none"},5000)}
function toggle(){panel.classList.toggle("open");if(panel.classList.contains("open")){if(current)loadMsgs();else loadList();startPoll()}else stopPoll()}
function startPoll(){stopPoll();timer=setInterval(function(){if(!panel.classList.contains("open"))return;if(current)loadMsgs(true);else loadList(true)},5000)}
function stopPoll(){if(timer)clearInterval(timer);timer=null}
function pollUnread(){if(!token()||!badge)return;api("/api/messages/unread").then(function(d){badge.textContent=d.unread_total>99?"99+":d.unread_total;badge.style.display=d.unread_total?"grid":"none"}).catch(function(){})}
function row(peer,sub,unread,onclick){var r=el("button","smRow"),a=el("span","smAva",(peer.username||"?").slice(0,1).toUpperCase()),m=el("span","smMeta");
 m.append(el("div","smName",label(peer)),el("div","smSub",sub||""));r.append(a,m);if(unread)r.appendChild(el("span","smUnread",unread>99?"99+":unread));r.onclick=onclick;return r}

var grantBox=null,listSeq=0,listSig="";
function grantUI(){if(!me||me.role!=="admin")return;if(grantBox)return;/* messaging-panel-logic-scroll-v1 */
 grantBox=el("details","smGrant");
 var sum=el("summary","smGrantH","Quản trị · Cấp quyền nhắn tin");
 var body=el("div","smGrantBody");
 var hint=el("div","smSub","Cho phép một user nhắn với seller/người nhận được chọn.");
 var u=el("input");u.placeholder="Username user";u.autocomplete="off";
 var p=el("input");p.placeholder="Username seller/người nhận";p.autocomplete="off";
 var b=el("button","smSend smGrantBtn","Cấp quyền");var listBox=el("div","smGrantList");var loaded=false;
 function load(){api("/api/admin/messages/grants").then(function(d){loaded=true;listBox.replaceChildren();
  (d.items||[]).forEach(function(g){var r=el("div","smGrantRow");r.append(el("span",null,g.user.username+" ↔ "+g.peer.username));
   var x=el("button",null,"Thu hồi");x.onclick=function(){api("/api/admin/messages/grants/"+g.id,{method:"DELETE"}).then(load).catch(err)};
   r.appendChild(x);listBox.appendChild(r)});
  if(!(d.items||[]).length)listBox.appendChild(el("div","smSub","Chưa cấp quyền cho ai"))}).catch(err)}
 grantBox.addEventListener("toggle",function(){if(grantBox.open&&!loaded)load()});
 b.onclick=function(){if(!u.value.trim()||!p.value.trim()){err(new Error("Nhập đủ hai username"));return}
  api("/api/admin/messages/grants",{method:"POST",body:{username:u.value.trim(),peer_username:p.value.trim()}})
   .then(function(){u.value=p.value="";load();listSig="";loadList(true)}).catch(err)};
 body.append(hint,u,p,b,listBox);grantBox.append(sum,body);
 panel.insertBefore(grantBox,chat)}
function sectionHead(text){var h=el("div","smSectionH",text);return h}
function loadList(quiet){if(!token()){var e0=empty("Đăng nhập để nhắn tin");if(typeof contactAdmin==="function")e0.appendChild(contactAdmin());list.replaceChildren(e0);return}
 var raw=search.value.trim(),q=encodeURIComponent(raw),seq=++listSeq,keepTop=quiet?list.scrollTop:0;
 Promise.allSettled([api("/api/messages/conversations?q="+q),api("/api/messages/contacts?q="+q)]).then(function(all){
  if(seq!==listSeq)return;
  var convData=all[0].status==="fulfilled"?all[0].value:null;
  var contactData=all[1].status==="fulfilled"?all[1].value:null;
  me=(convData&&convData.me)||(contactData&&contactData.me)||me;if(me)grantUI();
  var convs=((convData&&convData.items)||[]).filter(function(c){return c&&c.peer});
  var seen={};convs.forEach(function(c){seen[c.peer.id]=1});
  var contacts=((contactData&&contactData.items)||[]).filter(function(p){return p&&!seen[p.id]});
  var sig=raw+"|"+JSON.stringify([convs,contacts,me&&me.role]);
  if(quiet&&sig===listSig){pollUnread();return}
  listSig=sig;
  var frag=document.createDocumentFragment();
  if(convs.length){frag.appendChild(sectionHead("Hội thoại"));
   convs.forEach(function(c){frag.appendChild(row(c.peer,c.last_message||"Bắt đầu trò chuyện",c.unread,function(){openConv(c)}))})}
  if(contacts.length){frag.appendChild(sectionHead(me&&me.role==="admin"?"Người dùng":"Liên hệ"));
   contacts.forEach(function(p){frag.appendChild(row(p,p.unread?("Chưa đọc "+p.unread+" tin"):"Nhấn để nhắn tin",p.unread||0,function(){start(p)}))})}
  var failed=all.filter(function(x){return x.status==="rejected"});
  if(!convs.length&&!contacts.length){
   var e1=empty(failed.length?"Không tải được danh sách tin nhắn":raw?("Không tìm thấy “"+raw+"”"):"Chưa có cuộc hội thoại nào");
   if(typeof contactAdmin==="function")e1.appendChild(contactAdmin());frag.appendChild(e1)}
  list.replaceChildren(frag);list.scrollTop=keepTop;pollUnread();
  if(failed.length&&!quiet)err(failed[0].reason);
 })}
function empty(text){var d=el("div","smEmpty");d.innerHTML='<svg viewBox="0 0 24 24"><path d="M8 18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v1h2a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-3l-4 3v-3H8Zm11-9H8v2h11V9Z"/></svg>';d.appendChild(el("div",null,text));return d}
function contactAdmin(){var a=el("a","smContactAdmin","Liên hệ admin (Telegram)");a.href="https://t.me/koka113";a.target="_blank";a.rel="noopener noreferrer";return a}
function start(peer){api("/api/messages/conversations",{method:"POST",body:{peer_id:peer.id}}).then(function(d){openConv(d.conversation)}).catch(err)}
function showList(){current=null;lastId=0;chat.style.display="none";list.style.display="";if(grantBox)grantBox.style.display="";search.parentNode.style.display="";back.style.display="none";title.textContent="Tin nhắn";loadList()}
function openConv(c){current=c;lastId=0;msgs.replaceChildren();list.style.display="none";if(grantBox)grantBox.style.display="none";search.parentNode.style.display="none";chat.style.display="flex";back.style.display="";title.textContent=label(c.peer);loadMsgs();input.focus()}
function addMsg(m){var d=el("div","smMsg"+(me&&m.sender_id===me.id?" mine":""));d.append(el("div",null,m.body),el("div","smTime",(m.created_at||"").replace("T"," ").slice(0,16)));msgs.appendChild(d);lastId=Math.max(lastId,m.id)}
function loadMsgs(quiet){if(!current)return;api("/api/messages/conversations/"+current.id+"?after_id="+lastId).then(function(d){
 me=d.me;current=d.conversation;title.textContent=label(current.peer);
 if(d.items.length){d.items.forEach(addMsg);msgs.scrollTop=msgs.scrollHeight}pollUnread();
}).catch(function(e){if(!quiet)err(e)})}
function sendMsg(){var text=input.value.trim();if(!text||!current)return;input.value="";
 api("/api/messages/conversations/"+current.id+"/send",{method:"POST",body:{body:text}}).then(function(d){addMsg(d.message);msgs.scrollTop=msgs.scrollHeight}).catch(function(e){input.value=text;err(e)})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();

/* contact-admin-fix-v1 */
