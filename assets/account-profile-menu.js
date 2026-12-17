/* account-profile-menu-v1: one new left-menu item ("Tổng quan tài khoản")
   holding the loose profile/wallet/referral block app.js renders into
   #accountBody (display name, username, via, wallet balance, orders,
   Nạp tiền/Quản lý gian hàng, referral code/link/commission). Those nodes
   are moved — not copied — into a holder in the right column, so existing
   handlers (accTopup/accLogout/copy/referral list) keep working. The new
   item is first and active by default; picking any existing data-af item
   hides the holder and shows the normal afPanel again. Re-applies after
   renderAccount() rewrites #accountBody. Frontend only. */
(function () {
  "use strict";
  var busy = false;
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/></svg>';

  function setup(box) {
    var wrap = box.querySelector("#afWrap, .af-wrap");
    if (!wrap) return;
    var menu = wrap.querySelector(".af-menu");
    var layout = wrap.querySelector(".af-account-layout");
    var panel = wrap.querySelector(".af-panel");
    if (!menu || !layout || !panel) return;

    var holder = wrap.querySelector(".apm-holder");
    if (!holder) {
      holder = document.createElement("div");
      holder.className = "apm-holder af-panel asw-card";
      holder.id = "apmHolder";
      layout.appendChild(holder);
    }
    // Move every loose node app.js rendered beside #afWrap into the holder.
    Array.prototype.slice.call(box.childNodes).forEach(function (n) {
      if (n !== wrap) holder.appendChild(n);
    });

    var btn = menu.querySelector('button[data-apm="overview"]');
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-apm", "overview");
      var ic = document.createElement("span");
      ic.className = "af-icon";
      ic.innerHTML = ICON;
      var tx = document.createElement("span");
      tx.textContent = "Tổng quan tài khoản";
      btn.appendChild(ic);
      btn.appendChild(tx);
      menu.insertBefore(btn, menu.firstChild);
      btn.addEventListener("click", function () { activate(wrap, true); });
      wrap.addEventListener("click", function (ev) {
        if (ev.target.closest && ev.target.closest("button[data-af]")) {
          activate(wrap, false);
        }
      }, true);
      activate(wrap, true);
    }
  }

  function activate(wrap, overview) {
    var holder = wrap.querySelector(".apm-holder");
    var panel = wrap.querySelector(".af-panel:not(.apm-holder)");
    var btn = wrap.querySelector('button[data-apm="overview"]');
    if (!holder || !panel || !btn) return;
    holder.hidden = !overview;
    panel.hidden = overview;
    btn.classList.toggle("on", overview);
    if (overview) {
      btn.setAttribute("aria-current", "page");
      wrap.querySelectorAll("button[data-af].on").forEach(function (b) {
        b.classList.remove("on");
        b.removeAttribute("aria-current");
      });
    } else {
      btn.removeAttribute("aria-current");
    }
  }

  function normalize() {
    if (busy) return;
    busy = true;
    try {
      document.querySelectorAll("#view-account #accountBody").forEach(setup);
    } finally {
      busy = false;
    }
  }
  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () { scheduled = false; normalize(); }, 0);
  }
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true, subtree: true
  });
  document.addEventListener("DOMContentLoaded", normalize);
  document.addEventListener("anhdev:account-open", schedule);
  normalize();
})();
