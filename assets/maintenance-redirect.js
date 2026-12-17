/* maintenance-banner-big-v3
   Main domain: maintenance ON -> show banner, countdown, go to backup.
   Backup (github.io): show banner; maintenance OFF -> banner links/counts
   down back to main. Admin/login/seller/API/assets are never redirected.
   A verified admin session may stay on the main storefront to inspect it. */
(function () {
  'use strict';
  var API = 'https://api-shoplq.duckdns.org';
  var MAIN = 'https://shoplq.duckdns.org/';
  var BACKUP = 'https://bottelegram-devbuinhat.github.io/anhdev-store-backup/?from=maintenance';
  var path = String(location.pathname || '/').toLowerCase();
  var onBackup = /github\.io$/i.test(location.hostname || '');
  if (!onBackup && path !== '/' && path !== '/index.html') return;
  if (onBackup && path.indexOf('/anhdev-store-backup') !== 0) return;

  var redirecting = false;
  var timer = null;
  var banner = null;
  var countTimer = null;
  var lastState = null;

  function timeoutFetch(url, options, ms) {
    options = options || {};
    if (typeof AbortController === 'function') {
      var ctl = new AbortController();
      options.signal = ctl.signal;
      setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 4000);
    }
    return fetch(url, options);
  }

  function showBanner(title, text, linkText, href, seconds, onDone) {
    hideBanner();
    banner = document.createElement('div');
    banner.id = 'anhdev-maintenance-redirect-banner';
    banner.setAttribute('role', 'alert');
    /* Big full-width sticky banner, same prominent shape as the old
       .maintenance-banner (icon + bold title + message), emerald/gold. */
    banner.style.cssText = 'position:sticky;top:0;left:0;right:0;width:100%;' +
      'z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
      'gap:12px;flex-wrap:wrap;box-sizing:border-box;text-align:center;' +
      'background:linear-gradient(90deg,#064e3b,#047857 55%,#065f46);color:#fef3c7;' +
      'font:600 18px/1.5 system-ui,sans-serif;padding:20px 16px;' +
      'border-bottom:3px solid #d4af37;box-shadow:0 6px 24px rgba(0,0,0,.4)';
    banner.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" ' +
      'style="width:28px;height:28px;flex:none;fill:none;stroke:#f5d67b;' +
      'stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round">' +
      '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18v3h3l5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7Z"/></svg>';
    var strong = document.createElement('strong');
    strong.textContent = title;
    strong.style.cssText = 'font-size:21px;font-weight:800;letter-spacing:.01em;color:#fff';
    banner.appendChild(strong);
    var span = document.createElement('span');
    span.textContent = text;
    banner.appendChild(span);
    if (href) {
      var a = document.createElement('a');
      a.href = href;
      a.textContent = linkText;
      a.style.cssText = 'color:#064e3b;background:linear-gradient(180deg,#ffe9a8,#d4af37);' +
        'text-decoration:none;font-weight:800;padding:8px 18px;border-radius:999px;' +
        'box-shadow:0 2px 10px rgba(0,0,0,.3)';
      banner.appendChild(a);
    }
    var count = document.createElement('span');
    count.style.cssText = 'font-weight:800;color:#fff;font-size:20px';
    banner.appendChild(count);
    var host = document.body || document.documentElement;
    if (host.firstChild) host.insertBefore(banner, host.firstChild);
    else host.appendChild(banner);
    if (seconds && onDone) {
      var left = seconds;
      var tick = function () {
        count.textContent = '(' + left + 's)';
        if (left <= 0) { clearInterval(countTimer); onDone(); return; }
        left -= 1;
      };
      tick();
      countTimer = setInterval(tick, 1000);
    }
    return banner;
  }

  function hideBanner() {
    if (countTimer) { clearInterval(countTimer); countTimer = null; }
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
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
    var nowMs = window.AnhDevTime ? AnhDevTime.now() : Date.now();
    if (c.role !== 'admin' || (c.exp && c.exp * 1000 <= nowMs)) {
      return Promise.resolve(false);
    }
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

  function maintenanceState() {
    return timeoutFetch(API + '/api/maintenance', {
      method: 'GET', cache: 'no-store', credentials: 'omit',
      headers: { 'Accept': 'application/json' }
    }, 4000).then(function (r) {
      if (!r.ok) return null; /* fail open: never loop on an API error */
      return r.json();
    }).then(function (d) {
      return d && typeof d.maintenance === 'boolean' ? d.maintenance : null;
    }).catch(function () { return null; });
  }

  function goBackup() {
    redirecting = true;
    if (timer) clearInterval(timer);
    location.replace(BACKUP + (location.hash || ''));
  }

  function goMain() {
    redirecting = true;
    if (timer) clearInterval(timer);
    location.replace(MAIN + (location.hash || ''));
  }

  function checkMain() {
    if (redirecting) return Promise.resolve(false);
    return verifiedAdmin().then(function (isAdmin) {
      if (isAdmin) { hideBanner(); return false; }
      return maintenanceState().then(function (on) {
        if (on === true && !redirecting) {
          showBanner('Shop đang bảo trì', 'Đang chuyển bạn sang bản dự phòng…',
            'Chuyển ngay', BACKUP, 3, goBackup);
          return true;
        }
        if (on === false) { hideBanner(); lastState = 'main-off'; }
        return false;
      });
    });
  }

  function checkBackup() {
    if (redirecting) return Promise.resolve(false);
    return maintenanceState().then(function (on) {
      if (on === true) {
        if (lastState !== 'backup-on') showBanner('Web chính đang bảo trì', 'Bạn đang dùng web dự phòng AnhDev Store — vẫn mua bình thường.',
          'Về shop chính', MAIN, 0, null);
        lastState = 'backup-on';
        return false;
      }
      if (on === false && !redirecting) {
        showBanner('Bảo trì đã xong', 'Đang chuyển bạn về shop chính…',
          'Về ngay', MAIN, 5, goMain);
        return true;
      }
      return false;
    });
  }

  var check = onBackup ? checkBackup : checkMain;
  window.__maintenanceRedirectCheck = check;
  function start() {
    check();
    timer = setInterval(check, 15000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) check();
    });
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
