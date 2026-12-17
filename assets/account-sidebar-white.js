/* account-sidebar-white-v1: keep the white sidebar visible wherever the
   account renders (#view-account or the panel root). Styling is in the
   CSS; this only unhides the menu account-features renders with [hidden]
   and marks the selected item for assistive tech. Data/handlers untouched. */
(function () {
  "use strict";
  var busy = false;
  function normalize() {
    if (busy) return;
    busy = true;
    try {
      document.querySelectorAll(
        "#view-account .af-menu, #anhdevAccountPanel .af-menu, .af-wrap .af-menu"
      ).forEach(function (menu) {
        if (menu.hidden) menu.hidden = false;
        if (!menu.classList.contains("asw-menu")) menu.classList.add("asw-menu");
        menu.querySelectorAll("button[data-af]").forEach(function (b) {
          if (b.classList.contains("on")) { if (b.getAttribute("aria-current") !== "page") b.setAttribute("aria-current", "page"); }
          else if (b.hasAttribute("aria-current")) b.removeAttribute("aria-current");
        });
      });
      document.querySelectorAll(
        "#view-account .af-panel, #anhdevAccountPanel .af-panel, .af-wrap .af-panel"
      ).forEach(function (panel) { if (!panel.classList.contains("asw-card")) panel.classList.add("asw-card"); });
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
    childList: true, subtree: true, attributes: true,
    attributeFilter: ["hidden", "class"]
  });
  document.addEventListener("DOMContentLoaded", normalize);
  document.addEventListener("anhdev:account-open", schedule);
  normalize();
})();
