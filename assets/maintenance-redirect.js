/* maintenance-redirect-backup-v2-banner
   Storefront only. Admin/login/seller/API/assets are never redirected.
   A verified admin session may stay on the storefront to inspect it;
   everyone else goes to the static backup page while maintenance is ON. */
(function () {
  'use strict';
  var API = 'https://api-shoplq.duckdns.org';
  var BACKUP = 'https://bottelegram-devbuinhat.github.io/anhdev-store-backup/?from=maintenance';
  var path = String(location.pathname || '/').toLowerCase();
  var isBackup = /github\.io$/i.test(location.hostname || '');
  var fromMaintenance = /[?&]from=maintenance(?:&|$)/.test(location.search || '');
  function banner(text, href, label) {
    function show() {
      var old = document.getElementById('anhdev-maintenance-banner');
      if (old) old.remove();
      var bar = document.createElement('div');
      bar.id = 'anhdev-maintenance-banner';
      bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#064e3b;color:#fff;padding:12px 16px;text-align:center;font:600 15px/1.45 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25)';
      bar.textContent = text + ' ';
      if (href) {
        var a = document.createElement('a');
        a.href = href; a.textContent = label;
        a.style.cssText = 'color:#fde68a;text-decoration:underline';
        bar.appendChild(a);
      }
      document.body.appendChild(bar);
      document.body.style.paddingTop = (bar.offsetHeight || 48) + 'px';
    }
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }
  if (isBackup) {
    if (fromMaintenance) banner('Web chính đang bảo trì — bạn đang dùng web dự phòng AnhDev Store.', null, null);
    var backTimer = setInterval(function () {
      fetch('https://api-shoplq.duckdns.org/api/maintenance', {cache:'no-store', credentials:'omit'})
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(function(d){
          if (d && d.maintenance === false && fromMaintenance) {
            clearInterval(backTimer);
            banner('Bảo trì đã xong — đang chuyển bạn về web chính…', 'https://shoplq.duckdns.org/', 'Về ngay');
            setTimeout(function(){ location.replace('https://shoplq.duckdns.org/'); }, 5000);
          } else if (d && d.maintenance === true && !document.getElementById('anhdev-maintenance-banner')) {
            banner('Web chính đang bảo trì — bạn đang dùng web dự phòng AnhDev Store.', null, null);
          }
        }).catch(function(){});
    }, 30000);
    return;
  }
  if (path !== '/' && path !== '/index.html' && !/\/anhdev-store-backup\/?$/.test(path)) return;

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
          banner('Web chính đang bảo trì — đang chuyển bạn sang web dự phòng…', BACKUP, 'Chuyển ngay');
          setTimeout(function(){ location.replace(BACKUP); }, 1200);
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
