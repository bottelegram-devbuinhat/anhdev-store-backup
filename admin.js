"use strict";
/* A = URL API backend. T = JWT phiên admin (chỉ RAM, không lưu trữ). U = user đang đăng nhập. */

const A = "https://api-shoplq.duckdns.org";
let T = "";
window.AnhDevAuth = window.__anhdevAuthClient ? window.__anhdevAuthClient(function(){ return T; }) : null; /* procurveux-auth-v1 */
let U = null;
/* Loc role: usersCache = danh sach user da load (loc client-side, khong
   goi API moi); roleFilter = all|user|admin|seller; usersLoaded = da
   tai danh sach lan nao chua. */
let usersCache = [];
let usersLoaded = false;
let roleFilter = "all";
/* Don da ban: soldCache = danh sach da load (loc/sap xep client-side);
   soldSortAsc = false la moi nhat o tren; soldCheckMap = trang thai
   check-ban theo ma acc (clean/banned/unknown/error/no_check/...). */
let soldCache = [];
let soldLoaded = false;
let soldSortAsc = false;
let soldCheckMap = {};
let soldCheckErrorMap = {};
/* Lich su dang nhap: histCache + bo loc ket qua (all/ok/fail). */
let histCache = [];
let histLoaded = false;
let histFilter = "all";
let checkPollTimer = null;
let checkElapsedTimer = null;
let rangePollTimer = null;

function el(i){ return document.getElementById(i); }
function ce(t, c, x){
  let n = document.createElement(t);
  if (c) n.className = c;
  if (x != null) n.textContent = x;
  return n;
}
function clr(n){ while (n.firstChild) n.removeChild(n.firstChild); }
function fmt(n){ return Number(n).toLocaleString("vi-VN"); }
function fmtTime(ts){
  /* Backend lưu giờ UTC dạng "YYYY-MM-DD HH:MM:SS" — đổi sang giờ Việt Nam
     (Asia/Ho_Chi_Minh, UTC+7; VN không có giờ mùa hè nên cộng thẳng 7 giờ),
     giữ nguyên dạng đầy đủ để bảng không đổi cột. Sai định dạng thì trả
     nguyên chuỗi gốc, không vỡ trang. */
  if (!ts) return "";
  var m = String(ts).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return String(ts);
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) + 7 * 3600 * 1000);
  if (isNaN(d.getTime())) return String(ts);
  function p(n){ return (n < 10 ? "0" : "") + n; }
  var out = d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()) + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds());
  /* admin-visible-fixes-v1: danh dau gio da doi VN, lop quet DOM khong doi lai lan 2. */
  try { (window.__anhdevTzDone = window.__anhdevTzDone || new Set()).add(out); } catch (e) {}
  return out;
}
let lastToastMsg="",lastToastAt=0;
function err(w,m){let n=el(w);if(n)n.textContent=m||"";if(m)toast(m,false);}

function ic(a){
  let s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  a.forEach(function(p){
    let n = document.createElementNS("http://www.w3.org/2000/svg", p[0]);
    let b = p[1];
    for (let k in b) n.setAttribute(k, b[k]);
    s.appendChild(n);
  });
  return s;
}

function tbl(h, r){
  let w = ce("div", "table-wrap");
  let t = ce("table");
  if (h) {
    let a = ce("thead");
    let b = ce("tr");
    h.forEach(function(c){
      let d = ce("th", c.c || "");
      d.textContent = c.t || "";
      b.appendChild(d);
    });
    a.appendChild(b);
    t.appendChild(a);
  }
  let y = ce("tbody");
  r.forEach(function(row){
    let q = ce("tr");
    row.forEach(function(c){
      let d = ce("td", c.c || "");
      if (c.e) d.appendChild(c.e);
      else d.textContent = c.t == null ? "" : String(c.t);
      q.appendChild(d);
    });
    y.appendChild(q);
  });
  t.appendChild(y);
  w.appendChild(t);
  return w;
}

function emptyBox(m, a){
  let w = ce("div", "empty");
  if (a) w.appendChild(ic(a));
  w.appendChild(ce("p", "", m));
  return w;
}

function kv(pairs){
  return pairs.map(function(p){
    return [{ t: p[0] }, { t: p[1], c: p[2] || "" }];
  });
}

/* Badge trang thai kieu TailAdmin (pill nen tint nhat). */
function badge(t, tone){
  return ce("span", "badge badge-" + (tone || "gray"), t);
}
function roleBadge(r){
  return badge(r, r === "admin" ? "brand" : (r === "seller" ? "warning" : "gray"));
}

  /* [Anh 2026-12-09] Nhan loi check chi tiet. Backend tra error_label;
     map nay chi fallback khi API cu chi co error_code/status. */
  var CHECK_ERROR_LABELS = {
    LOGIN_REJECTED:"Sai tài khoản/mật khẩu", INVALID_CREDENTIALS:"Sai tài khoản/mật khẩu",
    WRONG_PASSWORD:"Sai mật khẩu", INVALID_PASSWORD:"Sai mật khẩu",
    ACCOUNT_NOT_FOUND:"Tài khoản không tồn tại", NO_ACCOUNT:"Tài khoản không tồn tại",
    ACCOUNT_DELETED:"Tài khoản đã bị xóa/không còn tồn tại",
    CAPTCHA_REQUIRED:"Garena yêu cầu xác minh CAPTCHA",
    AUTH_CHALLENGE_REQUIRED:"Garena yêu cầu xác minh bảo mật",
    SECURITY_VERIFICATION_BLOCKED:"Garena chặn xác minh bảo mật",
    ACCOUNT_SECURITY_RESTRICTION:"Tài khoản bị khóa bảo mật", ACCOUNT_LOCKED:"Tài khoản bị khóa bảo mật",
    AUTH_RATE_LIMITED:"Garena giới hạn đăng nhập, thử lại sau", RATE_LIMITED:"Garena giới hạn đăng nhập, thử lại sau",
    LOGIN_ORIGIN_BLOCKED:"Garena chặn IP/proxy đăng nhập", IP_BLOCKED:"Garena chặn IP/proxy đăng nhập",
    GARENA_BLOCKED:"Garena chặn IP/proxy đăng nhập", AUTH_SERVER_REJECTED:"Garena từ chối đăng nhập",
    AUTH_RESPONSE_INVALID:"Garena trả dữ liệu đăng nhập không hợp lệ",
    AUTH_RESPONSE_NOT_RECEIVED:"Garena không trả dữ liệu đăng nhập",
    AUTH_FLOW_INCOMPLETE:"Đăng nhập Garena chưa hoàn tất", AUTH_PAGE_ERROR:"Trang đăng nhập Garena bị lỗi",
    ACCOUNT_BANNED:"Tài khoản bị ban", BANNED:"Tài khoản bị ban",
    PROXY_ERROR:"Lỗi kết nối proxy", PROXY_CONNECT_FAILED:"Không kết nối được proxy",
    PROXY_TIMEOUT:"Proxy phản hồi quá lâu", PROXY_AUTH_FAILED:"Proxy sai thông tin đăng nhập",
    TIMEOUT:"Check quá thời gian", CHECK_TIMEOUT:"Check quá thời gian", STALE_PENDING:"Check bị treo quá lâu",
    JOB_NOT_FOUND:"Phiên check đã hết hạn", JOB_EXPIRED:"Phiên check đã hết hạn",
    CHECKER_UNREACHABLE:"Không kết nối được máy chủ check", CHECKER_UNAVAILABLE:"Máy chủ check không phản hồi",
    CHECKER_DISABLED:"Máy chủ check chưa được cấu hình", CHECKER_BUSY:"Máy chủ check đang bận",
    API_HTTP_401:"Check từ chối quyền (401)" /* admin-orders-table-fix-v1 */,CHECKER_FORBIDDEN:"Máy chủ check từ chối yêu cầu", CHECKER_BAD_REQUEST:"Máy chủ check từ chối dữ liệu check",
    NETWORK_ERROR:"Lỗi kết nối tới Garena", CONNECTION_FAILED:"Lỗi kết nối tới Garena",
    BROWSER_OR_SELECTOR_FAILED:"Lỗi trình duyệt check", BROWSER_FAILED:"Lỗi trình duyệt check",
    NO_RESULT:"Garena không trả kết quả check", UNKNOWN:"Chưa xác định được trạng thái ban",
    CHECK_FAILED:"Chưa rõ nguyên nhân check", WORKER_ERROR:"Máy chủ check gặp lỗi xử lý", DECRYPT_FAILED:"Không giải mã được thông tin acc"
  };
  function checkErrorLabel(data, status) {
    data = data || {};
    if (data.error_label) return String(data.error_label);
    if (data.check_error_label) return String(data.check_error_label);
    var code = String(data.error_code || data.check_error_code || "").trim().toUpperCase();
    if (CHECK_ERROR_LABELS[code]) return CHECK_ERROR_LABELS[code];
    if (code) {
      if (code.indexOf("CAPTCHA") >= 0) return "Garena yêu cầu xác minh CAPTCHA";
      if (code.indexOf("VERIF") >= 0 || code.indexOf("CHALLENGE") >= 0) return "Garena yêu cầu xác minh bảo mật";
      if (code.indexOf("PASSWORD") >= 0 || code.indexOf("CREDENTIAL") >= 0) return "Sai tài khoản/mật khẩu";
      if (code.indexOf("DELETED") >= 0 || code.indexOf("NOT_FOUND") >= 0) return "Tài khoản không tồn tại";
      if (code.indexOf("BAN") >= 0) return "Tài khoản bị ban";
      if (code.indexOf("PROXY") >= 0) return "Lỗi kết nối proxy";
      if (code.indexOf("TIMEOUT") >= 0 || code.indexOf("TIMED_OUT") >= 0) return "Check quá thời gian";
      if (code.indexOf("RATE") >= 0) return "Garena giới hạn đăng nhập, thử lại sau";
      if (code.indexOf("BLOCK") >= 0) return "Garena chặn IP/proxy đăng nhập";
      if (code.indexOf("NETWORK") >= 0 || code.indexOf("CONNECT") >= 0) return "Lỗi kết nối tới Garena";
      if (code.indexOf("BROWSER") >= 0 || code.indexOf("SELECTOR") >= 0) return "Lỗi trình duyệt check";
      if (code.indexOf("AUTH") >= 0 || code.indexOf("LOGIN") >= 0) return "Garena từ chối đăng nhập";
      return "Lỗi chưa xác định (" + code + ")";
    }
    status = status || data.result || data.check_status || data.status;
    if (status === "banned") return "Tài khoản bị ban";
    if (status === "login_error") return "Không đăng nhập được Garena";
    if (status === "unknown") return "Chưa xác định được trạng thái ban";
    if (status === "error") return "Chưa rõ nguyên nhân check";
    return "";
  }

/* Trang thai check-ban -> badge tieng Viet. */
function checkBadge(st, err){
  /* sold-check-rootfix-v3: chuan hoa alias, khong bao gio badge trong. */
  st = String(st || "skipped").toLowerCase();
  if (st === "no_check" || st === "none" || st === "null" || st === "") st = "skipped";
  if (st === "pending") st = "running";
  /* sold-check-rootfix-v2: chuan hoa alias, khong bao gio badge trong. */
  st = String(st || "skipped").toLowerCase();
  if (st === "no_check" || st === "none" || st === "null" || st === "") st = "skipped";
  if (st === "pending") st = "running";
  if (st === "clean") return badge("Không ban", "success");
  if (st === "banned" || st === "login_error") return badge(checkErrorLabel(err || {}, st), "danger");
  if (st === "unknown") return badge(checkErrorLabel(err || {}, st), "warning");
  if (st === "error") return badge(checkErrorLabel(err || {}, st), "danger");
  if (st === "pending" || st === "running") return badge("Đang check", "info");
  if (st === "no_check" || st === "skipped") { var _gb = badge("Chưa check", "gray"); _gb.style.cssText = "display:inline-flex;opacity:1;visibility:visible;color:#1f2937;background:#e5e7eb"; _gb.setAttribute("data-status", "skipped"); return _gb; }
  if (st === "not_found") return badge("Chưa có đơn", "gray");
  return badge("Đang tải", "gray");  /* admin-sold-check-badges-v1 */
}
/* Nut copy ma acc (clipboard API, co fallback, khong vo trang khi thieu). */
function copyBtn(code){
  let b = ce("button", "copy-btn");
  b.type = "button";
  b.title = "Copy mã " + code;
  b.setAttribute("aria-label", "Copy mã " + code);
  b.appendChild(ic([
    ["rect", { x: "9", y: "9", width: "12", height: "12", rx: "2" }],
    ["path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" }]
  ]));
  b.addEventListener("click", function(){
    let done = function(){ toast("Đã copy mã " + code + ".", true); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done, function(){ toast("Không copy được mã " + code + ".", false); });
    } else {
      try {
        let t = ce("textarea");
        t.value = code;
        document.body.appendChild(t);
        t.select();
        document.execCommand("copy");
        document.body.removeChild(t);
        done();
      } catch (e) { toast("Không copy được mã " + code + ".", false); }
    }
  });
  return b;
}
function codeCell(code){ /* acc-code-contrast-fix-v1 */
  let w = ce("span", "acc-code");
  w.appendChild(document.createTextNode(code));
  w.appendChild(copyBtn(code));
  return w;
}

function clearToken(){ T = ""; U = null; }
function stopAdminPolls(){
  if (checkPollTimer) { clearInterval(checkPollTimer); checkPollTimer = null; }
  if (checkElapsedTimer) { clearInterval(checkElapsedTimer); checkElapsedTimer = null; }
  if (rangePollTimer) { clearInterval(rangePollTimer); rangePollTimer = null; }
}
function sessionExpired(){
  let wasLoggedIn = !!T;
  clearToken();
  stopAdminPolls();
  /* Xoa moi loi cu (forbidden...) o cac muc, khong de stale sau khi login lai. */
  document.querySelectorAll(".err").forEach(function(n){ n.textContent = ""; });
  showLogin();
  if (wasLoggedIn) err("loginErr","Phiên admin đã hết hạn. Đăng nhập lại để tiếp tục.");
}


/* admin-clean-module5: dedupe GET trung + cache GET admin 5s.
   Mutation xoa cache; health/progress/scan khong cache. */
let API_GET_CACHE = {};
let API_GET_INFLIGHT = {};
function apiCacheable(p, method){
  if (method !== "GET") return false;
  if (p.indexOf("/api/health") !== -1 || p.indexOf("progress") !== -1 ||
      p.indexOf("/api/scan/status") !== -1) return false;
  return p.indexOf("/api/admin/") === 0;
}
async function api(p, o){
  o = o || {};
  let method = String(o.method || "GET").toUpperCase();
  if (method !== "GET") { API_GET_CACHE = {}; return apiRaw(p, o); }
  if (o.noCache || !apiCacheable(p, method)) return apiRaw(p, o);
  let hit = API_GET_CACHE[p];
  if (hit && Date.now() - hit.at < 5000)
    return JSON.parse(JSON.stringify(hit.data));
  if (API_GET_INFLIGHT[p]) return API_GET_INFLIGHT[p];
  let pr = apiRaw(p, o).then(function(d){
    API_GET_CACHE[p] = { at: Date.now(), data: d };
    delete API_GET_INFLIGHT[p];
    return d;
  }, function(e){ delete API_GET_INFLIGHT[p]; throw e; });
  API_GET_INFLIGHT[p] = pr;
  return pr;
}

async function apiRaw(p, o){
  o = o || {};
  let h = { "Content-Type": "application/json" };
  if (T) h["Authorization"] = "Bearer " + T;
  let ctrl = new AbortController();
  let timer = setTimeout(function(){ ctrl.abort(); }, o.timeoutMs || 15000);
  let r; try{r=await fetch(A+p,{method:o.method||"GET",headers:h,body:o.body?JSON.stringify(o.body):undefined,signal:ctrl.signal});}catch(e){throw new Error(e && e.name === "AbortError" ? "Máy chủ phản hồi quá lâu (timeout). Thử lại sau." : "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");}finally{clearTimeout(timer);}
  let d = null;
  try { d = await r.json(); } catch (e) { d = null; }
  if (!r.ok) {
    if (p !== "/api/auth/login" && (r.status === 401 || (r.status === 403 && d && d.error === "forbidden" && p.indexOf("/api/admin/") === 0))) sessionExpired();
    let m = (d && (d.message || d.error)) || ("Lỗi " + r.status);
    let x = new Error(m);
    x.status = r.status;
    x.code = (d && d.error) || "";
    throw x;
  }
  return d;
}

/* Gọi API upload file (multipart): KHÔNG tự set Content-Type để trình
   duyệt gắn boundary; chỉ gắn Bearer. Dùng cho POST /api/admin/music/upload. */
async function apiUpload(p, f, fields){
  let h = {};
  if (T) h["Authorization"] = "Bearer " + T;
  let b = new FormData();
  b.append("file", f);
  if (fields) Object.keys(fields).forEach(function(k){ b.append(k, fields[k]); });
  let ctrl = new AbortController();
  let timer = setTimeout(function(){ ctrl.abort(); }, 90000);
  let r; try{r=await fetch(A+p,{method:"POST",headers:h,body:b,signal:ctrl.signal});}catch(e){throw new Error(e && e.name === "AbortError" ? "Upload quá lâu (timeout). Thử lại sau." : "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");}finally{clearTimeout(timer);}
  let d = null;
  try { d = await r.json(); } catch (e) { d = null; }
  if (!r.ok) {
    if (r.status === 401 || (r.status === 403 && d && d.error === "forbidden" && p.indexOf("/api/admin/") === 0)) sessionExpired();
    let m = (d && (d.message || d.error)) || ("Lỗi " + r.status);
    let x = new Error(m);
    x.status = r.status;
    x.code = (d && d.error) || "";
    throw x;
  }
  return d;
}

function toast(m, ok){
  let now=Date.now(); if(m===lastToastMsg&&now-lastToastAt<1200)return; lastToastMsg=m;lastToastAt=now;
  let w = el("toast"); if(!w)return;
  let n = ce("div", "toast-item" + (ok === false ? " bad" : ok === true ? " ok" : ""), m);
  w.appendChild(n);
  let kill = function(){ if (n.parentNode) n.parentNode.removeChild(n); };
  let t = setTimeout(kill, 4000);
  n.addEventListener("mouseenter", function(){ clearTimeout(t); });
  n.addEventListener("mouseleave", function(){ t = setTimeout(kill, 4000); });
  while (w.children.length > 3) w.removeChild(w.firstChild);
}

function lock(b, on){
  b.disabled = on;
  if (on) {
    b.dataset.t = b.textContent;
    clr(b);
    b.appendChild(ce("span", "spin"));
    b.appendChild(document.createTextNode(" Đang xử lý…"));
  } else if (b.dataset.t) {
    b.textContent = b.dataset.t;
    delete b.dataset.t;
  }
}

function skel(w, n){
  let o = el(w);
  clr(o);
  for (let i = 0; i < n; i++) o.appendChild(ce("div", "skel"));
}

function showLogin(){
  el("loginSec").classList.remove("hidden");
  el("dashSec").classList.add("hidden");
  el("chip").classList.add("hidden");
  document.body.classList.add("logged-out");
  document.body.classList.remove("sidebar-open");
  document.body.classList.remove("sidebar-collapsed");
  el("sidebarOverlay").classList.add("hidden");
  syncSidebarBtn();
}
function showDash(){
  el("loginSec").classList.add("hidden");
  el("dashSec").classList.remove("hidden");
  el("chip").classList.remove("hidden");
  document.body.classList.remove("logged-out");
  el("who").textContent = U.username + " · " + U.role;
  el("avatar").textContent = String(U.username || "A").charAt(0).toUpperCase();
  el("statUser").textContent = U.username + " · id " + U.id;
}

async function checkSession(){
  if (!T) { showLogin(); return; }
  try {
    let d = await api("/api/auth/me");
    U = d.user;
    if (U.role !== "admin") {
      clearToken();
      err("loginErr", "Tài khoản này không có quyền admin.");
      showLogin();
      return;
    }
    showDash();
    loadDash();
    loadCheckSettings();
  } catch (e) {
    clearToken();
    showLogin();
  }
}

async function doLogin(ev){
  ev.preventDefault();
  let b = el("loginBtn");
  let u = el("loginUser").value.trim();
  let p = el("loginPass").value;
  err("loginErr", "");
  if (!u || !p) { err("loginErr", "Nhập đủ tên đăng nhập và mật khẩu."); return; }
  lock(b, true);
  try {
    let d = await api("/api/auth/login", { method: "POST", body: { username: u, password: p } });
    if (d.user.role !== "admin") {
      err("loginErr", "Tài khoản này không có quyền admin. Cần đăng nhập bằng tài khoản admin.");
      lock(b, false);
      return;
    }
    T = d.token;
    U = d.user;
    toast("Đăng nhập thành công. Chào " + U.username + ".", true);
    err("comboErr",""); showDash();
    loadDash();
    loadCheckSettings();
  } catch (e) {
    err("loginErr", e.status === 401 ? "Sai tên đăng nhập hoặc mật khẩu." : ("Không đăng nhập được: " + e.message));
  } finally { lock(b, false); }
}

async function doLogout(){
  stopAdminPolls();
  try { await api("/api/auth/logout", { method: "POST" }); } catch (e) {}
  clearToken();
  el("loginUser").value = "";
  el("loginPass").value = "";
  showLogin();
  toast("Đã đăng xuất.");
}

function setHealth(ok, ms, msg){
  let s = el("statHealth");
  clr(s);
  s.appendChild(ce("span", "dot " + (ok ? "ok" : "bad")));
  s.appendChild(document.createTextNode(ok ? "Hoạt động" : "Không kết nối"));
  el("statHealthMs").textContent = msg != null ? msg : ("Phản hồi " + ms + " ms");
}

async function loadDash(){
  el("statHealth").textContent = "…";
  el("statStock").textContent = "…";
  el("statSold").textContent = "…";
  let t0 = performance.now();
  try {
    let h = await api("/api/health");
    setHealth(!!h.ok, Math.round(performance.now() - t0));
  } catch (e) {
    setHealth(false, 0, e.message);
  }
  /* Toi da 3 request song song: 13 loader cung luc chiem het 6 LSAPI
     children, khach store bi timeout theo. */
  let loaders = [loadStockStat, loadRevenue, loadManual, loadMaintenance,
    loadSold, loadLoginHistory, loadCheckLog, loadMusic, loadSellerRequests,
    loadSellerFee, loadAdminCombos, loadAdminVouchers, loadAdminReferral,
    loadCategoryDiscounts, loadAnnouncement] /* frontend-features-v1 */;
  let li = 0;
  async function dashWorker(){
    while (li < loaders.length) { try { await loaders[li++](); } catch (e) {} }
  }
  await Promise.all([dashWorker(), dashWorker()]); /* admin-clean-module5 */
}

/* admin-visible-fixes-v1: merge trang thai check don da ban.
   Trang thai yeu (null/skipped/no_check) tu auto-refresh khong duoc
   de len ket qua da biet (clean/banned/error/running...). */
function mergeSoldStatus(x){
  if (!x || !x.code) return;
  var weak = function(s){ return !s || s === "skipped" || s === "no_check"; };
  var cur = soldCheckMap[x.code];
  var inc = x.check_status;
  if (inc && (!weak(inc) || weak(cur))) {
    soldCheckMap[x.code] = inc;
    soldCheckErrorMap[x.code] = x;
  } else if (!cur) {
    soldCheckMap[x.code] = "skipped";
    soldCheckErrorMap[x.code] = x;
  }
}
async function loadSold(){
  if(!soldLoaded) skel("soldOut", 3);
  let o = el("soldOut");
  try {
    let d = await api("/api/admin/shop/sold",{noCache:true});
    el("statSold").textContent = fmt(d.count);
    soldCache = d.sold || [];
    soldCache.forEach(function(x){
      mergeSoldStatus(x);
    });
    soldLoaded = true;
    renderSold();
  } catch (e) {
    if(soldLoaded){toast("Lỗi làm mới đơn đã bán, giữ dữ liệu cũ: "+e.message,false);return;}
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được danh sách đã bán: " + e.message));
  }
}

/* Ve bang don da ban tu soldCache: loc theo o tim kiem, sap xep theo
   sold_at (mac dinh moi nhat o tren — API tra cu nhat truoc nen phai
   sort lai o frontend; sold_at dang "YYYY-MM-DD HH:MM:SS" nen so sanh
   chuoi la dung thu tu thoi gian). Cot trang thai check lay tu
   soldCheckMap (tai bang nut "Tai trang thai check" hoac tung dong). */
function renderSold(){
  let o = el("soldOut");
  clr(o);
  if (!soldLoaded) return;
  if (!soldCache.length) {
    o.appendChild(emptyBox("Chưa có đơn nào bán qua web.", [
      ["path", { d: "M12 2 3 7v10l9 5 9-5V7l-9-5Z" }],
      ["path", { d: "M12 22V12" }]
    ]));
    return;
  }
  let q = el("soldSearch").value.trim().toLowerCase();
  let list = soldCache.filter(function(x){
    if (!q) return true;
    return String(x.code || "").toLowerCase().indexOf(q) !== -1 ||
      String(x.username || "").toLowerCase().indexOf(q) !== -1;
  });
  list = list.slice().sort(function(a, b){
    let sa = String(a.sold_at || ""), sb = String(b.sold_at || "");
    let c = sa < sb ? -1 : (sa > sb ? 1 : 0);
    return soldSortAsc ? c : -c;
  });
  if (q) {
    o.appendChild(ce("p", "note mb-3", "Hiển thị " + list.length + " / " + soldCache.length + " đơn khớp bộ lọc."));
  }
  if (!list.length) {
    o.appendChild(emptyBox("Không có đơn nào khớp bộ lọc.", [
      ["circle", { cx: "11", cy: "11", r: "7" }],
      ["path", { d: "m21 21-4.3-4.3" }]
    ]));
    return;
  }
  let r = list.map(function(x){
    let st = soldCheckMap[x.code] || x.check_status || "skipped";
    let chk = ce("button", "btn btn-secondary btn-sm", "Check");
    chk.type = "button";
    chk.addEventListener("click", function(){ gotoCheck(x.code, false, chk); });
    return [
      { e: codeCell(x.code), c: "code" },
      { t: x.username || "—" },
      { t: x.price != null ? fmt(x.price) + "đ" : "—", c: "mono" },
      { t: fmtTime(x.sold_at), c: "mono" },
      { e: checkBadge(st, soldCheckErrorMap[x.code] || x) },
      { e: chk, c: "act" }
    ];
  });
  o.appendChild(tbl(
    [{ t: "Mã acc" }, { t: "Người mua" }, { t: "Giá" }, { t: "Thời gian bán" }, { t: "Trạng thái check" }, { t: "" }],
    r
  ));
}

/* Tai trang thai check-ban cho toan bo don da ban: moi ma 1 request
   GET /api/check/progress (endpoint cong khai, khong co bulk) — chay
   toi da 3 request song song, cap nhat bang dan. 404 no_check =
   chua tung check; 404 not_found = khong co don. */
async function loadSoldCheckAll(){
  if (!soldCache.length) { toast("Chưa có đơn đã bán để tải trạng thái check."); return; }
  let b = el("soldCheckAllBtn");
  lock(b, true);
  let codes = soldCache.map(function(x){ return x.code; });
  let i = 0, done = 0;
  async function worker(){
    while (i < codes.length) {
      let code = codes[i++];
      try {
        let d = await api("/api/check/progress?code=" + encodeURIComponent(code));
        soldCheckMap[code] = d.status === "done" ? (d.result || "unknown") : (d.status === "error" ? "error" : "running");
        soldCheckErrorMap[code] = d;
      } catch (e) {
        soldCheckMap[code] = e.code === "no_check" ? "no_check" : (e.code === "not_found" ? "not_found" : "error");
        soldCheckErrorMap[code] = { error_code: "CHECKER_UNREACHABLE" };
      }
      done++;
      if (done % 5 === 0 || done === codes.length) renderSold();
    }
  }
  try {
    await Promise.all([worker(), worker(), worker()]);
    renderSold();
    toast("Đã tải trạng thái check cho " + fmt(codes.length) + " đơn.", true);
  } finally { lock(b, false); }
}

/* ---------- Doanh thu + Đơn thủ công ----------
   - GET /api/admin/shop/revenue: KPI, biểu đồ 6 tháng, đơn mới nhất.
   - GET/POST /api/admin/shop/manual-orders, PATCH .../<id> {status}.
   Trạng thái: pending (Chờ xử lý) -> paid (Đã trả) -> completed
   (Hoàn thành); hủy được từ pending/paid; hoàn tiền từ paid/completed. */

async function loadStockStat(){
  try {
    let d = await api("/api/admin/random-index?limit=1");
    el("statStock").textContent = fmt(d.total);
  } catch (e) { el("statStock").textContent = "—"; }
}

/* Dịch mã lỗi backend sang tiếng Việt rõ ràng; không có trong bảng thì
   dùng nguyên message backend trả về (api() đã lấy message || error). */
function manualErrText(e){
  let map = {
    account_not_found: "Không tìm thấy acc này trong kho. Kiểm tra lại mã acc.",
    not_found: "Không tìm thấy đơn/acc này.",
    order_not_found: "Không tìm thấy đơn thủ công này. Tải lại danh sách rồi thử lại.",
    account_sold: "Acc này đã bán rồi, không tạo đơn thủ công được.",
    already_sold: "Acc này đã bán rồi, không tạo đơn thủ công được.",
    account_held: "Acc này đang được giữ bởi một đơn khác.",
    already_held: "Acc này đang được giữ bởi một đơn khác.",
    invalid_transition: "Không chuyển được sang trạng thái này từ trạng thái hiện tại.",
    invalid_status: "Trạng thái không hợp lệ.",
    missing_fields: "Thiếu thông tin bắt buộc (mã acc, tên khách, liên hệ).",
    invalid_price: "Giá không hợp lệ (số nguyên >= 0, hoặc để trống để lấy giá kho)."
  };
  if (e && e.code && map[e.code]) return map[e.code];
  return (e && e.message) || "Có lỗi xảy ra, thử lại sau.";
}

function manualStatusBadge(st){
  if (st === "pending") return badge("Chờ xử lý", "warning");
  if (st === "paid") return badge("Đã trả", "info");
  if (st === "completed") return badge("Hoàn thành", "success");
  if (st === "cancelled") return badge("Đã hủy", "gray");
  if (st === "refunded") return badge("Hoàn tiền", "danger");
  if (st === "sold") return badge("Đã bán", "success");
  return badge(st || "—", "gray");
}
function sourceBadge(src){
  if (src === "manual") return badge("Thủ công", "violet");
  return badge("Web", "brand");
}

async function loadRevenue(){
  err("revErr", "");
  try {
    let d = await api("/api/admin/shop/revenue");
    let t = d.totals || {};
    el("revTotal").textContent = fmt(t.revenue_completed || 0) + "đ";
    el("revTotalNote").textContent = "Web " + fmt(t.web_revenue || 0) + "đ · Thủ công " + fmt(t.manual_revenue || 0) + "đ";
    let open = t.manual_open_count != null ? t.manual_open_count
      : (Number(t.manual_pending_count) || 0) + (Number(t.manual_paid_count) || 0);
    el("revOpen").textContent = fmt(open);
    el("revOpenNote").textContent = "Chờ xử lý " + fmt(t.manual_pending_count || 0) + " · Đã trả " + fmt(t.manual_paid_count || 0);
    el("revOrders").textContent = fmt(t.orders_completed || 0);
    el("revOrdersNote").textContent = "Web " + fmt(t.web_orders_completed || 0) + " · Thủ công " + fmt(t.manual_orders_completed || 0);
    el("revStock").textContent = fmt(t.stock_available || 0);
    el("revStockNote").textContent = "Đang giữ " + fmt(t.stock_held || 0) + " · Đã bán " + fmt(t.stock_sold || 0);
    revenueCache = {
      totals: t,
      months: Array.isArray(d.months) ? d.months : [],
      recent_orders: Array.isArray(d.recent_orders) ? d.recent_orders : [],
      stock_by_kind: (d.stock_by_kind && typeof d.stock_by_kind === "object") ? d.stock_by_kind : {},
      orders_by_day: Array.isArray(d.orders_by_day) ? d.orders_by_day : []
    };
    revenueLoaded = true;
    renderRevenueChart(revenueCache.months);
    renderOrdersChart(revenueCache.orders_by_day);
    renderStockChart(revenueCache.stock_by_kind);
    renderRecentOrders(revenueCache.recent_orders);
    return d;
  } catch (e) {
    err("revErr", "Không tải được doanh thu: " + manualErrText(e));
    return null;
  }
}

/* Biểu đồ cột 6 tháng dựng bằng SVG DOM (createElementNS + textContent),
   cột gradient violet -> cyan. Tháng doanh thu 0 vẫn vẽ cột stub 2px để
   đủ 6 cột; toàn bộ 0 thì không chia cho 0. */
function renderRevenueChart(months){
  let wrap = el("revChart");
  clr(wrap);
  let NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs, text){
    let n = document.createElementNS(NS, tag);
    for (let k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  let W = 720, H = 300, base = 252, top = 36;
  let svg = svgEl("svg", { "class": "rev-chart", viewBox: "0 0 " + W + " " + H, role: "img" });
  let total = months.reduce(function(s, m){ return s + (Number(m.revenue) || 0); }, 0);
  svg.appendChild(svgEl("title", {}, "Biểu đồ doanh thu 6 tháng gần nhất"));
  svg.appendChild(svgEl("desc", {}, months.length
    ? "Tổng doanh thu 6 tháng: " + fmt(total) + "đ. " + months.map(function(m){
        return (m.label || m.month || "") + ": " + fmt(m.revenue || 0) + "đ, " + fmt(m.orders || 0) + " đơn";
      }).join(". ") + "."
    : "Chưa có dữ liệu doanh thu theo tháng."));
  let defs = svgEl("defs", {});
  let grad = svgEl("linearGradient", { id: "revGrad", x1: "0", y1: "0", x2: "0", y2: "1" });
  grad.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#8B5CF6" }));
  grad.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#22D3EE" }));
  defs.appendChild(grad);
  svg.appendChild(defs);
  svg.appendChild(svgEl("line", { "class": "rev-axis", x1: "12", y1: String(base), x2: String(W - 12), y2: String(base) }));
  let max = months.reduce(function(s, m){ return Math.max(s, Number(m.revenue) || 0); }, 0);
  let slot = months.length ? (W - 24) / months.length : W - 24;
  let bw = Math.min(72, slot * 0.58);
  months.forEach(function(m, i){
    let v = Number(m.revenue) || 0;
    let h = max > 0 ? Math.max(2, Math.round((base - top) * v / max)) : 2;
    let x = 12 + slot * i + (slot - bw) / 2;
    let cx = 12 + slot * i + slot / 2;
    let bar = svgEl("rect", {
      "class": "rev-bar", x: String(Math.round(x)), y: String(base - h),
      width: String(Math.round(bw)), height: String(h), rx: "6", fill: "url(#revGrad)"
    });
    bar.appendChild(svgEl("title", {}, (m.label || m.month || "") + ": " + fmt(v) + "đ · " + fmt(m.orders || 0) + " đơn"));
    svg.appendChild(bar);
    svg.appendChild(svgEl("text", {
      "class": "rev-val", x: String(Math.round(cx)), y: String(base - h - 8), "text-anchor": "middle"
    }, fmt(v) + "đ"));
    svg.appendChild(svgEl("text", {
      "class": "rev-month", x: String(Math.round(cx)), y: String(base + 24), "text-anchor": "middle"
    }, m.label || m.month || ""));
  });
  if (!months.length) {
    svg.appendChild(svgEl("text", {
      "class": "rev-month", x: String(W / 2), y: String(H / 2), "text-anchor": "middle"
    }, "Chưa có dữ liệu doanh thu."));
  }
  wrap.appendChild(svg);
}

function renderRecentOrders(list){
  let o = el("revRecent");
  clr(o);
  if (!list.length) {
    o.appendChild(emptyBox("Chưa có đơn nào gần đây.", [
      ["path", { d: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" }],
      ["path", { d: "M3 6h18" }]
    ]));
    return;
  }
  let r = list.map(function(x){
    return [
      { e: codeCell(x.code || "—"), c: "code" },
      { t: x.buyer || "—" },
      { t: x.price != null ? fmt(x.price) + "đ" : "—", c: "num mono" },
      { t: fmtTime(x.sold_at), c: "mono" },
      { e: sourceBadge(x.source) },
      { e: manualStatusBadge(x.status) }
    ];
  });
  o.appendChild(tbl(
    [{ t: "Mã acc" }, { t: "Khách" }, { t: "Giá", c: "num" }, { t: "Thời gian" }, { t: "Nguồn" }, { t: "Trạng thái" }],
    r
  ));
}

async function loadManual(){
  let st = el("manualFilter").value;
  let o = el("manualOut");
  try {
    let d = await api("/api/admin/shop/manual-orders" + (st ? "?status=" + encodeURIComponent(st) : ""));
    if (!st) {
      manualCacheAll = Array.isArray(d.orders) ? d.orders : [];
      manualLoadedAll = true;
    }
    renderManual(Array.isArray(d.orders) ? d.orders : [], d.count);
  } catch (e) {
    clr(o);
    el("manualCount").textContent = "";
    o.appendChild(ce("p", "err", "Không tải được đơn thủ công: " + manualErrText(e)));
  }
}

/* Nút hành động theo trạng thái, đúng bảng chuyển trạng thái của backend. */
function manualActions(x){
  let defs = [];
  if (x.status === "pending") defs = [["paid", "Đã trả", "btn-primary"], ["cancelled", "Hủy", "btn-danger"]];
  else if (x.status === "paid") defs = [["completed", "Hoàn thành", "btn-primary"], ["cancelled", "Hủy", "btn-danger"], ["refunded", "Hoàn tiền", "btn-secondary"]];
  else if (x.status === "completed") defs = [["refunded", "Hoàn tiền", "btn-secondary"]];
  if (!defs.length) return ce("span", "note", "—");
  let w = ce("span", "man-actions");
  defs.forEach(function(z){
    let b = ce("button", "btn " + z[2] + " btn-sm", z[1]);
    b.type = "button";
    b.setAttribute("data-manual-action", z[0]);
    b.addEventListener("click", function(){ doManualTransition(x, z[0], b); });
    w.appendChild(b);
  });
  return w;
}

function renderManual(list, count){
  let o = el("manualOut");
  clr(o);
  el("manualCount").textContent = "Có " + fmt(count != null ? count : list.length) + " đơn thủ công" +
    (el("manualFilter").value ? " ở trạng thái này." : ".");
  if (!list.length) {
    o.appendChild(emptyBox("Chưa có đơn thủ công nào.", [
      ["rect", { x: "5", y: "4", width: "14", height: "17", rx: "2" }],
      ["path", { d: "M9 11h6M9 15h4" }]
    ]));
    return;
  }
  let r = list.map(function(x){
    let buyer = ce("span");
    buyer.appendChild(document.createTextNode(x.buyer_name || "—"));
    if (x.note) {
      buyer.appendChild(ce("br"));
      buyer.appendChild(ce("span", "note", x.note));
    }
    return [
      { e: codeCell(x.code || "—"), c: "code" },
      { e: buyer },
      { t: x.contact || "—" },
      { t: x.price != null ? fmt(x.price) + "đ" : "—", c: "num mono" },
      { e: manualStatusBadge(x.status) },
      { t: fmtTime(x.created_at), c: "mono" },
      { e: manualActions(x), c: "act" }
    ];
  });
  o.appendChild(tbl(
    [{ t: "Mã acc" }, { t: "Khách" }, { t: "Liên hệ" }, { t: "Giá", c: "num" }, { t: "Trạng thái" }, { t: "Thời gian tạo" }, { t: "Hành động" }],
    r
  ));
}

/* Sau tạo đơn / đổi trạng thái: tải lại danh sách đơn thủ công, doanh thu,
   đơn đã bán và số kho để mọi con số khớp nhau. */
function refreshAfterManual(){
  loadManual();
  loadRevenue();
  loadSold();
  loadStockStat();
}

async function doManualCreate(ev){
  ev.preventDefault();
  let b = el("manualCreateBtn");
  let code = el("manualCode").value.trim().toUpperCase();
  let buyer = el("manualBuyer").value.trim();
  let contact = el("manualContact").value.trim();
  let rawPrice = el("manualPrice").value.trim();
  let note = el("manualNote").value.trim();
  err("manualErr", "");
  if (!code) { err("manualErr", "Nhập mã acc."); return; }
  if (!buyer) { err("manualErr", "Nhập tên khách."); return; }
  if (!contact) { err("manualErr", "Nhập liên hệ của khách (Telegram / Zalo / SĐT)."); return; }
  let body = { code: code, buyer_name: buyer, contact: contact, note: note };
  if (rawPrice !== "") {
    let n = Number(rawPrice);
    if (isNaN(n) || !Number.isInteger(n) || n < 0) {
      err("manualErr", "Giá phải là số nguyên >= 0, hoặc để trống để lấy giá kho.");
      return;
    }
    body.price = n;
  }
  lock(b, true);
  try {
    let d = await api("/api/admin/shop/manual-orders", { method: "POST", body: body });
    let o = (d && d.order) || {};
    manualLoadedAll = false;
    toast("Đã tạo đơn thủ công " + (o.code || code) + " cho " + (o.buyer_name || buyer) + ".", true);
    el("manualCode").value = "";
    el("manualBuyer").value = "";
    el("manualContact").value = "";
    el("manualPrice").value = "";
    el("manualNote").value = "";
    refreshAfterManual();
  } catch (e) {
    err("manualErr", manualErrText(e));
  } finally { lock(b, false); }
}

async function doManualTransition(x, status, btn){
  err("manualErr", "");
  lock(btn, true);
  try {
    let d = await api("/api/admin/shop/manual-orders/" + encodeURIComponent(x.id),
      { method: "PATCH", body: { status: status } });
    let o = (d && d.order) || {};
    manualLoadedAll = false;
    toast("Đơn " + (o.code || x.code) + " đã chuyển sang “" +
      manualStatusBadge(o.status || status).textContent + "”.", true);
    refreshAfterManual();
  } catch (e) {
    err("manualErr", manualErrText(e));
    lock(btn, false);
  }
}

/* ---------- Bảo trì shop ----------
   GET /api/maintenance (công khai) -> {ok, maintenance, message};
   POST /api/admin/maintenance {enabled} (JWT admin) -> cùng dạng. */
function renderMaintenance(on){
  el("maintenanceToggle").checked = !!on;
  let s = el("maintenanceStatus");
  s.textContent = on ? "ĐANG BẢO TRÌ" : "Đang mở bán";
  s.className = "badge " + (on ? "badge-danger" : "badge-success");
}
async function loadMaintenance(){
  try {
    let d = await api("/api/maintenance");
    renderMaintenance(!!(d && d.maintenance));
  } catch (e) {
    let s = el("maintenanceStatus");
    s.textContent = "Không rõ trạng thái bảo trì";
    s.className = "badge badge-warning";
  }
}
async function doMaintenanceToggle(){
  let t = el("maintenanceToggle");
  let want = t.checked;
  t.disabled = true;
  try {
    let d = await api("/api/admin/maintenance", { method: "POST", body: { enabled: want } });
    renderMaintenance(!!(d && d.maintenance));
    toast(d && d.maintenance
      ? "Đã BẬT bảo trì — khách tạm không mua được trên web."
      : "Đã TẮT bảo trì — shop mở bán lại.", true);
  } catch (e) {
    t.checked = !want;
    err("revErr", "Không đổi được chế độ bảo trì: " + manualErrText(e));
    toast("Không đổi được chế độ bảo trì: " + manualErrText(e), false);
  } finally { t.disabled = false; }
}

/* ---------- Lịch sử đăng nhập ---------- */

async function loadLoginHistory(){
  skel("loginHistOut", 3);
  let o = el("loginHistOut");
  let u = el("loginHistUser").value.trim();
  try {
    let q = "/api/admin/login-history?limit=100" + (u ? "&username=" + encodeURIComponent(u) : "");
    let d = await api(q);
    histCache = d.items || [];
    histLoaded = true;
    renderLoginHistory();
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được lịch sử đăng nhập: " + e.message));
  }
}

/* Ve bang lich su dang nhap tu histCache, loc them theo ket qua
   (tat ca / thanh cong / that bai) o client, khong goi API moi. */
function renderLoginHistory(){
  let o = el("loginHistOut");
  clr(o);
  if (!histLoaded) return;
  let u = el("loginHistUser").value.trim();
  let list = histCache.filter(function(x){
    if (histFilter === "ok") return !!x.success;
    if (histFilter === "fail") return !x.success;
    return true;
  });
  if (!list.length) {
    o.appendChild(emptyBox(u ? "Không có lần đăng nhập nào của \u201C" + u + "\u201D." : "Chưa có lần đăng nhập nào được ghi lại.", [
      ["path", { d: "M12 2 3 7v10l9 5 9-5V7l-9-5Z" }],
      ["path", { d: "M12 22V12" }]
    ]));
    return;
  }
  let r = list.map(function(x){
    return [
      { t: x.username, c: "code" },
      { t: fmtTime(x.created_at), c: "mono" },
      { t: x.ip || "—", c: "mono" },
      { t: x.device_type || "—" },
      { t: x.device_model || "—" },
      { t: x.browser || "—" },
      { t: x.os || x.device || "—" },
      { e: badge(x.success ? "Thành công" : "Thất bại", x.success ? "success" : "danger") }
    ];
  });
  o.appendChild(tbl(
    [{ t: "Tài khoản" }, { t: "Thời gian" }, { t: "IP" }, { t: "Loại thiết bị" }, { t: "Model" }, { t: "Trình duyệt" }, { t: "Hệ điều hành" }, { t: "Kết quả" }],
    r
  ));
}

function setHistFilter(f){
  histFilter = f;
  [["all", "histFilterAll"], ["ok", "histFilterOk"], ["fail", "histFilterFail"]].forEach(function(z){
    let b = el(z[1]);
    b.classList.toggle("active", z[0] === f);
    b.setAttribute("aria-pressed", z[0] === f ? "true" : "false");
  });
  renderLoginHistory();
}

async function doSearch(){
  expandSection("sec-stock");
  let b = el("searchBtn");
  let q = el("q").value.trim();
  let o = el("searchOut");
  if (!q) {
    clr(o);
    o.appendChild(ce("p", "err", "Nhập từ khóa để tìm (mã acc, tên tướng hoặc skin)."));
    return;
  }
  lock(b, true);
  skel("searchOut", 4);
  try {
    let d = await api("/api/admin/random-search?q=" + encodeURIComponent(q) + "&limit=20");
    clr(o);
    if (!d.results || d.results.length === 0) {
      let e = emptyBox("Không tìm thấy acc nào khớp “" + q + "”.", [
        ["circle", { cx: "11", cy: "11", r: "7" }],
        ["path", { d: "m21 21-4.3-4.3" }]
      ]);
      let x = ce("button", "btn btn-secondary", "Xóa tìm kiếm");
      x.type = "button";
      x.addEventListener("click", function(){ el("q").value = ""; clr(el("searchOut")); });
      e.appendChild(x);
      o.appendChild(e);
      return;
    }
    let n = ce("p", "note mb-3");
    n.appendChild(document.createTextNode("Tìm thấy "));
    n.appendChild(ce("b", "mono", fmt(d.total)));
    n.appendChild(document.createTextNode(" acc (hiển thị " + d.results.length + ")."));
    o.appendChild(n);
    let r = d.results.map(function(v){
      let s = ce("button", "btn btn-secondary btn-sm", "Sửa");
      s.type = "button";
      s.addEventListener("click", function(){ fillEdit(v.code, v.price); });
      let g = ce("button", "btn btn-danger btn-sm", "Xóa");
      g.type = "button";
      g.addEventListener("click", function(){ delStock(v.code, g); });
      let a = ce("span");
      a.appendChild(s);
      a.appendChild(document.createTextNode(" "));
      a.appendChild(g);
      return [
        { t: v.code, c: "code" },
        { t: fmt(v.price), c: "num" },
        { t: v.kind || v.category || "" },
        { t: v.rank || "" },
        { e: a, c: "act" }
      ];
    });
    o.appendChild(tbl(
      [{ t: "Mã acc" }, { t: "Giá (đ)", c: "num" }, { t: "Loại" }, { t: "Rank" }, { t: "" }],
      r
    ));
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Tìm kiếm lỗi: " + e.message));
  } finally { lock(b, false); }
}

function fillEdit(c, p){
  el("editCode").value = c;
  el("editPrice").value = p;
  el("editCode").focus();
  el("editPrice").select();
}

async function doEdit(){
  let b = el("editBtn");
  let c = el("editCode").value.trim();
  let p = el("editPrice").value.trim();
  err("editErr", "");
  if (!c) { err("editErr", "Nhập mã acc."); return; }
  if (p === "" || isNaN(Number(p)) || Math.trunc(Number(p)) < 0) { err("editErr", "Nhập giá mới hợp lệ (>= 0)."); return; }
  let n = Math.trunc(Number(p));
  lock(b, true);
  try {
    let d = await api("/api/admin/shop/stock/" + encodeURIComponent(c) + "/update", { method: "POST", body: { price: n } });
    let o = el("editOut");
    clr(o);
    o.appendChild(tbl(null, kv([
      ["Mã acc", d.code, "code"],
      ["Giá cũ", fmt(d.old_price) + "đ", "num"],
      ["Giá mới", fmt(d.price) + "đ", "num"]
    ])));
    toast("Đã đổi giá " + d.code + " thành " + fmt(d.price) + "đ.", true);
    if (el("q").value.trim()) doSearch();
  } catch (e) {
    err("editErr", e.status === 404 ? "Không tìm thấy acc này trong kho." : e.status === 409 ? "Acc này đã bán, không sửa được." : ("Lỗi: " + e.message));
  } finally { lock(b, false); }
}

async function delStock(c, btn){
  if (!confirm("Xóa acc " + c + " khỏi kho? Hành động này không hoàn tác được. Acc đã bán thì không xóa được.")) return;
  btn.disabled = true;
  try {
    await api("/api/admin/shop/stock/" + encodeURIComponent(c) + "/delete", { method: "POST", body: {} });
    toast("Đã xóa " + c + " khỏi kho.", true);
    if (el("q").value.trim()) doSearch();
    loadDash();
  } catch (e) {
    toast(e.status === 404 ? "Không tìm thấy acc " + c + "." : e.status === 409 ? "Acc " + c + " đã bán, không xóa được." : ("Xóa lỗi: " + e.message), false);
    btn.disabled = false;
  }
}

async function doBal(kind){
  let u = el("balUser").value.trim();
  let a = el("balAmt").value.trim();
  err("balErr", "");
  if (!u) { err("balErr", "Nhập tên tài khoản web."); return; }
  if (a === "" || isNaN(Number(a))) { err("balErr", "Nhập số tiền hợp lệ."); return; }
  let n = Math.trunc(Number(a));
  if (kind === "set" && !confirm("Đặt lại số dư của " + u + " thành " + fmt(n) + "đ? Hành động này ghi đè số dư hiện tại.")) return;
  let b = kind === "set" ? el("setBalBtn") : el("addBalBtn");
  lock(b, true);
  try {
    let d = await api("/api/admin/balance/" + kind, { method: "POST", body: { username: u, amount: n } });
    let o = el("balOut");
    clr(o);
    o.appendChild(tbl(null, kv([
      ["Tài khoản", d.username, "code"],
      ["Số dư cũ", fmt(d.old_balance) + "đ", "num"],
      ["Số dư mới", fmt(d.balance) + "đ", "num"]
    ])));
    toast("Đã " + (kind === "set" ? "đặt lại" : "cộng/trừ") + " số dư cho " + d.username + ": " + fmt(d.balance) + "đ.", true);
    loadUsers(true);
  } catch (e) {
    err("balErr", e.status === 404 ? "Không tìm thấy tài khoản web này." : ("Lỗi: " + e.message));
  } finally { lock(b, false); }
}

async function doCheck(){
  let u = el("balUser").value.trim();
  err("balErr", "");
  if (!u) { err("balErr", "Nhập tên tài khoản web."); return; }
  let b = el("checkBalBtn");
  lock(b, true);
  try {
    let d = await api("/api/admin/users/" + encodeURIComponent(u));
    let o = el("balOut");
    clr(o);
    o.appendChild(tbl(null, kv([
      ["Tài khoản", d.user.username, "code"],
      ["Vai trò", d.user.role, ""],
      ["Số dư", fmt(d.user.balance) + "đ", "num"],
      ["Số hóa đơn", fmt(d.invoice_count), "num"]
    ])));
  } catch (e) {
    err("balErr", e.status === 404 ? "Không tìm thấy tài khoản web này." : ("Lỗi: " + e.message));
  } finally { lock(b, false); }
}

async function doChangePassword(){
  let b = el("pwBtn");
  let u = el("pwUser").value.trim();
  let p = el("pwNew").value;
  let f = el("pwConfirm").value;
  err("pwErr", "");
  if (!u) { err("pwErr", "Nhập tên tài khoản web."); return; }
  if (!p) { err("pwErr", "Nhập mật khẩu mới."); return; }
  if (p.length < 6 || p.length > 64) { err("pwErr", "Mật khẩu mới phải từ 6–64 ký tự."); return; }
  if (f !== p) { err("pwErr", "Mật khẩu nhập lại không khớp."); return; }
  if (!confirm("Đổi mật khẩu của " + u + "? Mọi phiên đăng nhập cũ của tài khoản này sẽ bị vô hiệu.")) return;
  lock(b, true);
  try {
    let d = await api("/api/admin/users/" + encodeURIComponent(u) + "/password", { method: "POST", body: { new_password: p } });
    el("pwNew").value = "";
    el("pwConfirm").value = "";
    let o = el("pwOut");
    clr(o);
    o.appendChild(tbl(null, kv([
      ["Tài khoản", d.username || u, "code"]
    ])));
    toast("Đã đổi mật khẩu cho " + (d.username || u) + ".", true);
    if (el("usersOut").children.length) loadUsers(true);
  } catch (e) {
    err("pwErr", e.status === 404 ? "Không tìm thấy tài khoản web này." : e.status === 400 ? e.message : ("Lỗi: " + e.message));
  } finally { lock(b, false); }
}

async function loadUsers(quiet){
  skel("usersOut", 4);
  let o = el("usersOut");
  err("usersErr", "");
  try {
    let d = await api("/api/admin/users");
    usersCache = d.users || [];
    usersLoaded = true;
    renderUsers();
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được danh sách: " + e.message));
  }
}

/* Ve lai bang user tu usersCache theo roleFilter (loc client-side, khong
   goi API). Goi sau loadUsers, sau doi chip loc, hoac khi can ve lai. */
function renderUsers(){
  let o = el("usersOut");
  clr(o);
  if (!usersLoaded) {
    o.appendChild(ce("p", "note", "Bấm “Tải danh sách” để xem tài khoản web."));
    return;
  }
  let uq = el("usersSearch").value.trim().toLowerCase();
  let list = usersCache.filter(function(v){
    if (roleFilter !== "all" && v.role !== roleFilter) return false;
    if (uq && String(v.username || "").toLowerCase().indexOf(uq) === -1) return false;
    return true;
  });
  if (!list.length) {
    o.appendChild(emptyBox(roleFilter === "all" ? "Chưa có tài khoản web nào." : "Không có tài khoản nào có vai trò “" + roleFilter + "”.", [
      ["path", { d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" }],
      ["circle", { cx: "9", cy: "7", r: "4" }],
      ["path", { d: "M23 21v-2a4 4 0 0 0-3-3.87" }],
      ["path", { d: "M16 3.13a4 4 0 0 1 0 7.75" }]
    ]));
    return;
  }
  let r = list.map(function(v){
    let s = ce("button", "btn btn-secondary btn-sm", "Sửa");
    s.type = "button";
    s.addEventListener("click", function(){ startUserEdit(v, s); });
    let pb = ce("button", "btn btn-secondary btn-sm", "Quyền mua");
    pb.type = "button";
    pb.addEventListener("click", function(){ openPermEditor(v); });
    return [
      { e: codeCell(v.username), c: "code" },
      { e: roleBadge(v.role) },
      { t: fmt(v.balance), c: "num" },
      { t: v.telegram_id || "", c: "mono" },
      { t: fmtTime(v.created_at), c: "mono" },
      { t: permSummary(v.buy_permissions) },
      { e: pb, c: "act" },
      { e: s, c: "act" }
    ];
  });
  o.appendChild(tbl(
    [{ t: "Tài khoản" }, { t: "Vai trò" }, { t: "Số dư (đ)", c: "num" }, { t: "Telegram" }, { t: "Ngày tạo" }, { t: "Quyền mua" }, { t: "" }, { t: "" }],
    r
  ));
}

/* Doi chip loc role: chi doi trang thai chip + ve lai tu cache, khong
   goi API moi. */
function setRoleFilter(r){
  roleFilter = r;
  [["all", "roleFilterAll"], ["user", "roleFilterUser"], ["admin", "roleFilterAdmin"], ["seller", "roleFilterSeller"]].forEach(function(z){
    let b = el(z[1]);
    b.classList.toggle("active", z[0] === r);
    b.setAttribute("aria-pressed", z[0] === r ? "true" : "false");
  });
  renderUsers();
}

/* Sua 1 user ngay trong bang: o So du thanh input so, o Vai tro thanh
   select user/admin, nut Sua thanh Luu + Huy. Luu chi goi API cho
   truong nao doi (update-balance action "set" cho so du,
   /users/<username>/role cho vai tro); khong doi gi thi thoat. */
function startUserEdit(v, btn){
  let tr = btn.closest("tr");
  if (!tr) return;
  err("usersErr", "");
  let tds = tr.querySelectorAll("td");
  let balIn = ce("input", "input mono");
  balIn.type = "number";
  balIn.min = "0";
  balIn.step = "1";
  balIn.value = String(v.balance);
  balIn.setAttribute("aria-label", "Số dư mới của " + v.username);
  clr(tds[2]);
  tds[2].appendChild(balIn);
  let roleSel = ce("select", "input");
  roleSel.setAttribute("aria-label", "Vai trò mới của " + v.username);
  ["user", "admin", "seller"].forEach(function(r){
    let o = ce("option", "", r);
    o.value = r;
    if (r === v.role) o.selected = true;
    roleSel.appendChild(o);
  });
  clr(tds[1]);
  tds[1].appendChild(roleSel);
  /* Khoa tu ha cap: dong cua chinh admin dang dang nhap thi khoa select
     vai tro (chi sua duoc so du); lop 2 o saveUserEdit chan POST doi role. */
  if (U && v.username === U.username) {
    roleSel.disabled = true;
    tds[1].appendChild(document.createTextNode(" "));
    tds[1].appendChild(ce("span", "note", "Không thể đổi vai trò của chính mình."));
    err("usersErr", "Không thể đổi vai trò của chính mình.");
  }
  let save = ce("button", "btn btn-primary btn-sm", "Lưu");
  save.type = "button";
  let cancel = ce("button", "btn btn-secondary btn-sm", "Hủy");
  cancel.type = "button";
  clr(tds[7]);
  tds[7].appendChild(save);
  tds[7].appendChild(document.createTextNode(" "));
  tds[7].appendChild(cancel);
  save.addEventListener("click", function(){ saveUserEdit(v, balIn, roleSel, save); });
  cancel.addEventListener("click", function(){ loadUsers(true); });
}

async function saveUserEdit(v, balIn, roleSel, btn){
  err("usersErr", "");
  let raw = String(balIn.value).trim();
  let n = Number(raw);
  if (raw === "" || isNaN(n) || !Number.isInteger(n) || n < 0) {
    err("usersErr", "Nhập số dư hợp lệ (số nguyên >= 0).");
    return;
  }
  let newRole = roleSel.value;
  /* Lop 2 chong tu ha cap: khong cho POST doi role cua chinh minh
     (ke ca khi select bi bat lai bang devtools); tra ve truoc moi fetch. */
  if (U && v.username === U.username && newRole !== v.role) {
    err("usersErr", "Không thể đổi vai trò của chính mình.");
    return;
  }
  if (n === v.balance && newRole === v.role) { loadUsers(true); return; }
  lock(btn, true);
  try {
    if (n !== v.balance) {
      await api("/api/admin/update-balance", { method: "POST", body: { username: v.username, action: "set", amount: n } });
    }
    if (newRole !== v.role) {
      await api("/api/admin/users/" + encodeURIComponent(v.username) + "/role", { method: "POST", body: { role: newRole } });
    }
    toast("Đã cập nhật " + v.username + ".", true);
    loadUsers(true);
  } catch (e) {
    err("usersErr", e.status === 404 ? "Không tìm thấy tài khoản web này." : ("Lỗi: " + e.message));
    lock(btn, false);
  }
}


/* ===== Phan quyen mua acc theo user [2026-12-06] ===== */
function permSummary(p){
  if (!p) return "Mặc định";
  if (p.mode === "admin") return "Toàn quyền";
  if (p.mode === "default") return "Mặc định";
  let k = (p.kinds || []).join("+") || "không mua";
  let c = p.categories ? (" · " + p.categories.length + " danh mục") : "";
  let cb = p.combos === false ? " · cấm combo"
    : (Array.isArray(p.combos) ? " · " + p.combos.length + " combo" : "");
  return k + c + cb;
}
async function openPermEditor(v){
  err("usersErr", "");
  let host = el("permEditor");
  if (!host){
    host = ce("div", "out-block"); host.id = "permEditor";
    el("usersOut").parentNode.insertBefore(host, el("usersOut"));
  }
  clr(host);
  host.appendChild(ce("p", "note", "Đang tải quyền mua của " + v.username + "…"));
  let opts, cur;
  try {
    opts = await api("/api/admin/buy-permission-options");
    cur = await api("/api/admin/users/" + encodeURIComponent(v.username) + "/buy-permissions");
  } catch (e) { err("usersErr", "Không mở được quyền mua: " + e.message); toast("Không mở được quyền mua của " + v.username + ": " + e.message, false); clr(host); return; }
  let perm = cur.permissions || {};
  clr(host);
  host.appendChild(ce("h3", "", "Quyền mua acc — " + v.username));
  let preset = ce("select", "input");
  [["", "Tùy chỉnh bên dưới"], ["default", "Mặc định (random+info, cấm white)"],
   ["all", "Tất cả (gồm acc trắng)"], ["info", "Chỉ acc info"],
   ["random", "Chỉ acc random"], ["white", "Chỉ acc trắng"],
   ["none", "Cấm mua tất cả"]].forEach(function(z){
    let o = ce("option", "", z[1]); o.value = z[0]; preset.appendChild(o);
  });
  let prow = ce("div", "search-row");
  let pf = ce("div", "field");
  pf.appendChild(ce("label", "", "Mẫu nhanh")); pf.appendChild(preset);
  prow.appendChild(pf); host.appendChild(prow);
  function checkGroup(title, items, checkedFn){
    host.appendChild(ce("p", "note", title));
    let wrap = ce("div", "btn-row"); let boxes = [];
    items.forEach(function(it){
      let lab = ce("label", "note");
      let cb = ce("input"); cb.type = "checkbox"; cb.value = String(it.value);
      cb.checked = !!checkedFn(it.value);
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(" " + it.label + "  "));
      wrap.appendChild(lab); boxes.push(cb);
    });
    host.appendChild(wrap); return boxes;
  }
  let kindBoxes = checkGroup("Loại acc được mua",
    [{value:"random",label:"Random"},{value:"info",label:"Info"},{value:"white",label:"Trắng (white)"}],
    function(k){ return (perm.kinds || []).indexOf(k) !== -1; });
  let allCat = ce("input"); allCat.type = "checkbox";
  allCat.checked = !perm.categories;
  let acLab = ce("label", "note"); acLab.appendChild(allCat);
  acLab.appendChild(document.createTextNode(" Tất cả danh mục"));
  host.appendChild(acLab);
  let catBoxes = checkGroup("Danh mục được mua (bỏ chọn Tất cả để giới hạn)",
    (opts.categories || []).map(function(c){ return {value:c, label:c}; }),
    function(c){ return perm.categories && perm.categories.indexOf(c) !== -1; });
  let comboMode = ce("select", "input");
  [["all","Mua được mọi combo"],["none","Cấm mua combo"],["list","Chỉ combo chọn bên dưới"]]
    .forEach(function(z){ let o = ce("option", "", z[1]); o.value = z[0]; comboMode.appendChild(o); });
  comboMode.value = perm.combos === false ? "none"
    : (Array.isArray(perm.combos) ? "list" : "all");
  let crow = ce("div", "search-row"); let cf = ce("div", "field");
  cf.appendChild(ce("label", "", "Combo")); cf.appendChild(comboMode);
  crow.appendChild(cf); host.appendChild(crow);
  let comboBoxes = checkGroup("Combo được mua",
    (opts.combos || []).map(function(c){ return {value:c.id, label:"#"+c.id+" "+c.name}; }),
    function(id){ return Array.isArray(perm.combos) && perm.combos.indexOf(id) !== -1; });
  let permErr = ce("p", "err", ""); permErr.setAttribute("role", "alert"); host.appendChild(permErr);
  let save = ce("button", "btn btn-primary", "Lưu quyền mua"); save.type = "button";
  let cancel = ce("button", "btn btn-secondary", "Đóng"); cancel.type = "button";
  let brow = ce("div", "btn-row"); brow.appendChild(save); brow.appendChild(cancel);
  host.appendChild(brow);
  cancel.addEventListener("click", function(){ clr(host); });
  save.addEventListener("click", async function(){
    let body;
    if (preset.value) body = { preset: preset.value };
    else body = {
      kinds: kindBoxes.filter(function(b){ return b.checked; }).map(function(b){ return b.value; }),
      categories: allCat.checked ? null
        : catBoxes.filter(function(b){ return b.checked; }).map(function(b){ return b.value; }),
      combos: comboMode.value === "all" ? true
        : comboMode.value === "none" ? false
        : comboBoxes.filter(function(b){ return b.checked; }).map(function(b){ return Number(b.value); })
    };
    lock(save, true);
    try {
      /* POST (route nhan ca PUT/POST): tranh CORS preflight PUT bi chan [2026-12-06] */
      let d = await api("/api/admin/users/" + encodeURIComponent(v.username) + "/buy-permissions",
        { method: "POST", body: body });
      if (!d || d.ok !== true) throw new Error("Máy chủ không xác nhận đã lưu.");
      v.buy_permissions = d.permissions || v.buy_permissions;
      toast("Đã lưu quyền mua của " + v.username + ": " + permSummary(v.buy_permissions) + ".", true);
      clr(host); renderUsers(); loadUsers(true);
    } catch (e) {
      permErr.textContent = "Không lưu được quyền mua: " + e.message;
      err("usersErr", "Không lưu được quyền mua của " + v.username + ": " + e.message);
      toast("Không lưu được quyền mua của " + v.username + ": " + e.message, false);
      lock(save, false);
    }
  });
  host.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- Thêm tài khoản (bulk-add) ---------- */

function parsePriceInput(v){if(typeof v==="number")return v;let t=String(v).trim().toLowerCase().replace(/đ|vnd/g,"").trim();let k=/k$/.test(t);t=t.replace(/k$/,"").replace(/[.,\s]/g,"");let n=Number(t);return k?n*1000:n;}
function parseChatLines(x){
  let a = [], g = [];
  String(x == null ? "" : x).split(/\r\n|\r|\n/).forEach(function(s, i){
    let t = s.trim();
    if (!t || t.charAt(0) === "#") return;
    let p = t.split("|").map(function(v){ return v.trim(); });
    let u = p[0] || "", w = p[1] || "";
    if (!u || !w) { g.push({ index: i, code: null, reason: "Dòng " + (i + 1) + ": thiếu username hoặc password." }); return; }
    let r = { username: u, password: w, price: 0, kind: "random" };
    if (p[2] != null && p[2] !== "") {
      let n = parsePriceInput(p[2]);
      if (!Number.isInteger(n) || n < 0) { g.push({ index: i, code: null, reason: "Dòng " + (i + 1) + ": giá phải là số nguyên không âm." }); return; }
      r.price = n;
    }
    if (p[3] != null && p[3] !== "") {
      let k = p[3].toLowerCase();
      if (k !== "random" && k !== "info" && k !== "white") { g.push({ index: i, code: null, reason: "Dòng " + (i + 1) + ": kind phải là random, info hoặc white." }); return; }
      r.kind = k;
    }
    if (p[4] != null && p[4] !== "") r.rank = p[4];
    a.push(r);
  });
  return { accounts: a, errors: g };
}

function parseJsonText(x){
  let d;
  try { d = JSON.parse(x); }
  catch (e) { return { accounts: [], errors: [{ index: -1, code: null, reason: "JSON không hợp lệ: " + e.message }] }; }
  if (!Array.isArray(d)) return { accounts: [], errors: [{ index: -1, code: null, reason: "JSON phải là một mảng các account." }] };
  let a = [], g = [];
  d.forEach(function(v, i){
    if (!v || typeof v !== "object" || Array.isArray(v)) { g.push({ index: i, code: null, reason: "Mục " + (i + 1) + ": không phải object account." }); return; }
    let u = typeof v.username === "string" ? v.username.trim() : "";
    let w = typeof v.password === "string" ? v.password.trim() : "";
    let c = v.code != null && v.code !== "" ? String(v.code).trim() : null;
    if (!u || !w) { g.push({ index: i, code: c, reason: "Mục " + (i + 1) + ": thiếu username hoặc password." }); return; }
    let r = { username: u, password: w, price: 0, kind: "random" };
    if (c) r.code = c;
    if (v.price != null && v.price !== "") {
      let n = parsePriceInput(v.price);
      if (!Number.isInteger(n) || n < 0) { g.push({ index: i, code: c, reason: "Mục " + (i + 1) + ": price phải là số nguyên không âm." }); return; }
      r.price = n;
    }
    if (v.kind != null && v.kind !== "") {
      let k = String(v.kind).trim().toLowerCase();
      if (k !== "random" && k !== "info" && k !== "white") { g.push({ index: i, code: c, reason: "Mục " + (i + 1) + ": kind phải là random, info hoặc white." }); return; }
      r.kind = k;
    }
    if (v.rank != null && v.rank !== "") r.rank = String(v.rank);
    if (v.rare_skins != null && v.rare_skins !== "") r.rare_skins = String(v.rare_skins);
    if (v.description != null && v.description !== "") r.description = String(v.description);
    a.push(r);
  });
  return { accounts: a, errors: g };
}

function setBulkTab(m){
  [["chat", "bulkTabChat", "bulkChatPane"], ["json", "bulkTabJson", "bulkJsonPane"], ["txt", "bulkTabTxt", "bulkTxtPane"]].forEach(function(z){
    el(z[1]).classList.toggle("active", z[0] === m);
    el(z[1]).setAttribute("aria-selected", z[0] === m ? "true" : "false");
    el(z[2]).classList.toggle("hidden", z[0] !== m);
  });
}

/* f = File da chon (tu hop chon file hoac keo-tha); t = textarea dich. */
async function loadBulkFile(f, t){
  if (!f) return;
  let x = "";
  try {
    if (typeof f.text === "function") x = await f.text();
    else x = await new Promise(function(res, rej){
      let r = new FileReader();
      r.onload = function(){ res(r.result); };
      r.onerror = function(){ rej(r.error || new Error("Không đọc được file.")); };
      r.readAsText(f);
    });
  } catch (e) { err("bulkErr", "Không đọc được file: " + e.message); return; }
  t.value = x;
  toast("Đã load file " + f.name + ".", true);
}

/* Keo-tha file bulk-add (JSON/TXT): tha file vao vung drop-zone thi load
   vao textarea; bam vao vung thi mo hop chon file (nhu cu). */
function wireBulkDrop(z, i, t, ext){
  let d = el(z);
  if (!d) return;
  ["dragenter", "dragover"].forEach(function(ev){
    d.addEventListener(ev, function(e){ e.preventDefault(); d.classList.add("drag-over"); });
  });
  ["dragleave", "drop"].forEach(function(ev){
    d.addEventListener(ev, function(e){ e.preventDefault(); d.classList.remove("drag-over"); });
  });
  d.addEventListener("drop", function(e){
    let f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    if (f.name.toLowerCase().slice(-ext.length) !== ext) { err("bulkErr", "Chỉ nhận file " + ext + "."); return; }
    loadBulkFile(f, el(t));
  });
  d.addEventListener("click", function(){ el(i).click(); });
  d.addEventListener("keydown", function(e){
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el(i).click(); }
  });
}
wireBulkDrop("bulkJsonDrop", "bulkJsonFile", "bulkJson", ".json");
wireBulkDrop("bulkTxtDrop", "bulkTxtFile", "bulkTxt", ".txt");

async function doBulkAdd(a, g, b){
  err("bulkErr", "");
  let o = el("bulkOut");
  if (!a.length) { err("bulkErr", "Không có acc hợp lệ để gửi. Kiểm tra lại định dạng mỗi dòng."); return; }
  lock(b, true);
  try {
    let d={added:0,skipped:0,errors:[],codes:[]};
    for(let i=0;i<a.length;i+=500){let part=a.slice(i,i+500);toast("Đang đăng acc "+fmt(Math.min(i+500,a.length))+"/"+fmt(a.length)+"…");let r=await api("/api/admin/shop/stock/bulk-add",{method:"POST",body:{accounts:part}});d.added+=r.added||0;d.skipped+=r.skipped||0;d.errors=d.errors.concat((r.errors||[]).map(function(v){v.index=(v.index||0)+i;return v;}));d.codes=d.codes.concat(r.codes||[]);}
    clr(o);
    let s = ce("p", "note mb-3");
    s.appendChild(document.createTextNode("Đã thêm "));
    s.appendChild(ce("b", "mono", fmt(d.added || 0)));
    s.appendChild(document.createTextNode(" • Bỏ qua "));
    s.appendChild(ce("b", "mono", fmt(d.skipped || 0)));
    let y = (d.errors || []).concat(g || []);
    s.appendChild(document.createTextNode(" • Lỗi "));
    s.appendChild(ce("b", "mono", fmt(y.length)));
    s.appendChild(document.createTextNode("."));
    o.appendChild(s);
    if (Array.isArray(d.codes) && d.codes.length) {
      let c = ce("p", "note");
      c.textContent = "Mã đã thêm: " + d.codes.slice(0, 20).join(", ") + (d.codes.length > 20 ? " … (+" + (d.codes.length - 20) + " mã)" : "");
      o.appendChild(c);
    }
    if (y.length) {
      let r = y.map(function(v){
        return [{ t: v.code || "—", c: "code" }, { t: v.reason || "" }];
      });
      o.appendChild(tbl([{ t: "Mã" }, { t: "Lý do" }], r));
    }
    toast("Đăng acc xong: thêm "+fmt(d.added||0)+", bỏ qua "+fmt(d.skipped||0)+", lỗi "+fmt(y.length)+".", !(y.length&&!d.added));
    loadDash();
  } catch (e) {
    err("bulkErr", "Đăng acc thất bại: " + e.message);
  } finally { lock(b, false); }
}

function sendBulkChat(){
  let r = parseChatLines(el("bulkChat").value);
  doBulkAdd(r.accounts, r.errors, el("bulkChatBtn"));
}
function sendBulkJson(){
  let r = parseJsonText(el("bulkJson").value);
  doBulkAdd(r.accounts, r.errors, el("bulkJsonBtn"));
}
function sendBulkTxt(){
  let r = parseChatLines(el("bulkTxt").value);
  doBulkAdd(r.accounts, r.errors, el("bulkTxtBtn"));
}

/* ---------- Nhạc ---------- */

function fmtSize(n){
  n = Number(n);
  if (!isFinite(n) || n < 0) return "";
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / (1024 * 1024)).toFixed(1) + " MB";
}

/* Dinh dang giay thanh m:ss (thoi luong bai nhac). */
function fmtDur(s){
  if (s == null || isNaN(s) || !isFinite(s)) return "";
  s = Math.round(s);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

/* Nghe thu: 1 <audio> dung chung cho ca danh sach + nut cua tung bai. */
let previewAudio = null;
let previewFile = "";
let previewBtns = {};
function getPreviewAudio(){
  if (!previewAudio) {
    previewAudio = new Audio();
    previewAudio.preload = "metadata";
    previewAudio.volume = Number((el("previewVol") && el("previewVol").value) || 80) / 100;
    previewAudio.addEventListener("ended", function(){ previewFile = ""; refreshPreviewBtns(); });
  }
  return previewAudio;
}
function refreshPreviewBtns(){
  Object.keys(previewBtns).forEach(function(k){
    let b = previewBtns[k];
    /* Bai dang la ban nghe thu (dang phat hoac sap phat) thi hien Dung;
       con lai hien Nghe thu. Khong phu thuoc vao audio.paused de nut
       doi ngay khi bam, khong cho play() resolve xong. */
    b.textContent = (k === previewFile) ? "⏸ Dừng" : "▶ Nghe thử";
  });
}
async function togglePreview(f){
  let a = getPreviewAudio();
  if (previewFile === f && !a.paused) { a.pause(); previewFile = ""; refreshPreviewBtns(); return; }
  a.pause();
  a.src = A + "/api/music/" + encodeURIComponent(f);
  previewFile = f;
  refreshPreviewBtns();
  try { await a.play(); } catch (e) { previewFile = ""; refreshPreviewBtns(); err("musicErr", "Không phát được file nhạc này."); return; }
  refreshPreviewBtns();
}

/* Lay dung luong (HEAD -> Content-Length) + thoi luong (audio metadata)
   cho 1 bai, cap nhat truc tiep vao span da cho. Chay nen, khong chan
   danh sach hien. */
async function fillMusicMeta(v, durSp, sizeSp){
  if (v.size != null) { sizeSp.textContent = fmtSize(v.size); }
  else {
    try {
      let r = await fetch(A + "/api/music/" + encodeURIComponent(v.filename), { method: "HEAD", signal: AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined });
      let n = r.headers.get("Content-Length");
      if (n) sizeSp.textContent = fmtSize(Number(n));
    } catch (e) { /* giu nguyen "…" */ }
  }
  try {
    let au = new Audio();
    au.preload = "metadata";
    au.src = A + "/api/music/" + encodeURIComponent(v.filename);
    await new Promise(function(res){
      let done = false;
      function fin(){ if (!done) { done = true; res(); } }
      au.addEventListener("loadedmetadata", fin);
      au.addEventListener("error", fin);
      setTimeout(fin, 10000);
    });
    if (au.duration && isFinite(au.duration)) durSp.textContent = fmtDur(au.duration);
    au.removeAttribute("src");
    au.load();
  } catch (e) { /* giu nguyen "…" */ }
}

/* Chuẩn hoá danh sách nhạc trả về: backend trả {ok, songs:[...]} (mỗi
   mục {filename, url, title}); các dạng khác tracks/music/items/files/
   data vẫn được chấp nhận để tương thích. Mỗi mục có thể là chuỗi tên
   file hoặc object có filename/file/url + title/name + size.
   Trả về [{filename, name, size}]. */
function normMusic(d){
  let a = (d && (d.songs || d.tracks || d.music || d.items || d.files || d.data)) || [];
  if (!Array.isArray(a)) return [];
  let o = [];
  a.forEach(function(v){
    if (typeof v === "string") { o.push({ filename: v, name: v, size: null }); return; }
    if (!v || typeof v !== "object") return;
    let k = v.filename || v.file || (v.url ? String(v.url).split("/").pop() : "") || v.title || v.name || "";
    if (!k) return;
    o.push({ filename: String(k), name: v.title ? String(v.title) : (v.name ? String(v.name) : String(k)), size: v.size != null ? Number(v.size) : null });
  });
  return o;
}

async function loadMusic(){
  /* Tai lai danh sach: dung nhac dang nghe thu (neu co) de nut khoi lac. */
  if (previewAudio && !previewAudio.paused) { previewAudio.pause(); }
  previewFile = "";
  previewBtns = {};
  skel("musicOut", 3);
  let o = el("musicOut");
  try {
    let d = await api("/api/music/list?t=" + Date.now());
    let a = normMusic(d);
    clr(o);
    if (!a.length) {
      o.appendChild(emptyBox("Chưa có bài nhạc nào.", [
        ["path", { d: "M9 18V5l12-2v13" }],
        ["circle", { cx: "6", cy: "18", r: "3" }],
        ["circle", { cx: "18", cy: "16", r: "3" }]
      ]));
      return;
    }
    let n = ce("p", "note mb-3");
    n.textContent = "Có " + a.length + " bài nhạc.";
    o.appendChild(n);
    let r = a.map(function(v){
      let durSp = ce("span", "", "…");
      let sizeSp = ce("span", "", v.size != null ? fmtSize(v.size) : "…");
      let p = ce("button", "btn btn-secondary btn-sm", "▶ Nghe thử");
      p.type = "button";
      previewBtns[v.filename] = p;
      p.addEventListener("click", function(){ togglePreview(v.filename); });
      let g = ce("button", "btn btn-danger btn-sm", "Xóa");
      g.type = "button";
      g.addEventListener("click", function(){ delMusic(v.filename, g); });
      fillMusicMeta(v, durSp, sizeSp);
      return [
        { t: v.name, c: "mono" },
        { e: durSp, c: "num" },
        { e: sizeSp, c: "num" },
        { e: p, c: "act" },
        { e: g, c: "act" }
      ];
    });
    o.appendChild(tbl(
      [{ t: "Tên bài" }, { t: "Thời lượng", c: "num" }, { t: "Dung lượng", c: "num" }, { t: "Nghe thử" }, { t: "" }],
      r
    ));
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được danh sách nhạc: " + e.message));
  }
}

/* f co the la file keo-tha (drop) hoac undefined = lay tu input file. */
async function doMusicUpload(f){
  let b = el("musicUploadBtn");
  let i = el("musicFile");
  f = f || (i.files && i.files[0]);
  err("musicErr", "");
  if (!f) { err("musicErr", "Chọn 1 file nhạc để tải lên."); return; }
  let n = f.name || "";
  let x = n.split(".").pop().toLowerCase();
  if (["mp3", "wav", "ogg", "m4a"].indexOf(x) === -1) { err("musicErr", "Chỉ nhận file .mp3, .wav, .ogg, .m4a."); return; }
  if (f.size > 20 * 1024 * 1024) { err("musicErr", "File quá lớn (tối đa 20 MB)."); return; }
  lock(b, true);
  try {
    let d = await apiUpload("/api/admin/music/upload", f);
    toast("Đã tải lên " + (d.filename || n) + ".", true);
    i.value = "";
    loadMusic();
  } catch (e) {
    err("musicErr", "Tải lên lỗi: " + e.message);
  } finally { lock(b, false); }
}

async function delMusic(f, btn){
  if (!confirm("Xóa bài nhạc \"" + f + "\"? Hành động này không hoàn tác được.")) return;
  btn.disabled = true;
  err("musicErr", "");
  try {
    /* POST thay DELETE [2026-12-06]: DELETE bi chan o mot so
       trinh duyet/proxy nen bam xoa khong co tac dung. */
    let d = await api("/api/admin/music/delete", { method: "POST", body: { filename: f } });
    if (!d || d.ok !== true) throw new Error((d && d.message) || "Máy chủ không xác nhận đã xóa.");
    toast("Đã xóa " + (d.filename || f) + (d.remaining != null ? " (còn " + d.remaining + " bài)." : "."), true);
    loadMusic();
  } catch (e) {
    toast("Xóa lỗi: " + e.message, false);
    err("musicErr", "Xóa lỗi: " + e.message);
    btn.disabled = false;
  }
}

/* ---------- Log check acc [2026-12-06] ---------- */
const CHECK_RESULT_VI = { clean: "Sạch", banned: "Tài khoản bị ban", login_error: "Không đăng nhập được Garena", unknown: "Chưa xác định được trạng thái ban", error: "Chưa rõ nguyên nhân check", pending: "Đang check" };
const CHECK_SOURCE_VI = { buy: "Mua acc", manual: "Check tay", range: "Check khoảng", combo: "Combo", legacy: "Trước đây" };
async function loadCheckLog(){
  let o = el("checkLogOut"); if (!o) return;
  if(!o.querySelector("table")) skel("checkLogOut", 3);
  let q = [];
  let r = el("checkLogResult").value, s = el("checkLogSource").value, c = el("checkLogCode").value.trim();
  if (r) q.push("result=" + encodeURIComponent(r));
  if (s) q.push("source=" + encodeURIComponent(s));
  if (c) q.push("code=" + encodeURIComponent(c));
  q.push("limit=200");
  try {
    let d = await api("/api/admin/check-log?" + q.join("&"),{noCache:true});
    let a = (d && d.logs) || [];
    clr(o);
    o.appendChild(ce("p","note","Hiển thị "+a.length+" log mới nhất khớp bộ lọc (tối đa 200/lần tải; lọc theo mã/kết quả để xem cũ hơn)."));
    if (!a.length) { o.appendChild(ce("p", "note", "Chưa có log check nào khớp bộ lọc.")); return; }
    let rows = a.map(function(v){
      let tone = v.result === "clean" ? "success" : (v.result === "banned" || v.result === "login_error") ? "danger" : "warning";
      return [
        { t: fmtTime(v.created_at), c: "mono" },
        { e: codeCell(v.code || "") },
        { t: CHECK_SOURCE_VI[v.source] || v.source || "" },
        { e: badge(checkErrorLabel(v, v.result) || CHECK_RESULT_VI[v.result] || v.result || "", tone) },
        { t: v.refund_amount ? fmt(v.refund_amount) + "đ" : ((v.source === "buy" && (v.result === "banned" || v.result === "login_error")) ? "0đ" : "—"), c: "num" }, /* refund-visible-v1 */
        { t: v.buyer || "—" }
      ];
    });
    o.appendChild(tbl(
      [{ t: "Thời gian" }, { t: "Mã acc" }, { t: "Nguồn" }, { t: "Kết quả" }, { t: "Hoàn tiền", c: "num" }, { t: "Người mua" }],
      rows));
  } catch (e) {
    if(o.querySelector("table")){toast("Lỗi làm mới log check, giữ dữ liệu cũ: "+e.message,false);return;}
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được log check: " + e.message));
  }
}

/* ---------- Duyệt gian hàng ---------- */

/* Chuan hoa list request: backend tra {requests:[...]} (hoac mang tran);
   cac dang khac tra ve []. */
function normSellerRequests(d){
  let a = (d && (d.requests || d.data)) || (Array.isArray(d) ? d : []);
  if (!Array.isArray(a)) return [];
  return a.filter(function(v){ return v && typeof v === "object"; });
}
function sellerStatusText(s){
  if (s === "approved") return "Đã duyệt";
  if (s === "rejected") return "Đã từ chối";
  return "Chờ duyệt";
}

async function loadSellerRequests(){
  skel("sellerReqOut", 3);
  let o = el("sellerReqOut");
  err("sellerReqErr", "");
  try {
    let d = await api("/api/seller/requests");
    let a = normSellerRequests(d);
    clr(o);
    if (!a.length) {
      o.appendChild(emptyBox("Chưa có yêu cầu mở gian hàng nào.", [
        ["path", { d: "M12 2 3 7v10l9 5 9-5V7l-9-5Z" }],
        ["path", { d: "M12 22V12" }]
      ]));
      return;
    }
    let r = a.map(function(v){
      let act;
      if (v.status === "pending" || !v.status) {
        let ok = ce("button", "btn btn-primary btn-sm", "Duyệt");
        ok.type = "button";
        ok.addEventListener("click", function(){ decideSellerRequest(v.id, "approve", ok); });
        let no = ce("button", "btn btn-danger btn-sm", "Từ chối");
        no.type = "button";
        no.addEventListener("click", function(){ decideSellerRequest(v.id, "reject", no); });
        act = ce("span");
        act.appendChild(ok);
        act.appendChild(document.createTextNode(" "));
        act.appendChild(no);
      } else {
        act = ce("span", "note", "Đã xử lý");
      }
      return [
        { t: v.username, c: "code" },
        { t: v.shop_name || "" },
        { t: fmtTime(v.created_at), c: "mono" },
        { e: badge(sellerStatusText(v.status), v.status === "approved" ? "success" : (v.status === "rejected" ? "danger" : "warning")) },
        { e: act, c: "act" }
      ];
    });
    o.appendChild(tbl(
      [{ t: "Tài khoản" }, { t: "Tên gian hàng" }, { t: "Ngày gửi" }, { t: "Trạng thái" }, { t: "" }],
      r
    ));
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được danh sách yêu cầu: " + e.message));
  }
}

async function decideSellerRequest(id, action, btn){
  let verb = action === "approve" ? "Duyệt" : "Từ chối";
  if (!confirm(verb + " yêu cầu mở gian hàng này?")) return;
  err("sellerReqErr", "");
  btn.disabled = true;
  try {
    await api("/api/admin/seller/requests/" + encodeURIComponent(id) + "/" + action, { method: "POST", body: {} });
    toast(action === "approve" ? "Đã duyệt gian hàng." : "Đã từ chối yêu cầu mở gian hàng.", true);
    loadSellerRequests();
  } catch (e) {
    err("sellerReqErr", e.status === 404 ? "Không tìm thấy yêu cầu này." : e.status === 409 ? "Yêu cầu này đã được xử lý rồi." : ("Lỗi: " + e.message));
    btn.disabled = false;
  }
}

/* ---------- Phí gian hàng ---------- */

function feeLabel(t, v){
  if (t === "fixed") return fmt(v) + "đ mỗi acc";
  return String(v) + "% giá bán";
}

async function loadSellerFee(){
  let o = el("feeOut");
  err("feeErr", "");
  try {
    let d = await api("/api/seller/fee");
    let t = d.fee_type || (d.settings && d.settings.fee_type) || "percent";
    let v = d.fee_value != null ? d.fee_value : (d.settings && d.settings.fee_value);
    clr(o);
    if (v == null || (t !== "percent" && t !== "fixed")) {
      o.appendChild(ce("p", "err", "Không đọc được phí hiện tại."));
      return;
    }
    o.appendChild(tbl(null, kv([
      ["Loại phí", t === "percent" ? "Theo % giá bán" : "Cố định mỗi acc", ""],
      ["Giá trị", feeLabel(t, v), "num"]
    ])));
    el("feeType").value = t;
    el("feeValue").value = String(v);
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được phí hiện tại: " + e.message));
  }
}

async function saveSellerFee(){
  let b = el("feeSaveBtn");
  let t = el("feeType").value;
  let raw = String(el("feeValue").value).trim();
  err("feeErr", "");
  if (t !== "percent" && t !== "fixed") { err("feeErr", "Chọn loại phí hợp lệ (percent hoặc fixed)."); return; }
  let v = Number(raw);
  if (raw === "" || isNaN(v) || !isFinite(v)) { err("feeErr", "Nhập giá trị phí hợp lệ."); return; }
  /* Backend chỉ nhận int: số thập phân (vd 10.5) sẽ bị backend trả 400,
     nên chặn ngay ở frontend — báo lỗi ở feeErr, không gọi fetch. */
  if (!Number.isInteger(v)) { err("feeErr", "Phí phải là số nguyên (không nhập số thập phân)."); return; }
  if (t === "percent" && (v < 0 || v > 100)) { err("feeErr", "Phí percent phải từ 0–100."); return; }
  if (t === "fixed" && v < 0) { err("feeErr", "Phí cố định phải >= 0."); return; }
  lock(b, true);
  try {
    await api("/api/admin/settings/seller-fee", { method: "POST", body: { fee_type: t, fee_value: v } });
    toast("Đã lưu phí gian hàng: " + feeLabel(t, v) + ".", true);
    loadSellerFee();
  } catch (e) {
    err("feeErr", "Lỗi: " + e.message);
  } finally { lock(b, false); }
}


/* ---------- Check acc (check ban) ----------
   Backend co 2 endpoint:
   - GET /api/check/progress?code= (cong khai): doc tien do/ket qua
     check gan nhat cua bat ky ma acc nao; 404 no_check = chua tung
     check, 404 not_found = khong co don/check nao cho ma nay.
   - POST /api/admin/shop/stock/<code>/check-ban (JWT admin): chay
     check moi cho BAT KY acc nao trong kho (con ban hay da ban),
     toi da 5 lan/gio. Acc con trong kho ma bi ban se bi khoa khoi
     kho; acc da ban chi xem ket qua, khong hoan tien. */

function checkStepText(step){
  if (step === "connect_proxy") return "Kết nối proxy";
  if (step === "login") return "Đăng nhập Garena";
  if (step === "check_ban") return "Kiểm tra ban";
  if (step === "skins") return "Đọc thông tin acc";
  if (step === "done") return "Hoàn tất";
  return step || "Đang kiểm tra";
}

function fmtCheckElapsed(sec){
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  let m = Math.floor(sec / 60), x = sec % 60;
  return (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x;
}
function showCheckProgress(percent, msg){
  el("checkProgressWrap").classList.remove("hidden");
  el("checkProgressBar").style.width = Math.max(0, Math.min(100, Number(percent) || 0)) + "%";
  el("checkProgressMsg").textContent = msg || "Đang kiểm tra…";
}
function hideCheckProgress(){
  el("checkProgressWrap").classList.add("hidden");
  el("checkProgressBar").style.width = "0%";
}

/* Hien ket qua check: ma acc + badge trang thai + ghi chu. */
function renderCheckResult(code, st, note, err){
  let o = el("checkOut");
  clr(o);
  let w = ce("div", "check-result");
  w.appendChild(ce("span", "check-code", code));
  w.appendChild(checkBadge(st, err));
  if (note) w.appendChild(ce("span", "note", note));
  o.appendChild(w);
  soldCheckMap[code] = st;
  if (err) soldCheckErrorMap[code] = err;
  if (soldLoaded) renderSold();
}

/* Doc tien do 1 lan; tra du lieu hoac throw loi co .status. */
async function fetchCheckProgress(code){
  return api("/api/check/progress?code=" + encodeURIComponent(code));
}

/* Poll tien do moi 1 giay toi khi done/error hoac het 480 lan (480s).
   Dung khi check dang chay (tu nut Kiem tra ngay hoac xem ket qua
   ma job van dang chay). */
function stopCheckTimers(){
  if (checkPollTimer) { clearInterval(checkPollTimer); checkPollTimer = null; }
  if (checkElapsedTimer) { clearInterval(checkElapsedTimer); checkElapsedTimer = null; }
}
function pollCheck(code){
  stopCheckTimers();
  let tries = 0;
  let inflight = false;
  let elapsedBase = 0, elapsedAt = Date.now();
  let basePct = 5, baseMsg = "Đang kiểm tra…";
  let elapsedNow = function(){ return elapsedBase + Math.max(0, (Date.now() - elapsedAt) / 1000); };
  let paintElapsed = function(){
    showCheckProgress(basePct, baseMsg + " · Đã chạy " + fmtCheckElapsed(elapsedNow()));
  };
  let tick = async function(){
    if (inflight || document.hidden) return;
    inflight = true;
    tries++;
    try {
      let d = await fetchCheckProgress(code);
      if (d.elapsed_seconds != null) {
        let serverSec = Number(d.elapsed_seconds) || 0;
        /* Chi dong bo khi server lon hon dong ho local. Neu server tra
           cung mot so (vd 31) o moi poll ma reset elapsedAt thi dong ho
           dung im tai 00:31 mai. */
        if (serverSec > elapsedNow()) { elapsedBase = serverSec; elapsedAt = Date.now(); }
      }
      let totalSec = d.duration_seconds != null ? Number(d.duration_seconds) : Math.floor(elapsedNow());
      if (d.status === "done") {
        stopCheckTimers();
        hideCheckProgress();
        renderCheckResult(code, d.result || "unknown",
          (d.result === "clean" ? "Acc an toàn, không bị ban."
          : checkErrorLabel(d, d.result) + ". Check tay không hoàn tiền; chỉ acc info tự check khi mua mới hoàn tiền.")
          + " Tổng thời gian check: " + fmtCheckElapsed(totalSec) + ".", d);
        inflight = false;
        return;
      }
      if (d.status === "error") {
        stopCheckTimers();
        hideCheckProgress();
        renderCheckResult(code, "error", checkErrorLabel(d, "error") + ". Thử lại sau."
          + " Tổng thời gian check: " + fmtCheckElapsed(totalSec) + ".", d);
        inflight = false;
        return;
      }
      let caps = { connect_proxy: 15, login: 45, check_ban: 75, skins: 95 };
      basePct = Math.min(caps[d.step] != null ? caps[d.step] : 99, Math.max(0, Number(d.percent) || 0));
      let att = d.max_attempts ? " · Lần thử " + Math.min(d.attempt || 1, d.max_attempts) + "/" + d.max_attempts : "";
      baseMsg = checkStepText(d.step) + att + (d.message ? " — " + d.message : "") + " (" + basePct + "%)";
      paintElapsed();
    } catch (e) {
      if (e.status === 404) {
        stopCheckTimers();
        hideCheckProgress();
        renderCheckResult(code, "no_check", "Acc này chưa từng được check.");
        inflight = false;
        return;
      }
      /* Loi mang tam thoi: timer 1s van ve tiep, poll tiep sau 5s. */
    }
    if (tries >= 96) { /* 96 lan x 5s = 480s */
      stopCheckTimers();
      hideCheckProgress();
      err("checkErr", "Check quá lâu chưa có kết quả. Bấm “Xem kết quả” để đọc lại sau.");
    }
    inflight = false;
  };
  paintElapsed();
  /* Dong ho ve moi 1 giay, tach khoi poll mang 5 giay: request cham,
     inflight hoac loi mang tam thoi khong lam dong ho dung im. */
  checkElapsedTimer = setInterval(paintElapsed, 1000);
  tick();
  checkPollTimer = setInterval(tick, 5000);
}

function readCheckCode(){
  let c = el("checkCode").value.trim().toUpperCase();
  err("checkErr", "");
  if (!c) { err("checkErr", "Nhập mã acc cần check (ví dụ LQ1222)."); return ""; }
  return c;
}

/* Xem ket qua check gan nhat (khong chay check moi). */
async function doCheckView(){
  let code = readCheckCode();
  if (!code) return;
  let b = el("checkViewBtn");
  lock(b, true);
  try {
    let d = await fetchCheckProgress(code);
    if (d.status === "done") {
      hideCheckProgress();
      renderCheckResult(code, d.result || "unknown",
        (d.result === "clean" ? "Acc an toàn, không bị ban."
        : checkErrorLabel(d, d.result) + ".")
        + (d.duration_seconds != null ? " Tổng thời gian check: " + fmtCheckElapsed(d.duration_seconds) + "." : ""), d);
    } else if (d.status === "error") {
      hideCheckProgress();
      renderCheckResult(code, "error", checkErrorLabel(d, "error") + ". Thử lại sau."
        + (d.duration_seconds != null ? " Tổng thời gian check: " + fmtCheckElapsed(d.duration_seconds) + "." : ""), d);
    } else {
      clr(el("checkOut"));
      pollCheck(code);
    }
  } catch (e) {
    hideCheckProgress();
    if (e.status === 404) {
      /* Phan biet no_check / not_found qua ma loi backend tra ve. */
      if (e.code === "no_check") {
        renderCheckResult(code, "no_check", "Acc này chưa từng được check. Bấm “Kiểm tra ngay” để check.");
      } else {
        renderCheckResult(code, "not_found", "Chưa có kết quả check nào cho mã này. Bấm “Kiểm tra ngay” để check acc trong kho hoặc đã bán.");
      }
    } else {
      err("checkErr", "Không đọc được kết quả check: " + e.message);
    }
  } finally { lock(b, false); }
}

/* Chay check moi qua endpoint admin: bat ky acc nao trong kho.
   Loi 404 = ma khong ton tai trong kho — bao ro, khong gia lap. */
async function doCheckRun(btn){
  let code = readCheckCode();
  if (!code) return;
  let b = el("checkRunBtn");
  lock(b, true);
  if (btn && btn.nodeType === 1) lock(btn, true);
  try {
    await api("/api/admin/shop/stock/" + encodeURIComponent(code) + "/check-ban", { method: "POST", body: {} });
    clr(el("checkOut"));
    toast("Đang check acc " + code + "…");
    pollCheck(code);
  } catch (e) {
    hideCheckProgress();
    if (e.status === 404) {
      err("checkErr", "Không tìm thấy acc " + code + " trong kho. Kiểm tra lại mã acc.");
    } else if (e.status === 409 && e.code === "check_in_progress") {
      clr(el("checkOut"));
      toast("Acc " + code + " đang được check, đang theo dõi tiến độ…");
      pollCheck(code);
    } else if (e.status === 409) {
      err("checkErr", "Acc này đang ở trạng thái không check được (" + (e.code || "409") + ").");
    } else if (e.status === 429) {
      err("checkErr", "Đã chạm giới hạn check 5 lần/giờ. Thử lại sau.");
    } else if (e.status === 503) {
      err("checkErr", "Tính năng check đang tắt ở backend (thiếu cấu hình checker).");
    } else {
      err("checkErr", "Không chạy được check: " + e.message);
    }
  } finally { lock(b, false); if (btn && btn.nodeType === 1) lock(btn, false); }
}

/* Check theo khoang ma: POST /api/admin/shop/check-range chay batch
   o backend (tuan tu, toi da 100 acc), poll progress moi 2 giay,
   nut Dung goi cancel (dung sau acc dang check). */
function renderRange(d){
  let o = el("rangeOut");
  clr(o);
  let c = d.counts || {};
  let head = "Đã check " + fmt(d.done || 0) + "/" + fmt(d.total || 0) +
    " acc — Không ban: " + fmt(c.clean || 0) +
    " · Bị ban: " + fmt(c.banned || 0) +
    " · Chưa xác định: " + fmt(c.unknown || 0) +
    " · Lỗi: " + fmt(c.error || 0);
  if (d.skipped && d.skipped.length) {
    head += " · Bỏ qua " + fmt(d.skipped.length) + " mã không có trong kho";
  }
  if (d.cancelled && !d.running) head += " · Đã dừng theo yêu cầu";
  o.appendChild(ce("p", "note mb-3", head));
  if (d.results && d.results.length) {
    let r = d.results.map(function(x){
      return [{ e: codeCell(x.code), c: "code" }, { e: checkBadge(x.result, x) }];
    });
    o.appendChild(tbl([{ t: "Mã acc" }, { t: "Kết quả" }], r));
    d.results.forEach(function(x){ soldCheckMap[x.code] = x.result; soldCheckErrorMap[x.code] = x; });
    if (soldLoaded) renderSold();
  }
  let pct = d.total ? Math.round(100 * (d.done || 0) / d.total) : 100;
  el("rangeProgressWrap").classList.remove("hidden");
  el("rangeProgressBar").style.width = pct + "%";
  el("rangeProgressMsg").textContent = d.running
    ? "Đang check " + (d.current || "…") + " (" + fmt(d.done || 0) + "/" + fmt(d.total || 0) + ")…"
    : "Hoàn tất (" + pct + "%).";
  el("rangeStopBtn").classList.toggle("hidden", !d.running);
  lock(el("rangeStartBtn"), !!d.running);
}
function pollRange(){
  if (rangePollTimer) { clearInterval(rangePollTimer); rangePollTimer = null; }
  let tries = 0;
  let inflight = false;
  let tick = async function(){
    if (inflight || document.hidden) return;
    inflight = true;
    tries++;
    try {
      let d = await api("/api/admin/shop/check-range/progress");
      renderRange(d);
      if (!d.running) {
        clearInterval(rangePollTimer); rangePollTimer = null;
        toast("Check khoảng xong: " + fmt(d.done || 0) + "/" + fmt(d.total || 0) + " acc.", true);
      }
    } catch (e) {
      if (e.status === 401 || e.status === 403) {
        clearInterval(rangePollTimer); rangePollTimer = null;
      }
    }
    if (tries >= 900) { /* 30 phut: dung, khong poll vo han */
      clearInterval(rangePollTimer); rangePollTimer = null;
    }
    inflight = false;
  };
  tick();
  rangePollTimer = setInterval(tick, 5000);
}
async function doRangeStart(){
  let f = el("rangeFrom").value.trim().toUpperCase();
  let t = el("rangeTo").value.trim().toUpperCase();
  err("rangeErr", "");
  if (!f || !t) { err("rangeErr", "Nhập cả mã bắt đầu và mã kết thúc (ví dụ LQ0001 đến LQ0100)."); return; }
  let b = el("rangeStartBtn");
  lock(b, true);
  try {
    let d = await api("/api/admin/shop/check-range",
      { method: "POST", body: { from_code: f, to_code: t } });
    toast("Đang check " + fmt(d.total) + " acc từ " + d.from_code + " đến " + d.to_code + "…");
    pollRange();
  } catch (e) {
    lock(b, false);
    if (e.status === 400 && e.code === "range_too_large") {
      err("rangeErr", "Khoảng quá lớn: mỗi lần check tối đa 100 acc. Thu hẹp khoảng lại.");
    } else if (e.status === 400) {
      err("rangeErr", "Khoảng mã không hợp lệ. Nhập dạng LQ0001 đến LQ0100, mã đầu nhỏ hơn mã cuối.");
    } else if (e.status === 409) {
      err("rangeErr", "Đang có một lượt check khoảng chạy. Đang theo dõi tiến độ…");
      pollRange();
    } else if (e.status === 503) {
      err("rangeErr", "Tính năng check đang tắt ở backend (thiếu cấu hình checker).");
    } else {
      err("rangeErr", "Không chạy được check khoảng: " + e.message);
    }
  }
}
async function doRangeStop(){
  try {
    await api("/api/admin/shop/check-range/cancel", { method: "POST", body: {} });
    toast("Đã yêu cầu dừng — acc đang check xong sẽ dừng.");
  } catch (e) {
    err("rangeErr", "Không dừng được: " + e.message);
  }
}

/* Tu bang don da ban bam Check: dien ma, cuon toi muc Check acc,
   va xem ket qua ngay. */
function gotoCheck(code, view, btn){
  el("checkCode").value = code;
  let sec = el("sec-check");
  if (sec && sec.scrollIntoView) {
    try { sec.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { sec.scrollIntoView(); }
  }
  if (view) doCheckView(); else doCheckRun(btn);
}

/* ---------- UX bo sung: thu gon muc, xuat CSV, chart phu, tim chuc nang ----------
   - Thu gon: muc dai co nut chevron o header, trang thai chi trong RAM.
     Nhac mac dinh thu gon; dieu huong sidebar/tim kiem tu mo lai.
   - CSV: dung Blob tai xuong o client, BOM UTF-8 de Excel doc tieng Viet,
     moi truong boc dau nhay kep, nhay kep trong noi dung nhan doi, CRLF.
   - Chart phu lay tu cung response revenue: orders_by_day (14 ngay) va
     stock_by_kind (random/info/white); thieu du lieu thi ve trang thai 0.
   - Tim chuc nang: chi muc ten tieng Viet + alias, so khop khong dau
     (NFD bo dau, d co gach thanh d thuong); ma acc LQxxxx van vao kho. */

let revenueCache = null;
let revenueLoaded = false;
let manualCacheAll = [];
let manualLoadedAll = false;

const COLLAPSIBLE_SECTIONS = [
  { id: "sec-manual", name: "Đơn thủ công" },
  { id: "sec-stock", name: "Kết quả tìm kho acc", bodyId: "searchOut" },
  { id: "sec-sold", name: "Đơn đã bán" },
  { id: "sec-loginhist", name: "Lịch sử đăng nhập" },
  { id: "sec-users", name: "Người dùng" },
  { id: "sec-combo", name: "Combo acc" },
  { id: "sec-voucher", name: "Voucher" },
  { id: "sec-referral", name: "Giới thiệu" },
  { id: "sec-scan", name: "Scan acc" },
  { id: "sec-music", name: "Nhạc", collapsed: true }
];
let collapseState = {};

function collapseBodyId(id){
  let def = COLLAPSIBLE_SECTIONS.find(function(z){ return z.id === id; });
  return def ? (def.bodyId || (id + "-body")) : null;
}
function setSectionCollapsed(id, collapsed){
  let def = COLLAPSIBLE_SECTIONS.find(function(z){ return z.id === id; });
  if (!def) return;
  collapseState[id] = !!collapsed;
  let body = el(collapseBodyId(id));
  if (body) body.classList.toggle("hidden", !!collapsed);
  let btn = document.querySelector('[data-collapse-for="' + id + '"]');
  if (btn) {
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    btn.setAttribute("aria-label", (collapsed ? "Mở rộng " : "Thu gọn ") + def.name);
    btn.title = (collapsed ? "Mở rộng " : "Thu gọn ") + def.name;
  }
}
function expandSection(id){
  if (Object.prototype.hasOwnProperty.call(collapseState, id)) {
    setSectionCollapsed(id, false);
  }
}
function initCollapsible(){
  COLLAPSIBLE_SECTIONS.forEach(function(def){
    let sec = el(def.id);
    if (!sec) return;
    let head = sec.querySelector(".card-head");
    if (!head) return;
    if (!def.bodyId) {
      let body = ce("div", "collapse-body");
      body.id = def.id + "-body";
      while (head.nextSibling) body.appendChild(head.nextSibling);
      sec.appendChild(body);
    }
    let btn = ce("button", "collapse-btn");
    btn.type = "button";
    btn.setAttribute("data-collapse-for", def.id);
    btn.setAttribute("aria-controls", collapseBodyId(def.id));
    btn.appendChild(ic([["path", { d: "m6 9 6 6 6-6" }]]));
    btn.addEventListener("click", function(){
      setSectionCollapsed(def.id, !collapseState[def.id]);
    });
    let tools = head.querySelector(".card-tools");
    (tools || head).appendChild(btn);
    setSectionCollapsed(def.id, !!def.collapsed);
  });
  /* Bam link neo toi 1 muc (sidebar, truy cap nhanh) thi mo muc do ra. */
  document.querySelectorAll('a[href^="#sec-"], a[href="#dashTop"]').forEach(function(a){
    a.addEventListener("click", function(){
      expandSection(String(a.getAttribute("href") || "").slice(1));
    });
  });
}

/* ----- CSV ----- */
function csvField(v){
  var s = String(v == null ? "" : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; /* procurveux csv-formula */
  return '"' + s.replace(/"/g, '""') + '"';
}
function buildCsv(headers, rows){
  let lines = [headers].concat(rows || []).map(function(r){
    return r.map(csvField).join(",");
  });
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
function csvFilename(type){
  /* server-time-vn-v1: ngay VN theo gio host. */
  let ymd = window.AnhDevTime ? AnhDevTime.vnDate() : null;
  if (ymd) return "anhdev-" + type + "-" + ymd.replace(/-/g, "") + ".csv";
  let d = new Date();
  function p(n){ return (n < 10 ? "0" : "") + n; }
  return "anhdev-" + type + "-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".csv";
}
function downloadCsv(filename, text){
  let blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  let url = URL.createObjectURL(blob);
  let a = ce("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (typeof URL.revokeObjectURL === "function") {
    setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
  }
}

async function ensureSoldData(){
  if (soldLoaded) return soldCache;
  let d = await api("/api/admin/shop/sold");
  el("statSold").textContent = fmt(d.count);
  soldCache = d.sold || [];
  soldCache.forEach(function(x){
    mergeSoldStatus(x);
  });
  soldLoaded = true;
  renderSold();
  return soldCache;
}
async function ensureUsersData(){
  if (usersLoaded) return usersCache;
  let d = await api("/api/admin/users");
  usersCache = d.users || [];
  usersLoaded = true;
  renderUsers();
  return usersCache;
}
async function ensureRevenueData(){
  if (revenueLoaded && revenueCache) return revenueCache;
  let d = await loadRevenue();
  if (!d || !revenueCache) throw new Error("Không tải được dữ liệu doanh thu.");
  return revenueCache;
}
async function ensureManualData(){
  if (manualLoadedAll) return manualCacheAll;
  let d = await api("/api/admin/shop/manual-orders");
  manualCacheAll = Array.isArray(d.orders) ? d.orders : [];
  manualLoadedAll = true;
  return manualCacheAll;
}

const CSV_EXPORTS = {
  sold: {
    file: "don-da-ban", label: "đơn đã bán",
    headers: ["Mã acc", "Người mua", "Giá (đ)", "Thời gian bán", "Trạng thái check"],
    rows: async function(){
      let list = await ensureSoldData();
      return list.map(function(x){
        return [x.code || "", x.username || "", x.price != null ? x.price : "",
          fmtTime(x.sold_at), checkBadge(soldCheckMap[x.code] || x.check_status, soldCheckErrorMap[x.code] || x).textContent];
      });
    }
  },
  revenue: {
    file: "doanh-thu", label: "doanh thu theo tháng",
    headers: ["Tháng", "Mã tháng", "Doanh thu web (đ)", "Doanh thu thủ công (đ)", "Tổng doanh thu (đ)", "Số đơn"],
    rows: async function(){
      let d = await ensureRevenueData();
      return (d.months || []).map(function(m){
        return [m.label || m.month || "", m.month || "", m.web_revenue || 0,
          m.manual_revenue || 0, m.revenue || 0, m.orders || 0];
      });
    }
  },
  users: {
    file: "nguoi-dung", label: "người dùng",
    headers: ["Tài khoản", "Vai trò", "Số dư (đ)", "Telegram", "Ngày tạo"],
    rows: async function(){
      let list = await ensureUsersData();
      return list.map(function(v){
        return [v.username || "", v.role || "", v.balance != null ? v.balance : "",
          v.telegram_id || "", fmtTime(v.created_at)];
      });
    }
  },
  stock: {
    file: "kho-acc", label: "tổng hợp kho",
    headers: ["Hạng mục", "Số lượng"],
    rows: async function(){
      let d = await ensureRevenueData();
      let k = d.stock_by_kind || {};
      let t = d.totals || {};
      return [
        ["Acc random còn bán", k.random || 0],
        ["Acc info còn bán", k.info || 0],
        ["Acc white còn bán", k.white || 0],
        ["Tổng kho còn bán", t.stock_available || 0],
        ["Đang giữ", t.stock_held || 0],
        ["Đã bán", t.stock_sold || 0]
      ];
    }
  },
  manual: {
    file: "don-thu-cong", label: "đơn thủ công",
    headers: ["Mã acc", "Khách", "Liên hệ", "Giá (đ)", "Trạng thái", "Ghi chú", "Thời gian tạo", "Hoàn thành lúc"],
    rows: async function(){
      let list = await ensureManualData();
      return list.map(function(x){
        return [x.code || "", x.buyer_name || "", x.contact || "",
          x.price != null ? x.price : "", manualStatusBadge(x.status).textContent,
          x.note || "", fmtTime(x.created_at), fmtTime(x.completed_at)];
      });
    }
  }
};

async function doExportCsv(kind, btn){
  let def = CSV_EXPORTS[kind];
  if (!def) return;
  lock(btn, true);
  try {
    let rows = await def.rows();
    downloadCsv(csvFilename(def.file), buildCsv(def.headers, rows));
    toast("Đã xuất CSV " + def.label + " (" + fmt(rows.length) + " dòng).", true);
  } catch (e) {
    toast("Không xuất được CSV " + def.label + ": " + manualErrText(e), false);
  } finally { lock(btn, false); }
}
function wireExportButtons(){
  document.querySelectorAll("[data-export]").forEach(function(b){
    b.addEventListener("click", function(){ doExportCsv(b.getAttribute("data-export"), b); });
  });
}

/* ----- Chart phu (SVG DOM, neon violet/cyan) ----- */
function svgNode(tag, attrs, text){
  let n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (let k in attrs) n.setAttribute(k, attrs[k]);
  if (text != null) n.textContent = text;
  return n;
}
function dayLabel(x){
  if (x.label) return x.label;
  let m = String(x.date || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (m[3] + "/" + m[2]) : String(x.date || "");
}
function renderOrdersChart(list){
  let wrap = el("revOrdersChart");
  if (!wrap) return;
  clr(wrap);
  list = Array.isArray(list) ? list : [];
  let W = 720, H = 280, base = 232, top = 34;
  let svg = svgNode("svg", { "class": "rev-chart", viewBox: "0 0 " + W + " " + H, role: "img" });
  let totalOrders = list.reduce(function(s, x){ return s + (Number(x.orders) || 0); }, 0);
  let totalRev = list.reduce(function(s, x){ return s + (Number(x.revenue) || 0); }, 0);
  svg.appendChild(svgNode("title", {}, "Biểu đồ đơn theo ngày, 14 ngày gần nhất"));
  svg.appendChild(svgNode("desc", {}, list.length
    ? "Tổng " + fmt(totalOrders) + " đơn, doanh thu " + fmt(totalRev) + "đ trong " + list.length + " ngày. " +
      list.map(function(x){
        return dayLabel(x) + ": " + fmt(x.orders || 0) + " đơn, " + fmt(x.revenue || 0) + "đ";
      }).join(". ") + "."
    : "Chưa có dữ liệu đơn theo ngày."));
  let defs = svgNode("defs", {});
  let grad = svgNode("linearGradient", { id: "revGradDay", x1: "0", y1: "0", x2: "0", y2: "1" });
  grad.appendChild(svgNode("stop", { offset: "0%", "stop-color": "#22D3EE" }));
  grad.appendChild(svgNode("stop", { offset: "100%", "stop-color": "#8B5CF6" }));
  defs.appendChild(grad);
  svg.appendChild(defs);
  svg.appendChild(svgNode("line", { "class": "rev-axis", x1: "12", y1: String(base), x2: String(W - 12), y2: String(base) }));
  let max = list.reduce(function(s, x){ return Math.max(s, Number(x.orders) || 0); }, 0);
  let slot = list.length ? (W - 24) / list.length : W - 24;
  let bw = Math.min(34, slot * 0.62);
  list.forEach(function(x, i){
    let v = Number(x.orders) || 0;
    let h = max > 0 ? Math.max(2, Math.round((base - top) * v / max)) : 2;
    let bx = 12 + slot * i + (slot - bw) / 2;
    let cx = 12 + slot * i + slot / 2;
    let bar = svgNode("rect", {
      "class": "rev-bar rev-day-bar", x: String(Math.round(bx)), y: String(base - h),
      width: String(Math.round(bw)), height: String(h), rx: "5", fill: "url(#revGradDay)"
    });
    bar.appendChild(svgNode("title", {}, dayLabel(x) + ": " + fmt(v) + " đơn · " + fmt(x.revenue || 0) + "đ"));
    svg.appendChild(bar);
    svg.appendChild(svgNode("text", {
      "class": "rev-val", x: String(Math.round(cx)), y: String(base - h - 7), "text-anchor": "middle"
    }, fmt(v)));
    svg.appendChild(svgNode("text", {
      "class": "rev-month", x: String(Math.round(cx)), y: String(base + 22), "text-anchor": "middle"
    }, dayLabel(x)));
  });
  if (!list.length) {
    svg.appendChild(svgNode("text", {
      "class": "rev-month", x: String(W / 2), y: String(H / 2), "text-anchor": "middle"
    }, "Chưa có dữ liệu đơn theo ngày."));
  }
  wrap.appendChild(svg);
}
function renderStockChart(byKind){
  let wrap = el("revStockChart");
  if (!wrap) return;
  clr(wrap);
  byKind = byKind || {};
  let kinds = [
    ["random", "Random", "#8B5CF6"],
    ["info", "Info", "#22D3EE"],
    ["white", "White", "#D946EF"]
  ].map(function(z){
    return { key: z[0], name: z[1], color: z[2], n: Math.max(0, Number(byKind[z[0]]) || 0) };
  });
  let total = kinds.reduce(function(s, z){ return s + z.n; }, 0);
  let svg = svgNode("svg", { "class": "rev-donut", viewBox: "0 0 200 200", role: "img" });
  svg.appendChild(svgNode("title", {}, "Biểu đồ kho theo loại acc"));
  svg.appendChild(svgNode("desc", {}, total
    ? "Tổng " + fmt(total) + " acc còn bán: " + kinds.map(function(z){
        return z.name + " " + fmt(z.n);
      }).join(", ") + "."
    : "Chưa có acc nào trong kho."));
  let R = 70, C = 2 * Math.PI * R;
  svg.appendChild(svgNode("circle", {
    cx: "100", cy: "100", r: String(R), fill: "none",
    stroke: "#94A3B8", "stroke-opacity": "0.25", "stroke-width": "26"
  }));
  let offset = 0;
  kinds.forEach(function(z){
    if (!z.n || !total) return;
    let seg = C * z.n / total;
    svg.appendChild(svgNode("circle", {
      "class": "donut-seg", "data-kind": z.key,
      cx: "100", cy: "100", r: String(R), fill: "none",
      stroke: z.color, "stroke-width": "26",
      "stroke-dasharray": seg.toFixed(2) + " " + (C - seg).toFixed(2),
      "stroke-dashoffset": (C * 0.25 - offset).toFixed(2)
    }));
    offset += seg;
  });
  svg.appendChild(svgNode("text", {
    "class": "donut-total", x: "100", y: "100", "text-anchor": "middle"
  }, fmt(total)));
  svg.appendChild(svgNode("text", {
    "class": "donut-sub", x: "100", y: "120", "text-anchor": "middle"
  }, "acc còn bán"));
  wrap.appendChild(svg);
  let legend = ce("div", "rev-legend");
  kinds.forEach(function(z){
    let item = ce("div", "rev-legend-item");
    let dot = ce("span", "rev-legend-dot");
    dot.style.backgroundColor = z.color;
    item.appendChild(dot);
    item.appendChild(ce("span", "", z.name));
    let pct = total ? Math.round(1000 * z.n / total) / 10 : 0;
    item.appendChild(ce("b", "", fmt(z.n) + " · " + String(pct).replace(".", ",") + "%"));
    legend.appendChild(item);
  });
  wrap.appendChild(legend);
  if (!total) wrap.appendChild(ce("p", "note", "Chưa có acc nào trong kho."));
}

/* ----- Tim chuc nang (khong dau) + ma acc ----- */
const ADMIN_SECTIONS = [
  { id: "dashTop", name: "Tổng quan", aliases: ["tong quan", "dashboard", "trang chu", "overview"] },
  { id: "sec-revenue", name: "Doanh thu", aliases: ["doanh thu", "bao cao", "thong ke", "revenue", "bieu do", "xuat csv", "csv"] },
  { id: "sec-stock", name: "Kho acc", aliases: ["kho acc", "tim acc", "kho", "tim kiem acc", "stock", "random"] },
  { id: "sec-bulk", name: "Thêm acc", aliases: ["them acc", "them tai khoan", "nhap acc", "bulk", "them"] },
  { id: "sec-sold", name: "Đơn đã bán", aliases: ["don da ban", "da ban", "sold"] },
  { id: "sec-manual", name: "Đơn thủ công", aliases: ["don thu cong", "thu cong", "manual"] },
  { id: "sec-check", name: "Check acc", aliases: ["check acc", "kiem tra ban", "check ban", "ban"] },
  { id: "sec-loginhist", name: "Lịch sử đăng nhập", aliases: ["lich su dang nhap", "dang nhap", "login history"] },
  { id: "sec-users", name: "Người dùng", aliases: ["nguoi dung", "tai khoan web", "so du", "users", "doi mat khau"] },
  { id: "sec-seller", name: "Seller / gian hàng", aliases: ["seller", "gian hang", "duyet gian hang", "duyet seller"] },
  { id: "sec-checkmanage", name: "Quản lý check", aliases: ["check", "luồng", "timeout", "số lần thử"] },
  { id: "sec-proxy", name: "Proxy check acc", aliases: ["proxy", "proxy check", "nestproxy"] },
  { id: "sec-scan", name: "Scan acc", aliases: ["scan", "scan acc", "quet acc", "aclclouds"] },
  { id: "sec-fee", name: "Phí gian hàng", aliases: ["phi gian hang", "phi seller", "phi"] },
  { id: "sec-combo", name: "Combo acc", aliases: ["combo", "combo acc", "goi acc"] },
  { id: "sec-voucher", name: "Voucher", aliases: ["voucher", "ma giam gia", "giam gia", "khuyen mai"] },
  { id: "sec-referral", name: "Giới thiệu", aliases: ["gioi thieu", "referral", "hoa hong"] },
  { id: "sec-music", name: "Nhạc", aliases: ["nhac", "music", "bai hat"] },
  { id: "sec-revenue", name: "Bảo trì", aliases: ["bao tri", "maintenance", "dong shop", "mo ban"] }
];
function normalizeSearchText(s){
  return String(s == null ? "" : s).toLowerCase().replace(/đ/g, "d")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ").trim();
}
function searchAdminSections(q){
  let nq = normalizeSearchText(q);
  if (!nq) return [];
  let tokens = nq.split(" ");
  let scored = [];
  ADMIN_SECTIONS.forEach(function(sec, idx){
    let names = [sec.name].concat(sec.aliases).map(normalizeSearchText);
    let joined = names.join(" ");
    let score = 0;
    names.forEach(function(n){
      if (n === nq) score = Math.max(score, 100);
      else if (n.indexOf(nq) === 0) score = Math.max(score, 80);
      else if (n.indexOf(nq) !== -1) score = Math.max(score, 60);
    });
    if (!score && tokens.every(function(t){ return joined.indexOf(t) !== -1; })) score = 40;
    if (score) scored.push({ sec: sec, score: score, idx: idx });
  });
  scored.sort(function(a, b){ return (b.score - a.score) || (a.idx - b.idx); });
  return scored.map(function(z){ return z.sec; });
}
function isAccountCode(q){
  return /^lq\d+$/i.test(String(q || "").trim());
}

let gsItems = [];
let gsActive = -1;
let highlightTimer = null;
function closeSearchResults(){
  let box = el("globalSearchResults");
  if (box) { clr(box); box.classList.add("hidden"); }
  el("globalSearch").setAttribute("aria-expanded", "false");
  gsItems = [];
  gsActive = -1;
}
function scrollToSection(id){
  expandSection(id);
  let sec = el(id);
  if (!sec) return;
  if (typeof sec.scrollIntoView === "function") {
    try { sec.scrollIntoView({ behavior: "smooth", block: "start" }); }
    catch (e) { sec.scrollIntoView(); }
  }
  document.querySelectorAll(".sec-highlight").forEach(function(n){
    n.classList.remove("sec-highlight");
  });
  sec.classList.add("sec-highlight");
  if (highlightTimer) clearTimeout(highlightTimer);
  highlightTimer = setTimeout(function(){ sec.classList.remove("sec-highlight"); }, 1800);
}
function routeStockSearch(q){
  closeSearchResults();
  el("q").value = q;
  scrollToSection("sec-stock");
  if (T) doSearch();
}
function chooseSearchItem(item, q){
  if (!item) return;
  if (item.type === "stock") { routeStockSearch(q); return; }
  closeSearchResults();
  scrollToSection(item.id);
}
function setGsActive(i){
  gsActive = i;
  let box = el("globalSearchResults");
  Array.from(box.querySelectorAll(".gs-item")).forEach(function(b, j){
    b.classList.toggle("gs-active", j === i);
  });
}
function renderSearchResults(){
  let q = el("globalSearch").value.trim();
  let box = el("globalSearchResults");
  clr(box);
  gsItems = [];
  gsActive = -1;
  if (!q) { box.classList.add("hidden"); el("globalSearch").setAttribute("aria-expanded", "false"); return; }
  box.classList.remove("hidden");
  el("globalSearch").setAttribute("aria-expanded", "true");
  function addItem(item, label, hint, extraClass){
    let b = ce("button", "gs-item" + (extraClass ? " " + extraClass : ""));
    b.type = "button";
    b.setAttribute("role", "option");
    b.appendChild(ce("span", "", label));
    if (hint) b.appendChild(ce("span", "gs-hint", hint));
    let idx = gsItems.length;
    gsItems.push(item);
    b.addEventListener("click", function(){ chooseSearchItem(item, q); });
    b.addEventListener("mouseenter", function(){ setGsActive(idx); });
    box.appendChild(b);
  }
  if (isAccountCode(q)) {
    addItem({ type: "stock" }, "Tìm acc " + q.toUpperCase() + " trong kho", "Kho acc");
    return;
  }
  let matches = searchAdminSections(q);
  if (!matches.length) {
    box.appendChild(ce("p", "gs-empty", "Không tìm thấy chức năng nào"));
  } else {
    matches.slice(0, 8).forEach(function(sec){
      addItem({ type: "section", id: sec.id }, sec.name, "Chức năng");
    });
  }
  addItem({ type: "stock" }, "Tìm “" + q + "” trong kho acc", "Kho acc", "gs-stock");
}
function wireGlobalSearch(){
  let input = el("globalSearch");
  input.addEventListener("input", renderSearchResults);
  input.addEventListener("focus", function(){ if (input.value.trim()) renderSearchResults(); });
  input.addEventListener("keydown", function(e){
    if (e.key === "Escape") { closeSearchResults(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    if (!gsItems.length) renderSearchResults();
    if (!gsItems.length) return;
    e.preventDefault();
    let n = gsItems.length;
    setGsActive(e.key === "ArrowDown"
      ? (gsActive + 1) % n
      : (gsActive - 1 + n) % n);
  });
  el("globalSearchForm").addEventListener("submit", function(ev){
    ev.preventDefault();
    let q = input.value.trim();
    if (!q) return;
    if (isAccountCode(q)) { routeStockSearch(q.toUpperCase()); return; }
    if (gsActive >= 0 && gsItems[gsActive]) { chooseSearchItem(gsItems[gsActive], q); return; }
    let matches = searchAdminSections(q);
    if (matches.length) {
      closeSearchResults();
      scrollToSection(matches[0].id);
      return;
    }
    renderSearchResults();
  });
  document.addEventListener("click", function(e){
    let form = el("globalSearchForm");
    if (form && !form.contains(e.target)) closeSearchResults();
  });
}

initCollapsible();
wireExportButtons();
wireGlobalSearch();
window.AnhDevAdminCsv = { buildCsv: buildCsv, csvField: csvField, csvFilename: csvFilename };
window.AnhDevAdminSearch = {
  normalizeSearchText: normalizeSearchText,
  searchAdminSections: searchAdminSections,
  sections: ADMIN_SECTIONS
};


/* ---------- Vo giao dien TailAdmin: theme, sidebar, tim kiem ---------- */

/* Theme sang/toi chi doi trong phien (khong luu storage — trang admin
   giu nguyen chinh sach khong luu gi o trinh duyet). Mac dinh theo
   he thong qua CSS prefers-color-scheme. */
function toggleTheme(){
  let root = document.documentElement;
  let cur = root.getAttribute("data-theme");
  let dark = cur === "dark" ||
    (!cur && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.setAttribute("data-theme", dark ? "light" : "dark");
}
/* Hamburger: desktop thu gon/mo sidebar (tuyet doi khong overlay —
   overlay desktop che nut, bam lan 2 khong an); mobile mo drawer +
   overlay, nut bien thanh X. */
function isMobileSidebar(){
  return !!(window.matchMedia &&
    window.matchMedia("(max-width: 1024px)").matches);
}
function sidebarVisible(){
  return isMobileSidebar()
    ? document.body.classList.contains("sidebar-open")
    : !document.body.classList.contains("sidebar-collapsed");
}
function syncSidebarBtn(){
  let b = el("sidebarBtn");
  if (!b) return;
  let open = sidebarVisible();
  b.setAttribute("aria-expanded", open ? "true" : "false");
  b.setAttribute("aria-label", open ? "Đóng menu" : "Mở menu");
  b.classList.toggle("is-open", isMobileSidebar() && open);
  b.classList.toggle("is-collapsed", !isMobileSidebar() && !open);
}
function setSidebar(open){
  if (isMobileSidebar()) {
    document.body.classList.remove("sidebar-collapsed");
    document.body.classList.toggle("sidebar-open", !!open);
    el("sidebarOverlay").classList.toggle("hidden", !open);
  } else {
    document.body.classList.remove("sidebar-open");
    document.body.classList.toggle("sidebar-collapsed", !open);
    el("sidebarOverlay").classList.add("hidden");
  }
  syncSidebarBtn();
}
function toggleSidebar(){ setSidebar(!sidebarVisible()); }
/* Danh dau muc sidebar dang xem theo vi tri cuon. */
function wireScrollspy(){
  let items = document.querySelectorAll(".nav-item[data-nav]");
  if (!items.length || typeof IntersectionObserver === "undefined") return;
  let map = {};
  items.forEach(function(a){ map[a.getAttribute("data-nav")] = a; });
  let io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if (!en.isIntersecting) return;
      items.forEach(function(a){ a.classList.remove("active"); });
      let a = map[en.target.id];
      if (a) a.classList.add("active");
    });
  }, { rootMargin: "-30% 0px -60% 0px" });
  ["dashTop", "sec-revenue", "sec-manual", "sec-stock", "sec-bulk", "sec-sold", "sec-check", "sec-checklog", "sec-checkmanage", "sec-proxy", "sec-scan", "sec-referral", "sec-loginhist", "sec-users", "sec-seller", "sec-fee", "sec-music"].forEach(function(id){
    let n = el(id);
    if (n) io.observe(n);
  });
}

el("loginForm").addEventListener("submit", doLogin);
el("logoutBtn").addEventListener("click", doLogout);
el("searchBtn").addEventListener("click", doSearch);
el("clearBtn").addEventListener("click", function(){ el("q").value = ""; clr(el("searchOut")); });
el("q").addEventListener("keydown", function(e){ if (e.key === "Enter") doSearch(); });
el("editBtn").addEventListener("click", doEdit);
el("setBalBtn").addEventListener("click", function(){ doBal("set"); });
el("addBalBtn").addEventListener("click", function(){ doBal("add"); });
el("checkBalBtn").addEventListener("click", doCheck);
el("usersBtn").addEventListener("click", function(){ loadUsers(false); });
el("loginHistFilterBtn").addEventListener("click", loadLoginHistory);
el("loginHistRefreshBtn").addEventListener("click", function(){ el("loginHistUser").value = ""; loadLoginHistory(); });
el("loginHistUser").addEventListener("keydown", function(e){ if (e.key === "Enter") loadLoginHistory(); });
el("roleFilterAll").addEventListener("click", function(){ setRoleFilter("all"); });
el("roleFilterUser").addEventListener("click", function(){ setRoleFilter("user"); });
el("roleFilterAdmin").addEventListener("click", function(){ setRoleFilter("admin"); });
el("roleFilterSeller").addEventListener("click", function(){ setRoleFilter("seller"); });
el("sellerReqBtn").addEventListener("click", loadSellerRequests);
el("feeLoadBtn").addEventListener("click", loadSellerFee);
el("feeSaveBtn").addEventListener("click", saveSellerFee);
el("pwBtn").addEventListener("click", doChangePassword);
el("bulkTabChat").addEventListener("click", function(){ setBulkTab("chat"); });
el("bulkTabJson").addEventListener("click", function(){ setBulkTab("json"); });
el("bulkTabTxt").addEventListener("click", function(){ setBulkTab("txt"); });
el("bulkChatBtn").addEventListener("click", sendBulkChat);
el("bulkJsonBtn").addEventListener("click", sendBulkJson);
el("bulkTxtBtn").addEventListener("click", sendBulkTxt);
el("bulkJsonFile").addEventListener("change", function(){ loadBulkFile(el("bulkJsonFile").files && el("bulkJsonFile").files[0], el("bulkJson")); });
el("bulkTxtFile").addEventListener("change", function(){ loadBulkFile(el("bulkTxtFile").files && el("bulkTxtFile").files[0], el("bulkTxt")); });
el("checkLogFilterBtn").addEventListener("click", loadCheckLog);
el("checkLogRefreshBtn").addEventListener("click", function(){ el("checkLogResult").value = ""; el("checkLogSource").value = ""; el("checkLogCode").value = ""; loadCheckLog(); });
el("checkLogCode").addEventListener("keydown", function(e){ if (e.key === "Enter") loadCheckLog(); });
el("musicUploadBtn").addEventListener("click", function(){ doMusicUpload(); });
el("musicRefreshBtn").addEventListener("click", loadMusic);
el("previewVol").addEventListener("input", function(){
  let a = getPreviewAudio();
  a.volume = Number(el("previewVol").value) / 100;
});
/* Keo-tha file nhac: tha file vao vung drop-zone thi upload luon; bam vao
   vung thi mo hop chon file (thay cho input file rieng). */
(function(){
  let z = el("musicDrop");
  if (!z) return;
  ["dragenter", "dragover"].forEach(function(ev){
    z.addEventListener(ev, function(e){ e.preventDefault(); z.classList.add("drag-over"); });
  });
  ["dragleave", "drop"].forEach(function(ev){
    z.addEventListener(ev, function(e){ e.preventDefault(); z.classList.remove("drag-over"); });
  });
  z.addEventListener("drop", function(e){
    let f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) doMusicUpload(f);
  });
  z.addEventListener("click", function(){ el("musicFile").click(); });
  z.addEventListener("keydown", function(e){
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el("musicFile").click(); }
  });
})();

el("themeBtn").addEventListener("click", toggleTheme);
el("sidebarBtn").addEventListener("click", toggleSidebar);
el("sidebarCloseBtn").addEventListener("click", function(){ setSidebar(false); });
el("sidebarOverlay").addEventListener("click", function(){ setSidebar(false); });
document.addEventListener("keydown", function(e){
  if (e.key === "Escape" && isMobileSidebar() && sidebarVisible()) {
    setSidebar(false);
    el("sidebarBtn").focus();
  }
});
/* Doi kich thuoc qua moc 1024px: don trang thai cua che do kia. */
let sidebarWasMobile = isMobileSidebar();
window.addEventListener("resize", function(){
  let m = isMobileSidebar();
  if (m === sidebarWasMobile) { syncSidebarBtn(); return; }
  sidebarWasMobile = m;
  document.body.classList.remove("sidebar-open");
  document.body.classList.remove("sidebar-collapsed");
  el("sidebarOverlay").classList.add("hidden");
  syncSidebarBtn();
});
syncSidebarBtn();
document.querySelectorAll(".nav-item[data-nav]").forEach(function(a){
  a.addEventListener("click", function(){
    if (isMobileSidebar()) setSidebar(false);
    expandSection(a.getAttribute("data-nav"));
  });
});
el("dashRefreshBtn").addEventListener("click", loadDash);
el("manualForm").addEventListener("submit", doManualCreate);
el("manualFilter").addEventListener("change", loadManual);
el("maintenanceToggle").addEventListener("change", doMaintenanceToggle);
el("soldSearch").addEventListener("input", renderSold);
el("soldSortBtn").addEventListener("click", function(){
  soldSortAsc = !soldSortAsc;
  el("soldSortBtn").textContent = soldSortAsc ? "Mới nhất trước" : "Cũ nhất trước";
  el("soldSortBtn").setAttribute("aria-pressed", soldSortAsc ? "true" : "false");
  renderSold();
});
el("soldCheckAllBtn").addEventListener("click", loadSoldCheckAll);
el("checkViewBtn").addEventListener("click", doCheckView);
el("checkRunBtn").addEventListener("click", doCheckRun);
el("rangeStartBtn").addEventListener("click", doRangeStart);
el("rangeStopBtn").addEventListener("click", doRangeStop);
el("checkCode").addEventListener("keydown", function(e){ if (e.key === "Enter") doCheckView(); });
el("usersSearch").addEventListener("input", renderUsers);
el("histFilterAll").addEventListener("click", function(){ setHistFilter("all"); });
el("histFilterOk").addEventListener("click", function(){ setHistFilter("ok"); });
el("histFilterFail").addEventListener("click", function(){ setHistFilter("fail"); });
wireScrollspy();

/* Proxy check acc (2026-12-06): them/list/test/xoa/chon proxy dung khi
   check ban. Backend chi tra ban che, khong bao gio co mat khau o day. */
function proxyErrText(c){
  return { bad_proxy_url: "Dòng proxy không đúng định dạng.", bad_proxy_scheme: "Chỉ nhận http/https/socks5/socks5h.",
    too_many_proxies: "Đã đủ 20 proxy, xoá bớt trước.", fernet_not_configured: "Backend chưa cấu hình FERNET_KEY.",
    not_found: "Không thấy proxy này (có thể đã bị xoá)." }[c] || c;
}
function renderProxies(list){
  let out = el("proxyOut"); clr(out);
  if (!list || !list.length){ out.appendChild(ce("p", "note", "Chưa có proxy nào — check ban đang dùng NestProxy.")); return; }
  let t = ce("table", "tbl"); let y = ce("tbody");
  list.forEach(function(px){
    let q = ce("tr");
    let c1 = ce("td"); c1.appendChild(ce("span", "mono", px.masked));
    if (px.active) c1.appendChild(ce("span", "badge badge-success", "Đang dùng"));
    let lt = px.last_test;
    c1.appendChild(ce("div", "note", lt ? (lt.ok ? ("Test OK · IP " + lt.ip + " · " + lt.ms + "ms") : ("Test lỗi: " + (lt.error || "?"))) : "Chưa test"));
    q.appendChild(c1);
    let c2 = ce("td");
    [["Test", function(){ doProxyTest(px.id); }],
     [px.active ? "Bỏ chọn" : "Dùng proxy này", function(){ doProxyActive(px.active ? "none" : px.id); }],
     ["Xoá", function(){ doProxyDelete(px.id); }]].forEach(function(z){
      let b = ce("button", "btn btn-secondary btn-sm", z[0]); b.type = "button";
      b.addEventListener("click", z[1]); c2.appendChild(b);
    });
    q.appendChild(c2); y.appendChild(q);
  });
  t.appendChild(y); out.appendChild(t);
}
async function loadProxies(){
  try { let d = await api("/api/admin/proxies"); renderProxies(d.proxies); toast("Đã chọn proxy đang dùng.",true); }
  catch (e) { el("proxyErr").textContent = proxyErrText(e.code || e.message); }
}
async function doProxyAdd(){
  let v = el("proxyInput").value.trim(); if (!v) return;
  el("proxyErr").textContent = "";
  try {
    let d = await api("/api/admin/proxies", { method: "POST", body: { text: v } });
    el("proxyInput").value = "";
    renderProxies(d.proxies);
    let m = "Đã thêm " + d.added.length + " proxy.";
    if (d.errors && d.errors.length)
      m += " Lỗi dòng: " + d.errors.map(function(x){ return x.line + " (" + proxyErrText(x.error) + ")"; }).join(", ");
    toast(m, !(d.errors && d.errors.length));
  } catch (e) { el("proxyErr").textContent = proxyErrText(e.code || e.message); }
}
async function doProxyTest(id){
  toast("Đang test proxy…");
  try {
    let d = await api("/api/admin/proxies/" + id + "/test", { method: "POST", body: {} });
    toast(d.result.ok ? ("Proxy sống · IP " + d.result.ip + " · " + d.result.ms + "ms") : ("Proxy lỗi: " + d.result.error), d.result.ok);
  } catch (e) { toast(proxyErrText(e.code || e.message), false); }
  loadProxies();
}
async function doProxyActive(id){
  try { let d = await api("/api/admin/proxies/" + id + "/active", { method: "POST", body: {} }); renderProxies(d.proxies); toast("Đã xóa proxy.",true); }
  catch (e) { toast(proxyErrText(e.code || e.message), false); }
}
async function doProxyDelete(id){
  try { let d = await api("/api/admin/proxies/" + id, { method: "DELETE" }); renderProxies(d.proxies); toast("Đã xóa proxy.",true); }
  catch (e) { toast(proxyErrText(e.code || e.message), false); }
}

el("proxyLoadBtn").addEventListener("click", loadProxies);
el("proxyAddBtn").addEventListener("click", doProxyAdd);
el("proxyNoneBtn").addEventListener("click", function(){ doProxyActive("none"); });
/* Combo + Voucher + Referral (2026-12-06): CRUD admin /api/admin/combos,
   /api/admin/vouchers; thong ke /api/admin/referral/stats (fallback
   /api/referral/me). Combo kem check ban san tung acc (ban/loi login
   hoan tien phan acc do) — chi khi khach tich + tra phi check/combo
   do admin dat. Seller dung
   /api/seller/combos + /api/seller/vouchers o seller.html (khong nam
   trong ban frontend nay). Moi chu backend tra ve deu qua textContent
   (ce/tbl) nen khong chen HTML tho. */
let comboEditId = null;
let comboPickedFile = null; /* file acc da chon/keo-tha cho combo tu file (1 form duy nhat) */
let comboValidCount = null; /* so acc hop le sau khi dem file, de chan lay vuot */
let voucherEditId = null;
function normList(d, key){
  let a = Array.isArray(d) ? d : (d && (d[key] || d.items || d.data)) || [];
  return Array.isArray(a) ? a.filter(function(v){ return v && typeof v === "object"; }) : [];
}
function numOr(v, dflt){ let n = Number(v); return isFinite(n) ? n : (dflt || 0); }
function isActiveRow(v){ return v.active !== false && v.is_active !== false && v.enabled !== false; }
function kindLabel(k){
  return { random: "Acc Random", info: "Acc sẵn thông tin", detail: "Acc sẵn thông tin", white: "Acc trắng" }[k] || String(k || "—");
}
async function crudSave(base, id, body){
  if (id == null) return api(base, { method: "POST", body: body });
  /* PATCH truc tiep: route combo/voucher nhan PATCH, PUT bi CORS chan [2026-12-06] */
  return api(base + "/" + encodeURIComponent(id), { method: "PATCH", body: body });
}
async function crudDelete(base, id){
  try { return await api(base + "/" + encodeURIComponent(id), { method: "DELETE" }); }
  catch (e) {
    if (e.status === 404 || e.status === 405) return api(base + "/" + encodeURIComponent(id) + "/delete", { method: "POST", body: {} });
    throw e;
  }
}
function actBtns(editFn, delFn, toggleFn, active){
  let w = ce("span");
  [["Sửa", "btn btn-secondary btn-sm", editFn],
   [active ? "Ẩn" : "Hiện", "btn btn-secondary btn-sm", toggleFn],
   ["Xóa", "btn btn-danger btn-sm", delFn]].forEach(function(z, i){
    if (i) w.appendChild(document.createTextNode(" "));
    let b = ce("button", z[1], z[0]); b.type = "button";
    b.addEventListener("click", function(){ z[2](b); });
    w.appendChild(b);
  });
  return w;
}

/* ----- Combo ----- */
function comboInt(id){let r=el(id).value.trim();if(!/^\d+$/.test(r))return null;let n=Number(r);return Number.isSafeInteger(n)?n:null;}
function comboPayloadFromForm(){
  let name = el("comboName").value.trim();
  let qty = comboInt("comboQty"), price = comboInt("comboPrice");
  let origRaw = el("comboOriginalPrice").value.trim();
  let orig = origRaw === "" ? null : comboInt("comboOriginalPrice");
  if (!name) return { err: "Nhập tên combo." };
  if (name.length > 120) return { err: "Tên combo tối đa 120 ký tự." };
  if (qty == null || qty < 1 || qty > 5000) return { err: "Số acc / combo phải là số nguyên từ 1 đến 5.000." };
  if (price == null || price > 100000000) return { err: "Giá bán phải là số nguyên từ 0 đến 100.000.000đ." };
  if (origRaw !== "" && (orig == null || orig > 100000000)) return { err: "Giá gốc phải là số nguyên từ 0 đến 100.000.000đ." };
  if (orig != null && orig < price) return { err: "Giá gốc trước giảm phải lớn hơn hoặc bằng giá bán." };
  if (el("comboCategory").value.trim().length > 100) return { err: "Danh mục tối đa 100 ký tự." };
  if (el("comboIsNew").checked) { let nd = comboInt("comboNewDays"); if (nd == null || nd < 1 || nd > 365) return { err: "Nhãn NEW phải từ 1 đến 365 ngày." }; }
  let active = el("comboActive").checked;
  return { body: {
    name: name, qty: qty, price: price, original_price: orig,
    kind: el("comboKind").value, category: el("comboCategory").value.trim(),
    
    active: active, is_active: active,
    check_ban_enabled: el("comboCheckBan").checked,
    is_new: el("comboIsNew").checked, new_days: comboInt("comboNewDays") || 7
  } };
}
function comboSource(){
  return el("comboSourceFile").checked ? "file" : "stock";
}
function syncComboSource(){
  let src = comboSource();
  el("comboStockPane").classList.toggle("hidden", src !== "stock");
  el("comboFilePane").classList.toggle("hidden", src !== "file");
  el("comboSourceHint").textContent = comboEditId != null
    ? (src === "file"
      ? "Đang sửa combo từ file: acc đã nhập giữ nguyên, chỉ sửa tên/giá/check ban/NEW."
      : "Đang sửa combo từ kho.")
    : (src === "file"
      ? "Nhập acc từ file, acc lấy ra chỉ dành cho combo này, không bán lẻ."
      : "Lấy acc sẵn có trong kho theo loại/danh mục.");
  if (comboEditId == null)
    el("comboSaveBtn").textContent = src === "file" ? "Nhập file + tạo combo" : "Tạo combo";
}
function setComboSource(src, lockToggle){
  el("comboSourceFile").checked = src === "file";
  el("comboSourceStock").checked = src !== "file";
  el("comboSourceFile").disabled = !!lockToggle;
  el("comboSourceStock").disabled = !!lockToggle;
  syncComboSource();
}
function clearComboFile(){
  comboPickedFile = null;
  comboValidCount = null;
  el("comboFile").value = "";
  el("comboFileChip").classList.add("hidden");
  el("comboDrop").classList.remove("has-file");
  el("comboFileInfo").textContent = "Chưa chọn file. Acc lấy ra chỉ dành cho combo này, không bán lẻ.";
}
function setComboFile(f){
  if (!f) return;
  if (!/\.txt$/i.test(f.name)) { err("comboErr", "Chỉ nhận file .txt (mỗi dòng tk|mk)."); return; }
  if (f.size > 5 * 1024 * 1024) { err("comboErr", "File quá 5 MB, chia nhỏ rồi nhập từng phần."); return; }
  err("comboErr", "");
  comboPickedFile = f;
  comboValidCount = null;
  try {
    let dt = new DataTransfer(); dt.items.add(f); el("comboFile").files = dt.files;
  } catch (e) { /* trinh duyet cu: giu file trong comboPickedFile */ }
  el("comboFileName").textContent = f.name;
  el("comboFileSize").textContent = fmtSize(f.size);
  el("comboFileChip").classList.remove("hidden");
  el("comboDrop").classList.add("has-file");
  el("comboFileInfo").textContent = "Đang đếm acc trong file…";
  comboFilePreview();
}
function resetComboForm(){
  comboEditId = null;
  let keepDefault = el("comboCheckBanPerAcc").value;
  el("comboForm").reset();
  el("comboCheckBanPerAcc").value = keepDefault;
  el("comboActive").checked = true;
  el("comboCheckBan").checked = true;
  clearComboFile();
  setComboSource("stock", false);
  el("comboCancelBtn").classList.add("hidden");
  err("comboErr", "");
}
function fillComboForm(v){
  comboEditId = v.id;
  el("comboName").value = v.name || "";
  el("comboQty").value = v.qty != null ? String(v.qty) : "";
  el("comboPrice").value = v.price != null ? String(v.price) : "";
  el("comboOriginalPrice").value = v.original_price != null ? String(v.original_price) : "";
  el("comboKind").value = ["random", "info", "white"].indexOf(v.kind) >= 0 ? v.kind : "random";
  el("comboCategory").value = v.category || "";
  el("comboActive").checked = isActiveRow(v);
  el("comboCheckBan").checked = v.check_ban_enabled !== false;
  el("comboIsNew").checked = !!v.is_new;
  if (v.new_until) { let ms = (window.AnhDevTime ? AnhDevTime.parse(v.new_until) : Date.parse(String(v.new_until).replace(" ", "T") + "Z")) - (window.AnhDevTime ? AnhDevTime.now() : Date.now()); /* server-time-vn-v1 */ el("comboNewDays").value = String(Math.min(365, Math.max(1, Math.ceil(ms / 86400000) || 7))); }
  clearComboFile();
  setComboSource(v.source === "file" ? "file" : "stock", true);
  el("comboSaveBtn").textContent = "Lưu combo";
  el("comboCancelBtn").classList.remove("hidden");
  err("comboErr", "");
  scrollToSection("sec-combo");
}
async function loadComboCheckBanDefault(){
  try {
    let d = await api("/api/admin/combos/check-ban-settings");
    let perAcc = d && d.check_ban_price_per_acc; if (perAcc != null) el("comboCheckBanPerAcc").value = String(perAcc);
  } catch (e) { /* backend cu chua co: bo qua */ }
}
async function loadAdminCombos(){
  loadComboCheckBanDefault();
  let o = el("comboOut"); if (!o) return;
  skel("comboOut", 2);
  try {
    let list = normList(await api("/api/admin/combos"), "combos");
    clr(o);
    if (!list.length) { o.appendChild(emptyBox("Chưa có combo nào. Tạo combo ở form trên.")); return; }
    let r = list.map(function(v){
      let off = (v.original_price && v.original_price > v.price)
        ? " (−" + Math.round((1 - v.price / v.original_price) * 100) + "%)" : "";
      let avail = typeof v.available === "number" ? fmt(v.available)
        : (v.available === false ? "Hết" : "—");
      return [
        { t: v.name || "", c: "code" },
        { t: fmt(v.qty || 0) + " acc", c: "num" },
        { t: fmt(v.price || 0) + "đ", c: "num" },
        { t: v.original_price ? fmt(v.original_price) + "đ" + off : "—", c: "num" },
        { t: kindLabel(v.kind) + (v.category ? " · " + v.category : "") },
        { t: v.check_ban_enabled === false ? "Tắt" : fmt(v.check_ban_price || 0) + "đ/combo (" + fmt(v.check_ban_price_per_acc || 200) + "đ/acc)", c: "num" },
        { t: avail, c: "num" },
        { e: badge(isActiveRow(v) ? "Đang bán" : "Đã ẩn", isActiveRow(v) ? "success" : "gray") },
        { e: actBtns(
            function(){ fillComboForm(v); },
            async function(b){
              if (!confirm("Xóa combo “" + (v.name || v.id) + "”?")) return;
              b.disabled = true;
              try { await crudDelete("/api/admin/combos", v.id); toast("Đã xóa combo.", true); loadAdminCombos(); }
              catch (e) { err("comboErr", "Xóa lỗi: " + e.message); b.disabled = false; }
            },
            async function(b){
              b.disabled = true;
              let next = !isActiveRow(v);
              try {
                await crudSave("/api/admin/combos", v.id, {
                  name: v.name, qty: v.qty, price: v.price, original_price: v.original_price,
                  kind: v.kind, category: v.category, is_new: !!v.is_new, check_ban_enabled: v.check_ban_enabled !== false,
                  active: next, is_active: next
                });
                toast(next ? "Đã hiện combo trên store." : "Đã ẩn combo khỏi store.", true);
                loadAdminCombos();
              } catch (e) { err("comboErr", "Lỗi: " + e.message); b.disabled = false; }
            },
            isActiveRow(v)), c: "act" }
      ];
    });
    o.appendChild(tbl(
      [{ t: "Combo" }, { t: "Số acc", c: "num" }, { t: "Giá bán", c: "num" }, { t: "Giá gốc", c: "num" },
       { t: "Loại" }, { t: "Check ban", c: "num" }, { t: "Còn", c: "num" }, { t: "Trạng thái" }, { t: "" }], r));
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được combo: " + e.message));
  }
}
async function saveAdminCombo(ev){
  ev.preventDefault();
  err("comboErr", "");
  if (comboEditId == null && comboSource() === "file") { await comboFileImport(); return; }
  let p = comboPayloadFromForm();
  if (p.err) { err("comboErr", p.err); return; }
  let b = el("comboSaveBtn");
  lock(b, true);
  try {
    await crudSave("/api/admin/combos", comboEditId, p.body);
    toast(comboEditId == null ? "Đã tạo combo." : "Đã lưu combo.", true);
    resetComboForm();
    loadAdminCombos();
  } catch (e) { err("comboErr", "Lỗi: " + e.message); }
  finally { lock(b, false); }
}

/* ----- Voucher ----- */
function voucherTypeOf(v){ return v.discount_type || v.type || "percent"; }
function voucherValueOf(v){ return v.discount_value != null ? v.discount_value : v.value; }
function voucherLabel(v){
  return voucherTypeOf(v) === "fixed" ? ("−" + fmt(voucherValueOf(v) || 0) + "đ")
    : ("−" + fmt(voucherValueOf(v) || 0) + "%");
}
function voucherPayloadFromForm(){
  let code = el("voucherCode").value.trim().toUpperCase();
  let type = el("voucherType").value;
  let value = Math.trunc(Number(el("voucherValue").value));
  function opt(id){
    let raw = el(id).value.trim();
    return raw === "" ? null : Math.trunc(Number(raw));
  }
  let maxD = opt("voucherMaxDiscount"), minS = opt("voucherMinSubtotal"), limit = opt("voucherUsageLimit");
  let perAccount = opt("voucherPerAccountLimit"), perIp = opt("voucherMaxAccountsPerIp"); // voucher-anti-fraud-limits-v1
  if (!code) return { err: "Nhập mã voucher." };
  if (!isFinite(value) || value <= 0) return { err: "Giá trị giảm phải là số nguyên lớn hơn 0." };
  if (type === "percent" && value > 100) return { err: "Giảm theo % tối đa 100%." };
  if ([maxD, minS, limit, perAccount, perIp].some(function(n){ return n != null && (!isFinite(n) || n < 0); }))
    return { err: "Giảm tối đa / đơn tối thiểu / giới hạn lượt phải là số nguyên >= 0." };
  let exp = el("voucherExpires").value;
  let active = el("voucherActive").checked;
  return { body: {
    code: code, discount_type: type, type: type,
    discount_value: value, value: value,
    max_discount: maxD, min_subtotal: minS, usage_limit: limit,
    per_account_limit: perAccount == null ? 1 : perAccount,
    max_accounts_per_ip: perIp == null ? 3 : perIp,
    expires_at: exp ? exp.replace("T", " ") + ":00" : null,
    active: active, is_active: active
  } };
}
function resetVoucherForm(){
  voucherEditId = null;
  el("voucherForm").reset();
  el("voucherPerAccountLimit").value = "1";
  el("voucherMaxAccountsPerIp").value = "3";
  el("voucherActive").checked = true;
  el("voucherSaveBtn").textContent = "Tạo voucher";
  el("voucherCancelBtn").classList.add("hidden");
  err("voucherErr", "");
}
function fillVoucherForm(v){
  voucherEditId = v.id;
  el("voucherCode").value = v.code || "";
  el("voucherType").value = voucherTypeOf(v) === "fixed" ? "fixed" : "percent";
  el("voucherValue").value = voucherValueOf(v) != null ? String(voucherValueOf(v)) : "";
  el("voucherMaxDiscount").value = v.max_discount != null ? String(v.max_discount) : "";
  el("voucherMinSubtotal").value = (v.min_subtotal != null ? v.min_subtotal : v.min_order) != null
    ? String(v.min_subtotal != null ? v.min_subtotal : v.min_order) : "";
  el("voucherUsageLimit").value = v.usage_limit != null ? String(v.usage_limit) : "";
  el("voucherPerAccountLimit").value = v.per_account_limit != null ? String(v.per_account_limit) : "0";
  el("voucherMaxAccountsPerIp").value = v.max_accounts_per_ip != null ? String(v.max_accounts_per_ip) : "0";
  el("voucherExpires").value = v.expires_at ? String(v.expires_at).replace(" ", "T").slice(0, 16) : "";
  el("voucherActive").checked = isActiveRow(v);
  el("voucherSaveBtn").textContent = "Lưu voucher";
  el("voucherCancelBtn").classList.remove("hidden");
  err("voucherErr", "");
  scrollToSection("sec-voucher");
}
async function loadAdminVouchers(){
  let o = el("voucherOut"); if (!o) return;
  skel("voucherOut", 2);
  try {
    let list = normList(await api("/api/admin/vouchers"), "vouchers");
    clr(o);
    if (!list.length) { o.appendChild(emptyBox("Chưa có voucher nào. Tạo voucher ở form trên.")); return; }
    let r = list.map(function(v){
      let used = v.used_count != null ? v.used_count : v.used;
      return [
        { e: codeCell(String(v.code || "")), c: "code" },
        { t: voucherLabel(v), c: "num" },
        { t: v.max_discount ? fmt(v.max_discount) + "đ" : "—", c: "num" },
        { t: (v.min_subtotal || v.min_order) ? fmt(v.min_subtotal || v.min_order) + "đ" : "—", c: "num" },
        { t: (used != null ? fmt(used) : "0") + " / " + (v.usage_limit != null ? fmt(v.usage_limit) : "∞"), c: "num" },
        { t: v.expires_at ? fmtTime(v.expires_at) : "—", c: "mono" },
        { e: badge(isActiveRow(v) ? "Đang bật" : "Đã tắt", isActiveRow(v) ? "success" : "gray") },
        { e: actBtns(
            function(){ fillVoucherForm(v); },
            async function(b){
              if (!confirm("Xóa voucher “" + (v.code || v.id) + "”?")) return;
              b.disabled = true;
              try { await crudDelete("/api/admin/vouchers", v.id); toast("Đã xóa voucher.", true); loadAdminVouchers(); }
              catch (e) { err("voucherErr", "Xóa lỗi: " + e.message); b.disabled = false; }
            },
            async function(b){
              b.disabled = true;
              let next = !isActiveRow(v);
              try {
                await crudSave("/api/admin/vouchers", v.id, {
                  code: v.code, discount_type: voucherTypeOf(v), type: voucherTypeOf(v),
                  discount_value: voucherValueOf(v), value: voucherValueOf(v),
                  max_discount: v.max_discount, min_subtotal: v.min_subtotal,
                  usage_limit: v.usage_limit,
                  per_account_limit: v.per_account_limit,
                  max_accounts_per_ip: v.max_accounts_per_ip,
                  expires_at: v.expires_at,
                  active: next, is_active: next
                });
                toast(next ? "Đã bật voucher." : "Đã tắt voucher.", true);
                loadAdminVouchers();
              } catch (e) { err("voucherErr", "Lỗi: " + e.message); b.disabled = false; }
            },
            isActiveRow(v)), c: "act" }
      ];
    });
    o.appendChild(tbl(
      [{ t: "Mã" }, { t: "Giảm", c: "num" }, { t: "Tối đa", c: "num" }, { t: "Đơn tối thiểu", c: "num" },
       { t: "Đã dùng / giới hạn", c: "num" }, { t: "Hết hạn" }, { t: "Trạng thái" }, { t: "" }], r));
  } catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được voucher: " + e.message));
  }
}
async function saveAdminVoucher(ev){
  ev.preventDefault();
  err("voucherErr", "");
  let p = voucherPayloadFromForm();
  if (p.err) { err("voucherErr", p.err); return; }
  let b = el("voucherSaveBtn");
  lock(b, true);
  try {
    await crudSave("/api/admin/vouchers", voucherEditId, p.body);
    toast(voucherEditId == null ? "Đã tạo voucher." : "Đã lưu voucher.", true);
    resetVoucherForm();
    loadAdminVouchers();
  } catch (e) { err("voucherErr", "Lỗi: " + e.message); }
  finally { lock(b, false); }
}

/* ----- Referral: chi user CO ref (so ref + tien) + CSV ----- */
let referralCache = [];
let referralRelationships = []; /* frontend-features-v1 */
async function loadAdminReferral(){
  let o = el("referralOut"); if (!o) return;
  skel("referralOut", 2);
  err("referralErr", "");
  let d;
  try { d = await api("/api/admin/referral"); }
  catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được danh sách giới thiệu: " + e.message));
    return;
  }
  let st = d.stats || {};
  referralRelationships = d.relationships || []; /* frontend-features-v1 */
  referralCache = (d.referrers || d.top_referrers || []).filter(function(r){
    return numOr(r.referred_count) > 0 || numOr(r.commission_count) > 0;
  });
  if (d.commission_percent != null) el("referralPercent").value = d.commission_percent;
  clr(o);
  o.appendChild(tbl(null, kv([
    ["% hoa hồng hiện tại", fmt(numOr(d.commission_percent)) + "%", "num"],
    ["User có ref", fmt(referralCache.length), "num"],
    ["Tổng người được giới thiệu", fmt(numOr(st.referred_users)), "num"],
    ["Tổng hoa hồng đã trả", fmt(numOr(st.total_commission)) + "đ", "num"]
  ])));
  if (!referralCache.length) {
    o.appendChild(emptyBox("Chưa có user nào có ref. Khi khách đăng ký bằng mã/link giới thiệu, người giới thiệu sẽ hiện ở đây."));
    return;
  }
  o.appendChild(tbl(
    [{ t: "User" }, { t: "Mã ref", c: "mono" }, { t: "Số ref", c: "num" },
     { t: "Số lần hoa hồng", c: "num" }, { t: "Tiền hoa hồng", c: "num" }],
    referralCache.map(function(r){
      return [{ t: r.username || ("#" + r.user_id) },
              { t: r.referral_code || "—", c: "mono" },
              { t: fmt(numOr(r.referred_count)), c: "num" },
              { t: fmt(numOr(r.commission_count)), c: "num" },
              { t: fmt(numOr(r.total_commission)) + "đ", c: "num" }];
    })));
}
async function exportReferralCsv(){
  if (!referralCache.length) await loadAdminReferral();
  let rows = referralCache.map(function(r){
    return [r.username || "", r.referral_code || "", numOr(r.referred_count),
            numOr(r.commission_count), numOr(r.total_commission),
            r.last_commission_at ? fmtTime(r.last_commission_at) : ""];
  });
  downloadCsv(csvFilename("gioi-thieu"),
    buildCsv(["User", "Mã ref", "Số ref", "Số lần hoa hồng",
              "Tiền hoa hồng (đ)", "Hoa hồng gần nhất"], rows));
  toast("Đã xuất CSV giới thiệu (" + fmt(rows.length) + " dòng).", true);
}
async function saveReferralPercent(){
  let v = Math.trunc(Number(el("referralPercent").value));
  if (!isFinite(v) || v < 0 || v > 100) { err("referralErr", "% hoa hồng phải từ 0 đến 100."); return; }
  try {
    await api("/api/admin/referral/settings", { method: "POST", body: { commission_percent: v } });
    toast("Đã lưu hoa hồng giới thiệu " + v + "%.", true);
    loadAdminReferral();
  } catch (e) { err("referralErr", "Lưu % lỗi: " + e.message); }
}

/* ----- frontend-features-v1: giam gia danh muc + thong bao + ref people ----- */
function featPct(v){ let n = Math.trunc(Number(v)); return isFinite(n) ? Math.max(0, Math.min(100, n)) : 0; }
async function loadCategoryDiscounts(){
  try {
    let d = await api("/api/admin/category-discounts");
    let c = (d && (d.category_discounts || d.discounts)) || d || {};
    el("catDiscRandom").value = featPct(c.random);
    el("catDiscInfo").value = featPct(c.info);
    el("catDiscWhite").value = featPct(c.white);
    err("catDiscErr", "");
  } catch (e) { err("catDiscErr", "Không tải được giảm giá danh mục: " + e.message); }
}
async function saveCategoryDiscounts(){
  let body = { random: featPct(el("catDiscRandom").value),
               info: featPct(el("catDiscInfo").value),
               white: featPct(el("catDiscWhite").value) };
  try {
    await api("/api/admin/category-discounts", { method: "POST", body: body });
    toast("Đã lưu giảm giá danh mục: Random " + body.random + "%, sẵn thông tin " +
          body.info + "%, trắng " + body.white + "%.", true);
    err("catDiscErr", "");
  } catch (e) { err("catDiscErr", "Lưu giảm giá lỗi: " + e.message); }
}
async function loadAnnouncement(){
  try {
    let d = await api("/api/admin/announcement");
    let a = (d && d.announcement) || d || {};
    el("annEnabled").checked = !!a.enabled;
    el("annTitle").value = a.title || "";
    el("annBody").value = a.body || "";
    el("annUrl").value = a.url || "";
    err("annErr", "");
  } catch (e) { err("annErr", "Không tải được thông báo: " + e.message); }
}
async function saveAnnouncement(){
  let body = { enabled: !!el("annEnabled").checked,
               title: el("annTitle").value.trim().slice(0, 120),
               body: el("annBody").value.trim().slice(0, 500),
               url: el("annUrl").value.trim().slice(0, 300) };
  if (body.enabled && !body.title && !body.body) {
    err("annErr", "Bật thông báo thì phải có tiêu đề hoặc nội dung."); return;
  }
  if (body.url && !/^(https?:\/\/|\/)/.test(body.url)) {
    err("annErr", "Link phải bắt đầu bằng http://, https:// hoặc /."); return;
  }
  try {
    await api("/api/admin/announcement", { method: "POST", body: body });
    toast(body.enabled ? "Đã lưu và bật thông báo." : "Đã lưu, thông báo đang tắt.", true);
    err("annErr", "");
  } catch (e) { err("annErr", "Lưu thông báo lỗi: " + e.message); }
}
async function toggleReferralPeople(){
  let o = el("referralPeopleOut"); if (!o) return;
  if (!o.hidden) { o.hidden = true; return; }
  if (!referralRelationships.length) await loadAdminReferral();
  clr(o);
  if (!referralRelationships.length) {
    o.appendChild(emptyBox("Chưa có ai đăng ký bằng mã giới thiệu."));
  } else {
    o.appendChild(tbl(
      [{ t: "Người giới thiệu" }, { t: "Người đã nhập mã" }, { t: "Ngày đăng ký" }],
      referralRelationships.map(function(r){
        return [{ t: r.referrer || "—" }, { t: r.referred || "—" },
                { t: r.created_at ? fmtTime(r.created_at) : "—" }];
      })));
  }
  o.hidden = false;
}

/* ----- Scan acc: doc trang thai backend (pusher ACL gui ve) ----- */
async function loadAdminScan(){
  let o = el("scanOut"); if (!o) return;
  skel("scanOut", 2);
  err("scanErr", "");
  let d;
  try { d = await api("/api/scan/status"); }
  catch (e) {
    clr(o);
    o.appendChild(ce("p", "err", "Không tải được trạng thái scan: " + e.message));
    return;
  }
  let st = d.status;
  clr(o);
  if (!st) {
    o.appendChild(emptyBox("Chưa nhận được trạng thái scan. Kiểm tra pusher trên ACLClouds (pusher.log phải có push ok)."));
    return;
  }
  let age = numOr(st.age_sec);
  let running = st.state === "running" && !st.stale;
  let pairs = [
    ["Trạng thái", running ? "ĐANG CHẠY" : (st.stale ? "MẤT KẾT NỐI (dữ liệu cũ)" : "ĐANG DỪNG")],
    ["Cập nhật", age <= 5 ? "vừa xong" : (fmt(age) + " giây trước"), "num"],
    ["Tiến độ", fmt(numOr(st.progress)) + (st.target ? " / " + fmt(numOr(st.target)) : ""), "num"],
    ["Acc đã lưu", fmt(numOr(st.saved)), "num"],
    ["File chunk", fmt(numOr(st.chunks)), "num"],
    ["OK / Fail", fmt(numOr(st.scanned_ok)) + " / " + fmt(numOr(st.scanned_fail)), "num"],
    ["Lỗi", fmt(numOr(st.errors)), "num"],
    ["FTP auto-upload", st.ftp_enabled ? "BẬT" : "TẮT"]
  ];
  if (st.current_file) pairs.push(["File hiện tại", String(st.current_file), "mono"]);
  o.appendChild(tbl(null, kv(pairs)));
}


async function comboFilePreview(){
  err("comboErr","");
  let f=comboPickedFile||el("comboFile").files[0];
  if(!f){err("comboErr","Kéo thả hoặc chọn file acc trước.");return;}
  try{let d=await apiUpload("/api/admin/combos/import-preview",f);
    comboValidCount=d.valid; err("comboErr","");
    if(!d.valid)err("comboErr","File không có acc hợp lệ nào."); el("comboFileInfo").textContent="File có "+fmt(d.valid)+" acc hợp lệ"+(d.invalid?" · "+fmt(d.invalid)+" dòng lỗi":"")+(d.duplicates?" · "+fmt(d.duplicates)+" trùng":"")+". Nhập số acc lấy ra và số combo bán ra ở dưới.";
    if(!el("comboTake").value||Number(el("comboTake").value)>d.valid) el("comboTake").value=d.valid;
  }catch(e){comboValidCount=null;err("comboErr","Đếm file lỗi: "+e.message);}
}
async function comboFileImport(){
  err("comboErr","");
  let f=comboPickedFile||el("comboFile").files[0]; let p=comboPayloadFromForm();
  if(!f){err("comboErr","Kéo thả hoặc chọn file acc trước.");return;}
  if(p.err){err("comboErr",p.err);return;}
  let take=comboInt("comboTake"), cq=comboInt("comboQuantity");
  if(take==null||take<1||take>50000){err("comboErr","Số acc lấy từ file phải là số nguyên từ 1 đến 50.000.");return;}
  if(cq==null||cq<1||cq>5000){err("comboErr","Số combo bán ra phải là số nguyên từ 1 đến 5.000.");return;}
  if(comboValidCount!=null&&comboValidCount<1){err("comboErr","File không có acc hợp lệ nào (kiểm tra định dạng tk|mk, dòng trùng/lỗi).");return;}
  if(comboValidCount!=null&&take>comboValidCount){err("comboErr","File chỉ có "+fmt(comboValidCount)+" acc hợp lệ, không lấy được "+fmt(take)+" acc.");return;}
  if(p.body.qty*cq>take){err("comboErr",fmt(cq)+" combo × "+fmt(p.body.qty)+" acc/combo = "+fmt(p.body.qty*cq)+" acc, vượt "+fmt(take)+" acc nhập. Giảm số combo hoặc tăng acc lấy từ file.");return;}
  let fields=Object.assign({},p.body,{take:take,combo_quantity:cq});
  Object.keys(fields).forEach(function(k){fields[k]=fields[k]==null?"":String(fields[k]);});
  let b=el("comboSaveBtn"); lock(b,true);
  try{let d=await apiUpload("/api/admin/combos/import-file",f,fields);
    err("comboErr",""); toast("Đã nhập "+d.imported+" acc, tạo combo bán "+d.combo_quantity+" combo.",true);
    resetComboForm(); loadAdminCombos();
  }catch(e){err("comboErr","Nhập file lỗi: "+e.message);}
  finally{lock(b,false);}
}
el("comboForm").addEventListener("submit", saveAdminCombo);
["comboName","comboQty","comboPrice","comboOriginalPrice","comboCategory","comboTake","comboQuantity","comboNewDays"].forEach(function(id){let n=el(id);if(n)n.addEventListener("input",function(){let p=comboPayloadFromForm();if(p.err){err("comboErr",p.err);return;}if(comboSource()==="file"&&comboEditId==null){let t=comboInt("comboTake"),q=comboInt("comboQuantity");if(t!=null&&q!=null&&p.body.qty*q>t){err("comboErr",fmt(q)+" combo × "+fmt(p.body.qty)+" acc/combo = "+fmt(p.body.qty*q)+" acc, vượt "+fmt(t)+" acc nhập.");return;}if(comboValidCount!=null&&t!=null&&t>comboValidCount){err("comboErr","File chỉ có "+fmt(comboValidCount)+" acc hợp lệ.");return;}}err("comboErr","");});});
el("comboPreviewBtn").addEventListener("click", comboFilePreview);
el("comboSourceStock").addEventListener("change", syncComboSource);
el("comboSourceFile").addEventListener("change", syncComboSource);
(function(){
  let z = el("comboDrop");
  if (!z) return;
  ["dragenter", "dragover"].forEach(function(ev){
    z.addEventListener(ev, function(e){ e.preventDefault(); z.classList.add("drag-over"); });
  });
  ["dragleave", "drop"].forEach(function(ev){
    z.addEventListener(ev, function(e){ e.preventDefault(); z.classList.remove("drag-over"); });
  });
  z.addEventListener("drop", function(e){
    let f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) setComboFile(f);
  });
  z.addEventListener("click", function(e){
    if (e.target !== el("comboFile")) el("comboFile").click();
  });
  z.addEventListener("keydown", function(e){
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el("comboFile").click(); }
  });
  el("comboFile").addEventListener("change", function(){
    if (el("comboFile").files[0]) setComboFile(el("comboFile").files[0]);
  });
  el("comboFileRemove").addEventListener("click", clearComboFile);
})();
el("comboCancelBtn").addEventListener("click", resetComboForm);
el("comboLoadBtn").addEventListener("click", loadAdminCombos);
el("comboCheckBanPerAccBtn").addEventListener("click", async function(){
  let v = Math.trunc(Number(el("comboCheckBanPerAcc").value));
  if (!isFinite(v) || v < 0) { err("comboErr", "Giá check ban mặc định phải là số nguyên >= 0."); return; }
  try {
    await api("/api/admin/combos/check-ban-settings", { method: "POST", body: { check_ban_price_per_acc: v } });
    loadAdminCombos();
    toast("Đã lưu giá check ban combo " + fmt(v) + "đ/acc.", true);
  } catch (e) { err("comboErr", "Lưu giá mặc định lỗi: " + e.message); }
});
el("voucherForm").addEventListener("submit", saveAdminVoucher);
el("voucherCancelBtn").addEventListener("click", resetVoucherForm);
el("voucherLoadBtn").addEventListener("click", loadAdminVouchers);
el("referralLoadBtn").addEventListener("click", loadAdminReferral);
el("referralCsvBtn").addEventListener("click", exportReferralCsv);
el("referralPercentBtn").addEventListener("click", saveReferralPercent);
el("referralPeopleBtn").addEventListener("click", toggleReferralPeople); /* frontend-features-v1 */
el("catDiscLoadBtn").addEventListener("click", loadCategoryDiscounts);
el("catDiscSaveBtn").addEventListener("click", saveCategoryDiscounts);
el("annLoadBtn").addEventListener("click", loadAnnouncement);
el("annSaveBtn").addEventListener("click", saveAnnouncement);
el("scanLoadBtn").addEventListener("click", loadAdminScan);
async function downloadScanExport(){
  let b=el("scanExportBtn"); lock(b,true); err("scanErr","");
  try{
    let info=await api("/api/admin/scan/export-info");
    if(!info.exists){err("scanErr","Chưa có file gom trên server.");return;}
    let r=await fetch(A+"/api/admin/scan/export",{headers:T?{Authorization:"Bearer "+T}:{}});
    if(!r.ok) throw new Error("HTTP "+r.status);
    let blob=await r.blob(); let u=URL.createObjectURL(blob);
    let a=document.createElement("a"); a.href=u; a.download="acclienquan-all.txt";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){URL.revokeObjectURL(u);},4000);
    toast("Đã tải file acc ("+fmt(info.size)+" byte).",true);
  }catch(e){err("scanErr","Xuất file lỗi: "+e.message);}
  finally{lock(b,false);}
}
el("scanExportBtn").addEventListener("click", downloadScanExport);
window.addEventListener("pagehide", clearToken);
checkSession();

/* Chú thích biến (QT-48):
   A = URL API backend · T = JWT phiên admin (chỉ RAM) · U = user đang đăng nhập
   el = lấy phần tử theo id · ce = tạo phần tử (thẻ, class, chữ) · clr = xóa hết con
   fmt = định dạng số vi-VN · err = gán chữ lỗi · ic = tạo icon SVG
   tbl = dựng bảng (tiêu đề, hàng) · kv = đổi cặp khóa/giá trị thành hàng bảng
   emptyBox = khối trạng thái rỗng · api = gọi API (trả JSON, lỗi thì throw)
   toast = thông báo nổi · lock = khóa nút khi gửi · skel = khung xương tải
   r = Response fetch · d = dữ liệu JSON · e = lỗi · n = số · s = phần tử
   b = nút bấm · u = tên user · p = mật khẩu · f = mật khẩu nhập lại · q = từ khóa tìm kiếm
   doChangePassword = đổi mật khẩu web (POST /api/admin/users/:u/password)
   h = headers · o = tùy chọn gọi API / phần tử đích · m = thông báo
   t0 = thời điểm bắt đầu đo · ms = mili giây · c = mã acc · k = khóa
   a = mảng (icon, hàng) / thead · v = 1 bản ghi · x = nút / lỗi · w = khung chứa
   t = phần tử bảng · y = tbody · b = hàng tiêu đề · q = 1 hàng dữ liệu · g = nút Xóa
   parseChatLines = parse dòng chat thành accounts + lỗi · parseJsonText = parse mảng JSON thành accounts + lỗi
   doBulkAdd = gửi bulk-add (POST /api/admin/shop/stock/bulk-add) · setBulkTab = đổi tab chế độ nhập
   loadBulkFile = đọc file .json/.txt vào textarea · sendBulkChat/Json/Txt = gửi theo từng chế độ
   g = lỗi parse client · m = chế độ tab (chat/json/txt) · z = bộ 3 [chế độ, id tab, id pane] · i = ô file input
   f = file đã chọn · x = nội dung file/text · y = tổng lỗi (server + parse) · c = dòng mã đã thêm
   apiUpload = gọi API upload file multipart (chỉ gắn Bearer, không set Content-Type)
   normMusic = chuẩn hoá danh sách nhạc (tracks/music/items/files/data, chuỗi hoặc object)
   fmtSize = định dạng dung lượng B/KB/MB · loadMusic = tải danh sách nhạc (GET /api/music/list)
   doMusicUpload = tải file nhạc lên (POST /api/admin/music/upload) · delMusic = xóa 1 bài nhạc (DELETE /api/admin/music/:filename)
   usersCache = danh sach user da load (loc client-side) · usersLoaded = da tai danh sach lan nao chua
   roleFilter = bo loc role hien tai (all/user/admin/seller) · renderUsers = ve bang user tu cache theo roleFilter
   setRoleFilter = doi chip loc role (khong goi API) · normSellerRequests = chuan hoa list yeu cau mo gian hang
   sellerStatusText = dich status request (pending/approved/rejected) · loadSellerRequests = tai list yeu cau (GET /api/seller/requests)
   decideSellerRequest = duyet/tu choi yeu cau (POST /api/admin/seller/requests/:id/approve|reject)
   feeLabel = dinh dang phi (percent % / fixed đ) · loadSellerFee = tai phi hien tai (GET /api/seller/fee)
   saveSellerFee = luu phi moi (POST /api/admin/settings/seller-fee, chi nhan so nguyen, percent 0-100, fixed >= 0)
   loadLoginHistory = tai lich su dang nhap (GET /api/admin/login-history, loc theo username, gio VN bang fmtTime)
   badge/roleBadge/checkBadge = pill trang thai kieu TailAdmin · copyBtn/codeCell = nut copy ma acc
   soldCache/soldLoaded/soldSortAsc/soldCheckMap = cache don da ban + trang thai check theo ma
   renderSold/loadSoldCheckAll = ve bang don da ban (loc/sap xep) + tai trang thai check toan bo don
   histCache/histLoaded/histFilter/renderLoginHistory/setHistFilter = cache + loc ket qua lich su dang nhap
   doCheckView/doCheckRun/pollCheck/fetchCheckProgress/renderCheckResult/gotoCheck = muc Check acc
     (GET /api/check/progress cong khai; POST /api/admin/shop/stock/:code/check-ban cho moi acc)
   toggleTheme/setSidebar/wireScrollspy = vo giao dien TailAdmin (theme trong phien, sidebar, scrollspy)
   isMobileSidebar/sidebarVisible/syncSidebarBtn/toggleSidebar = hamburger (desktop thu gon khong overlay, mobile drawer + X, Escape dong)
   loadRevenue/renderRevenueChart/renderRecentOrders = muc Doanh thu (GET /api/admin/shop/revenue, bieu do SVG 6 thang)
   loadManual/renderManual/manualActions/doManualCreate/doManualTransition = don thu cong
     (GET/POST /api/admin/shop/manual-orders, PATCH .../:id {status}; gia trong = khong gui price, lay gia kho)
   manualStatusBadge/sourceBadge/manualErrText = badge trang thai/nguon + dich loi backend sang tieng Viet
   loadStockStat = tai so kho random (GET /api/admin/random-index) · refreshAfterManual = tai lai manual+revenue+sold+kho
   NS = namespace SVG · W/H/base/top/slot/bw/cx = kich thuoc bieu do · z = bo [trang thai, nhan nut, class nut]
   COLLAPSIBLE_SECTIONS/collapseState/setSectionCollapsed/expandSection/initCollapsible = thu gon muc dai
     (nhac mac dinh thu gon, chi RAM; sec-stock chi thu gon ket qua #searchOut)
   revenueCache/revenueLoaded/manualCacheAll/manualLoadedAll = cache de xuat CSV khong goi lai API
   csvField/buildCsv/csvFilename/downloadCsv/CSV_EXPORTS/doExportCsv = xuat CSV Blob (BOM, CRLF, nhay kep doi)
   ensureSoldData/ensureUsersData/ensureRevenueData/ensureManualData = lay du lieu xuat, thieu thi fetch endpoint cu
   renderOrdersChart/renderStockChart/svgNode/dayLabel = chart don 14 ngay + donut kho theo loai acc
   ADMIN_SECTIONS/normalizeSearchText/searchAdminSections/isAccountCode = tim chuc nang khong dau + ma LQxxxx
   gsItems/gsActive/renderSearchResults/chooseSearchItem/routeStockSearch/scrollToSection = dropdown tim kiem + highlight */

window.addEventListener("unhandledrejection",function(e){toast("Thao tác thất bại: "+((e.reason&&e.reason.message)||e.reason||"lỗi không rõ"),false);});
window.addEventListener("error",function(e){if(e.message)toast("Lỗi giao diện: "+e.message,false);});

async function loadCheckSettings(){if(!T)return;try{let d=await api("/api/admin/check/settings");el("checkSettingsErr").textContent="";el("checkThreads").value=d.settings.threads;el("checkAttempts").value=d.settings.attempts;el("checkTimeout").value=d.settings.timeout;}catch(e){el("checkSettingsErr").textContent=e.message;}}
el("checkSettingsSave").addEventListener("click",async function(){try{let d=await api("/api/admin/check/settings",{method:"POST",body:{threads:+el("checkThreads").value,attempts:+el("checkAttempts").value,timeout:+el("checkTimeout").value}});el("checkSettingsErr").textContent="";toast("Đã lưu cài đặt check.",true);}catch(e){el("checkSettingsErr").textContent=e.message;toast(e.message,false);}});

/* combo-check-price-per-acc-v1 */

/* combo-check-cleanup-v1 */

/* combo-check-toggle-v1 */
