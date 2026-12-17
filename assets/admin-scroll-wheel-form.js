/* admin-scroll-wheel-form-v1 */
(function(){
"use strict";
var TARGET=/^sec-(orders|audit|deposits|users|stock|combo|voucher|support|referral|checklog|checkmanage|check|transactions|wheel|system|notify|seller|sold|bulk|manual|music|loginhist|revenue|features|fee|proxy|scan)$/;
function wrapTables(root){
 (root||document).querySelectorAll("section[id^='sec-'] table").forEach(function(t){
  var sec=t.closest("section[id^='sec-']");
  if(!sec||!TARGET.test(sec.id)||t.closest(".admin-scroll-frame")||t.closest("[role='dialog'],.modal"))return;
  var p=t.parentElement;
  if(p&&p!==sec&&p.children.length===1&&/auto|scroll/.test(getComputedStyle(p).overflowY+getComputedStyle(p).overflowX)){p.classList.add("admin-scroll-frame");return}
  var f=document.createElement("div");f.className="admin-scroll-frame";f.setAttribute("tabindex","0");f.setAttribute("aria-label","Bảng cuộn");
  t.parentNode.insertBefore(f,t);f.appendChild(t);
 });
}
var TYPES=[["none","Không trúng"],["balance","Cộng tiền vào ví"],["voucher_fixed","Voucher giảm tiền"],["voucher_percent","Voucher giảm %"]];
var form=null,rowsEl=null,errorEl=null,totalEl=null,lastJson="",dirty=false;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function field(labelText,control){var l=el("label",null,labelText);l.appendChild(control);return l}
function makeRow(p){
 p=p||{label:"",type:"none",value:0,weight:1};
 var row=el("div","af-prize-row");
 var label=el("input");label.type="text";label.maxLength=80;label.placeholder="VD: 10.000đ vào ví";label.value=p.label||"";label.dataset.f="label";
 var type=el("select");type.dataset.f="type";
 TYPES.forEach(function(x){var o=el("option",null,x[1]);o.value=x[0];type.appendChild(o)});
 type.value=TYPES.some(function(x){return x[0]===p.type})?p.type:"none";
 var value=el("input");value.type="number";value.min="0";value.step="1";value.value=Number(p.value)||0;value.dataset.f="value";
 var weight=el("input");weight.type="number";weight.min="0.01";weight.step="any";weight.value=Number(p.weight)||1;weight.dataset.f="weight";
 var chance=el("input","af-prize-chance");chance.type="number";chance.min="0";chance.max="100";chance.step="any";chance.dataset.f="chance";chance.title="Tỉ lệ % — sửa được, trọng số tự đổi theo";chance.style.width="84px"; /* wheel-label-percent-v1 */
 var actions=el("div","af-prize-actions");
 var dup=el("button",null,"Nhân bản");dup.type="button";dup.title="Nhân bản giải này";
 var del=el("button",null,"Xoá");del.type="button";del.title="Xoá giải này";
 dup.onclick=function(){var d=readRow(row);var n=makeRow(d);row.after(n);dirty=true;refresh();n.querySelector("[data-f=label]").focus()};
 del.onclick=function(){if(rowsEl.children.length<=1){showError("Phải có ít nhất 1 giải.");return}row.remove();dirty=true;refresh()};
 actions.append(dup,del);
 row.append(field("Tên giải",label),field("Loại giải",type),field("Giá trị",value),field("Trọng số",weight),field("Tỉ lệ (%)",chance),actions);
 [label,type,value,weight].forEach(function(c){c.addEventListener("input",function(){dirty=true;refresh()});c.addEventListener("change",function(){dirty=true;refresh()})});
 chance.addEventListener("input",function(){applyChance(row,false)});
 chance.addEventListener("change",function(){applyChance(row,true)});
 syncRow(row);return row;
}
function syncRow(row){
 var type=row.querySelector("[data-f=type]").value,value=row.querySelector("[data-f=value]");
 value.disabled=type==="none";if(type==="none")value.value=0;
 value.max=type==="voucher_percent"?"100":"";
 value.placeholder=type==="voucher_percent"?"1–100 (%)":type==="none"?"0":"Số tiền (đ)";
}
function readRow(row){
 return{label:row.querySelector("[data-f=label]").value.trim(),type:row.querySelector("[data-f=type]").value,
 value:Number(row.querySelector("[data-f=value]").value),weight:Number(row.querySelector("[data-f=weight]").value)};
}
function collect(){
 var out=[],seen={},errors=[];
 Array.prototype.forEach.call(rowsEl.children,function(row,i){
  syncRow(row);var p=readRow(row),n=i+1;
  row.querySelectorAll("input,select").forEach(function(c){c.classList.remove("af-invalid")});
  function bad(f,m){row.querySelector("[data-f="+f+"]").classList.add("af-invalid");errors.push("Giải "+n+": "+m)}
  if(!p.label)bad("label","chưa nhập tên giải.");
  else if(seen[p.label.toLowerCase()])bad("label","tên giải bị trùng.");
  seen[p.label.toLowerCase()]=1;
  if(p.type!=="none"&&(!Number.isInteger(p.value)||p.value<=0))bad("value","giá trị phải là số nguyên lớn hơn 0.");
  if(p.type==="voucher_percent"&&p.value>100)bad("value","voucher % tối đa 100.");
  if(!(p.weight>0)||!isFinite(p.weight))bad("weight","trọng số phải lớn hơn 0.");
  if(p.type==="none")p.value=0;
  out.push(p);
 });
 if(!out.length)errors.push("Phải có ít nhất 1 giải.");
 return{prizes:out,errors:errors};
}
function showError(m){if(errorEl)errorEl.textContent=m||"";var msg=document.getElementById("afWheelMsg");if(msg&&m)msg.textContent=m}
function applyChance(row,final){ /* wheel-label-percent-v1: % -> weight, others fixed */
 var c=row.querySelector("[data-f=chance]"),pct=Number(c.value);
 if(!isFinite(pct))return;
 if(final)pct=Math.min(99.9,Math.max(0.1,pct));
 else if(!(pct>0&&pct<100))return;
 var others=0;Array.prototype.forEach.call(rowsEl.children,function(r){if(r!==row){var w=Number(r.querySelector("[data-f=weight]").value);if(w>0)others+=w}});
 if(!(others>0)){c.value=100;return}
 var w=pct/(100-pct)*others;
 row.querySelector("[data-f=weight]").value=Math.round(w*10000)/10000;
 dirty=true;refresh();
 if(final)c.value=(Math.round(pct*10)/10);
}
function refresh(){
 if(!rowsEl)return;
 var total=0;Array.prototype.forEach.call(rowsEl.children,function(r){syncRow(r);var w=Number(r.querySelector("[data-f=weight]").value);if(w>0)total+=w});
 Array.prototype.forEach.call(rowsEl.children,function(r){var w=Number(r.querySelector("[data-f=weight]").value),c=r.querySelector(".af-prize-chance");if(document.activeElement!==c)c.value=total>0&&w>0?(w/total*100).toFixed(1).replace(/\.0$/,""):""});
 if(totalEl)totalEl.textContent="Tổng trọng số: "+(total||0)+" · Sửa Trọng số hoặc Tỉ lệ (%) đều được, hai ô tự đồng bộ.";
}
function populate(prizes){
 rowsEl.textContent="";
 (Array.isArray(prizes)&&prizes.length?prizes:[{label:"Chúc may mắn lần sau",type:"none",value:0,weight:1}]).forEach(function(p){rowsEl.appendChild(makeRow(p))});
 dirty=false;refresh();
}
function buildWheelForm(){
 var ta=document.getElementById("afPrizes");
 if(!ta||document.getElementById("afPrizeForm"))return !!ta;
 var label=ta.closest("label");
 form=el("div","af-prize-form");form.id="afPrizeForm";
 var head=el("div","af-prize-head");
 ["Tên giải","Loại giải","Giá trị","Trọng số","Tỉ lệ",""].forEach(function(x){head.appendChild(el("span",null,x))});
 rowsEl=el("div");rowsEl.id="afPrizeRows";
 errorEl=el("p","af-prize-error");errorEl.setAttribute("role","alert");
 var foot=el("div","af-prize-foot"),add=el("button","af-prize-add","+ Thêm giải");add.type="button";
 totalEl=el("span","af-prize-total");
 add.onclick=function(){var r=makeRow({label:"",type:"balance",value:1000,weight:1});rowsEl.appendChild(r);dirty=true;refresh();r.querySelector("[data-f=label]").focus()};
 foot.append(add,totalEl);form.append(head,rowsEl,errorEl,foot);
 if(label){label.style.display="none";label.after(form)}else{ta.style.display="none";ta.after(form)}
 populate([]);
 lastJson=ta.value;
 setInterval(function(){
  if(dirty||ta.value===lastJson)return;
  try{var p=JSON.parse(ta.value||"[]");lastJson=ta.value;populate(p)}catch(e){/* keep rows; save validation reports */}
 },400);
 return true;
}
document.addEventListener("click",function(e){
 if(!e.target.closest||!e.target.closest("#afSaveWheel"))return;
 if(!buildWheelForm())return;
 var r=collect();
 if(r.errors.length){e.preventDefault();e.stopImmediatePropagation();showError(r.errors[0]);var bad=document.querySelector(".af-prize-row .af-invalid");if(bad)bad.focus();return}
 showError("");
 var ta=document.getElementById("afPrizes");
 ta.value=JSON.stringify(r.prizes);lastJson=ta.value;dirty=false;
},true);
function init(){wrapTables(document);buildWheelForm()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
(function(){var t=0;new MutationObserver(function(){if(document.hidden||t)return;t=setTimeout(function(){t=0;if(!document.hidden)(function(){wrapTables(document);buildWheelForm()})()},700)}).observe(document.documentElement,{childList:true,subtree:true})})()/*admin-perf-throttle-v1*/;
window.__afPrizeForm={collect:function(){return collect()},populate:populate};
})();
