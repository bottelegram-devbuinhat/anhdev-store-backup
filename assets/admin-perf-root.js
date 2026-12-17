/* admin-perf-root-v1: login-first admin.
   Root cause of admin hang: ~10 stacked payload scripts each installed a
   document-wide subtree MutationObserver rescanning the whole (large) admin
   DOM on every mutation, including mutations they made themselves, plus
   several polling intervals. This file loads FIRST on admin.html only and:
   1. Coalesces every MutationObserver callback (debounce, skip hidden tab,
      merge records) so stacked payloads can no longer saturate main thread.
   2. Caps setInterval: minimum 1s, callbacks skipped while tab hidden
      (except sub-2s paint timers, which are cheap and user-visible).
   3. Lazy-loads the stacked payload scripts only after admin login is
      confirmed (body.admin-authed / dashSec visible), one per idle slot,
      or immediately when the admin clicks a nav item. Login form therefore
      renders and accepts input before any heavy payload runs.
   No endpoint, data or feature logic is changed. */
(function () {
  "use strict";
  if (window.__anhdevAdminPerfRoot) return;
  window.__anhdevAdminPerfRoot = 1;

  /* ---- 1. MutationObserver coalescing ---- */
  var NativeMO = window.MutationObserver;
  if (NativeMO) {
    var WrappedMO = function (callback) {
      var pending = [], timer = 0, self = this;
      function flush() {
        timer = 0;
        if (document.hidden) { schedule(1000); return; }
        var records = pending; pending = [];
        if (records.length) callback(records, self);
      }
      function schedule(ms) { if (!timer) timer = setTimeout(flush, ms); }
      this._native = new NativeMO(function (records) {
        for (var i = 0; i < records.length; i++) pending.push(records[i]);
        if (pending.length > 500) pending = pending.slice(-500);
        schedule(300);
      });
    };
    WrappedMO.prototype.observe = function (target, options) {
      return this._native.observe(target, options);
    };
    WrappedMO.prototype.disconnect = function () { return this._native.disconnect(); };
    WrappedMO.prototype.takeRecords = function () { return this._native.takeRecords(); };
    window.MutationObserver = WrappedMO;
  }

  /* ---- 2. Polling cap ---- */
  var nativeSetInterval = window.setInterval.bind(window);
  window.setInterval = function (fn, delay) {
    var args = [].slice.call(arguments, 2), d = Number(delay) || 0;
    if (d > 0 && d < 1000) d = 1000;
    return nativeSetInterval(function () {
      if (document.hidden && d >= 2000) return;
      return fn.apply(null, args);
    }, d);
  };

  /* ---- 3. Lazy payload loading (login first) ---- */
  var LAZY = [
    "assets/admin-management.js",
    "assets/category-admin.js",
    "assets/account-page.js",
    "assets/account-features.js",
    "assets/account-panel.js",
    "assets/store-messaging.js?v=20261215-tgchecker1",
    "assets/order-history.js",
    "assets/ui-ux-upgrade.js",
    "assets/remove-redundant-ui.js",
    "assets/admin-presentation-actions.js",
    "assets/admin-scroll-wheel-form.js",
    "assets/wheel-purchase-spins.js",
    "assets/admin-login-click-fix.js",
    "assets/admin-tg-checker.js" /* admin-tg-checker-v1 */
  ];
  var started = false, idx = 0;
  function loadNext() {
    if (idx >= LAZY.length) return;
    var src = LAZY[idx++];
    var s = document.createElement("script");
    s.src = src + (src.indexOf("?")>=0?"&":"?") + "v=20261217-badgefix1"; /* admin-bell-token-v1 admin-auth-bridge-fix-v1 admin-wheel-ui-fix-v1 admin-wheel-ui-fix-v2 */
    s.onload = s.onerror = function () { idle(loadNext); };
    document.body.appendChild(s);
  }
  function idle(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 1500 });
    else setTimeout(fn, 120);
  }
  function startLazy() {
    if (started) return;
    started = true;
    idle(loadNext);
  }
  function authed() {
    var dash = document.getElementById("dashSec");
    return document.body.classList.contains("admin-authed") ||
      (dash && !dash.classList.contains("hidden") &&
       !document.body.classList.contains("logged-out"));
  }
  function watchAuth() {
    if (authed()) { startLazy(); return; }
    var tries = 0;
    var iv = nativeSetInterval(function () {
      if (authed() || ++tries > 600) { clearInterval(iv); if (authed()) startLazy(); }
    }, 500);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", watchAuth);
  else watchAuth();
  /* Admin intent beats idle: any nav/section click loads payloads now. */
  document.addEventListener("click", function (e) {
    if (started) return;
    var t = e.target;
    if (t && t.closest && t.closest(".nav-item,[data-nav],#dashRefreshBtn"))
      startLazy();
  }, true);

  /* ---- 4. Cap off-screen section rendering ---- */
  function markSections() {
    document.querySelectorAll("#dashSec > section, #dashSec section.card")
      .forEach(function (s) { s.classList.add("apr-lazy-sec"); });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", markSections);
  else markSections();
})();
