/* account-nav-values-recheck-v1 (2026-12-13, Anh screenshot recheck).
   Two live bugs persisted after account-flicker + account-values-blank:
   1) Bottom nav cannot leave Tai khoan. app.js showView() never changes
      location.hash, so after entering account via #account/#profile the
      hash stays an account hash forever. Clicking Trang chu/Kho/Nap/Don:
      view-switch leave() + showView(home) run, then ANY mutation inside
      #view-account makes account-values-blank onHash() (and view-switch
      hashKind()) re-activate the account view + account bottom-nav item.
      Fix: on a non-account [data-nav] click (capture, before app.js),
      replaceState the stale account hash away, then re-assert the target
      view a few times unless the user clicks account meanwhile.
   2) Tong quan: Ten hien thi filled but So du vi / Tong don blank.
      v1 only accepted typeof balance==="number" and orders as an array,
      so string/nested balance or {total:...} orders never filled.
      Fix: coerce numeric strings, read nested wallet shapes, read order
      count from array/total/count/pagination shapes, fall back to the
      header wallet text, and never cache an unresolved refill.
   Frontend only; no backend restart. Loaded last in index.html. */
(function () {
  "use strict";
  var API = (window.ANHDEV_BACKEND_URL || "https://api-shoplq.duckdns.org").replace(/\/$/, "");
  var ACCOUNT_HASHES = ["account", "profile", "password", "activity",
    "balance", "security", "wheel", "support", "account/profile",
    "account/password", "account/activity", "account/balance",
    "account/security", "account/wheel", "account/support"];
  var navSeq = 0, fetching = false, lastFetch = 0, cache = null, cacheAt = 0;

  function hashName() {
    return (location.hash || "").replace(/^#\/?/, "").toLowerCase();
  }
  function isAccountHash() { return ACCOUNT_HASHES.indexOf(hashName()) >= 0; }
  function token() {
    try {
      return sessionStorage.getItem("anhdev_web_token") ||
        localStorage.getItem("anhdev_web_token") || "";
    } catch (e) { return ""; }
  }
  function money(n) { return Number(n || 0).toLocaleString("vi-VN") + "đ"; }

  /* ---------- pure parsers (exported for tests) ---------- */
  function parseNum(v) {
    if (typeof v === "number") return isFinite(v) ? v : null;
    if (typeof v === "string") {
      var s = v.replace(/[^\d.,-]/g, "");
      if (!s || s === "-" || s === "." || s === ",") return null;
      if (/^-?\d{1,3}([.]\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
      else s = s.replace(",", ".");
      var n = Number(s);
      return isFinite(n) ? n : null;
    }
    return null;
  }
  function pickBalance() {
    for (var i = 0; i < arguments.length; i++) {
      var d = arguments[i];
      if (!d || typeof d !== "object") continue;
      var u = d.user || {};
      var cands = [u.balance, d.balance, u.wallet_balance, d.wallet_balance,
        u.wallet && u.wallet.balance, d.wallet && d.wallet.balance,
        u.balance_vnd, d.balance_vnd];
      for (var j = 0; j < cands.length; j++) {
        var n = parseNum(cands[j]);
        if (n != null) return n;
      }
    }
    return null;
  }
  function orderCount(res) {
    if (!res || typeof res !== "object") return null;
    var lists = [res.orders, res.items, res.data, res.results];
    for (var i = 0; i < lists.length; i++) {
      if (Array.isArray(lists[i])) {
        var t = parseNum(res.total != null ? res.total :
          (res.count != null ? res.count : res.total_orders));
        return t != null && t > lists[i].length ? t : lists[i].length;
      }
    }
    var nums = [res.total, res.count, res.total_orders, res.orders_count,
      res.pagination && res.pagination.total,
      res.data && !Array.isArray(res.data) && res.data.total];
    for (var k = 0; k < nums.length; k++) {
      var n = parseNum(nums[k]);
      if (n != null) return n;
    }
    return null;
  }
  window.__anvr = { parseNum: parseNum, pickBalance: pickBalance,
    orderCount: orderCount, isAccountHash: isAccountHash };

  /* ---------- 1) bottom nav must leave the account view ---------- */
  function assertView(name, btn, seq) {
    if (seq !== navSeq) return;
    var target = document.getElementById("view-" + name);
    if (!target) return;
    var account = document.getElementById("view-account");
    if (account && account !== target && account.classList.contains("active")) {
      document.querySelectorAll(".view").forEach(function (x) {
        x.classList.toggle("active", x === target);
      });
      var root = document.getElementById("anhdevAccountPanel");
      if (root) root.hidden = true;
    }
    if (document.body) {
      document.body.classList.remove("avs-open");
      document.body.classList.remove("aap-open");
    }
    document.querySelectorAll(".bottom-nav button[data-nav]").forEach(function (b) {
      b.classList.toggle("active", btn ? b === btn : b.dataset.nav === name);
    });
  }
  window.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var nav = t.closest("[data-nav]");
    if (!nav) return;
    var name = nav.dataset.nav;
    var seq = ++navSeq;
    if (name === "account") { scheduleRefill(); return; }
    /* Kill the stale account hash BEFORE app.js/observers react, so the
       older layers have nothing to re-activate from. replaceState does
       not fire hashchange. */
    if (isAccountHash()) {
      try {
        history.replaceState(null, "",
          location.pathname + location.search + "#" + name);
      } catch (e) { /* file:// etc: assertView below still applies */ }
    }
    [0, 80, 250].forEach(function (ms) {
      setTimeout(function () { assertView(name, nav, seq); }, ms);
    });
  }, true);

  /* ---------- 2) refill blank overview values, robustly ---------- */
  function rows() {
    return Array.prototype.slice.call(
      document.querySelectorAll("#view-account .sum-row"));
  }
  function isBlank(b) {
    if (!b) return false;
    var s = b.textContent.replace(/[\s ]/g, "");
    return !s || s === "đ" || s === "-" || s === "—";
  }
  function blankRows() {
    return rows().filter(function (r) { return isBlank(r.querySelector("b, code")); });
  }
  function setRow(label, value) {
    if (value == null || value === "") return;
    rows().forEach(function (r) {
      var span = r.querySelector("span");
      if (!span || span.textContent.trim() !== label) return;
      var b = r.querySelector("b, code");
      if (b && isBlank(b)) b.textContent = value;
    });
  }
  function headerBalance() {
    var el = document.querySelector("[data-balance]");
    var n = el ? parseNum(el.textContent) : null;
    if (n != null) return n;
    var head = document.querySelector("header, .topbar, .header");
    var m = head && head.textContent.match(/Ví:\s*([\d.,]+)\s*đ/);
    return m ? parseNum(m[1]) : null;
  }
  function api(path) {
    var h = { "Content-Type": "application/json" };
    if (token()) h.Authorization = "Bearer " + token();
    return fetch(API + path, { headers: h, credentials: "include" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function apply(d) {
    if (!d) return;
    var u = d.user || {};
    setRow("Tên hiển thị", u.name || u.username);
    setRow("Tên đăng nhập", u.username);
    setRow("Đăng nhập qua", u.via || (u.telegram_id ? "Telegram" : "Tài khoản web"));
    var bal = d.balance != null ? d.balance : headerBalance();
    if (bal != null) setRow("Số dư ví", money(bal));
    if (d.orders != null) setRow("Tổng đơn đã mua", d.orders + " đơn");
    var r = d.referral || {}, st = r.stats || {};
    var code = r.referral_code || r.code;
    setRow("Mã giới thiệu của bạn", code);
    setRow("Link giới thiệu", code ?
      "https://shoplq.duckdns.org/?ref=" + encodeURIComponent(code) : r.link);
    if (st.referred_count != null || r.total_referred != null)
      setRow("Đã giới thiệu",
        Number(st.referred_count != null ? st.referred_count : r.total_referred)
          .toLocaleString("vi-VN") + " người");
    if (st.total_commission != null || r.total_commission != null)
      setRow("Tổng hoa hồng",
        money(st.total_commission != null ? st.total_commission : r.total_commission));
    if (r.commission_percent != null) setRow("Hoa hồng", r.commission_percent + "%");
  }
  function refill() {
    if (!blankRows().length) return;
    /* Balance can always be shown from the header wallet, even offline. */
    var hb = headerBalance();
    if (hb != null) setRow("Số dư ví", money(hb));
    if (!blankRows().length) return;
    if (cache && Date.now() - cacheAt < 30000) {
      apply(cache);
      if (!blankRows().length) return;
    }
    if (!token() || fetching || Date.now() - lastFetch < 5000) return;
    fetching = true; lastFetch = Date.now();
    Promise.all([
      api("/api/auth/me"),
      api("/api/account-features/profile"),
      api("/api/referral/me"),
      api("/api/shop/orders")
    ]).then(function (res) {
      var me = (res[0] && res[0].user) || {};
      var prof = (res[1] && res[1].user) || {};
      var d = {
        user: {
          name: me.name || prof.name || me.username || prof.username,
          username: me.username || prof.username,
          via: me.via,
          telegram_id: me.telegram_id || prof.telegram_id
        },
        balance: pickBalance(res[0], res[1]),
        referral: res[2] || {},
        orders: orderCount(res[3])
      };
      apply(d);
      /* Only cache a refill that actually resolved; a bad-shape response
         must not block the next attempt forever. */
      if (d.balance != null || d.orders != null) { cache = d; cacheAt = Date.now(); }
      else cache = null;
    }).catch(function () {}).then(function () { fetching = false; });
  }
  var scheduled = false;
  function scheduleRefill() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () { scheduled = false; refill(); }, 0);
  }
  window.addEventListener("hashchange", function () {
    if (isAccountHash()) { navSeq++; scheduleRefill(); }
  });
  document.addEventListener("anhdev:account-open", scheduleRefill);
  document.addEventListener("DOMContentLoaded", scheduleRefill);
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (t && t.nodeType === 1 && t.closest && t.closest("#view-account")) {
        scheduleRefill(); return;
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(function () {
    var v = document.getElementById("view-account");
    if (v && v.classList.contains("active")) refill();
  }, 1000);
  scheduleRefill();
})();
