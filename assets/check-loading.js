/* ============================================================================
   CheckLoading — man hinh cho kiem tra ban acc, dung trong store (modal).
   ----------------------------------------------------------------------------
   Lay tu loading.html goc (files/check-ban/loading.html: cung 4 buoc, cung
   contract JSON GET /api/check/progress?code=, cung cach poll 1s/lan),
   chuyen sang dang modal trong trang de giu nguyen phien mua (tk|mk chi nam
   trong RAM — mo sang trang khac la mat). Theme: CSS dung bien cua store
   (check-loading.css) nen tu theo sang/toi, khong can JS theme o day.

   Cach dung (app.js):
     CheckLoading.shouldAutoCheck(p)     // true neu mua acc co thong tin
     CheckLoading.probeCheck(code)       // thu poll 1 lan: co check dang
                                         // chay khong? 404 = khong co check
     CheckLoading.open({ code, mode, onSkip, onDone, onTimeout, timeoutMs })
     CheckLoading.startManualCheck(code, token) // POST
                                         // /api/shop/orders/<code>/check-ban
                                         // (check thu cong cho acc random,
                                         // chi xem)
     CheckLoading.close()

   mode "buy": mua acc co thong tin — ket qua ban = backend da hoan tien +
   xoa acc (frontend chi hien thi, khong tu hoan tien). nut "Bo qua" hoac
   dong modal giua chung = xem acc ngay (onSkip).
   mode "manual": bam nut "Kiem tra ban" o don random — chi xem ket qua,
   KHONG hoan tien, KHONG xoa acc. Dong modal giua chung chi dung poll.

   Backend can co (xem files/check-ban/PROGRESS_CONTRACT.md):
     GET  /api/check/progress?code=LQxxxx -> {step,percent,message,status,
                                              code,result?,account_url?,shop_url?}
     POST /api/shop/orders/<code>/check-ban (JWT chu don, 5/gio) -> 202
          pending | 409 check_in_progress (van mo modal poll tiep) |
          409 order_refunded | 429 rate_limited | 503 checker_disabled |
          404 order_not_found
   Neu backend chua co endpoint manual, startManualCheck tra
   {started:false} va app.js bao "khong kiem tra duoc luc nay", khong mo modal.
   ========================================================================== */
(function () {
  "use strict";

  var STEPS = [
    { id: "connect_proxy", label: "Chuẩn bị", from: 0, to: 15 },
    { id: "login", label: "Gửi yêu cầu kiểm tra", from: 15, to: 45 },
    { id: "check_ban", label: "Kiểm tra tình trạng", from: 45, to: 75 },
    { id: "skins", label: "Đối chiếu kết quả", from: 75, to: 95 },
    { id: "done", label: "Hoàn tất", from: 100, to: 100 }
  ];
  var PROBE_TIMEOUT_MS = 2500;   // thu poll 1 lan sau khi mua: lau hon thi coi nhu khong co check
  var FETCH_TIMEOUT_MS = 25000;  /* check-modal-fix-v1: backend cho checker toi 10s, frontend phai cho lau hon han keo abort dung 10s truoc khi backend tra loi */
  var POLL_INTERVAL_MS = 2500; /* check-polling-clean-module4 */   // poll 1s/lan (khop loading.html)
  var POLL_TIMEOUT_MS = 900000; // hang doi + thu lai doi IP  // 8 phut, dai hon backend 460s  // 5 phut chay ma chua xong -> hien trang thai timeout, cho user chon

  var ICON_CHECK = '<svg class="chk-check" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_CROSS = '<svg class="chk-cross" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var ICON_CORE_OK = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_CORE_BAD = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var ICON_CORE = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z" fill="currentColor"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" fill="currentColor"/></svg>';

  function backendBase() {
    var b = (typeof window !== "undefined" && window.ANHDEV_BACKEND_URL) || "";
    return String(b).replace(/\/$/, "");
  }
  function progressUrl(code) {
    return backendBase() + "/api/check/progress?code=" + encodeURIComponent(code);
  }
  function manualCheckUrl(code) {
    return backendBase() + "/api/shop/orders/" + encodeURIComponent(code) + "/check-ban";
  }

  /* Acc co thong tin = acc API co ma, nam o muc "detail" (san thong tin).
     Backend chi kick-off check tu dong cho kind="info" (shop.py: if
     kind == "info") — acc TRANG (cat "white") KHONG tu check nen
     frontend cung khong mo modal cho white (probe se 404 no_check).
     Acc random (cat random-tele / random-lq), goi pack demo (kind
     "pack") va san pham so (kind "product", khong co code) thi KHONG
     tu check sau khi mua.
     Luu y: apiProduct() tra kind:"acc" cho MOI acc live nen phai xet cat,
     khong xet kind. */
  function shouldAutoCheck(p) {
    return !!p && !!p.api && !!p.code && p.cat === "detail";
  }

  function stepIndex(id) {
    for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i;
    return -1;
  }
  function stepFromPercent(pct) {
    if (pct >= 100) return 4;
    if (pct >= 75) return 3;
    if (pct >= 45) return 2;
    if (pct >= 15) return 1;
    return 0;
  }
  function clampPct(p) {
    p = Number(p);
    if (!isFinite(p)) return 0;
    return Math.max(0, Math.min(100, Math.round(p)));
  }
  /* [check-modal-fix-v1] % chay lien tuc trong 1 buoc: backend dung yen
     o 0% luc ket noi proxy thi bar van nhich dan toi duoi tran cua buoc
     (proxy<15, login<45, check<75, skins<95), khong bao gio vuot tran,
     % that cua backend cao hon thi thang. Khong gia lap hoan tat. */
  function creepPct(basePct, idx, elapsedInStepSec) {
    var base = clampPct(basePct);
    if (idx < 0 || idx >= STEPS.length - 1) return base;
    var target = STEPS[idx].to - 1;
    if (base >= target) return base;
    var t = Math.max(0, Number(elapsedInStepSec) || 0);
    var v = base + (target - base) * (1 - Math.exp(-t / 18));
    return Math.max(base, Math.min(target, Math.floor(v)));
  }
  function formatElapsed(seconds) {
    seconds = Math.max(0, Math.floor(Number(seconds) || 0));
    var m = Math.floor(seconds / 60), sec = seconds % 60;
    return (m < 10 ? "0" : "") + m + ":" + (sec < 10 ? "0" : "") + sec;
  }
  /* [2026-12-09] % theo LAN THU + BUOC hien tai, khong giu 100% cua
     lan truoc: attempt tang -> reset max; dang chay cap 99 va cap theo
     khoang % cua buoc (proxy<=15, login<=45, check<=75, skins<=95)
     nen buoc proxy khong bao gio hien 100%. Chi done moi 100%.
     Trong cung 1 lan thu % khong tut (max theo attempt). */
  function displayPct(data, prev) {
    data = data || {}; prev = prev || {};
    var status = data.status || "running";
    var att = Number(data.attempt) || Number(prev.attempt) || 1;
    var raw = clampPct(data.percent);
    if (status === "done") return { pct: 100, attempt: att, maxPct: 100 };
    var idx = stepIndex(data.step);
    var lo = 0, hi = 99;
    if (idx >= 0 && STEPS[idx].id !== "done") { lo = STEPS[idx].from; hi = Math.min(99, STEPS[idx].to); }
    var pct = Math.max(lo, Math.min(hi, raw));
    var prevMax = (att === (Number(prev.attempt) || att)) ? (Number(prev.maxPct) || 0) : 0;
    pct = Math.min(hi, Math.max(pct, Math.min(prevMax, hi)));
    return { pct: pct, attempt: att, maxPct: pct };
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
    CHECKER_FORBIDDEN:"Máy chủ check từ chối yêu cầu", CHECKER_BAD_REQUEST:"Máy chủ check từ chối dữ liệu check",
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

  function verdictOf(data) {
    if (!data) return "unknown";
    if (data.result === "banned" || data.result === "login_error" || data.result === "clean" || data.result === "unknown") return data.result;
    if (data.banned === true) return "banned";
    if (data.banned === false) return "clean";
    return "unknown";
  }

  function fetchJson(url, timeoutMs) {
    var ctrl = null, timer = null;
    try {
      ctrl = new AbortController();
      timer = setTimeout(function () { ctrl.abort(); }, timeoutMs);
    } catch (e) { ctrl = null; }
    var opts = { cache: "no-store" };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (resp) {
      if (timer) clearTimeout(timer);
      if (!resp.ok) { var e = new Error("HTTP " + resp.status); e.status = resp.status; throw e; }
      return resp.json();
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  /* Thu poll 1 lan sau khi mua: co check dang chay (hoac da xong) thi mo
     modal; 404 / loi mang / timeout / JSON sai = khong co check -> app.js
     hien ket qua mua nhu cu, kem ghi chu "chua kiem tra duoc". */
  function probeCheck(code) {
    return fetchJson(progressUrl(code), PROBE_TIMEOUT_MS).then(function (data) {
      if (data && (data.status === "running" || data.status === "done" || data.status === "error")) {
        return { available: true, data: data };
      }
      return { available: false };
    }).catch(function () {
      return { available: false };
    });
  }

  /* Bat dau 1 lan check thu cong (acc random): POST
     /api/shop/orders/<code>/check-ban (JWT chu don, kem header
     Authorization — token truyen tu app.js, khong doc sessionStorage
     o day). Backend tra 202 nhan viec, 409 check_in_progress la da co
     check dang chay cho code nay roi (van mo modal poll tiep).
     Moi truong hop khac = khong bat dau duoc (kem reason de app.js
     bao dung loi: rate_limited / checker_disabled / refunded /
     not_found). */
  function startManualCheck(code, token) {
    var ctrl = null, timer = null;
    try {
      ctrl = new AbortController();
      timer = setTimeout(function () { ctrl.abort(); }, 8000);
    } catch (e) { ctrl = null; }
    var headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = "Bearer " + token;
    var opts = {
      method: "POST",
      cache: "no-store",
      headers: headers,
      body: JSON.stringify({})
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(manualCheckUrl(code), opts).then(function (resp) {
      if (timer) clearTimeout(timer);
      if (resp.status === 202 || resp.status === 200) return { started: true, already: false };
      return resp.json().catch(function () { return {}; }).then(function (data) {
        var err = (data && data.error) || "";
        if (resp.status === 409 && err === "check_in_progress") return { started: true, already: true };
        if (resp.status === 409 && err === "order_refunded") return { started: false, reason: "refunded" };
        if (resp.status === 429) return { started: false, reason: "rate_limited" };
        if (resp.status === 503) return { started: false, reason: "checker_disabled" };
        if (resp.status === 404) return { started: false, reason: "not_found" };
        return { started: false, reason: err || "error" };
      });
    }).catch(function () {
      if (timer) clearTimeout(timer);
      return { started: false, reason: "network" };
    });
  }

  /* ---------------- Modal ---------------- */
  var el = null;
  var state = {
    active: false, code: "", mode: "buy", stopped: false,
    silentClose: false, startedAt: 0, timeoutMs: POLL_TIMEOUT_MS,
    timer: null, lastData: null, onSkip: null, onDone: null, onTimeout: null,
    onSkipCheck: null, onSkipConfirmed: null, confirmingSkip: false,
    gen: 0, errStreak: 0, skipPosting: false, maxPct: 0, pctAttempt: 0,
    elapsedBase: 0, elapsedAt: 0, elapsedTimer: null, finalDuration: null, sawRunning: false, stepLabelBase: "",
    creepIdx: -1, creepAttempt: 0, creepBase: 0, creepStepAt: 0, displayedPct: 0
  };

  function currentElapsed() {
    if (state.finalDuration != null) return state.finalDuration;
    if (!state.elapsedAt) return state.elapsedBase || 0;
    return (state.elapsedBase || 0) + Math.max(0, (Date.now() - state.elapsedAt) / 1000);
  }
  function syncElapsed(data) {
    var v = data && (data.duration_seconds != null ? data.duration_seconds : data.elapsed_seconds);
    if (v != null && isFinite(Number(v))) {
      state.elapsedBase = Math.max(state.elapsedBase || 0, Number(v));
      state.elapsedAt = Date.now();
      if (data.duration_seconds != null) state.finalDuration = Number(data.duration_seconds);
    }
  }
  function paintElapsed() {
    if (!el || !state.active) return;
    if (state.finalDuration == null && state.stepLabelBase)
      el.stepLabel.textContent = state.stepLabelBase + " · Đã chạy " + formatElapsed(currentElapsed());
    /* check-modal-fix-v1: nhich %/bar moi giay giua 2 lan poll. */
    if (state.lastData && state.lastData.status === "running" && !state.confirmingSkip && state.creepIdx >= 0) {
      var c = creepPct(state.creepBase, state.creepIdx, (Date.now() - state.creepStepAt) / 1000);
      if (c > state.displayedPct) {
        state.displayedPct = c;
        el.bar.style.setProperty("--progress", c + "%");
        el.track.setAttribute("aria-valuenow", String(c));
        el.pctText.textContent = c + "%";
      }
    }
  }
  function startElapsedTick() {
    if (state.elapsedTimer) clearInterval(state.elapsedTimer);
    state.elapsedTimer = setInterval(paintElapsed, 1000);
  }
  function resetElapsed() {
    state.elapsedBase = 0; state.elapsedAt = Date.now();
    state.finalDuration = null; state.sawRunning = false; state.stepLabelBase = "";
  }

  function getEls() {
    if (el) return el;
    var root = document.getElementById("checkModal");
    if (!root) return null;
    el = {
      root: root,
      title: document.getElementById("chkTitle"),
      subtitle: document.getElementById("chkSubtitle"),
      stepLabel: document.getElementById("chkStepLabel"),
      pctText: document.getElementById("chkPctText"),
      track: document.getElementById("chkTrack"),
      bar: document.getElementById("chkBar"),
      conn: document.getElementById("chkConn"),
      result: document.getElementById("chkResult"),
      actions: document.getElementById("chkActions"),
      btnPrimary: document.getElementById("chkBtnPrimary"),
      btnSecondary: document.getElementById("chkBtnSecondary"),
      skip: document.getElementById("chkSkip"),
      btnSkip: document.getElementById("chkBtnSkip"),
      loader: document.getElementById("chkLoader"),
      core: document.getElementById("chkCore"),
      liveBadge: document.getElementById("chkLiveBadge"),
      liveText: document.getElementById("chkLiveText"),
      footText: document.getElementById("chkFootText"),
      stepItems: Array.prototype.slice.call(root.querySelectorAll("#chkSteps li"))
    };
    return el;
  }

  function codeSuffix() {
    return state.code ? " " + state.code : "";
  }

  function setSteps(currentIdx, errorIdx) {
    el.stepItems.forEach(function (li, i) {
      var ic = li.querySelector(".chk-st-ic");
      var st = li.querySelector(".chk-st-st");
      li.classList.remove("active", "done", "error");
      li.removeAttribute("aria-current");
      /* check-modal-fix-v1: chi ve lai icon khi trang thai doi, keo
         .chk-spin bi tao lai moi lan poll -> vong xoay giat/dung. */
      var kind, html, label;
      if (errorIdx >= 0 && i === errorIdx) {
        li.classList.add("error"); kind = "error"; html = ICON_CROSS; label = "Lỗi";
      } else if (i < currentIdx || currentIdx >= STEPS.length - 1) {
        li.classList.add("done"); kind = "done"; html = ICON_CHECK; label = "Xong";
      } else if (i === currentIdx) {
        li.classList.add("active"); li.setAttribute("aria-current", "step");
        kind = "active"; html = '<span class="chk-spin" aria-hidden="true"></span>'; label = "Đang chạy";
      } else {
        kind = "wait"; html = '<span class="chk-dot" aria-hidden="true"></span>'; label = "Chờ";
      }
      if (li.dataset.chkState !== kind) { li.dataset.chkState = kind; ic.innerHTML = html; }
      if (st.textContent !== label) st.textContent = label;
    });
  }

  function showActions(primaryLabel, primaryFn, secondaryLabel, secondaryFn) {
    el.btnPrimary.textContent = primaryLabel;
    el.btnPrimary.onclick = primaryFn;
    if (secondaryLabel) {
      el.btnSecondary.style.display = "";
      el.btnSecondary.textContent = secondaryLabel;
      el.btnSecondary.onclick = secondaryFn;
    } else {
      el.btnSecondary.style.display = "none";
      el.btnSecondary.onclick = null;
    }
    el.actions.classList.add("show");
  }

  function hideActions() {
    el.actions.classList.remove("show");
  }

  function finishLoader(kind) {
    el.loader.classList.add("stopped");
    el.liveBadge.classList.add("done");
    el.liveText.textContent = "Hoàn tất";
    if (kind === "ok") {
      el.core.classList.add("ok");
      el.core.innerHTML = ICON_CORE_OK;
    } else if (kind === "bad") {
      el.core.classList.add("bad");
      el.core.innerHTML = ICON_CORE_BAD;
    }
  }

  function resetLoader() {
    state.maxPct = 0; state.pctAttempt = 0;
    el.loader.classList.remove("stopped");
    el.core.classList.remove("ok", "bad");
    el.core.innerHTML = ICON_CORE;
    el.liveBadge.classList.remove("done", "err");
    el.liveText.textContent = "Đang kiểm tra";
  }

  function showResult(kind, title, body) {
    el.result.className = "chk-result show " + kind;
    el.result.textContent = "";
    var t = document.createElement("strong");
    t.textContent = title;
    var b = document.createElement("span");
    b.textContent = body;
    el.result.appendChild(t);
    el.result.appendChild(b);
  }

  function hideResult() {
    el.result.className = "chk-result";
    el.result.textContent = "";
  }

  function showSkip(show, label) {
    el.btnSkip.textContent = label || (state.mode === "buy" ? "Không check" : "Đóng");
    el.skip.classList.toggle("show", !!show);
  }

  function finish(verdict) {
    var data = state.lastData;
    var cb = state.onDone;
    close(true);
    if (typeof cb === "function") cb(verdict, data);
  }

  function skip() {
    var cb = state.onSkip;
    close(true);
    if (typeof cb === "function") cb();
  }

  /* [Anh 2026-12-07] Nut "Khong check" o loading acc le: bam chua bo
     qua ngay — hien canh bao, khach bam xac nhan khong hoan tien moi
     goi onSkipCheck (app.js POST skip-check). Huy thi tiep tuc check. */
  function showSkipConfirm() {
    if (state.mode !== "buy" || typeof state.onSkipCheck !== "function") { skip(); return; }
    state.confirmingSkip = true;
    showSkip(false);
    showResult("warn", "BỎ QUA KIỂM TRA BAN?",
      "Bạn xác nhận không được hoàn tiền check ban nếu acc bị ban hoặc lỗi đăng nhập. Tài khoản + mật khẩu sẽ mở ngay.");
    showActions("Xác nhận không check — không hoàn tiền", confirmSkipCheck,
      "Tiếp tục kiểm tra", cancelSkipConfirm);
  }
  function cancelSkipConfirm() {
    state.confirmingSkip = false;
    if (state.lastData && (state.lastData.status === "done" || state.lastData.status === "error")) {
      render(state.lastData);
      return;
    }
    hideResult();
    hideActions();
    showSkip(true);
    if (state.stopped) renderTimeout();
  }
  function confirmSkipCheck() {
    if (!state.confirmingSkip || state.skipPosting) return;
    state.skipPosting = true;
    el.btnPrimary.disabled = true;
    el.btnSecondary.disabled = true;
    el.btnPrimary.textContent = "Đang bỏ qua check…";
    Promise.resolve(state.onSkipCheck()).then(function () {
      state.skipPosting = false;
      state.confirmingSkip = false;
      el.btnPrimary.disabled = false;
      el.btnSecondary.disabled = false;
      var cb = state.onSkipConfirmed;
      close(true);
      if (typeof cb === "function") cb();
    }).catch(function () {
      state.skipPosting = false;
      state.confirmingSkip = false;
      el.btnPrimary.disabled = false;
      el.btnSecondary.disabled = false;
      cancelSkipConfirm();
    });
  }

  /* [check-modal-fix-v1] Loi check: hien "Xem tai khoan ngay" ngay,
     bam thi xac nhan khong hoan tien check ban truoc moi mo acc.
     Xac nhan xong mo ngay qua onDone (reveal tk|mk khoa hoan tien o
     backend), khong phu thuoc POST skip-check khi check da ket thuc. */
  function showViewConfirm(verdict) {
    state.confirmingSkip = true;
    showSkip(false);
    showResult("warn", "XEM TÀI KHOẢN NGAY?",
      "Check chưa kết luận được. Bạn xác nhận không được hoàn tiền check ban nếu acc bị ban hoặc lỗi đăng nhập. Tài khoản + mật khẩu sẽ mở ngay.");
    showActions("Xác nhận xem tài khoản — không hoàn tiền", function () {
      state.confirmingSkip = false;
      finish(verdict);
    }, "Kiểm tra lại", function () {
      state.confirmingSkip = false;
      retry();
    });
  }
  function renderPollError() {
    state.stopped = true;
    finishLoader("bad");
    el.liveBadge.classList.remove("done");
    el.liveBadge.classList.add("err");
    el.liveText.textContent = "Lỗi";
    el.bar.classList.add("bad");
    el.title.textContent = "Không kết nối được máy chủ check";
    el.subtitle.textContent = "Máy chủ kiểm tra không phản hồi. Acc vẫn giữ nguyên, chưa hoàn tiền.";
    showResult("bad", "KHÔNG KẾT NỐI ĐƯỢC MÁY CHỦ CHECK", "Bạn có thể xem tài khoản ngay hoặc kiểm tra lại.");
    showSkip(false);
    if (state.mode === "buy") {
      showActions("Xem tài khoản ngay", function () { showViewConfirm("error"); },
        "Kiểm tra lại", function () { retry(); });
    } else {
      showActions("Đóng", function () { close(true); },
        "Kiểm tra lại", function () { retry(); });
    }
    el.footText.textContent = "Bạn không bị kẹt ở màn này";
  }

  function render(data) {
    data = data || {};
    if (state.skipPosting) { state.lastData = data; return; }
    var status = data.status || "running";
    if (status === "running") state.sawRunning = true;
    syncElapsed(data);
    if ((status === "done" || status === "error") && state.finalDuration == null && state.sawRunning)
      state.finalDuration = Math.floor(currentElapsed());
    var dp = displayPct(data, { attempt: state.pctAttempt, maxPct: state.maxPct });
    var pct = dp.pct;
    state.pctAttempt = dp.attempt; state.maxPct = dp.maxPct;
    var idx = stepIndex(data.step);
    if (idx < 0) idx = stepFromPercent(pct);
    /* check-modal-fix-v1: doi buoc/lan thu thi reset moc creep; trong
       cung buoc % hien = max(% that, % creep theo thoi gian o buoc). */
    if (status === "running") {
      if (idx !== state.creepIdx || dp.attempt !== state.creepAttempt) {
        state.creepIdx = idx; state.creepAttempt = dp.attempt;
        state.creepBase = pct; state.creepStepAt = Date.now();
        state.displayedPct = pct;
      }
      pct = Math.max(pct, creepPct(state.creepBase, idx, (Date.now() - state.creepStepAt) / 1000));
      state.displayedPct = pct;
    } else {
      state.displayedPct = pct;
    }
    var stepLabel = STEPS[idx].label;
    if (status === "running" && data.max_attempts >= 1) {
      // Chi hien vong loading + so lan thu n/n (con lai/tong), giau loi IP.
      var att = Math.min(data.attempt || 1, data.max_attempts);
      var rem = (typeof data.attempts_remaining === "number")
        ? data.attempts_remaining : (data.max_attempts - att);
      stepLabel = "Đang kiểm tra… Lần thử " + att + "/" + data.max_attempts
        + " (còn " + rem + " lần)";
    }

    el.bar.style.setProperty("--progress", pct + "%");
    el.bar.classList.remove("done", "bad");
    el.track.setAttribute("aria-valuenow", String(pct));
    el.pctText.textContent = pct + "%";
    state.stepLabelBase = stepLabel;
    el.stepLabel.textContent = stepLabel + (status === "running"
      ? " · Đã chạy " + formatElapsed(currentElapsed())
      : (state.finalDuration != null ? " · Tổng thời gian " + formatElapsed(state.finalDuration) : ""));

    if (status === "running") {
      el.title.textContent = "Đang kiểm tra tài khoản" + codeSuffix();
      setSteps(idx, -1);
      return;
    }

    if (status === "done") {
      state.confirmingSkip = false;
      var verdict = verdictOf(data);
      state.lastData = data;
      setSteps(STEPS.length - 1, -1);
      el.bar.classList.add((verdict === "banned" || verdict === "login_error") ? "bad" : "done");
      showSkip(false);
      if (verdict === "clean") {
        finishLoader("ok");
        el.title.textContent = "Tài khoản an toàn";
        el.subtitle.textContent = "Không phát hiện lệnh cấm trên acc" + codeSuffix() + ". Bạn có thể dùng acc bình thường.";
        showResult("ok", "KHÔNG BAN — Tài khoản an toàn",
          "Acc dùng bình thường. Thông tin đăng nhập đã hiển thị ở trang đơn hàng.");
        if (state.mode === "buy") {
          showActions("Xem tài khoản ngay", function () { finish("clean"); });
        } else {
          showActions("Đóng", function () { close(true); });
        }
        el.footText.textContent = "Kiểm tra hoàn tất";
      } else if (verdict === "banned" || verdict === "login_error") {
        finishLoader("bad");
        var loginErr = verdict === "login_error";
        var errLabel = checkErrorLabel(data, verdict);
        el.title.textContent = errLabel;
        el.subtitle.textContent = errLabel + " — acc" + codeSuffix() + ".";
        if (state.mode === "buy" || data.refunded) {
          showResult("bad", errLabel.toUpperCase() + " — Đã hoàn tiền",
            "AnhDev Store xin lỗi bạn. Đã hoàn toàn bộ tiền về ví, acc đã bị xóa khỏi hệ thống.");
          showActions("Đã hiểu", function () { finish(verdict); });
          el.footText.textContent = "Tiền đã về ví của bạn";
        } else {
          showResult("bad", errLabel.toUpperCase() + " — Tài khoản không dùng được",
            "Acc random không được hoàn tiền.");
          showActions("Đóng", function () { close(true); });
          el.footText.textContent = "Kiểm tra hoàn tất";
        }
      } else {
        finishLoader(null);
        var unknownLabel = checkErrorLabel(data, verdict);
        el.title.textContent = unknownLabel;
        el.subtitle.textContent = unknownLabel + " — acc" + codeSuffix() + ". Acc vẫn giữ nguyên, chưa hoàn tiền.";
        showResult("warn", unknownLabel.toUpperCase() + " — Cần kiểm tra lại",
          "Bạn có thể bấm kiểm tra lại sau ít phút.");
        if (state.mode === "buy") {
          showActions("Xem tài khoản ngay", function () { showViewConfirm("unknown"); },
            "Kiểm tra lại", function () { retry(); });
        } else {
          showActions("Đóng", function () { close(true); },
            "Kiểm tra lại", function () { retry(); });
        }
        el.footText.textContent = "Kiểm tra chưa kết luận được";
      }
      if (state.finalDuration != null)
        el.footText.textContent += " · Tổng thời gian check: " + formatElapsed(state.finalDuration);
      return;
    }

    /* status === "error" */
    state.confirmingSkip = false;
    finishLoader("bad");
    el.liveBadge.classList.remove("done");
    el.liveBadge.classList.add("err");
    el.liveText.textContent = "Lỗi";
    el.bar.classList.add("bad");
    setSteps(idx, idx);
    state.lastData = data;
    var finalErrLabel = checkErrorLabel(data, "error");
    el.title.textContent = finalErrLabel;
    el.subtitle.textContent = finalErrLabel + ". Acc chưa bị trừ tiền, chưa bị xóa.";
    showResult("bad", finalErrLabel.toUpperCase(),
      "Vui lòng thử lại sau.");
    showSkip(false);
    if (state.mode === "buy") {
      showActions("Xem tài khoản ngay", function () { showViewConfirm("error"); },
        "Kiểm tra lại", function () { retry(); });
    } else {
      showActions("Đóng", function () { close(true); },
        "Kiểm tra lại", function () { retry(); });
    }
    el.footText.textContent = "Bạn có thể thử lại ngay"
      + (state.finalDuration != null ? " · Tổng thời gian check: " + formatElapsed(state.finalDuration) : "");
  }

  function renderTimeout() {
    state.stopped = true;
    finishLoader(null);
    el.liveBadge.classList.add("done");
    el.liveText.textContent = "Quá lâu";
    el.title.textContent = "Kiểm tra quá lâu";
    el.subtitle.textContent = "Máy chủ kiểm tra chưa trả kết quả sau " + Math.round(state.timeoutMs / 60000) + " phút. Bạn có thể thử lại hoặc xem acc ngay — acc vẫn giữ nguyên.";
    showResult("warn", "KIỂM TRA QUÁ LÂU",
      "Tiến độ bị treo. Thử lại sẽ bắt đầu lần kiểm tra mới.");
    showSkip(false);
    if (state.mode === "buy") {
      showActions("Thử lại", function () { retry(); },
        "Không check", function () { showSkipConfirm(); });
    } else {
      showActions("Thử lại", function () { retry(); },
        "Đóng", function () { close(true); });
    }
    el.footText.textContent = "Bạn không bị kẹt ở màn này";
    if (typeof state.onTimeout === "function") state.onTimeout();
  }

  function showConn(show) {
    el.conn.classList.toggle("show", show);
  }

  function poll(gen) {
    if (gen !== state.gen || state.stopped || !state.active) return;
    if (Date.now() - state.startedAt > state.timeoutMs) {
      renderTimeout();
      return;
    }
    if (typeof document !== "undefined" && document.hidden) {
      state.timer = setTimeout(function () { poll(gen); }, 3000);
      return;
    }
    fetchJson(progressUrl(state.code), FETCH_TIMEOUT_MS).then(function (data) {
      if (gen !== state.gen || state.stopped || !state.active) return;
      state.errStreak = 0;
      showConn(false);
      if (data && data.code) state.code = String(data.code);
      state.lastData = data;
      render(data);
      if (data && (data.status === "done" || data.status === "error")) {
        state.stopped = true;
        return;
      }
      state.timer = setTimeout(function () { poll(gen); }, POLL_INTERVAL_MS);
    }).catch(function (err) {
      if (gen !== state.gen || state.stopped || !state.active) return;
      state.errStreak++;
      /* check-modal-fix-v1: 404 luc job chua kip tao / 401 / 403 tam
         thoi khong duoc dung poll vinh vien; thu lai trong 60s dau.
         Loi lien tiep 3 lan thi hien ngay nut Xem acc/Kiem tra lai
         thay vi treo o dong "Mat ket noi". */
      var hard = err && (err.status === 404 || err.status === 401 || err.status === 403);
      if ((hard && Date.now() - state.startedAt > 60000) || state.errStreak >= 3) {
        showConn(false);
        renderPollError();
        return;
      }
      if (state.errStreak >= 2) showConn(true);
      var delay = Math.min(POLL_INTERVAL_MS * Math.pow(2, state.errStreak - 1), 5000);
      state.timer = setTimeout(function () { poll(gen); }, delay);
    });
  }

  function retry() {
    if (!state.active) return;
    state.stopped = false;
    state.startedAt = Date.now();
    resetElapsed(); startElapsedTick();
    resetLoader();
    hideResult();
    hideActions();
    showConn(false);
    showSkip(true);
    render({ step: "connect_proxy", percent: 0, status: "running", code: state.code });
    state.gen++;
    state.errStreak = 0;
    poll(state.gen);
  }

  function open(opts) {
    opts = opts || {};
    if (!getEls()) return false;
    if (state.active) close(true);
    state.active = true;
    state.stopped = false;
    state.code = String(opts.code || "");
    state.mode = opts.mode === "manual" ? "manual" : "buy";
    state.timeoutMs = opts.timeoutMs || POLL_TIMEOUT_MS;
    state.onSkip = typeof opts.onSkip === "function" ? opts.onSkip : null;
    state.onDone = typeof opts.onDone === "function" ? opts.onDone : null;
    state.onTimeout = typeof opts.onTimeout === "function" ? opts.onTimeout : null;
    state.onSkipCheck = typeof opts.onSkipCheck === "function" ? opts.onSkipCheck : null;
    state.onSkipConfirmed = typeof opts.onSkipConfirmed === "function" ? opts.onSkipConfirmed : null;
    state.confirmingSkip = false;
    state.startedAt = Date.now();
    resetElapsed(); startElapsedTick();
    state.lastData = null;
    resetLoader();
    hideResult();
    hideActions();
    showConn(false);
    showSkip(true);
    el.title.textContent = "Đang kiểm tra tài khoản" + codeSuffix();
    el.subtitle.textContent = "Hệ thống đang kiểm tra tình trạng acc. Vui lòng không tắt trang trong lúc chờ.";
    el.footText.textContent = "Vui lòng không tắt trang trong lúc kiểm tra";
    el.root.classList.add("open");
    render({ step: "connect_proxy", percent: 0, status: "running", code: state.code });
    state.gen++;
    state.errStreak = 0;
    state.skipPosting = false;
    poll(state.gen);
    return true;
  }

  function close(silent) {
    if (!state.active && !el) return;
    state.gen++; /* huy moi poll chain/fetch cu dang bay */
    state.active = false;
    state.stopped = true;
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
    if (state.elapsedTimer) { clearInterval(state.elapsedTimer); state.elapsedTimer = null; }
    if (!el) return;
    if (silent) state.silentClose = true;
    el.root.classList.remove("open");
    if (silent) {
      /* Observer doc class async — tra co lai sau 1 tick. */
      setTimeout(function () { state.silentClose = false; }, 0);
    }
  }

  function isOpen() {
    return !!(el && el.root.classList.contains("open"));
  }

  function getState() {
    return {
      active: state.active, code: state.code, mode: state.mode,
      stopped: state.stopped, open: isOpen()
    };
  }

  /* Dong modal bang X / bam nen / Esc (app.js gan san cho .modal-wrap):
     neu check dang chay thi coi nhu user bo qua (buy) hoac chi dung poll
     (manual) — khong de user ket o modal mua dang "dang xu ly" phia sau.
     close(silent=true) noi bo thi bo qua observer nho co silentClose. */
  function watchExternalClose() {
    var root = document.getElementById("checkModal");
    if (!root || typeof MutationObserver === "undefined") return;
    var obs = new MutationObserver(function () {
      if (root.classList.contains("open")) return;
      if (!state.active || state.silentClose) return;
      if (state.mode === "buy") skip();
      else close(true);
    });
    obs.observe(root, { attributes: true, attributeFilter: ["class"] });
  }

  function bindStatic() {
    var root = document.getElementById("checkModal");
    if (!root) return;
    getEls();
    el.btnSkip.addEventListener("click", function () {
      if (state.mode === "buy") showSkipConfirm();
      else close(true);
    });
    watchExternalClose();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindStatic);
  } else {
    bindStatic();
  }

  window.CheckLoading = {
    STEPS: STEPS,
    PROBE_TIMEOUT_MS: PROBE_TIMEOUT_MS,
    FETCH_TIMEOUT_MS: FETCH_TIMEOUT_MS,
    POLL_INTERVAL_MS: POLL_INTERVAL_MS,
    POLL_TIMEOUT_MS: POLL_TIMEOUT_MS,
    verdictOf: verdictOf,
    errorLabel: checkErrorLabel,
    stepFromPercent: stepFromPercent,
    clampPct: clampPct,
    displayPct: displayPct,
    creepPct: creepPct, /* check-modal-fix-v1 */
    formatElapsed: formatElapsed,
    shouldAutoCheck: shouldAutoCheck,
    progressUrl: progressUrl,
    probeCheck: probeCheck,
    startManualCheck: startManualCheck,
    open: open,
    close: close,
    retry: retry,
    isOpen: isOpen,
    getState: getState
  };
})();
