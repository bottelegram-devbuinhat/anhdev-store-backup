/* maintenance-redirect-backup-v1
   Storefront only. Admin/login/seller/API/assets are never redirected.
   A verified admin session may stay on the storefront to inspect it;
   everyone else goes to the static backup page while maintenance is ON. */
(function () {
  'use strict';
  var API = 'https://api-shoplq.duckdns.org';
  var BACKUP = 'https://bottelegram-devbuinhat.github.io/anhdev-store-backup/?from=maintenance';
  var path = String(location.pathname || '/').toLowerCase();
  if (path !== '/' && path !== '/index.html') return;
  if (/github\.io$/i.test(location.hostname || '')) return;

  var redirecting = false;
  var timer = null;

  function timeoutFetch(url, options, ms) {
    options = options || {};
    if (typeof AbortController === 'function') {
      var ctl = new AbortController();
      options.signal = ctl.signal;
      setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 4000);
    }
    return fetch(url, options);
  }

  function storedToken() {
    try {
      var t = sessionStorage.getItem('anhdev_web_token');
      if (t) return t;
      if (localStorage.getItem('anhdev_web_remember') === '1') {
        return localStorage.getItem('anhdev_web_token');
      }
    } catch (e) {}
    return null;
  }

  function claims(token) {
    try {
      var part = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (part.length % 4) part += '=';
      return JSON.parse(atob(part));
    } catch (e) { return {}; }
  }

  function verifiedAdmin() {
    var token = storedToken();
    if (!token) return Promise.resolve(false);
    var c = claims(token);
    var nowMs = window.AnhDevTime ? AnhDevTime.now() : Date.now(); /* server-time-vn-v1 */
    if (c.role !== 'admin' || (c.exp && c.exp * 1000 <= nowMs)) {
      return Promise.resolve(false);
    }
    /* Do not trust the unsigned client-side claim alone: ask the backend. */
    return timeoutFetch(API + '/api/auth/me', {
      method: 'GET', cache: 'no-store', credentials: 'omit',
      headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
    }, 4000).then(function (r) {
      if (!r.ok) return false;
      return r.json();
    }).then(function (d) {
      var u = d && (d.user || d);
      return !!(u && u.role === 'admin');
    }).catch(function () { return false; });
  }

  function check() {
    if (redirecting) return Promise.resolve(false);
    return verifiedAdmin().then(function (isAdmin) {
      if (isAdmin) return false;
      return timeoutFetch(API + '/api/maintenance', {
        method: 'GET', cache: 'no-store', credentials: 'omit',
        headers: { 'Accept': 'application/json' }
      }, 4000).then(function (r) {
        if (!r.ok) return false; /* fail open: never loop on an API error */
        return r.json();
      }).then(function (d) {
        if (d && d.maintenance === true) {
          redirecting = true;
          if (timer) clearInterval(timer);
          location.replace(BACKUP);
          return true;
        }
        return false;
      }).catch(function () { return false; });
    });
  }

  window.__maintenanceRedirectCheck = check;
  check();
  timer = setInterval(check, 30000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) check();
  });
})();
