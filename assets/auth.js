/* Module 1: single token-storage policy for store + login.
   Remembered non-admin: localStorage (3 days, JWT expiry still enforced).
   Admin / not remembered: sessionStorage only. Network errors never clear. */
(function (root) {
  "use strict";
  var T = "anhdev_web_token", R = "anhdev_web_remember";
  function store(name) { try { return root[name]; } catch (e) { return null; } }
  function saveToken(token, remember, role) {
    var local = store("localStorage"), session = store("sessionStorage");
    try {
      if (!token) { if (local) local.removeItem(T); if (session) session.removeItem(T); return; }
      if (remember && role !== "admin") {
        if (local) { local.setItem(T, token); local.setItem(R, "1"); }
        if (session) session.removeItem(T);
      } else {
        if (local) { local.removeItem(T); local.setItem(R, "0"); }
        if (session) session.setItem(T, token);
      }
    } catch (e) {}
  }
  function loadToken() {
    var local = store("localStorage"), session = store("sessionStorage"), t = null;
    try { t = session && session.getItem(T); } catch (e) {}
    if (t) return t;
    try { if (local && local.getItem(R) === "1") t = local.getItem(T); } catch (e) {}
    return t || null;
  }
  function clearToken() { saveToken(null, false, "user"); }
  function shouldClearToken(status) { return status === 401 || status === 403; }
  function authState(hasToken, restoring, hasUser) {
    if (hasUser) return "authenticated";
    if (restoring && hasToken) return "restoring";
    return "guest";
  }
  var api = { saveToken: saveToken, loadToken: loadToken, clearToken: clearToken,
              shouldClearToken: shouldClearToken, authState: authState,
              TOKEN_KEY: T, REMEMBER_KEY: R };
  root.AnhDevAuth = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
