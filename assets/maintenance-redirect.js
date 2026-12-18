/* maintenance-fullscreen-v3 */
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
  function stopCountdown() {
    if (countTimer) { clearInterval(countTimer); countTimer = null; }
  }
  function hideAll() {
    stopCountdown();
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
    shownState = null;
    paused = false;
    if (document.body) document.body.style.overflow = prevOverflow;
  }

  var CSS = [
    '.anhdev-m3{position:fixed;inset:0;z-index:2147483647;overflow:auto;overflow-x:hidden;',
    'font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif;',
    '--bg:#eef0f7;--bg2:#e3e7f4;--card:rgba(255,255,255,.78);--cb:rgba(90,80,180,.16);',
    '--ink:#17142b;--ink2:#55506e;--ink3:#8a86a3;--ac:#6d4bd8;--ac2:#0e9db8;--ok:#0d9d6c;',
    '--warn:#d97706;--track:rgba(90,80,180,.16);--node:rgba(255,255,255,.9);',
    '--shadow:0 24px 60px rgba(60,48,140,.16);--ga:rgba(139,92,246,.35);',
    '--gb:rgba(34,211,238,.3);--gc:rgba(52,211,153,.22);',
    'background:linear-gradient(160deg,var(--bg) 0%,var(--bg2) 100%);color:var(--ink)}',
    '@media (prefers-color-scheme:dark){.anhdev-m3{--bg:#09090f;--bg2:#0d0d1a;',
    '--card:rgba(20,20,34,.72);--cb:rgba(167,139,250,.2);--ink:#f4f2ff;--ink2:#b9b4d4;',
    '--ink3:#7d789c;--ac:#8b5cf6;--ac2:#22d3ee;--ok:#34d399;--warn:#fbbf24;',
    '--track:rgba(167,139,250,.18);--node:rgba(28,28,48,.9);',
    '--shadow:0 24px 70px rgba(0,0,0,.55);--ga:rgba(124,58,237,.42);',
    '--gb:rgba(8,145,178,.34);--gc:rgba(5,150,105,.26)}}',
    '.anhdev-m3 *{box-sizing:border-box}',
    '.anhdev-m3 .aurora{position:absolute;inset:0;overflow:hidden;pointer-events:none}',
    '.anhdev-m3 .aurora span{position:absolute;border-radius:50%;filter:blur(70px);opacity:.75}',
    '.anhdev-m3 .aurora .a{width:55vmax;height:55vmax;left:-18vmax;top:-22vmax;background:var(--ga)}',
    '.anhdev-m3 .aurora .b{width:46vmax;height:46vmax;right:-16vmax;top:8vmax;background:var(--gb)}',
    '.anhdev-m3 .aurora .c{width:40vmax;height:40vmax;left:22vmax;bottom:-24vmax;background:var(--gc)}',
    '@media (prefers-reduced-motion:no-preference){',
    '.anhdev-m3 .aurora .a{animation:anhdevM3Drift 16s ease-in-out infinite alternate}',
    '.anhdev-m3 .aurora .b{animation:anhdevM3Drift 20s ease-in-out infinite alternate-reverse}',
    '@keyframes anhdevM3Drift{from{transform:translate(0,0) scale(1)}',
    'to{transform:translate(4vmax,3vmax) scale(1.08)}}}',
    '.anhdev-m3 .wrap{position:relative;max-width:680px;margin:0 auto;',
    'padding:clamp(20px,5vw,44px) 18px 34px;display:flex;flex-direction:column;min-height:100%}',
    '.anhdev-m3 .topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}',
    '.anhdev-m3 .brand{font-weight:800;letter-spacing:.14em;font-size:15px}',
    '.anhdev-m3 .brand em{font-style:normal;background:linear-gradient(90deg,var(--ac),var(--ac2));',
    '-webkit-background-clip:text;background-clip:text;color:transparent}',
    '.anhdev-m3 .pill{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;',
    'font-weight:600;color:var(--ink2);border:1px solid var(--cb);background:var(--card);',
    'padding:7px 13px;border-radius:999px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}',
    '.anhdev-m3 .pill .dot{width:8px;height:8px;border-radius:50%;background:var(--warn);flex:none}',
    '.anhdev-m3 .pill.ok .dot{background:var(--ok)}',
    '@media (prefers-reduced-motion:no-preference){.anhdev-m3 .pill .dot{animation:anhdevM3Pulse 1.6s ease-in-out infinite}',
    '@keyframes anhdevM3Pulse{0%,100%{opacity:1}50%{opacity:.35}}}',
    '.anhdev-m3 .card{margin-top:clamp(26px,6vh,54px);background:var(--card);',
    'border:1px solid var(--cb);border-radius:26px;box-shadow:var(--shadow);',
    'backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);',
    'padding:clamp(26px,6vw,44px) clamp(20px,6vw,44px) clamp(24px,5vw,36px);text-align:center}',
    '.anhdev-m3 .badge{width:72px;height:72px;margin:0 auto 20px;border-radius:22px;',
    'display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,var(--ac),var(--ac2));',
    'box-shadow:0 14px 34px var(--ga)}',
    '.anhdev-m3 .badge.ok{background:linear-gradient(135deg,#059669,#22d3ee);box-shadow:0 14px 34px var(--gc)}',
    '.anhdev-m3 .badge svg{width:34px;height:34px}',
    '.anhdev-m3 h1{margin:0 0 10px;font-size:clamp(26px,6.4vw,38px);line-height:1.18;',
    'font-weight:800;letter-spacing:-.01em;text-wrap:balance;color:var(--ink)}',
    '.anhdev-m3 .desc{margin:0 auto;max-width:46ch;color:var(--ink2);',
    'font-size:clamp(14.5px,3.8vw,16.5px);line-height:1.65;text-wrap:balance}',
    '.anhdev-m3 .desc strong{color:var(--ink)}',
    '.anhdev-m3 .route{margin:30px auto 6px;max-width:480px;display:flex;align-items:flex-start;gap:10px}',
    '.anhdev-m3 .node{flex:none;width:118px}',
    '.anhdev-m3 .node .box{background:var(--node);border:1px solid var(--cb);border-radius:16px;padding:12px 8px 10px}',
    '.anhdev-m3 .node .box svg{width:22px;height:22px;color:var(--ac)}',
    '.anhdev-m3 .node .name{font-weight:700;font-size:13.5px;margin-top:5px}',
    '.anhdev-m3 .node .sub{font-family:"JetBrains Mono",monospace;font-size:10.5px;color:var(--ink3);margin-top:2px}',
    '.anhdev-m3 .node.dim .box{opacity:.55}',
    '.anhdev-m3 .node.dim .box svg{color:var(--ink3)}',
    '.anhdev-m3 .wire{flex:1;position:relative;height:52px;min-width:40px}',
    '.anhdev-m3 .wire .line{position:absolute;left:0;right:0;top:25px;height:2px;',
    'background:repeating-linear-gradient(90deg,var(--ac) 0 7px,transparent 7px 14px);opacity:.65;border-radius:2px}',
    '.anhdev-m3 .wire .packet{position:absolute;top:20px;left:0;width:12px;height:12px;border-radius:50%;',
    'background:var(--ac2);box-shadow:0 0 0 5px var(--track),0 0 16px var(--gb)}',
    '@media (prefers-reduced-motion:no-preference){.anhdev-m3 .wire .packet{animation:anhdevM3Travel 1.5s ease-in-out infinite}',
    '@keyframes anhdevM3Travel{0%{left:0;opacity:0}18%{opacity:1}82%{opacity:1}100%{left:calc(100% - 12px);opacity:0}}}',
    '@media (prefers-reduced-motion:reduce){.anhdev-m3 .wire .packet{left:calc(50% - 6px)}}',
    '.anhdev-m3 .countdown{margin-top:22px;display:flex;flex-direction:column;align-items:center;gap:12px}',
    '.anhdev-m3 .ring-wrap{position:relative;width:92px;height:92px}',
    '.anhdev-m3 .ring-wrap svg{transform:rotate(-90deg)}',
    '.anhdev-m3 .ring-bg{fill:none;stroke:var(--track);stroke-width:7}',
    '.anhdev-m3 .ring-fg{fill:none;stroke:url(#anhdevM3RingGrad);stroke-width:7;stroke-linecap:round;',
    'stroke-dasharray:251.3;stroke-dashoffset:0}',
    '.anhdev-m3 .ring-num{position:absolute;inset:0;display:grid;place-items:center;',
    'font-size:34px;font-weight:800;font-variant-numeric:tabular-nums}',
    '.anhdev-m3 .count-label{color:var(--ink2);font-size:14px;font-weight:500}',
    '.anhdev-m3 .count-label b{color:var(--ink);font-variant-numeric:tabular-nums}',
    '.anhdev-m3 .progress{width:min(420px,100%);height:6px;border-radius:99px;background:var(--track);overflow:hidden}',
    '.anhdev-m3 .progress i{display:block;height:100%;width:0%;border-radius:99px;',
    'background:linear-gradient(90deg,var(--ac),var(--ac2))}',
    '.anhdev-m3 .actions{margin-top:28px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap}',
    '.anhdev-m3 button,.anhdev-m3 a.btn{font-family:inherit;cursor:pointer;border:none;',
    'min-height:48px;padding:13px 26px;border-radius:14px;font-size:15px;font-weight:700;',
    'display:inline-flex;align-items:center;gap:9px;text-decoration:none;',
    'transition:transform .15s ease,opacity .15s ease,background .15s ease}',
    '.anhdev-m3 button svg,.anhdev-m3 a.btn svg{width:18px;height:18px;flex:none}',
    '.anhdev-m3 button:active,.anhdev-m3 a.btn:active{transform:scale(.97)}',
    '.anhdev-m3 .btn-primary{color:#fff;background:linear-gradient(120deg,var(--ac),var(--ac2));',
    'box-shadow:0 12px 28px var(--ga)}',
    '.anhdev-m3 .btn-primary:hover{opacity:.92}',
    '.anhdev-m3 .btn-ghost{color:var(--ink2);background:transparent;border:1px solid var(--cb)}',
    '.anhdev-m3 .btn-ghost:hover{color:var(--ink)}',
    '.anhdev-m3 .assure{margin-top:24px;display:flex;justify-content:center;gap:8px 22px;',
    'flex-wrap:wrap;color:var(--ink3);font-size:12.5px;font-weight:500}',
    '.anhdev-m3 .assure span{display:inline-flex;align-items:center;gap:6px}',
    '.anhdev-m3 .assure svg{width:15px;height:15px;color:var(--ok)}',
    '@media (max-width:460px){.anhdev-m3 .node{width:104px}',
    '.anhdev-m3 .actions button,.anhdev-m3 .actions a.btn{flex:1 1 100%;justify-content:center}}'
  ].join('');

  var ICONS = {
    wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z"/><path d="M9 12l2 2 4-4.5"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 5l7 7-7 7"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 5v14M15 5v14"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5-13-7.5z"/></svg>',
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7l1.5-3h13L20 7M4 7h16M4 7v13h16V7M9 20v-6h6v6"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
  };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* opts: state, ok, pill, icon, title, descHtml, fromName, fromSub, fromDim,
     toName, toSub, toDim, seconds, countText, onDone,
     primaryText, primaryIcon, primaryHref, onPrimary,
     ghostText, ghostIcon, ghostMode ('pause' | 'dismiss'), onGhostDismiss */
  function showOverlay(opts) {
    if (shownState === opts.state && overlay) return;
    hideAll();
    shownState = opts.state;
    paused = false;

    overlay = document.createElement('div');
    overlay.className = 'anhdev-m3';
    overlay.id = 'anhdev-maintenance-fullscreen';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', opts.title);

    var countdownHtml = '';
    if (opts.seconds && opts.onDone) {
      countdownHtml =
        '<div class="countdown"><div class="ring-wrap">' +
        '<svg width="92" height="92" viewBox="0 0 92 92"><defs>' +
        '<linearGradient id="anhdevM3RingGrad" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#22d3ee"/>' +
        '</linearGradient></defs>' +
        '<circle class="ring-bg" cx="46" cy="46" r="40"/>' +
        '<circle class="ring-fg" cx="46" cy="46" r="40"/></svg>' +
        '<div class="ring-num">' + opts.seconds + '</div></div>' +
        '<div class="count-label"></div>' +
        '<div class="progress"><i></i></div></div>';
    }
    var primaryHtml = opts.primaryHref
      ? '<a class="btn btn-primary" href="' + esc(opts.primaryHref) + '">' +
        ICONS[opts.primaryIcon] + '<span>' + esc(opts.primaryText) + '</span></a>'
      : '<button type="button" class="btn-primary">' +
        ICONS[opts.primaryIcon] + '<span>' + esc(opts.primaryText) + '</span></button>';
    var ghostHtml = opts.ghostText
      ? '<button type="button" class="btn-ghost">' +
        ICONS[opts.ghostIcon] + '<span>' + esc(opts.ghostText) + '</span></button>'
      : '';

    overlay.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="aurora" aria-hidden="true"><span class="a"></span><span class="b"></span><span class="c"></span></div>' +
      '<div class="wrap">' +
      '<header class="topbar"><div class="brand">ANHDEV <em>STORE</em></div>' +
      '<div class="pill' + (opts.ok ? ' ok' : '') + '"><span class="dot"></span><span>' +
      esc(opts.pill) + '</span></div></header>' +
      '<main class="card" aria-live="polite">' +
      '<div class="badge' + (opts.ok ? ' ok' : '') + '">' + ICONS[opts.icon] + '</div>' +
      '<h1>' + esc(opts.title) + '</h1>' +
      '<p class="desc">' + opts.descHtml + '</p>' +
      '<div class="route" aria-hidden="true">' +
      '<div class="node' + (opts.fromDim ? ' dim' : '') + '"><div class="box">' + ICONS.globe +
      '<div class="name">' + esc(opts.fromName) + '</div>' +
      '<div class="sub">' + esc(opts.fromSub) + '</div></div></div>' +
      '<div class="wire"><div class="line"></div><div class="packet"></div></div>' +
      '<div class="node' + (opts.toDim ? ' dim' : '') + '"><div class="box">' + ICONS.shield +
      '<div class="name">' + esc(opts.toName) + '</div>' +
      '<div class="sub">' + esc(opts.toSub) + '</div></div></div>' +
      '</div>' +
      countdownHtml +
      '<div class="actions">' + primaryHtml + ghostHtml + '</div>' +
      '<div class="assure">' +
      '<span>' + ICONS.check + 'Số dư &amp; đơn hàng giữ nguyên</span>' +
      '<span>' + ICONS.check + 'Đăng nhập bằng tài khoản cũ</span>' +
      '<span>' + ICONS.check + 'Mua bán bình thường</span>' +
      '</div>' +
      '</main></div>';

    var host = document.body || document.documentElement;
    host.appendChild(overlay);
    if (document.body) {
      prevOverflow = document.body.style.overflow || '';
      document.body.style.overflow = 'hidden';
    }

    var primary = overlay.querySelector('.btn-primary');
    if (opts.onPrimary && primary) primary.onclick = opts.onPrimary;
    if (primary && primary.focus) primary.focus();

    var cdDeadline = 0;
    var cdPausedLeft = null;
    if (opts.seconds && opts.onDone) {
      var CIRC = 251.3;
      var totalMs = opts.seconds * 1000;
      var ringNum = overlay.querySelector('.ring-num');
      var ringFg = overlay.querySelector('.ring-fg');
      var barFill = overlay.querySelector('.progress i');
      var countLabel = overlay.querySelector('.count-label');
      var renderCountdown = function (leftMs) {
        var secs = Math.max(0, Math.ceil(leftMs / 1000));
        var frac = Math.max(0, Math.min(1, leftMs / totalMs));
        if (ringNum) ringNum.textContent = String(secs);
        if (ringFg) ringFg.style.strokeDashoffset = String(CIRC * (1 - frac));
        if (barFill) barFill.style.width = ((1 - frac) * 100).toFixed(1) + '%';
        if (countLabel) {
          countLabel.innerHTML = paused
            ? 'Đã tạm dừng — bấm tiếp tục khi bạn sẵn sàng.'
            : opts.countText.replace('{n}', secs);
        }
      };
      cdDeadline = Date.now() + totalMs;
      renderCountdown(totalMs);
      countTimer = setInterval(function () {
        if (paused || redirecting) return;
        var leftMs = Math.max(0, cdDeadline - Date.now());
        renderCountdown(leftMs);
        if (leftMs <= 0) { stopCountdown(); opts.onDone(); }
      }, 100);
      overlay.__anhdevRenderCountdown = renderCountdown;
      overlay.__anhdevDeadline = function () { return cdDeadline; };
      overlay.__anhdevSetDeadline = function (v) { cdDeadline = v; };
      overlay.__anhdevPausedLeft = function (v) {
        if (arguments.length) cdPausedLeft = v;
        return cdPausedLeft;
      };
    }

    var ghost = overlay.querySelector('.btn-ghost');
    if (ghost && opts.ghostText) {
      ghost.onclick = function () {
        if (opts.ghostMode === 'pause' && opts.seconds && opts.onDone) {
          paused = !paused;
          if (paused) {
            overlay.__anhdevPausedLeft(
              Math.max(0, overlay.__anhdevDeadline() - Date.now()));
          } else if (overlay.__anhdevPausedLeft() !== null) {
            overlay.__anhdevSetDeadline(Date.now() + overlay.__anhdevPausedLeft());
            overlay.__anhdevPausedLeft(null);
          }
          ghost.innerHTML = paused
            ? ICONS.play + '<span>Tiếp tục đếm ngược</span>'
            : ICONS[opts.ghostIcon] + '<span>' + esc(opts.ghostText) + '</span>';
          if (overlay.__anhdevRenderCountdown) {
            overlay.__anhdevRenderCountdown(paused
              ? overlay.__anhdevPausedLeft()
              : Math.max(0, overlay.__anhdevDeadline() - Date.now()));
          }
        } else if (opts.onGhostDismiss) {
          opts.onGhostDismiss();
        }
      };
    }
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
      if (!r.ok) return null;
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
            state: 'main-on', ok: false, icon: 'wrench',
            pill: 'Web chính đang bảo trì',
            title: 'Web chính đang bảo trì',
            descHtml: 'Đừng lo, shop vẫn mở. Tụi mình đang chuyển bạn sang ' +
              '<strong>web dự phòng</strong> để mua bán bình thường, không bị gián đoạn.',
            fromName: 'Web chính', fromSub: 'ĐANG BẢO TRÌ', fromDim: true,
            toName: 'Web dự phòng', toSub: 'HOẠT ĐỘNG', toDim: false,
            seconds: 3, onDone: goBackup,
            countText: 'Tự động chuyển sau <b>{n} giây</b>…',
            primaryText: 'Chuyển ngay', primaryIcon: 'arrow',
            primaryHref: BACKUP + (location.hash || ''),
            ghostText: 'Ở lại trang này', ghostIcon: 'pause', ghostMode: 'pause'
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
            state: 'backup-welcome', ok: true, icon: 'shield',
            pill: 'Đang ở web dự phòng',
            title: 'Bạn đang ở web dự phòng',
            descHtml: 'Web chính đang bảo trì nên bạn được chuyển qua đây. ' +
              '<strong>Shop hoạt động bình thường</strong> — số dư, đơn hàng và ' +
              'tài khoản của bạn giữ nguyên.',
            fromName: 'Web chính', fromSub: 'ĐANG BẢO TRÌ', fromDim: true,
            toName: 'Web dự phòng', toSub: 'BẠN ĐANG Ở ĐÂY', toDim: false,
            seconds: 0, onDone: null,
            primaryText: 'Vào mua sắm', primaryIcon: 'shop',
            onPrimary: function () {
              sessionSet('anhdev_backup_welcomed');
              hideAll();
              shownState = 'backup-on';
            },
            ghostText: null
          });
        } else if (shownState !== 'backup-on') {
          hideAll();
          shownState = 'backup-on';
        }
        return false;
      }
      if (on === false && !redirecting) {
        if (sessionGet('anhdev_stay_backup')) {
          hideAll(); shownState = 'backup-off-stay'; return false;
        }
        showOverlay({
          state: 'backup-off', ok: true, icon: 'home',
          pill: 'Bảo trì đã hoàn tất',
          title: 'Bảo trì xong rồi!',
          descHtml: 'Web chính đã hoạt động trở lại. Tụi mình đang đưa bạn ' +
            '<strong>về web chính</strong> — mọi thứ của bạn vẫn nguyên vẹn.',
          fromName: 'Web dự phòng', fromSub: 'BẠN ĐANG Ở ĐÂY', fromDim: false,
          toName: 'Web chính', toSub: 'ĐÃ MỞ LẠI', toDim: false,
          seconds: 5, onDone: goMain,
          countText: 'Tự động về web chính sau <b>{n} giây</b>…',
          primaryText: 'Về web chính ngay', primaryIcon: 'arrow',
          primaryHref: MAIN + (location.hash || ''),
          ghostText: 'Ở lại web dự phòng', ghostIcon: 'pause',
          ghostMode: 'dismiss',
          onGhostDismiss: function () {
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
