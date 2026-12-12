/* account-panel-v1: /tai-khoan fallback -> home account drawer. */
(function () {
  "use strict";
  var kinds = ["profile", "password", "activity", "balance", "security", "wheel", "support", "logout"];
  var h = (location.hash || "").replace(/^#\/?/, "").replace(/^account\//, "");
  var kind = kinds.indexOf(h) >= 0 ? h : "profile";
  location.replace(new URL("./#account/" + kind, location.href).href);
})();
