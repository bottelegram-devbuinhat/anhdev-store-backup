/* timezone-maintenance-top-v1
   Backend SQLite stores naive UTC timestamps ("YYYY-MM-DD HH:MM:SS") and many
   screens printed them raw -> 7h behind Vietnam. This layer:
   1) forces Asia/Ho_Chi_Minh for Date locale formatting (any device tz),
   2) converts raw naive-UTC datetimes in text nodes to Vietnam time,
   3) moves the admin maintenance bar to the top of Tong quan (it lived inside
      the revenue section, hidden unless that section was active).
   Storage/API values are untouched. */
(function () {
  "use strict";
  var TZ = "Asia/Ho_Chi_Minh";
  // 1) Force VN timezone for locale date/time formatting.
  ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"].forEach(function (name) {
    var orig = Date.prototype[name];
    if (!orig || orig.__tzVn) return;
    var wrapped = function (locales, options) {
      var opts = {};
      if (options) for (var k in options) opts[k] = options[k];
      if (!opts.timeZone) opts.timeZone = TZ;
      return orig.call(this, locales || "vi-VN", opts);
    };
    wrapped.__tzVn = true;
    Date.prototype[name] = wrapped;
  });
  // 2) Raw naive UTC -> VN wall clock, same shape as input.
  var RE = /\b(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?\b/g;
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function convert(text) {
    return String(text).replace(RE, function (m, y, mo, d, h, mi, s) {
      var dt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s || 0)) + 7 * 3600 * 1000);
      if (isNaN(dt.getTime())) return m;
      var out = dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate()) +
        " " + pad(dt.getUTCHours()) + ":" + pad(dt.getUTCMinutes());
      return s ? out + ":" + pad(dt.getUTCSeconds()) : out;
    });
  }
  var seen = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  function scan(root) {
    if (!root || typeof document === "undefined" || !document.createTreeWalker) return;
    var walker = document.createTreeWalker(root, 4 /* SHOW_TEXT */, null);
    var node, batch = [];
    while ((node = walker.nextNode())) {
      var v = node.nodeValue;
      if (!v || v.indexOf("-") < 0 || !/\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(v)) continue;
      var p = node.parentNode;
      if (p && /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE)$/.test(p.nodeName || "")) continue;
      if (seen && seen.get(node) === v) continue;
      batch.push(node);
    }
    batch.forEach(function (n) {
      var nv = convert(n.nodeValue);
      if (nv !== n.nodeValue) n.nodeValue = nv;
      if (seen) seen.set(n, n.nodeValue);
    });
  }
  // 3) Maintenance bar -> top of Tong quan, above the stat grid.
  function moveMaintenance() {
    if (typeof document === "undefined") return false;
    var bar = document.querySelector(".maint-bar");
    var head = document.getElementById("dashTop");
    if (!bar || !head || !head.parentNode) return false;
    if (bar.getAttribute("data-tz-maint-top") === "1") return true;
    bar.setAttribute("data-tz-maint-top", "1");
    bar.classList.add("maint-bar-top");
    head.parentNode.insertBefore(bar, head.nextSibling);
    return true;
  }
  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      moveMaintenance();
      if (typeof document !== "undefined" && document.body) scan(document.body);
    }, 120);
  }
  function init() {
    moveMaintenance();
    if (document.body) scan(document.body);
    if (typeof MutationObserver !== "undefined" && document.body) {
      new MutationObserver(schedule).observe(document.body,
        { childList: true, subtree: true, characterData: true });
    }
  }
  if (typeof window !== "undefined") window.__tzVn = { convert: convert, moveMaintenance: moveMaintenance, scan: scan };
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})();
