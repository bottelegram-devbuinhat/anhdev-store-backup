/* server-time-vn-v1 (2026-12-15)
   Anh: moi gio cua store/web lay tu HOST, doi ra gio Viet Nam,
   khong lay dong ho may khach (may sai gio / khac mui gio van dung).
   Cach lam: dong bo offset = gio host - gio may khach luc nhan response.
   Nguon chinh: GET /api/health tra server_now_ms (backend host).
   Du phong (backend cu chua restart): header Date cua chinh host dang
   phuc vu trang (same-origin; bo qua github.io vi do la host backup,
   khong phai host shop). Sau khi dong bo, now() = Date.now() + offset
   nen van chay muot tung giay ma khong goi mang lien tuc; dong bo lai
   moi 5 phut + khi quay lai tab. Khong dong bo duoc thi offset=0
   (hien thi van ep Asia/Ho_Chi_Minh) va tu thu lai — khong vo trang.
   Chuoi naive "YYYY-MM-DD HH:MM:SS" cua backend/SQLite la UTC.
   Luu y: khoang thoi gian (elapsed/countdown/cache TTL) van dung
   Date.now() o noi khac la dung — do la do dai, khong phai gio tuong. */
(function () {
  "use strict";
  var TZ = "Asia/Ho_Chi_Minh";
  var API = "https://api-shoplq.duckdns.org";
  var offsetMs = 0;
  var synced = false;
  var syncing = null;
  var resolveReady;
  var ready = new Promise(function (r) { resolveReady = r; });

  function parseMs(v) {
    if (v == null || v === "") return NaN;
    if (typeof v === "number") return v < 1e12 ? v * 1000 : v;
    if (v instanceof Date) return v.getTime();
    var s = String(v).trim();
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/);
    if (m) { /* naive = UTC (SQLite datetime('now')) */
      return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    }
    var d = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (d) return Date.UTC(+d[1], +d[2] - 1, +d[3]);
    return Date.parse(s); /* ISO co Z/+07:00: giu nguyen moc tuyet doi */
  }
  function computeOffset(serverMs, t0, t1) {
    /* Moc host nam giua luc gui va luc nhan: tru nua RTT. */
    return serverMs - (t0 + t1) / 2;
  }
  function now() { return Date.now() + offsetMs; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function parts(ms) {
    /* VN = UTC+7 co dinh, khong gio mua he. */
    var d = new Date(ms + 7 * 3600 * 1000);
    return {
      y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, da: d.getUTCDate(),
      h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds()
    };
  }
  function formatVN(v, withSec) {
    var ms = (v == null ? now() : parseMs(v));
    if (isNaN(ms)) return v == null ? "" : String(v);
    var p = parts(ms);
    var out = p.y + "-" + pad(p.mo) + "-" + pad(p.da) + " " +
      pad(p.h) + ":" + pad(p.mi);
    return withSec === false ? out : out + ":" + pad(p.s);
  }
  function vnDate(v) {
    var ms = (v == null ? now() : parseMs(v));
    if (isNaN(ms)) return v == null ? "" : String(v).slice(0, 10);
    var p = parts(ms);
    return p.y + "-" + pad(p.mo) + "-" + pad(p.da);
  }
  function format(v, options) {
    var ms = (v == null ? now() : parseMs(v));
    if (isNaN(ms)) return v == null ? "" : String(v);
    var opts = { timeZone: TZ };
    if (options) for (var k in options) opts[k] = options[k];
    opts.timeZone = TZ;
    try { return new Intl.DateTimeFormat("vi-VN", opts).format(new Date(ms)); }
    catch (e) { return formatVN(ms); }
  }
  function accept(serverMs, t0, t1, source) {
    if (!isFinite(serverMs)) return false;
    offsetMs = computeOffset(serverMs, t0, t1);
    synced = true;
    api.source = source;
    resolveReady(api);
    return true;
  }
  function timedFetch(url, options) {
    options = options || {};
    if (typeof AbortController === "function") {
      var ctl = new AbortController();
      options.signal = ctl.signal;
      setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 4000);
    }
    return fetch(url, options);
  }
  function sync() {
    if (syncing || typeof fetch !== "function") return syncing || ready;
    var t0 = Date.now();
    syncing = timedFetch(API + "/api/health", {
      method: "GET", cache: "no-store", credentials: "omit",
      headers: { "Accept": "application/json" }
    }).then(function (r) {
      var t1 = Date.now();
      if (!r.ok) throw new Error("health " + r.status);
      return r.json().then(function (d) {
        if (d && accept(Number(d.server_now_ms), t0, t1, "api-health")) return api;
        throw new Error("no server_now_ms");
      });
    }).catch(function () {
      /* Backend cu: lay header Date cua host phuc vu trang (same-origin
         doc duoc; cross-origin API thi Date bi CORS an). */
      if (typeof location === "undefined" ||
          /github\.io$/i.test(location.hostname || "")) return null;
      var s0 = Date.now();
      return timedFetch(location.pathname || "/", {
        method: "HEAD", cache: "no-store", credentials: "omit"
      }).then(function (r) {
        var s1 = Date.now();
        var dh = r.headers && r.headers.get && r.headers.get("date");
        if (dh) accept(Date.parse(dh), s0, s1, "host-date-header");
        return api;
      }).catch(function () { return null; });
    }).then(function (r) {
      syncing = null;
      if (!synced) resolveReady(api); /* khong treo noi cho ready */
      return r;
    });
    return syncing;
  }
  var api = {
    now: now,
    date: function () { return new Date(now()); },
    parse: parseMs,
    format: format,
    formatVN: formatVN,
    vnDate: vnDate,
    ready: ready,
    sync: sync,
    synced: function () { return synced; },
    offsetMs: function () { return offsetMs; },
    source: null,
    _computeOffset: computeOffset,
    _accept: accept
  };
  if (typeof window !== "undefined") {
    window.AnhDevTime = api;
    sync();
    setInterval(sync, 5 * 60 * 1000);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) sync();
      });
    }
  }
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
