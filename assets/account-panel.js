/* account-panel-v1: account drawer on the current page (no /tai-khoan nav). */
(function () {
  "use strict";
  var KINDS = ["profile", "password", "activity", "balance", "security", "wheel", "support", "logout"];
  var LABELS = {profile:"Trang cá nhân",password:"Thay đổi mật khẩu",activity:"Nhật ký hoạt động",balance:"Biến động số dư",security:"Bảo mật",wheel:"Vòng quay may mắn",support:"Hỗ trợ sự cố",logout:"Đăng xuất"};
  var root = null, drawer = null, bodyBox = null, titleEl = null, lastFocus = null, current = "profile", observer = null, relocateTimer = 0;

  function token() {
    try { return sessionStorage.getItem("anhdev_web_token") || localStorage.getItem("anhdev_web_token") || ""; }
    catch (e) { return ""; }
  }
  function valid(kind) { return KINDS.indexOf(kind) >= 0 ? kind : "profile"; }
  function hashKind() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    if (h.indexOf("account/") === 0) return valid(h.slice(8));
    return KINDS.indexOf(h) >= 0 ? h : null;
  }
  function setHash(kind, push) {
    try {
      var url = location.pathname + location.search + "#account/" + kind;
      if (push) history.pushState({anhdevAccount: kind}, "", url);
      else history.replaceState({anhdevAccount: kind}, "", url);
    } catch (e) {}
  }
  function clearHash() {
    if (!hashKind()) return;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  }

  function ensure() {
    if (root) return root;
    root = document.createElement("div");
    root.id = "anhdevAccountPanel";
    root.className = "aap-root";
    root.hidden = true;
    root.innerHTML =
      '<div class="aap-backdrop" data-aap-close></div>' +
      '<section class="aap-drawer" role="dialog" aria-modal="true" aria-labelledby="aapTitle">' +
        '<header class="aap-head"><div><p class="aap-kicker">ANHDEV STORE</p>' +
        '<h2 id="aapTitle">Tài khoản</h2></div>' +
        '<button type="button" class="aap-close" data-aap-close aria-label="Đóng tài khoản">×</button></header>' +
        '<div class="aap-body" id="aapBody"></div>' +
      '</section>';
    document.body.appendChild(root);
    drawer = root.querySelector(".aap-drawer");
    bodyBox = root.querySelector("#aapBody");
    titleEl = root.querySelector("#aapTitle");
    root.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-aap-close]")) close();
    });
    document.addEventListener("keydown", function (ev) {
      if (!root || root.hidden) return;
      if (ev.key === "Escape") { ev.preventDefault(); close(); return; }
      if (ev.key !== "Tab") return;
      var f = Array.prototype.filter.call(
        drawer.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])'),
        function (el) { return el.offsetParent !== null || el === document.activeElement; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    });
    return root;
  }

  /* Move the existing account DOM (summary + afWrap utilities) into the
     drawer. account-features/app.js keep owning all handlers and APIs;
     their MutationObserver remounts afWrap here after re-renders. */
  function relocate() {
    ensure();
    var box = document.getElementById("accountBody");
    if (!box) {
      box = document.createElement("div");
      box.id = "accountBody";
      bodyBox.appendChild(box);
      return box;
    }
    if (box.parentNode !== bodyBox) bodyBox.appendChild(box);
    return box;
  }
  function watch() {
    if (observer || !window.MutationObserver) return;
    observer = new MutationObserver(function () {
      if (!root || root.hidden) return;
      clearTimeout(relocateTimer);
      relocateTimer = setTimeout(function () { relocate(); }, 120);
    });
    observer.observe(document.body, {childList: true, subtree: true});
  }

  function activate(kind, tries) {
    var target = document.querySelector('#afWrap [data-af="' + kind + '"]');
    if (target) { target.click(); return; }
    if ((tries || 0) < 30) setTimeout(function () { activate(kind, (tries || 0) + 1); }, 100);
    else if (!token()) {
      bodyBox.innerHTML = '<div class="aap-guest"><p>Đăng nhập để xem tài khoản.</p>' +
        '<a class="aap-login" href="login.html">Đăng nhập</a></div>';
    }
  }

  function open(kind, opts) {
    kind = valid(kind);
    opts = opts || {};
    ensure(); relocate(); watch();
    if (root.hidden) lastFocus = document.activeElement;
    current = kind;
    titleEl.textContent = LABELS[kind] || "Tài khoản";
    root.hidden = false;
    document.body.classList.add("aap-open");
    if (!opts.fromHash) setHash(kind, !!opts.push);
    var menu = document.getElementById("afHeaderMenu");
    if (menu) menu.hidden = true;
    activate(kind, 0);
    var closeBtn = root.querySelector(".aap-close");
    if (closeBtn) closeBtn.focus();
  }
  function close(opts) {
    if (!root || root.hidden) return;
    root.hidden = true;
    document.body.classList.remove("aap-open");
    if (!opts || !opts.keepHash) clearHash();
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  window.__anhdevOpenAccountPanel = open;
  window.__anhdevCloseAccountPanel = close;

  document.addEventListener("anhdev:account-open", function (ev) {
    open(ev.detail && ev.detail.kind, {push: true});
  });

  /* Bottom-nav / sidebar "Tài khoản": panel in place when signed in;
     guests keep the existing account view / login prompt. */
  document.addEventListener("click", function (ev) {
    var nav = ev.target.closest && ev.target.closest('[data-nav="account"]');
    if (nav && token()) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      open("profile", {push: true});
      return;
    }
    var link = ev.target.closest && ev.target.closest('a[href*="tai-khoan"]');
    if (link && token()) {
      ev.preventDefault(); ev.stopImmediatePropagation();
      var m = (link.getAttribute("href") || "").match(/#\/?(?:account\/)?([a-z]+)/);
      open(m ? m[1] : "profile", {push: true});
      return;
    }
    /* Keep drawer title/hash in sync when switching inside the panel. */
    var item = ev.target.closest && ev.target.closest("#afWrap [data-af]");
    if (item && root && !root.hidden && KINDS.indexOf(item.dataset.af) >= 0) {
      current = item.dataset.af;
      titleEl.textContent = LABELS[current] || "Tài khoản";
      if (current !== "logout") setHash(current, false);
    }
  }, true);

  function syncFromHash() {
    var kind = hashKind();
    if (kind && token()) open(kind, {fromHash: true});
    else if (!kind) close({keepHash: true});
  }
  window.addEventListener("hashchange", syncFromHash);
  window.addEventListener("popstate", syncFromHash);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncFromHash);
  else syncFromHash();
})();
