(function(){"use strict";
var API=(window.ANHDEV_BACKEND_URL||"https://api-shoplq.duckdns.org").replace(/\/$/,""),me=null,current=null,lastId=0,timer=null;
function token(){try{var t="";return t||sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(_){return""}}}/* seller-messaging-auth-v1 */
function api(p,o){o=o||{};var h={"Content-Type":"application/json"};if(token())h.Authorization="Bearer "+token();return fetch(API+p,{method:o.method||"GET",headers:h,credentials:"include",body:o.body?JSON.stringify(o.body):undefined}).then(function(r){return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.message||d.error||("HTTP "+r.status));return d})})}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function label(p){return p?((p.shop_name&&p.role!=="admin"?p.shop_name+" · "+p.username:p.username+(p.role==="admin"?" · Admin":p.role==="seller"?" · Gian hàng":"")))+(p.relation==="buyer_seller"?(p.role==="seller"?" · Đã mua hàng":" · Khách đã mua"):""):""}
/* buyer-seller-messaging-v1 */
var btn,panel,list,search,chat,msgs,input,note,title,back,badge,presenceBar,typingBar,receipt;
function build(){if(document.getElementById("smBtn"))return;
 btn=el("button");btn.id="smBtn";btn.title="Tin nhắn";btn.setAttribute("aria-label","Tin nhắn");
 btn.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.9 2 11.7c0 2.7 1.4 5.1 3.7 6.6-.2 1.2-.7 2.6-1.5 3.7 2-.2 3.9-1 5.2-1.9.8.2 1.7.3 2.6.3 5.5 0 10-3.9 10-8.7S17.5 3 12 3Z"/></svg>';
 badge=el("span",null,"");badge.id="smBadge";btn.appendChild(badge);
 panel=el("section");panel.id="smPanel";
 var head=el("div","smHead");back=el("button","smIcon","‹");back.style.display="none";title=el("b",null,"Tin nhắn");
 var expand=el("button","smIcon smExpand","⛶");expand.type="button";/* messaging-expand-v1 */
expand.title="Phóng to";expand.setAttribute("aria-label","Phóng to tin nhắn");
expand.setAttribute("aria-pressed","false");
function setExpanded(on){on=!!on;panel.classList.toggle("smExpanded",on);
 document.body.classList.toggle("smExpandedLock",on);
 expand.textContent=on?"🗗":"⛶";expand.title=on?"Thu nhỏ":"Phóng to";
 expand.setAttribute("aria-label",on?"Thu nhỏ tin nhắn":"Phóng to tin nhắn");
 expand.setAttribute("aria-pressed",String(on));
 if(on&&current)setTimeout(function(){msgs.scrollTop=msgs.scrollHeight},60)}
panel._smCollapse=function(){setExpanded(false)};
expand.onclick=function(){setExpanded(!panel.classList.contains("smExpanded"))};
document.addEventListener("keydown",function(e){
 if(e.key==="Escape"&&panel.classList.contains("open")&&panel.classList.contains("smExpanded")){
  e.preventDefault();setExpanded(false);expand.focus()}});
 var close=el("button","smIcon","×");close.onclick=toggle;
 head.append(back,title,expand,close);
 var sw=el("div","smSearch");search=el("input");search.placeholder="Tìm người dùng...";search.type="search";search.autocomplete="off";search.oninput=debounce(function(){loadList()},300);search.onkeydown=function(e){if(e.key==="Enter"){e.preventDefault();loadList()}else if(e.key==="Escape"&&search.value){search.value="";loadList()}};sw.appendChild(search);
 note=el("div","smNote");list=el("div");list.id="smList";
 chat=el("div");chat.id="smChat";msgs=el("div");msgs.id="smMsgs";
 var comp=el("div","smComposer");input=el("textarea");input.rows=1;input.maxLength=2000;input.placeholder="Nhập tin nhắn...";
 var send=el("button","smSend","Gửi");send.onclick=sendMsg;
 input.onkeydown=function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMsg()}};input.oninput=onTypingInput;input.onblur=function(){sendTyping(false)};
 comp.append(input,send);receipt=el("div");receipt.id="smReceipt";typingBar=el("div");typingBar.id="smTypingBar";typingBar.setAttribute("aria-live","polite");chat.append(msgs,receipt,typingBar,comp);
 presenceBar=el("div");presenceBar.id="smPresenceBar";presenceBar.setAttribute("aria-live","polite");panel.append(head,presenceBar,sw,note,list,chat);document.body.append(btn,panel);
 btn.onclick=toggle;back.onclick=showList;
 if(location.hash==="#messages")setTimeout(function(){if(!panel.classList.contains("open"))toggle()},300);
 pollUnread();setInterval(pollUnread,15000);
}
function debounce(fn,ms){var t;return function(){clearTimeout(t);t=setTimeout(fn,ms)}}
function err(e){note.textContent=e.message||String(e);note.style.display="block";setTimeout(function(){note.style.display="none"},5000)}
function toggle(){panel.classList.toggle("open");if(panel.classList.contains("open")){if(current)loadMsgs();else loadList();startPoll()}else{stopPoll();if(panel._smCollapse)panel._smCollapse()}}
function startPoll(){stopPoll();timer=setInterval(function(){if(!panel.classList.contains("open"))return;if(current)loadMsgs(true);else loadList(true)},5000)}
function stopPoll(){if(timer)clearInterval(timer);timer=null}
function pollUnread(){if(!token()||!badge)return;api("/api/messages/unread").then(function(d){badge.textContent=d.unread_total>99?"99+":d.unread_total;badge.style.display=d.unread_total?"grid":"none"}).catch(function(){})}
function row(peer,sub,unread,onclick,convId){var r=el("button","smRow"),aw=el("span","smAvaWrap"),a=el("span","smAva",(peer.username||"?").slice(0,1).toUpperCase()),m=el("span","smMeta");
 r.setAttribute("data-peer-id",peer.id);if(convId)r.setAttribute("data-conv-id",convId);r.setAttribute("data-base-sub",sub||"");
 var p=presenceById[peer.id];aw.append(a,el("span","smDot"+(p&&p.online?" on":"")));
 m.append(el("div","smName",label(peer)),el("div","smSub",sub||""),presenceLine(peer.id));r.append(aw,m);if(unread)r.appendChild(el("span","smUnread",unread>99?"99+":unread));r.onclick=onclick;return r}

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
   convs.forEach(function(c){frag.appendChild(row(c.peer,c.last_message||"Bắt đầu trò chuyện",c.unread,function(){openConv(c)},c.id))})}
  if(contacts.length){frag.appendChild(sectionHead(me&&me.role==="admin"?"Người dùng":"Liên hệ"));
   contacts.forEach(function(p){frag.appendChild(row(p,p.unread?("Chưa đọc "+p.unread+" tin"):"Nhấn để nhắn tin",p.unread||0,function(){start(p)}))})}
  var failed=all.filter(function(x){return x.status==="rejected"});
  if(!convs.length&&!contacts.length){
   var e1=empty(failed.length?"Không tải được danh sách tin nhắn":raw?("Không tìm thấy “"+raw+"”"):"Chưa có cuộc hội thoại nào");
   if(typeof contactAdmin==="function")e1.appendChild(contactAdmin());frag.appendChild(e1)}
  list.replaceChildren(frag);list.scrollTop=keepTop;pollUnread();refreshListPresence();
  if(failed.length&&!quiet)err(failed[0].reason);
 })}
function empty(text){var d=el("div","smEmpty");d.innerHTML='<svg viewBox="0 0 24 24"><path d="M8 18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v1h2a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-3l-4 3v-3H8Zm11-9H8v2h11V9Z"/></svg>';d.appendChild(el("div",null,text));return d}
function contactAdmin(){var a=el("a","smContactAdmin","Liên hệ admin (Telegram)");a.href="https://t.me/koka113";a.target="_blank";a.rel="noopener noreferrer";return a}
function start(peer){api("/api/messages/conversations",{method:"POST",body:{peer_id:peer.id}}).then(function(d){openConv(d.conversation)}).catch(err)}
function showList(){panel.classList.remove("smInChat");sendTyping(false);current=null;lastId=0;lastOwnMsgId=0;peerReadMsgId=0;peerReadAt=null;chat.style.display="none";list.style.display="";search.parentNode.style.display="";back.style.display="none";title.textContent="Tin nhắn";if(typeof grantBox!=="undefined"&&grantBox)grantBox.style.display="";setPresenceBar(null);setTypingBar(false);updateReceipt();loadList()}
function openConv(c){panel.classList.add("smInChat");sendTyping(false);current=c;lastId=0;lastOwnMsgId=0;peerReadMsgId=0;peerReadAt=null;msgs.querySelectorAll(".smMsg").forEach(function(n){n.remove()});list.style.display="none";search.parentNode.style.display="none";if(typeof grantBox!=="undefined"&&grantBox)grantBox.style.display="none";chat.style.display="flex";back.style.display="";title.textContent=label(c.peer);setPresenceBar(c.peer&&presenceById[c.peer.id]);setTypingBar(false);updateReceipt();loadMsgs();refreshState();input.focus()}
function addMsg(m){var mine=!!(me&&m.sender_id===me.id);var d=el("div","smMsg"+(mine?" mine":""));d.setAttribute("data-msg-id",m.id);d.append(el("div",null,m.body),el("div","smTime",(window.AnhDevTime&&m.created_at?AnhDevTime.formatVN(m.created_at,false):(m.created_at||"").replace("T"," ").slice(0,16)) /* server-time-vn-v1 */));msgs.appendChild(d);lastId=Math.max(lastId,m.id);if(mine){lastOwnMsgId=Math.max(lastOwnMsgId,m.id);if(m.read_at){peerReadMsgId=Math.max(peerReadMsgId,m.id);peerReadAt=m.read_at}}updateReceipt()}
function loadMsgs(quiet){if(!current)return;api("/api/messages/conversations/"+current.id+"?after_id="+lastId).then(function(d){
 me=d.me;current=d.conversation;title.textContent=label(current.peer);refreshState();
 if(d.items.length){d.items.forEach(addMsg);msgs.scrollTop=msgs.scrollHeight}pollUnread();
}).catch(function(e){if(!quiet)err(e)})}
function sendMsg(){var text=input.value.trim();if(!text||!current)return;input.value="";sendTyping(false);
 api("/api/messages/conversations/"+current.id+"/send",{method:"POST",body:{body:text}}).then(function(d){addMsg(d.message);msgs.scrollTop=msgs.scrollHeight;refreshState()}).catch(function(e){input.value=text;err(e)})}

function openChatById(cid){/* notification-open-chat-v1 */
 cid=parseInt(cid,10);
 if(!cid||!token())return Promise.reject(new Error("Không mở được cuộc trò chuyện"));
 if(!panel)build();
 if(panel&&!panel.classList.contains("open"))panel.classList.add("open");
 startPoll();
 return api("/api/messages/conversations/"+cid).then(function(d){
  me=d.me||me;
  if(!d.conversation)throw new Error("Không tìm thấy cuộc trò chuyện");
  openConv(d.conversation);
  try{history.replaceState(null,"","#messages/"+cid)}catch(e){}
  pollUnread();
  return d.conversation;
 }).catch(function(e){err(e);throw e});
}
function openChatForPeer(username){/* notification-open-chat-v1 */
 username=String(username||"").trim();
 if(!username||!token())return Promise.reject(new Error("Không xác định được người gửi"));
 return api("/api/messages/conversations").then(function(d){
  var items=(d&&d.items)||[],found=null;
  for(var i=0;i<items.length;i++){
   var p=items[i]&&items[i].peer;
   if(p&&String(p.username||"").toLowerCase()===username.toLowerCase()){found=items[i];break}
  }
  if(!found)throw new Error("Không tìm thấy cuộc trò chuyện với "+username);
  return openChatById(found.id);
 });
}
window.__anhdevOpenChat=openChatById;
window.__anhdevOpenChatForPeer=openChatForPeer;
function openChatFromHash(){
 var m=String(location.hash||"").match(/^#messages\/(\d+)$/);
 if(m)openChatById(m[1]).catch(function(){});
}
window.addEventListener("hashchange",openChatFromHash);
window.addEventListener("anhdev:open-chat",function(ev){
 var d=(ev&&ev.detail)||{};
 if(d.conversationId)openChatById(d.conversationId).catch(function(){});
 else if(d.username)openChatForPeer(d.username).catch(function(){});
});
setTimeout(openChatFromHash,350);

/* messaging-presence-typing-seen-v1 */
var presenceById={},convStateById={},stateTimer=null,stateBusy=false,stateBackoff=0,listPresenceBusy=false;
var typingActive=false,typingSentAt=0,typingStopTimer=null,lastOwnMsgId=0,peerReadMsgId=0,peerReadAt=null;
function presenceText(p){
 if(!p)return"";
 if(p.online)return"Đang hoạt động";
 if(!p.last_seen_at)return"Không hoạt động";
 var ago=p.last_active_seconds_ago;
 if(ago==null){var t=Date.parse(String(p.last_seen_at).replace(" ","T")+"Z");ago=isNaN(t)?null:Math.max(0,Math.floor(((window.AnhDevTime?AnhDevTime.now():Date.now())-t)/1000)) /* server-time-vn-v1 */}
 if(ago==null)return"Không hoạt động";
 if(ago<3600)return"Hoạt động "+Math.max(1,Math.floor(ago/60))+" phút trước";
 if(ago<86400)return"Hoạt động "+Math.floor(ago/3600)+" giờ trước";
 if(ago<604800)return"Hoạt động "+Math.floor(ago/86400)+" ngày trước";
 try{return"Hoạt động "+new Intl.DateTimeFormat("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date(String(p.last_seen_at).replace(" ","T")+"Z"))}catch(e){return"Không hoạt động"}
}
function presenceLine(peerId){
 var p=presenceById[peerId],wrap=el("div","smPresence"),dot=el("span","smDot"+(p&&p.online?" on":""));
 wrap.append(dot,el("span",null,presenceText(p)||"Không hoạt động"));
 return wrap;
}
function fmtSeenTime(v){
 if(!v)return"";
 try{return new Intl.DateTimeFormat("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(window.AnhDevTime?AnhDevTime.parse(v):Date.parse(String(v).replace(" ","T")+"Z")))}catch(e){return String(v).slice(11,16)} /* server-time-vn-v1 */
}
function updateReceipt(){
 if(!receipt)return;if(typeof msgs!=="undefined"&&msgs&&receipt.parentNode!==msgs)msgs.appendChild(receipt);if(receipt.dataset)delete receipt.dataset.zaloSig;
 if(!current||!lastOwnMsgId){receipt.style.display="none";receipt.textContent="";return}
 receipt.style.display="flex";
 receipt.textContent=peerReadMsgId>=lastOwnMsgId?("Đã xem"+(peerReadAt?" "+fmtSeenTime(peerReadAt):"")):"Đã gửi";
}
function setTypingBar(on){
 if(!typingBar)return;if(typeof msgs!=="undefined"&&msgs&&typingBar.parentNode!==msgs)msgs.appendChild(typingBar);if(on&&typingBar.dataset)delete typingBar.dataset.zaloSig;
 typingBar.style.display=on?"flex":"none";
 if(on&&current&&current.peer){
  typingBar.replaceChildren(el("span",null,(current.peer.username||"")+" đang nhập"),el("span","smTypingDots"));
 }
}
function setPresenceBar(p){
 if(!presenceBar)return;
 if(!current){presenceBar.style.display="none";presenceBar.replaceChildren();return}
 presenceBar.style.display="";
 presenceBar.replaceChildren(el("span","smDot"+(p&&p.online?" on":"")),el("span",null,presenceText(p)||"Không hoạt động"));
}
function applyConvState(st){
 if(!st)return;
 convStateById[st.conversation_id]=st;
 if(st.peer&&st.peer.id)presenceById[st.peer.id]=st.peer;
 if(current&&current.id===st.conversation_id){
  peerReadMsgId=st.peer_last_read_message_id||0;peerReadAt=st.peer_last_read_at||null;
  setPresenceBar(st.peer);setTypingBar(!!st.peer_typing);updateReceipt();
 }
 refreshRowPresence();
}
function refreshRowPresence(){
 if(!list)return;
 list.querySelectorAll(".smRow[data-peer-id]").forEach(function(r){
  var pid=r.getAttribute("data-peer-id"),cid=r.getAttribute("data-conv-id");
  var line=r.querySelector(".smPresence");
  if(line)line.replaceWith(presenceLine(pid));
  var sub=r.querySelector(".smSub"),base=r.getAttribute("data-base-sub")||"";
  if(sub){
   var st=cid?convStateById[cid]:null;
   if(st&&st.peer_typing)sub.textContent="Đang nhập…";
   else if(st&&me&&st.last_sender_id===me.id&&st.last_message_id&&st.peer_last_read_message_id>=st.last_message_id)
    sub.textContent=base+(base?" · ":"")+"Đã xem";
   else sub.textContent=base;
  }
 });
}
function refreshListPresence(){
 if(listPresenceBusy||!token()||!panel||!panel.classList.contains("open")||document.visibilityState!=="visible"||current)return;
 var peerIds=[],convIds=[];
 list.querySelectorAll(".smRow[data-peer-id]").forEach(function(r){
  var pid=r.getAttribute("data-peer-id"),cid=r.getAttribute("data-conv-id");
  if(pid&&peerIds.indexOf(pid)<0)peerIds.push(pid);
  if(cid&&convIds.indexOf(cid)<0)convIds.push(cid);
 });
 if(!peerIds.length&&!convIds.length)return;
 listPresenceBusy=true;
 var jobs=[];
 if(peerIds.length)jobs.push(api("/api/messages/presence?ids="+peerIds.slice(0,100).join(",")).then(function(d){
  (d.items||[]).forEach(function(p){presenceById[p.id]=p});
 }).catch(function(){}));
 if(convIds.length)jobs.push(api("/api/messages/state?conversation_ids="+convIds.slice(0,100).join(",")).then(function(d){
  (d.items||[]).forEach(function(st){
   convStateById[st.conversation_id]=st;
   if(st.peer&&st.peer.id)presenceById[st.peer.id]=st.peer;
  });
 }).catch(function(){}));
 Promise.all(jobs).then(function(){listPresenceBusy=false;refreshRowPresence()});
}
function refreshState(){
 if(stateBusy||!current||!token()||!panel||!panel.classList.contains("open")||document.visibilityState!=="visible")return;
 var cid=current.id;stateBusy=true;
 api("/api/messages/conversations/"+cid+"/state").then(function(d){
  stateBusy=false;stateBackoff=0;
  if(current&&current.id===cid)applyConvState(d.state);
 }).catch(function(){stateBusy=false;stateBackoff=Math.min(15000,(stateBackoff||2000)*2)});
}
function heartbeat(){
 if(!token()||document.visibilityState!=="visible")return;
 api("/api/messages/presence",{method:"POST",body:{}}).catch(function(){});
}
function sendTyping(on){
 if(!current||!token())return;
 if(on){
  var now=Date.now();
  if(typingActive&&now-typingSentAt<1500)return;
  typingActive=true;typingSentAt=now;
 }else{
  if(!typingActive)return;
  typingActive=false;
 }
 api("/api/messages/conversations/"+current.id+"/typing",{method:"POST",body:{typing:!!on}}).catch(function(){});
}
function onTypingInput(){
 if(!current)return;
 if(!input.value.trim()){sendTyping(false);return}
 sendTyping(true);
 if(typingStopTimer)clearTimeout(typingStopTimer);
 typingStopTimer=setTimeout(function(){sendTyping(false)},3500);
}
setTimeout(heartbeat,800);
setInterval(heartbeat,30000);
setInterval(function(){
 if(stateBackoff){stateBackoff-=2000;if(stateBackoff>0)return;stateBackoff=0}
 refreshState();
},1200);
setInterval(refreshListPresence,12000);
document.addEventListener("visibilitychange",function(){
 if(document.visibilityState==="visible"){heartbeat();refreshState();refreshListPresence()}
 else sendTyping(false);
});
window.addEventListener("focus",heartbeat);
window.addEventListener("pagehide",function(){sendTyping(false)});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();

/* contact-admin-fix-v1 */

/* messaging-zalo-presence-v1 */
(function(){"use strict";
if(window.__anhdevZaloPresence)return;window.__anhdevZaloPresence=true;
function q(s,r){return (r||document).querySelector(s)}
function qa(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function txt(e){return e?String(e.textContent||"").replace(/\s+/g," ").trim():""}
function initial(name){var m=String(name||"").match(/[A-Za-zÀ-ỹ0-9]/);return m?m[0].toUpperCase():"?"}
function peerName(panel){
 var b=q(".smHead b",panel),t=txt(b);
 if(!t||t==="Tin nhắn")return "";
 return t.split("·")[0].trim();
}
function visible(e){return !!e&&e.style.display!=="none"&&txt(e)!==""}
var lastTypingSig="";
function ensureHeader(panel){
 var head=q(".smHead",panel);if(!head)return null;
 var wrap=q(".smZaloHead",head),title=q("b",head);
 if(!title)return null;
 if(!wrap){
  wrap=document.createElement("div");wrap.className="smZaloHead";
  var ava=document.createElement("span");ava.className="smZaloHeadAva";
  var ini=document.createElement("span");ini.className="smZaloHeadInitial";
  var dot=document.createElement("span");dot.className="smZaloHeadDot";
  ava.appendChild(ini);ava.appendChild(dot);
  var meta=document.createElement("span");meta.className="smZaloHeadMeta";
  var status=document.createElement("span");status.className="smZaloStatus";
  status.setAttribute("aria-live","polite");
  head.insertBefore(wrap,title);meta.appendChild(title);meta.appendChild(status);
  wrap.appendChild(ava);wrap.appendChild(meta);
 }
 return wrap;
}
function syncHeader(panel){
 var wrap=ensureHeader(panel);if(!wrap)return;
 var name=peerName(panel),presence=q("#smPresenceBar",panel),
     typing=q("#smTypingBar",panel);
 wrap.classList.toggle("is-list",!name);
 if(!name)return;
 q(".smZaloHeadInitial",wrap).textContent=initial(name);
 var ptxt=txt(presence),online=!!q(".smDot.on",presence)||/^Đang hoạt động/.test(ptxt);
 q(".smZaloHeadDot",wrap).classList.toggle("on",online);
 var status=q(".smZaloStatus",wrap),isTyping=visible(typing)&&/đang nhập/.test(txt(typing));
 status.textContent=isTyping?"Đang nhập…":ptxt;
 status.classList.toggle("is-online",!isTyping&&online);
 status.classList.toggle("is-typing",isTyping);
 status.style.display=status.textContent?"":"none";
}
function statusText(e,re){var m=txt(e).match(re);return m?m[0]:""}
function syncReceipt(panel,name){
 var receipt=q("#smReceipt",panel),msgs=q("#smMsgs",panel);
 if(!receipt||!msgs)return;
 if(receipt.parentNode!==msgs)msgs.appendChild(receipt);
 var seen=statusText(receipt,/Đã xem(?: \d{1,2}:\d{2})?/),
     sent=seen?"":statusText(receipt,/Đã gửi/),
     sig=(seen||sent)+"|"+initial(name);
 if(receipt.dataset.zaloSig===sig)return;
 receipt.dataset.zaloSig=sig;
 receipt.classList.toggle("is-seen",!!seen);
 receipt.classList.toggle("is-sent",!!sent);
 if(seen){
  var ava=document.createElement("span");ava.className="smSeenAva";
  ava.textContent=initial(name);ava.title=name?("Đã xem bởi "+name):"Đã xem";
  var label=document.createElement("span");label.textContent=seen;
  receipt.replaceChildren(ava,label);
 }else if(sent){
  var check=document.createElement("span");check.className="smSentCheck";
  check.textContent="✓";
  var label2=document.createElement("span");label2.textContent=sent;
  receipt.replaceChildren(check,label2);
 }
}
function syncTyping(panel,name){
 var typing=q("#smTypingBar",panel),msgs=q("#smMsgs",panel);
 if(!typing||!msgs)return;
 if(typing.parentNode!==msgs)msgs.appendChild(typing);
 var raw=statusText(typing,/.+? đang nhập/),sig=raw+"|"+initial(name);
 if(raw&&typing.dataset.zaloSig!==sig){
  typing.dataset.zaloSig=sig;
  var ava=document.createElement("span");ava.className="smTypingAva";
  ava.textContent=initial(name);
  var bubble=document.createElement("span");bubble.className="smTypingBubble";
  for(var i=0;i<3;i++){var d=document.createElement("i");bubble.appendChild(d)}
  var sr=document.createElement("span");sr.className="smSrOnly";
  sr.textContent=raw+"…";
  typing.replaceChildren(ava,bubble,sr);
 }
 if(visible(typing)&&sig&&sig!==lastTypingSig){
  lastTypingSig=sig;msgs.scrollTop=msgs.scrollHeight;
 }
 if(!visible(typing))lastTypingSig="";
}
function keepTailOrder(panel){
 var msgs=q("#smMsgs",panel),receipt=q("#smReceipt",panel),
     typing=q("#smTypingBar",panel);
 if(!msgs||!receipt||!typing)return;
 var kids=Array.prototype.slice.call(msgs.children||[]);
 if(kids[kids.length-2]!==receipt||kids[kids.length-1]!==typing){
  msgs.appendChild(receipt);msgs.appendChild(typing);
 }
}
function syncRows(panel){
 qa(".smRow",panel).forEach(function(row){
  var presence=q(".smPresence",row),sub=q(".smSub",row),name=q(".smName",row);
  var online=!!q(".smDot.on",row)||/^Đang hoạt động/.test(txt(presence));
  row.classList.toggle("is-online",online);
  if(presence)presence.classList.toggle("is-online",online);
  if(sub){
   var st=txt(sub);
   row.classList.toggle("is-typing",/^Đang nhập/.test(st));
   sub.classList.toggle("smSubTyping",/^Đang nhập/.test(st));
   if(/Đã xem$/.test(st)&&!q(".smSeenAva",sub)){
    var ava=document.createElement("span");ava.className="smSeenAva smSeenAvaMini";
    ava.textContent=initial(txt(name).split("·")[0]);
    sub.appendChild(ava);
   }
  }
 });
}
function syncMessages(panel,name){
 var list=qa(".smMsg",panel),lastPeer=null;
 list.forEach(function(m){
  m.classList.remove("smPeerLast");
  if(!m.classList.contains("mine"))lastPeer=m;
  var time=q(".smTime",m),tt=txt(time),match=tt.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/);
  if(time&&match&&!time.dataset.zaloTime){
   time.dataset.zaloTime="1";time.title=tt;time.textContent=match[2];
  }
 });
 if(lastPeer){
  lastPeer.classList.add("smPeerLast");
  lastPeer.setAttribute("data-initial",initial(name));
 }
}
function sync(){
 var panel=q("#smPanel");if(!panel)return false;
 var name=peerName(panel);
 syncHeader(panel);syncReceipt(panel,name);syncTyping(panel,name);
 keepTailOrder(panel);syncRows(panel);syncMessages(panel,name);
 return true;
}
window.__anhdevZaloPresenceSync=sync;
var queued=false;
function queue(){
 if(queued)return;queued=true;
 var run=function(){queued=false;sync()};
 if(window.requestAnimationFrame)requestAnimationFrame(run);
 else setTimeout(run,0);
}
function boot(){
 if(!sync()){setTimeout(boot,400);return}
 var panel=q("#smPanel");
 if(window.MutationObserver&&panel){
  new MutationObserver(queue).observe(panel,
   {childList:true,subtree:true,characterData:true});
 }
 setInterval(sync,1500);
}
if(document.readyState==="loading")
 document.addEventListener("DOMContentLoaded",boot);
else boot();
})();

/* messaging-time-layout-v1 */
(function(){"use strict";
if(window.__anhdevMsgTimeLayout)return;window.__anhdevMsgTimeLayout=true;
function fixTime(e){
 if(!e||e.dataset.msgTimeLayout)return;
 var raw=String(e.textContent||"").replace(/\s+/g," ").trim(),
     m=raw.match(/^(?:\d{4}-\d{2}-\d{2}[ T])?(\d{1,2}:\d{2})(?::\d{2})?$/);
 if(!m)return;
 e.dataset.msgTimeLayout="1";
 if(raw!==m[1]){e.title=raw;e.setAttribute("aria-label",raw)}
 e.textContent=m[1];
}
function sync(root){
 var scope=root&&root.querySelectorAll?root:document;
 Array.prototype.forEach.call(scope.querySelectorAll(".smTime"),fixTime);
 if(root&&root.classList&&root.classList.contains("smTime"))fixTime(root);
}
window.__anhdevMsgTimeLayoutSync=sync;
function boot(){
 sync(document);
 var panel=document.querySelector("#smPanel");
 if(window.MutationObserver&&panel){
  new MutationObserver(function(records){
   records.forEach(function(r){
    Array.prototype.forEach.call(r.addedNodes||[],function(n){
     if(n&&n.nodeType===1)sync(n);
    });
   });
  }).observe(panel,{childList:true,subtree:true});
 }
}
if(document.readyState==="loading")
 document.addEventListener("DOMContentLoaded",boot);
else boot();
})();
/* messaging-typing-seen-show-v1 */
