/* account-values-blank-v1.
   Fixes two live bugs seen 2026-12-13:
   1) Signed-in "Tổng quan tài khoản" labels render but every value is
      blank. renderAccount() can run before /api/auth/me restores the
      session (or with a placeholder user), and the profile-menu layer
      then moves that stale empty block into .apm-holder where nothing
      re-renders it. This layer refills blank values from the real APIs
      (/api/auth/me, /api/account-features/profile, /api/referral/me,
      /api/shop/orders) whenever the account view shows blank rows.
   2) Guest opening #account (or #profile etc.) stayed on the home
      view: account-view-switch only recognises section kinds, not
      "account" itself. This layer activates the account view for
      account hashes so guests see the login prompt in place.
   Frontend only; no backend restart. */
(function () {
  "use strict";
  var API = (window.ANHDEV_BACKEND_URL || "https://api-shoplq.duckdns.org").replace(/\/$/, "");
  var HASHES = ["account", "profile", "password", "activity", "balance",
    "security", "wheel", "support", "account/profile", "account/password",
    "account/activity", "account/balance", "account/security",
    "account/wheel", "account/support"];
  var fetching = false, lastFetch = 0, cache = null;

  function token() {
    try {
      return sessionStorage.getItem("anhdev_web_token") ||
        localStorage.getItem("anhdev_web_token") || "";
    } catch (e) { return ""; }
  }
  function money(n) { return Number(n || 0).toLocaleString("vi-VN") + "đ"; }
  function api(path) {
    var h = { "Content-Type": "application/json" };
    if (token()) h.Authorization = "Bearer " + token();
    return fetch(API + path, { headers: h, credentials: "include" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function hashName() {
    return (location.hash || "").replace(/^#\/?/, "").toLowerCase();
  }
  function isAccountHash() { return HASHES.indexOf(hashName()) >= 0; }

  /* --- guest / direct-hash: show the account view in place --- */
  function activateAccountView() {
    var v = document.getElementById("view-account");
    if (!v) return false;
    document.querySelectorAll(".view").forEach(function (x) {
      x.classList.toggle("active", x === v);
    });
    document.querySelectorAll(".bottom-nav [data-nav], #sidebar [data-nav]")
      .forEach(function (b) {
        b.classList.toggle("active", b.dataset.nav === "account");
      });
    if (document.body) document.body.classList.add("avs-open");
    return true;
  }
  function onHash() { if (isAccountHash()) activateAccountView(); }

  /* --- refill blank overview values --- */
  function rows() {
    return Array.prototype.slice.call(
      document.querySelectorAll("#view-account .apm-holder .sum-row, " +
        "#view-account #accountBody .sum-row"));
  }
  function blankRows() {
    return rows().filter(function (r) {
      var b = r.querySelector("b, code");
      return b && !b.textContent.trim();
    });
  }
  function setRow(label, value) {
    if (value == null || value === "") return;
    rows().forEach(function (r) {
      var span = r.querySelector("span");
      if (!span || span.textContent.trim() !== label) return;
      var b = r.querySelector("b, code");
      if (b && !b.textContent.trim()) b.textContent = value;
    });
  }
  function apply(d) {
    if (!d) return;
    var u = d.user || {};
    setRow("Tên hiển thị", u.name || u.username);
    setRow("Tên đăng nhập", u.username);
    setRow("Đăng nhập qua", u.via || (u.telegram_id ? "Telegram" : "Tài khoản web"));
    if (typeof u.balance === "number") setRow("Số dư ví", money(u.balance));
    if (typeof d.orders === "number") setRow("Tổng đơn đã mua", d.orders + " đơn");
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
    if (r.commission_percent != null)
      setRow("Hoa hồng", r.commission_percent + "%");
  }
  function refill() {
    if (!blankRows().length) return;
    if (cache) { apply(cache); if (!blankRows().length) return; }
    if (!token() || fetching) return;
    if (Date.now() - lastFetch < 5000) return;
    fetching = true; lastFetch = Date.now();
    Promise.all([
      api("/api/auth/me"),
      api("/api/account-features/profile"),
      api("/api/referral/me"),
      api("/api/shop/orders")
    ]).then(function (res) {
      var me = (res[0] && res[0].user) || {};
      var prof = (res[1] && res[1].user) || {};
      var orders = res[3] && (res[3].orders || res[3].items);
      cache = {
        user: {
          name: me.name || prof.name || me.username || prof.username,
          username: me.username || prof.username,
          via: me.via,
          telegram_id: me.telegram_id || prof.telegram_id,
          balance: typeof me.balance === "number" ? me.balance : prof.balance
        },
        referral: res[2] || {},
        orders: Array.isArray(orders) ? orders.length : null
      };
      apply(cache);
    }).catch(function () {}).then(function () { fetching = false; });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      onHash();
      refill();
    }, 0);
  }
  window.addEventListener("hashchange", schedule);
  window.addEventListener("popstate", schedule);
  document.addEventListener("DOMContentLoaded", schedule);
  document.addEventListener("anhdev:account-open", schedule);
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (t && t.nodeType === 1 &&
          (t.id === "view-account" || t.id === "accountBody" ||
           (t.closest && t.closest("#view-account")))) { schedule(); return; }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
})();
