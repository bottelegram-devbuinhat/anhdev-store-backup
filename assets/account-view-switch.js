/* account-view-switch-v2 + account-flicker-v1.
   Root cause of the jitter: v1 kept wanted=true forever and normalized on
   EVERY document mutation, so leaving Tài khoản (or any chat/notification
   mutation) re-activated the account view and fought the bottom nav.
   v2: wanted is cleared on any non-account navigation, the observer only
   reacts to account-relevant mutations, and normalize() writes only when
   state actually differs. account-panel.js still owns data/handlers. */
(function () {
  "use strict";
  var KINDS = ["profile", "password", "activity", "balance", "security", "wheel", "support", "logout"];
  var busy = false, scheduled = false, wanted = false;

  function view() { return document.getElementById("view-account"); }
  function root() { return document.getElementById("anhdevAccountPanel"); }
  function hashKind() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    if (h.indexOf("account/") === 0) h = h.slice(8);
    return KINDS.indexOf(h) >= 0 ? h : null;
  }
  function frame() {
    var v = view();
    if (!v) return;
    v.querySelectorAll(".aap-body table, #accountBody table").forEach(function (t) {
      if (!t.parentNode || t.parentNode.classList.contains("avs-scroll")) return;
      var w = document.createElement("div");
      w.className = "avs-scroll";
      t.parentNode.insertBefore(w, t);
      w.appendChild(t);
    });
    v.querySelectorAll(".aap-body ul,.aap-body ol,.aap-body .af-list,.aap-body .af-items,.aap-body .aw-meta")
      .forEach(function (n) {
        if (!n.classList.contains("avs-scroll-list") && n.scrollHeight > 540) {
          n.classList.add("avs-scroll-list");
        }
      });
  }
  function activate() {
    var v = view();
    if (!v) return;
    document.querySelectorAll(".view").forEach(function (x) {
      var on = x === v;
      if (x.classList.contains("active") !== on) x.classList.toggle("active", on);
    });
    document.querySelectorAll(".bottom-nav [data-nav], #sidebar [data-nav]").forEach(function (b) {
      var on = b.dataset.nav === "account";
      if (b.classList.contains("active") !== on) b.classList.toggle("active", on);
    });
    if (document.body.classList.contains("aap-open")) document.body.classList.remove("aap-open");
    if (!document.body.classList.contains("avs-open")) document.body.classList.add("avs-open");
  }
  function normalize(force) {
    if (busy) return;
    var v = view(), r = root();
    if (!v) return;
    busy = true;
    try {
      var open = !!(force || wanted || hashKind());
      if (r) {
        r.querySelectorAll(".aap-backdrop,.aap-head,.aap-close").forEach(function (n) { n.remove(); });
        var drawer = r.querySelector(".aap-drawer");
        if (drawer) {
          if (drawer.getAttribute("role") !== "region") drawer.setAttribute("role", "region");
          if (drawer.getAttribute("aria-modal") !== "false") drawer.setAttribute("aria-modal", "false");
          if (drawer.hasAttribute("aria-labelledby")) drawer.removeAttribute("aria-labelledby");
        }
        var host = v.querySelector(".panel") || v;
        if (r.parentNode !== host) host.appendChild(r);
        if (open && r.hidden) r.hidden = false;
      }
      if (open) {
        activate();
        frame();
      }
    } finally {
      busy = false;
    }
  }
  function schedule(force) {
    if (force) wanted = true;
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      normalize(force);
    }, 0);
  }
  function leave() {
    wanted = false;
    if (document.body.classList.contains("avs-open")) document.body.classList.remove("avs-open");
    if (document.body.classList.contains("aap-open")) document.body.classList.remove("aap-open");
    var v = view();
    if (v && v.classList.contains("active")) v.classList.remove("active");
    var r = root();
    if (r && !r.hidden) r.hidden = true;
  }

  window.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var nav = t.closest("[data-nav]");
    if (nav) {
      if (nav.dataset.nav === "account") schedule(true);
      else leave();
      return;
    }
    if (t.closest("#afHeaderMenu [data-af], #userChip, a[href*='tai-khoan']")) {
      schedule(true);
    }
  }, true);

  function onHash() {
    if (hashKind()) schedule(true);
    else leave();
  }
  window.addEventListener("hashchange", onHash);
  window.addEventListener("popstate", onHash);
  document.addEventListener("anhdev:account-open", function () { schedule(true); });

  /* Only account-relevant mutations may schedule work. Chat, notification,
     music and stock mutations elsewhere must never touch this view. */
  function relevant(muts) {
    var v = view(), r = root();
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i], t = m.target;
      if (t === document.body || t === v || t === r) return true;
      if (v && t && v.contains(t)) return true;
      var nodes = m.addedNodes || [];
      for (var j = 0; j < nodes.length; j++) {
        var n = nodes[j];
        if (n.nodeType === 1 && (n.id === "anhdevAccountPanel" || n.id === "afWrap" ||
            (n.querySelector && n.querySelector("#anhdevAccountPanel,#afWrap")))) return true;
      }
    }
    return false;
  }
  new MutationObserver(function (muts) {
    if (!busy && (wanted || hashKind()) && relevant(muts)) schedule(false);
  }).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ["hidden", "class"]
  });

  function wrap() {
    if (window.__avsWrapped || !window.__anhdevOpenAccountPanel) return;
    window.__avsWrapped = true;
    var open = window.__anhdevOpenAccountPanel;
    window.__anhdevOpenAccountPanel = function (kind, opts) {
      wanted = true;
      open(kind, opts);
      normalize(true);
      window.scrollTo(0, 0);
    };
  }
  wrap();
  if (hashKind()) schedule(true);
  document.addEventListener("DOMContentLoaded", function () {
    wrap();
    if (hashKind()) schedule(true);
  });
})();
