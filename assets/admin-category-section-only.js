/* admin-category-section-only-v1
   Root cause: category-admin.js mounts #categoryManager as a bare
   sibling after #sec-features (not inside any #sec-* section) and
   unhides it whenever the dashboard is visible, so the product
   category panel showed on top of every admin section (Doanh thu,
   Log check, ...). The earlier static-position fix could not help:
   the panel was never scoped to a section at all.
   Fix: give it its own section #sec-category plus a nav item
   "Danh mục sản phẩm", move the panel inside that section whenever
   category-admin.js (re)mounts it outside, and let the existing
   one-active-section rules (admin-load-flash) show it only there.
   Admin only (loaded from admin.html); seller.html untouched. */
(function () {
  "use strict";
  if (window.__anhdevAdminCategorySectionOnly) return;
  window.__anhdevAdminCategorySectionOnly = 1;
  var SEC_ID = "sec-category";

  function ensureNav() {
    if (document.querySelector('.nav-item[data-nav="' + SEC_ID + '"]')) return;
    var anchor = document.querySelector('.nav-item[data-nav="sec-voucher"]') ||
      document.querySelector('.nav-item[data-nav="sec-features"]');
    if (!anchor || !anchor.parentNode) return;
    var a = document.createElement("a");
    a.className = "nav-item";
    a.href = "#" + SEC_ID;
    a.setAttribute("data-nav", SEC_ID);
    a.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M4 7V5a1 1 0 0 1 1-1h5l9 9-7 7-9-9Z"/>' +
      '<circle cx="8.5" cy="8.5" r="1.6"/></svg>' +
      "<span>Danh mục sản phẩm</span>";
    anchor.parentNode.insertBefore(a, anchor);
  }

  function ensureSection() {
    var sec = document.getElementById(SEC_ID);
    if (sec) return sec;
    var dash = document.getElementById("dashSec");
    if (!dash) return null;
    sec = document.createElement("section");
    sec.id = SEC_ID;
    sec.className = "card section-gap";
    var features = dash.querySelector("#sec-features");
    if (features && features.parentNode === dash) {
      dash.insertBefore(sec, features.nextSibling);
    } else {
      dash.appendChild(sec);
    }
    return sec;
  }

  function syncActive() {
    var sec = document.getElementById(SEC_ID);
    if (!sec) return;
    var onCategory = (location.hash || "") === "#" + SEC_ID;
    if (onCategory) {
      /* Section may have been created after admin-load-flash init:
         enforce the exactly-one-active invariant ourselves. */
      document.querySelectorAll(
        '#dashSec>section[id^="sec-"],main.content>section[id^="sec-"]'
      ).forEach(function (s) {
        s.classList.toggle("alf-active", s.id === SEC_ID);
      });
      document.querySelectorAll(".nav-item[data-nav]").forEach(function (a) {
        a.classList.toggle("active",
          a.getAttribute("data-nav") === SEC_ID);
      });
      document.body.classList.remove("alf-overview");
    } else if (sec.classList.contains("alf-active")) {
      sec.classList.remove("alf-active");
    }
  }

  function place() {
    ensureNav();
    var sec = ensureSection();
    if (!sec) return;
    var box = document.getElementById("categoryManager");
    if (box && box.parentNode !== sec) sec.appendChild(box);
    syncActive();
  }

  function start() {
    place();
    if (window.MutationObserver && document.body) {
      /* category-admin.js is lazy-loaded after login and its
         mountPanel() re-inserts the panel after #sec-features on
         auth syncs; pull it back into its own section each time.
         Moving it in does not retrigger place() into a loop:
         once inside, parentNode === sec and nothing is written. */
      var mo = new MutationObserver(function () { place(); });
      mo.observe(document.body, { childList: true, subtree: true });
    }
    window.addEventListener("hashchange", function () {
      place();
      setTimeout(place, 60);
    });
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest &&
        e.target.closest("a.nav-item[href^=\"#\"]");
      if (a) setTimeout(place, 60);
    }, true);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start);
  else start();
})();
