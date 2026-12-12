/* account-panel-v1: supersedes account-hidden-page-v1 navigation.
   The account UI now opens as a drawer on the current page; this shim
   only keeps the old globals harmless for any cached markup. */
(function () {
  "use strict";
  window.__ANHDEV_ACCOUNT_PAGE__ = false;
  window.__ANHDEV_ACCOUNT_KINDS__ = ["profile", "password", "activity", "balance", "security", "wheel", "support", "logout"];
  window.__anhdevAccountUrl = function (kind) {
    return new URL("./#account/" + (kind || "profile"), location.href).href;
  };
})();
