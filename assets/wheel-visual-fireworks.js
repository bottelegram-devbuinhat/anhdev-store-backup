/* wheel-visual-fireworks-v1: SVG disc (no conic-gradient jaggies),
   hub text contained, 5.2s ease-out spin, fireworks on win. */
(function(){"use strict";if(window.__anhdevWheelVF)return;window.__anhdevWheelVF=1;
var COLORS=["#0e7a5f","#f3d27a","#fff3d6","#12836a","#e8a33d","#0b3d30","#f7e3ac","#35c4a0"];
var reduced=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
var css="#afWheel{transform:none!important;transition:none!important;background:none!important;border:0!important;outline:0!important;box-shadow:none!important;overflow:visible!important;font-size:0!important}"
+"#afWheel::before,#afWheel::after{content:none!important}"
+".wvf-wrap{position:relative;width:100%;height:100%}"
+".wvf-disc{position:absolute;inset:0;will-change:transform;transform:translateZ(0);backface-visibility:hidden;filter:drop-shadow(0 16px 32px rgba(11,46,37,.35))}"
+".wvf-disc svg{display:block;width:100%;height:100%;shape-rendering:geometricPrecision;text-rendering:optimizeLegibility}"
+".wvf-pointer{position:absolute;top:-24px;left:50%;transform:translateX(-50%);z-index:3;width:0;height:0;border:13px solid transparent;border-top:20px solid #d98a16;filter:drop-shadow(0 3px 3px rgba(0,0,0,.25))}"
+".wvf-hub{position:absolute;inset:29%;z-index:2;border-radius:50%;background:#fffdf4;border:3px solid #d9b45b;box-shadow:0 4px 14px rgba(0,0,0,.18);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:6%;box-sizing:border-box;text-align:center;color:#0b2e25;font-family:'Be Vietnam Pro',system-ui,sans-serif;line-height:1.15;overflow:hidden}"
+".wvf-hub b{font-size:clamp(9px,3.2vw,12px);font-weight:900;letter-spacing:.03em;white-space:nowrap}"
+".wvf-hub span{font-size:clamp(10px,3.6vw,13px);font-weight:800;white-space:nowrap}"
+".wvf-fire{position:fixed;inset:0;z-index:10000;pointer-events:none}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function prizes(w){ /* wheel-radial-labels-v1: read only the Giải: <p>, never whole parent (button text leaked into last label) */
 var p=w.parentElement,labels=[];
 if(p)Array.prototype.forEach.call(p.children,function(c){
  var t=(c.textContent||"").trim();
  if(c.tagName==="P"&&/^Giải:/.test(t))
   labels=t.replace(/^Giải:\s*/,"").split("·").map(function(x){
    return x.replace(/Quay ngay.*$/,"").replace(/Lượt quay chỉ.*$/,"").trim()
   }).filter(Boolean);});
 return labels;
}
function segPath(i,n){
 var a0=(i/n)*Math.PI*2-Math.PI/2,a1=((i+1)/n)*Math.PI*2-Math.PI/2,R=148,C=150;
 function pt(a){return (C+R*Math.cos(a)).toFixed(2)+" "+(C+R*Math.sin(a)).toFixed(2)}
 return "M"+C+" "+C+" L"+pt(a0)+" A"+R+" "+R+" 0 0 1 "+pt(a1)+" Z";
}
function build(w){
 if(w._wvf)return;
 var txt=w.textContent||"",sp=(txt.match(/(\d+)\s*lượt/)||[])[1];
 var labels=prizes(w),n=labels.length||8,parts=[];w._wvfLabels=labels; /* wheel-land-result-v1 */
 for(var i=0;i<n;i++){
  parts.push('<path d="'+segPath(i,n)+'" fill="'+COLORS[i%COLORS.length]+'" stroke="#fff8e6" stroke-width="2" stroke-linejoin="round"/>');
  var lab=labels.length?labels[i]:"";
  if(lab){ /* wheel-radial-labels-v1: radial label along segment, reading hub->rim like ref image */
   var ang=((i+.5)/n)*Math.PI*2-Math.PI/2, dark=([0,3,5,7].indexOf(i)>=0);
   var lx=(150+103*Math.cos(ang)).toFixed(1), ly=(150+103*Math.sin(ang)).toFixed(1);
   var rdeg=(((i+.5)/n)*360-90).toFixed(1);
   /* wheel-small-labels-v1: smaller text, auto-fit inside segment band */
   var words=lab.split(/\s+/),lines=[""];
   words.forEach(function(wd){var cur=lines[lines.length-1];
    if(cur&&((cur+" "+wd).length>11)&&lines.length<2)lines.push(wd);
    else lines[lines.length-1]=cur?cur+" "+wd:wd;});
   if(lines.join(" ").length>22)lines[1]=lines[1].slice(0,9)+"…";
   var maxlen=Math.max.apply(null,lines.map(function(x){return x.length}));
   var fs=Math.max(7.5,Math.min(9.5,Math.round((68/(maxlen*0.62))*2)/2));
   var tsp=lines.map(function(ln,k){return '<tspan x="'+lx+'" dy="'+(k===0?(lines.length>1?-1.5:3.5):11.5)+'">'+esc(ln)+"</tspan>"}).join("");
   parts.push('<text class="wvf-lab" data-rot="'+rdeg+'" transform="rotate('+rdeg+' '+lx+' '+ly+')" x="'+lx+'" y="'+ly+'" text-anchor="middle" font-family="Be Vietnam Pro,system-ui,sans-serif" font-size="'+fs+'" font-weight="800" fill="'+(dark?"#fffdf4":"#0b2e25")+'">'+tsp+"</text>");}
 }
 w.innerHTML='<div class="wvf-wrap"><div class="wvf-pointer"></div><div class="wvf-disc"><svg viewBox="0 0 300 300" role="img" aria-label="Vòng quay may mắn">'
  +'<circle cx="150" cy="150" r="149" fill="#0b3d30"/><circle cx="150" cy="150" r="144" fill="none" stroke="#d9b45b" stroke-width="3"/>'
  +parts.join("")+'</svg></div><div class="wvf-hub"><b>VÒNG QUAY</b><span>'+(sp!=null?esc(sp)+" lượt":"")+"</span></div></div>";
 w._wvf=1;w._wvfSpins=sp;
}
var spinning=false,rot=0,pendingFire=false,SPIN_MS=5000; /* wheel-horizontal-spin5s-v1 */
function setAngle(w,deg){
 var disc=w.querySelector(".wvf-disc");
 if(disc)disc.style.transform="rotate("+deg+"deg)";
 /* wheel-radial-labels-v1: labels are radial in the disc, they rotate with it */
}
var spinStart=0,waitRaf=0,landCb=null; /* sold-check-rootfix-v3 */
function normLab(s){return String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"")}
function spinAnim(w){
 if(!w.querySelector(".wvf-disc")||spinning)return;spinning=true;
 spinStart=Date.now();landCb=null;
 var last=null;
 function frame(now){
  if(!spinning)return;
  if(last===null)last=now;
  rot+=(now-last)*0.45;last=now; /* waiting spin until server result */
  setAngle(w,rot);
  waitRaf=requestAnimationFrame(frame);
 }
 waitRaf=requestAnimationFrame(frame);
}
window.__anhdevWheelLand=function(label,cb){
 var w=document.getElementById("afWheel");
 if(!w||!spinning){if(cb)cb();return}
 if(waitRaf)cancelAnimationFrame(waitRaf);
 var labels=w._wvfLabels||[],n=labels.length||8,idx=-1;
 for(var i=0;i<labels.length;i++)if(normLab(labels[i])===normLab(label)){idx=i;break}
 if(idx<0){ /* unknown label: stop where it is, never fake a segment */
  setAngle(w,rot);spinning=false;if(cb)cb();return}
 /* segment idx centre sits ((idx+.5)/n)*360 clockwise from top;
    pointer is at top, so final rot mod 360 must cancel that */
 var centre=((idx+.5)/n)*360;
 var targetMod=((360-centre)%360+360)%360;
 var from=rot;
 var target=from+1440;
 target+=((targetMod-target)%360+360)%360;
 var dur=Math.max(1400,SPIN_MS-(Date.now()-spinStart));
 var t0=null;
 function frame(now){
  if(t0===null)t0=now;
  var t=Math.min((now-t0)/dur,1);
  var p=1-Math.pow(1-t,2.2);
  setAngle(w,from+(target-from)*p);
  if(t<1){requestAnimationFrame(frame);return}
  rot=target;setAngle(w,rot);spinning=false;
  if(pendingFire){pendingFire=false;fireworks()}
  if(cb)cb();
 }
 requestAnimationFrame(frame);
};
function fireworks(){
 if(reduced)return;
 var cv=document.createElement("canvas");cv.className="wvf-fire";document.body.appendChild(cv);
 var ctx=cv.getContext("2d");cv.width=innerWidth;cv.height=innerHeight;
 var cols=["#f3d27a","#35c4a0","#e8a33d","#fff3d6","#0e7a5f","#ff8a5c"],ps=[],bursts=0,t0=performance.now();
 function burst(){
  var x=cv.width*(.2+Math.random()*.6),y=cv.height*(.2+Math.random()*.35);
  for(var i=0;i<70;i++){var a=Math.random()*Math.PI*2,v=2+Math.random()*5;
   ps.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-1,life:60+Math.random()*40,c:cols[i%cols.length]});}
 }
 burst();
 (function frame(now){
  ctx.clearRect(0,0,cv.width,cv.height);
  if(now-t0>500&&bursts<2){bursts++;burst()}
  ps=ps.filter(function(p){return p.life>0});
  ps.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.vy+=.06;p.vx*=.985;p.life--;
   ctx.globalAlpha=Math.max(p.life/90,0);ctx.fillStyle=p.c;
   ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,Math.PI*2);ctx.fill();});
  ctx.globalAlpha=1;
  if(now-t0<2800&&ps.length)requestAnimationFrame(frame);else cv.remove();
 })(t0);
}
var lastMsg="";
function tick(){
 var w=document.getElementById("afWheel");if(w){build(w);if(!spinning)setAngle(w,rot);
  /* wheel-horizontal-spin5s-v1: remove visible prize list under wheel (labels already built) */
  var par=w.parentElement;
  if(par)Array.prototype.forEach.call(par.children,function(c){
   if(c.tagName==="P"&&/^Giải:/.test((c.textContent||"").trim()))c.remove();});}
 var msg=document.getElementById("afMsg");
 if(msg&&msg.textContent&&msg.textContent!==lastMsg){
  var t=msg.textContent;lastMsg=t;
  if(/Kết quả:/.test(t)&&!/trượt|không trúng|chưa trúng|hết lượt|lỗi/i.test(t)){if(spinning)pendingFire=true;else fireworks()}
 }
}
document.addEventListener("click",function(e){
 var b=e.target.closest&&e.target.closest("#afSpin");
 if(b&&!b.disabled){var w=document.getElementById("afWheel");if(w){build(w);spinAnim(w)}return}
 /* wheel-horizontal-spin5s-v1: clicking wheel centre spins too */
 if(e.target.closest&&e.target.closest("#afWheel")){
  var sb=document.getElementById("afSpin");
  if(sb&&!sb.disabled)sb.click();}
},true);
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",tick);else tick();
var _t=0;new MutationObserver(function(){if(_t)return;_t=setTimeout(function(){_t=0;tick()},400)})
 .observe(document.documentElement,{childList:true,subtree:true,characterData:true});
})();
