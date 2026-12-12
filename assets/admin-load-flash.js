/* admin-load-flash-v1: one active admin section, skeleton until ready.
   - Active section comes from location.hash (#sec-* / #dashTop), default
     Tổng quan. Nav clicks switch sections in place (no scroll through
     every stacked section, no flash of unwrapped tables).
   - Sections injected later by lazy payloads (sec-wheel, sec-support, ...)
     are picked up via MutationObserver; if the hash targets one that has
     not been injected yet, the skeleton stays until it appears (max ~6s,
     then falls back to Tổng quan instead of a blank page).
   - First activation lazy-renders info: clicks the section's own
     load/refresh button once if present, so data shows reliably instead
     of an empty frame. No endpoint/data logic is changed. */
(function () {
  "use strict";
  if (window.__anhdevAdminLoadFlash) return;
  window.__anhdevAdminLoadFlash = 1;
  var OVERVIEW = "dashTop", active = null, loaded = {}, waitTimer = 0;

  function sections() {
    return document.querySelectorAll(
      '#dashSec>section[id^="sec-"],main.content>section[id^="sec-"]');
  }
  function hashTarget() {
    var h = (location.hash || "").replace(/^#/, "");
    return h === OVERVIEW || /^sec-[a-z-]+$/.test(h) ? h : OVERVIEW;
  }
  function lazyRender(sec) {
    if (!sec || loaded[sec.id]) return;
    loaded[sec.id] = 1;
    var btn = sec.querySelector(
      'button[id$="LoadBtn"],button[id$="RefreshBtn"],button[id$="Load"]');
    if (btn && !btn.disabled) { try { btn.click(); } catch (e) {} }
  }
  function activate(id, push) {
    var sec = id === OVERVIEW ? null : document.getElementById(id);
    if (id !== OVERVIEW && !sec) return false;
    active = id;
    document.body.classList.toggle("alf-overview", id === OVERVIEW);
    sections().forEach(function (s) {
      s.classList.toggle("alf-active", s.id === id);
    });
    document.querySelectorAll(".nav-item[data-nav]").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === id);
    });
    if (push && location.hash !== "#" + id) {
      try { history.pushState(null, "", "#" + id); }
      catch (e) { location.hash = id; }
    }
    lazyRender(sec);
    return true;
  }
  function ready() {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        document.body.classList.add("alf-ready");
      });
    });
  }
  function init() {
    var target = hashTarget();
    if (activate(target, false)) { ready(); return; }
    /* Target section is injected by a lazy payload: keep skeleton, poll. */
    var tries = 0;
    waitTimer = setInterval(function () {
      if (activate(target, false) || ++tries > 24) {
        clearInterval(waitTimer);
        if (active !== target) activate(OVERVIEW, false);
        ready();
      }
    }, 250);
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest &&
      e.target.closest('a.nav-item[href^="#"]');
    if (!a) return;
    var id = (a.getAttribute("href") || "").slice(1);
    if (id !== OVERVIEW && !/^sec-[a-z-]+$/.test(id)) return;
    e.preventDefault();
    if (!activate(id, true)) {
      /* Not injected yet: remember via hash, skeleton + poll in init. */
      try { history.pushState(null, "", "#" + id); } catch (err) {}
      document.body.classList.remove("alf-ready");
      init();
    }
    window.scrollTo(0, 0);
  }, true);
  window.addEventListener("hashchange", function () {
    var t = hashTarget();
    if (t !== active && !activate(t, false)) init();
  });
  /* Injected sections: keep exactly-one-active invariant. */
  if (window.MutationObserver) {
    var mo = new MutationObserver(function () {
      if (!active || active === OVERVIEW) return;
      var sec = document.getElementById(active);
      if (sec && !sec.classList.contains("alf-active")) activate(active, false);
    });
    var start = function () {
      var main = document.querySelector("main.content");
      if (main) mo.observe(main, { childList: true, subtree: false });
    };
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", start);
    else start();
  }
  /* Logout: reset so next login shows skeleton again, not stale section. */
  setInterval(function () {
    if (!document.body.classList.contains("admin-authed") &&
        document.body.classList.contains("alf-ready")) {
      document.body.classList.remove("alf-ready");
      loaded = {};
    }
  }, 1000);
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
setInterval(function(){if(document.body.classList.contains("admin-authed"))document.body.classList.add("alf-ready");},500);
