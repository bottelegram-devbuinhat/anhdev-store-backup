/* timezone-status-all-v1
   Anh reported: every time is off, and status shows only sometimes.
   Root causes fixed here:
   1) The old tz-vn layer converted raw UTC text on a 120ms-debounced
      MutationObserver. Lazy admin sections / re-renders could paint raw UTC
      first and convert later (or never, if the tag was deduped away), so the
      same log showed 06:29 on one load and 13:29 on the next. Worse, a
      cloned/re-rendered node carrying already-converted text could be
      converted a second time (+14h).
   2) Check-log result badges intermittently rendered empty/hidden after
      re-render, so rows lost their status.
   Fix: one single layer (apply_patch removes old tz-vn tags and overwrites
   assets/tz-vn.js with this file), conversion marked on the parent element
   via data-tz-vn so clones/re-renders never double-convert, scans run
   immediately (rAF) plus on hash/visibility/focus and a light interval over
   time-bearing areas only, and status badges are re-shown / refilled from
   their data attributes. Storage/API values are untouched; naive
   "YYYY-MM-DD HH:MM:SS" is UTC (SQLite), ISO with Z/+00:00 is UTC, ISO
   already carrying +07:00 is left alone. */
(function () {
  "use strict";
  var TZ = "Asia/Ho_Chi_Minh";
  var OFFSET = 7 * 3600 * 1000;

  if (typeof Date !== "undefined") {
    ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"].forEach(function (name) {
      var orig = Date.prototype[name];
      if (!orig || orig.__tzVnAll) return;
      var wrapped = function (locales, options) {
        var opts = {};
        if (options) for (var k in options) opts[k] = options[k];
        if (!opts.timeZone) opts.timeZone = TZ;
        return orig.call(this, locales || "vi-VN", opts);
      };
      wrapped.__tzVnAll = true;
      Date.prototype[name] = wrapped;
    });
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmt(dt, withSec) {
    var out = dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" +
      pad(dt.getUTCDate()) + " " + pad(dt.getUTCHours()) + ":" + pad(dt.getUTCMinutes());
    return withSec ? out + ":" + pad(dt.getUTCSeconds()) : out;
  }
  // Naive UTC or explicit Z/+00:00 -> Vietnam wall clock, same shape.
  var RE = /\b(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:?\d{2})?\b/g;
  function convert(text) {
    return String(text).replace(RE, function (m, y, mo, d, h, mi, s, zone) {
      if (zone && zone !== "Z" && !/^[+-]00:?00$/.test(zone)) {
        // Already offset (e.g. +07:00): keep wall clock, drop the zone tail.
        return y + "-" + mo + "-" + d + " " + h + ":" + mi + (s ? ":" + s : "");
      }
      var dt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s || 0)) + OFFSET);
      if (isNaN(dt.getTime())) return m;
      return fmt(dt, !!s);
    });
  }
  var HAS = /\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/;

  function scan(root) {
    if (!root || typeof document === "undefined" || !document.createTreeWalker) return;
    var walker = document.createTreeWalker(root, 4, null);
    var node, batch = [];
    while ((node = walker.nextNode())) {
      var v = node.nodeValue;
      if (!v || !HAS.test(v)) continue;
      var p = node.parentNode;
      if (!p || /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE)$/.test(p.nodeName || "")) continue;
      // Already converted (mark survives cloneNode): never convert twice.
      if (p.dataset && p.dataset.tzVn && v.indexOf(p.dataset.tzVn) >= 0) continue;
      /* admin-visible-fixes-v1: gio fmtTime da doi VN thi khong doi lai. */
      if (typeof window !== "undefined" && window.__anhdevTzDone
          && window.__anhdevTzDone.has
          && window.__anhdevTzDone.has(v.trim())) continue;
      if (p.closest && p.closest("[data-tz-vn]")) continue;
      batch.push(node);
    }
    batch.forEach(function (n) {
      var nv = convert(n.nodeValue);
      if (nv !== n.nodeValue) {
        n.nodeValue = nv;
        var m = nv.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?/);
        if (m && n.parentNode && n.parentNode.dataset) n.parentNode.dataset.tzVn = m[0];
      }
    });
  }

  // Status badges: re-show and refill empty ones from data/title/aria.
  function fixStatus(root) {
    if (!root || !root.querySelectorAll) return;
    var els = root.querySelectorAll(
      "#sec-checklog td *, .badge, [class*='badge'], [class*='status'], [data-status]");
    els.forEach(function (el) {
      var label = (el.getAttribute && (el.getAttribute("data-status") ||
        el.getAttribute("data-label") || el.getAttribute("aria-label") ||
        el.getAttribute("title"))) || "";
      if (!el.textContent.trim() && label && label.length <= 60) el.textContent = label;
      /* admin-visible-fixes-v1: badge trong bang don da ban khong de trong. */
      if (!el.textContent.trim() && el.closest
          && el.closest("#sec-sold")) el.textContent = "Chưa check";
      if (el.textContent.trim()) {
        el.classList && el.classList.add("tz-status-on");
        if (el.style && (el.style.display === "none" || el.style.visibility === "hidden")) {
          el.style.display = "";
          el.style.visibility = "";
        }
        if (el.hidden) el.hidden = false;
      }
    });
  }

  function roots() {
    if (typeof document === "undefined" || !document.body) return [];
    var list = document.querySelectorAll(
      "table, section, .af-wrap, #view-account, .af-notis, #smPanel, .maint-bar");
    return list.length ? Array.prototype.slice.call(list) : [document.body];
  }
  function run() {
    roots().forEach(function (r) { scan(r); fixStatus(r); });
  }
  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    var go = function () { queued = false; run(); };
    if (typeof requestAnimationFrame !== "undefined") requestAnimationFrame(go);
    else setTimeout(go, 0);
  }

  function init() {
    run();
    if (typeof MutationObserver !== "undefined" && document.body) {
      new MutationObserver(schedule).observe(document.body,
        { childList: true, subtree: true, characterData: true });
    }
    if (typeof window !== "undefined") {
      window.addEventListener("hashchange", schedule);
      window.addEventListener("focus", schedule);
      document.addEventListener("visibilitychange", schedule);
      setInterval(function () {
        if (!document.hidden) run();
      }, 2000);
    }
  }
  var api = { convert: convert, scan: scan, fixStatus: fixStatus, run: run };
  if (typeof window !== "undefined") window.__tzVn = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})();
