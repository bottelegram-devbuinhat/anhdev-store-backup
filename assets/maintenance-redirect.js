/* maintenance-fullscreen-v1
   Main domain, maintenance ON: full-screen page, countdown, go to backup.
   Backup: welcome page on arrival, then a prominent banner while shopping;
   maintenance OFF: full-screen page, countdown back to main.
   Admin/login/seller pages are never redirected; a verified admin may stay. */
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
  var pollTimer = null;
  var countTimer = null;
  var overlay = null;
  var banner = null;
  var shownState = null;
  var paused = false;
  var prevOverflow = '';

  function timeoutFetch(url, options, ms) {
    options = options || {};
    if (typeof AbortController === 'function') {
      var ctl = new AbortController();
      options.signal = ctl.signal;
      setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms || 4000);
    }
    return fetch(url, options);
  }

  function sessionGet(key) {
    try { return sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function sessionSet(key) {
    try { sessionStorage.setItem(key, '1'); } catch (e) {}
  }

  function el(tag, css, text) {
    var node = document.createElement(tag);
    if (css) node.style.cssText = css;
    if (text != null) node.textContent = text;
    return node;
  }

  function stopCountdown() {
    if (countTimer) { clearInterval(countTimer); countTimer = null; }
  }

  function hideAll() {
    stopCountdown();
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    overlay = null;
    banner = null;
    shownState = null;
    paused = false;
    if (document.body) document.body.style.overflow = prevOverflow;
  }

  var WRENCH = '<svg viewBox="0 0 24 24" aria-hidden="true" ' +
    'style="width:34px;height:34px;fill:none;stroke:#064e3b;stroke-width:1.75;' +
    'stroke-linecap:round;stroke-linejoin:round">' +
    '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18v3h3l5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7Z"/></svg>';
  var GOLD_BTN = 'display:inline-block;color:#064e3b;' +
    'background:linear-gradient(180deg,#ffe9a8,#d4af37);text-decoration:none;' +
    'font:800 17px/1.2 system-ui,sans-serif;padding:14px 28px;border:0;' +
    'border-radius:999px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.35)';
  var GHOST_BTN = 'display:inline-block;color:#fef3c7;background:transparent;' +
    'text-decoration:none;font:700 16px/1.2 system-ui,sans-serif;' +
    'padding:13px 24px;border:2px solid rgba(212,175,55,.7);' +
    'border-radius:999px;cursor:pointer';

  function routeRow(fromText, toText) {
    var row = el('div', 'display:flex;align-items:center;justify-content:center;' +
      'gap:10px;flex-wrap:wrap;margin:22px 0 6px');
    row.appendChild(el('span', 'padding:8px 16px;border-radius:999px;' +
      'background:rgba(255,255,255,.12);color:#d1fae5;font-weight:700', fromText));
    row.appendChild(el('span', 'color:#f5d67b;font-size:22px;font-weight:800', '→'));
    row.appendChild(el('span', 'padding:8px 16px;border-radius:999px;' +
      'background:linear-gradient(180deg,#ffe9a8,#d4af37);color:#064e3b;font-weight:800', toText));
    return row;
  }

  /* opts: state, title, text, from, to, seconds, onDone,
     primaryText, primaryHref, onPrimary, stayText, onStayDismiss,
     footText, footHref */
  function showOverlay(opts) {
    if (shownState === opts.state && overlay) return;
    hideAll();
    shownState = opts.state;
    paused = false;

    overlay = el('div', 'position:fixed;inset:0;z-index:2147483647;' +
      'display:flex;align-items:center;justify-content:center;padding:16px;' +
      'box-sizing:border-box;overflow:auto;' +
      'background:radial-gradient(120% 120% at 50% 0%,#047857 0%,#064e3b 45%,#022c22 100%);' +
      'font-family:system-ui,sans-serif');
    overlay.id = 'anhdev-maintenance-fullscreen';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', opts.title);

    var card = el('div', 'width:100%;max-width:560px;box-sizing:border-box;' +
      'text-align:center;padding:36px 28px 30px;border-radius:24px;' +
      'background:linear-gradient(180deg,rgba(6,78,59,.92),rgba(4,47,36,.96));' +
      'border:2px solid #d4af37;box-shadow:0 24px 64px rgba(0,0,0,.55);color:#fef3c7');

    var icon = el('div', 'width:72px;height:72px;margin:0 auto 18px;' +
      'display:flex;align-items:center;justify-content:center;border-radius:50%;' +
      'background:linear-gradient(180deg,#ffe9a8,#d4af37);' +
      'box-shadow:0 8px 24px rgba(0,0,0,.4)');
    icon.innerHTML = WRENCH;
    card.appendChild(icon);
    card.appendChild(el('div', 'font-size:30px;font-weight:800;color:#fff;line-height:1.25', opts.title));
    card.appendChild(el('p', 'margin:12px 0 0;font-size:17px;line-height:1.6', opts.text));
    if (opts.from && opts.to) card.appendChild(routeRow(opts.from, opts.to));

    var ringNum = null;
    var ringCircle = null;
    var barFill = null;
    var CIRC = 2 * Math.PI * 34;
    if (opts.seconds && opts.onDone) {
      var ringWrap = el('div', 'position:relative;width:88px;height:88px;margin:20px auto 4px');
      var svg = el('div', 'position:absolute;inset:0');
      svg.innerHTML = '<svg viewBox="0 0 84 84" aria-hidden="true" style="width:88px;height:88px;transform:rotate(-90deg)">' +
        '<circle cx="42" cy="42" r="34" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="7"/>' +
        '<circle class="anhdev-ring" cx="42" cy="42" r="34" fill="none" stroke="#f5d67b" ' +
        'stroke-width="7" stroke-linecap="round" stroke-dasharray="' + CIRC.toFixed(1) + '" ' +
        'stroke-dashoffset="0"/></svg>';
      ringWrap.appendChild(svg);
      ringNum = el('div', 'position:absolute;inset:0;display:flex;align-items:center;' +
        'justify-content:center;font-size:34px;font-weight:800;color:#fff', String(opts.seconds));
      ringWrap.appendChild(ringNum);
      card.appendChild(ringWrap);
      var bar = el('div', 'height:8px;border-radius:999px;margin:14px 4px 0;' +
        'background:rgba(255,255,255,.18);overflow:hidden');
      barFill = el('div', 'height:100%;width:100%;border-radius:999px;' +
        'background:linear-gradient(90deg,#f5d67b,#d4af37)');
      bar.appendChild(barFill);
      card.appendChild(bar);
      ringCircle = svg;
    }

    var note = el('p', 'margin:14px 0 0;font-size:15px;color:#a7f3d0;min-height:22px', '');
    card.appendChild(note);

    var actions = el('div', 'display:flex;gap:12px;justify-content:center;' +
      'flex-wrap:wrap;margin-top:18px');
    var primary = el(opts.primaryHref ? 'a' : 'button', GOLD_BTN, opts.primaryText);
    if (opts.primaryHref) primary.href = opts.primaryHref;
    if (opts.onPrimary) primary.onclick = opts.onPrimary;
    actions.appendChild(primary);

    var stay = null;
    if (opts.stayText) {
      stay = el('button', GHOST_BTN, opts.stayText);
      stay.onclick = function () {
        if (opts.seconds && opts.onDone) {
          paused = !paused;
          stay.textContent = paused ? 'Tiếp tục đếm ngược' : opts.stayText;
          note.textContent = paused
            ? 'Đã tạm dừng. Bấm “Tiếp tục đếm ngược” khi bạn sẵn sàng.'
            : '';
        } else if (opts.onStayDismiss) {
          opts.onStayDismiss();
        }
      };
      actions.appendChild(stay);
    }
    card.appendChild(actions);

    if (opts.footText && opts.footHref) {
      var foot = el('a', 'display:inline-block;margin-top:20px;color:#a7f3d0;' +
        'font-size:15px;text-decoration:underline', opts.footText);
      foot.href = opts.footHref;
      if (opts.onFoot) foot.onclick = opts.onFoot;
      card.appendChild(foot);
    }

    overlay.appendChild(card);
    var host = document.body || document.documentElement;
    host.appendChild(overlay);
    if (document.body) {
      prevOverflow = document.body.style.overflow || '';
      document.body.style.overflow = 'hidden';
    }
    if (primary.focus) primary.focus();

    if (opts.seconds && opts.onDone) {
      var totalMs = opts.seconds * 1000;
      var elapsed = 0;
      var circleNode = null;
      /* The ring circle lives inside the svg markup above. */
      if (ringCircle && ringCircle.querySelector) {
        circleNode = ringCircle.querySelector('.anhdev-ring');
      }
      countTimer = setInterval(function () {
        if (paused || redirecting) return;
        elapsed += 100;
        var leftMs = Math.max(0, totalMs - elapsed);
        if (ringNum) ringNum.textContent = String(Math.ceil(leftMs / 1000));
        if (barFill) barFill.style.width = (leftMs / totalMs * 100) + '%';
        if (circleNode) {
          circleNode.setAttribute('stroke-dashoffset',
            String((CIRC * (1 - leftMs / totalMs)).toFixed(1)));
        }
        if (leftMs <= 0) { stopCountdown(); opts.onDone(); }
      }, 100);
    }
  }

  function showBanner() {
    if (shownState === 'backup-on' && banner) return;
    if (sessionGet('anhdev_backup_banner_closed')) { hideAll(); shownState = 'backup-on'; return; }
    hideAll();
    shownState = 'backup-on';
    banner = el('div', 'position:sticky;top:0;left:0;right:0;width:100%;' +
      'z-index:2147483646;display:flex;align-items:center;justify-content:center;' +
      'gap:12px;flex-wrap:wrap;box-sizing:border-box;text-align:center;' +
      'background:linear-gradient(90deg,#064e3b,#047857 55%,#065f46);color:#fef3c7;' +
      'font:600 18px/1.5 system-ui,sans-serif;padding:20px 16px;' +
      'border-bottom:3px solid #d4af37;box-shadow:0 6px 24px rgba(0,0,0,.4)');
    banner.id = 'anhdev-maintenance-redirect-banner';
    banner.setAttribute('role', 'alert');
    banner.appendChild(el('strong', 'font-size:21px;font-weight:800;color:#fff',
      'Web chính đang bảo trì'));
    banner.appendChild(el('span', null,
      'Bạn đang dùng web dự phòng AnhDev Store — vẫn mua bình thường.'));
    var back = el('a', 'color:#064e3b;background:linear-gradient(180deg,#ffe9a8,#d4af37);' +
      'text-decoration:none;font-weight:800;padding:8px 18px;border-radius:999px',
      'Về shop chính');
    back.href = MAIN;
    banner.appendChild(back);
    var close = el('button', 'color:#fef3c7;background:transparent;border:0;' +
      'font-size:22px;font-weight:800;cursor:pointer;padding:4px 10px', '×');
    close.setAttribute('aria-label', 'Đóng thông báo');
    close.onclick = function () {
      sessionSet('anhdev_backup_banner_closed');
      hideAll();
      shownState = 'backup-on';
    };
    banner.appendChild(close);
    var host = document.body || document.documentElement;
    if (host.firstChild) host.insertBefore(banner, host.firstChild);
    else host.appendChild(banner);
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
    if (pollTimer) clearInterval(pollTimer);
    location.replace(BACKUP + (location.hash || ''));
  }

  function goMain() {
    redirecting = true;
    if (pollTimer) clearInterval(pollTimer);
    location.replace(MAIN + (location.hash || ''));
  }

  function checkMain() {
    if (redirecting) return Promise.resolve(false);
    return verifiedAdmin().then(function (isAdmin) {
      if (isAdmin) { hideAll(); return false; }
      return maintenanceState().then(function (on) {
        if (on === true && !redirecting) {
          showOverlay({
            state: 'main-on',
            title: 'Web chính đang bảo trì',
            text: 'Shop chính tạm ngưng để bảo trì. Đang chuyển bạn sang web dự phòng, vẫn mua sắm bình thường.',
            from: 'Web chính', to: 'Web dự phòng',
            seconds: 3, onDone: goBackup,
            primaryText: 'Chuyển ngay', primaryHref: BACKUP + (location.hash || ''),
            stayText: 'Ở lại',
            footText: 'Đăng nhập quản trị', footHref: '/admin.html'
          });
          return true;
        }
        if (on === false) hideAll();
        return false;
      });
    });
  }

  function checkBackup() {
    if (redirecting) return Promise.resolve(false);
    return maintenanceState().then(function (on) {
      if (on === true) {
        var arrived = /[?&]from=maintenance\b/.test(location.search || '');
        if (arrived && !sessionGet('anhdev_backup_welcomed')) {
          showOverlay({
            state: 'backup-welcome',
            title: 'Bạn đang ở web dự phòng',
            text: 'Web chính đang bảo trì nên bạn được chuyển sang đây. Mua sắm vẫn bình thường như shop chính.',
            from: 'Web chính', to: 'Web dự phòng',
            seconds: 0, onDone: null,
            primaryText: 'Vào mua sắm',
            onPrimary: function () {
              sessionSet('anhdev_backup_welcomed');
              hideAll();
              showBanner();
            },
            stayText: null,
            footText: 'Về shop chính', footHref: MAIN
          });
        } else {
          showBanner();
        }
        return false;
      }
      if (on === false && !redirecting) {
        if (sessionGet('anhdev_stay_backup')) { hideAll(); shownState = 'backup-off-stay'; return false; }
        showOverlay({
          state: 'backup-off',
          title: 'Bảo trì đã xong',
          text: 'Web chính đã mở lại. Đang chuyển bạn về shop chính.',
          from: 'Web dự phòng', to: 'Web chính',
          seconds: 5, onDone: goMain,
          primaryText: 'Về ngay', primaryHref: MAIN + (location.hash || ''),
          stayText: 'Ở lại',
          footText: 'Ở lại web dự phòng',
          footHref: '#',
          onFoot: function (ev) {
            if (ev && ev.preventDefault) ev.preventDefault();
            sessionSet('anhdev_stay_backup');
            hideAll();
            shownState = 'backup-off-stay';
          }
        });
        return true;
      }
      return false;
    });
  }

  var check = onBackup ? checkBackup : checkMain;
  window.__maintenanceRedirectCheck = check;
  function start() {
    check();
    pollTimer = setInterval(check, 15000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) check();
    });
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
