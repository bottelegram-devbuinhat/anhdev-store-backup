(function(){"use strict";
var API=(window.ANHDEV_BACKEND_URL||"https://api-shoplq.duckdns.org").replace(/\/$/,""),me=null,current=null,lastId=0,timer=null;
function token(){try{return sessionStorage.getItem("anhdev_web_token")||localStorage.getItem("anhdev_web_token")||""}catch(e){return""}}
function api(p,o){o=o||{};var h={"Content-Type":"application/json"};if(token())h.Authorization="Bearer "+token();return fetch(API+p,{method:o.method||"GET",headers:h,credentials:"include",body:o.body?JSON.stringify(o.body):undefined}).then(function(r){return r.json().catch(function(){return{}}).then(function(d){if(!r.ok)throw new Error(d.message||d.error||("HTTP "+r.status));return d})})}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function label(p){return p?(p.shop_name&&p.role!=="admin"?p.shop_name+" · "+p.username:p.username+(p.role==="admin"?" · Admin":p.role==="seller"?" · Gian hàng":"")):""}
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
 var sw=el("div","smSearch");search=el("input");search.placeholder="Tìm người dùng...";search.oninput=debounce(loadList,300);sw.appendChild(search);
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
function loadList(quiet){if(!token()){list.replaceChildren(empty("Đăng nhập để nhắn tin"));return}
 var q=encodeURIComponent(search.value.trim());
 Promise.all([api("/api/messages/conversations?q="+q),api("/api/messages/contacts?q="+q)]).then(function(all){
  me=all[0].me;var convs=all[0].items,seen={},frag=document.createDocumentFragment();
  convs.forEach(function(c){seen[c.peer.id]=1;frag.appendChild(row(c.peer,c.last_message||"Bắt đầu trò chuyện",c.unread,function(){openConv(c)}))});
  var contacts=all[1].items.filter(function(p){return!seen[p.id]});
  if(contacts.length){var h=el("div","smSub",me.role==="user"?"Admin / gian hàng":"Người dùng");h.style.padding="10px 11px 4px";frag.appendChild(h);
   contacts.forEach(function(p){frag.appendChild(row(p,"Nhấn để nhắn tin",0,function(){start(p)}))})}
  if(!convs.length&&!contacts.length)frag.appendChild(empty("Chưa có cuộc hội thoại nào"));
  list.replaceChildren(frag);pollUnread();
 }).catch(function(e){if(!quiet)err(e)})}
function empty(text){var d=el("div","smEmpty");d.innerHTML='<svg viewBox="0 0 24 24"><path d="M8 18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v1h2a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-3l-4 3v-3H8Zm11-9H8v2h11V9Z"/></svg>';d.appendChild(el("div",null,text));return d}
function start(peer){api("/api/messages/conversations",{method:"POST",body:{peer_id:peer.id}}).then(function(d){openConv(d.conversation)}).catch(err)}
function showList(){current=null;lastId=0;chat.style.display="none";list.style.display="";search.parentNode.style.display="";back.style.display="none";title.textContent="Tin nhắn";loadList()}
function openConv(c){current=c;lastId=0;msgs.replaceChildren();list.style.display="none";search.parentNode.style.display="none";chat.style.display="flex";back.style.display="";title.textContent=label(c.peer);loadMsgs();input.focus()}
function addMsg(m){var d=el("div","smMsg"+(me&&m.sender_id===me.id?" mine":""));d.append(el("div",null,m.body),el("div","smTime",(m.created_at||"").replace("T"," ").slice(0,16)));msgs.appendChild(d);lastId=Math.max(lastId,m.id)}
function loadMsgs(quiet){if(!current)return;api("/api/messages/conversations/"+current.id+"?after_id="+lastId).then(function(d){
 me=d.me;current=d.conversation;title.textContent=label(current.peer);
 if(d.items.length){d.items.forEach(addMsg);msgs.scrollTop=msgs.scrollHeight}pollUnread();
}).catch(function(e){if(!quiet)err(e)})}
function sendMsg(){var text=input.value.trim();if(!text||!current)return;input.value="";
 api("/api/messages/conversations/"+current.id+"/send",{method:"POST",body:{body:text}}).then(function(d){addMsg(d.message);msgs.scrollTop=msgs.scrollHeight}).catch(function(e){input.value=text;err(e)})}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();
