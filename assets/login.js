(function () {
  "use strict";
  var A = "https://api-shoplq.duckdns.org";
  var T = "anhdev_web_token";
  var R = "anhdev_web_remember";
  var U = "anhdev_user";
  var M = "login";
  var B = false;
  var f = document.getElementById("authForm");
  var o = document.getElementById("notice");
  var u = document.getElementById("username");
  var p = document.getElementById("password");
  var c = document.getElementById("confirmPassword");
  var g = document.getElementById("confirmGroup");
  var refInp = document.getElementById("refCode");
  var refGroup = document.getElementById("refGroup");
  var REF_LINK = "";
  try {
    REF_LINK = (new URLSearchParams(location.search).get("ref") || "").trim().toUpperCase();
    if (REF_LINK) sessionStorage.setItem("anhdev_ref", REF_LINK);
    /* Chi tu dien tu link ?ref= hien tai; khong lay ma cu trong
       sessionStorage (ma sai/het han se khoa dang ky oan). */
  } catch (e) {}
  if (REF_LINK && refInp) { refInp.value = REF_LINK; } /* tuy chon: sua/xoa duoc */
  var v = document.getElementById("loginOptions");
  var s = document.getElementById("submitBtn");
  var l = document.getElementById("submitLabel");
  var w = document.getElementById("submitSpinner");
  var r = document.getElementById("remember");
  var z = document.querySelectorAll(".tab");

  function N(m, y) {
    o.textContent = m;
    o.className = "notice " + (y || "error");
  }

  function C() {
    o.textContent = "";
    o.className = "notice";
  }

  function D(x) {
    B = x;
    s.disabled = x;
    w.classList.toggle("hidden", !x);
    l.textContent = x ? "Đang gửi…" : (M === "register" ? "Tạo tài khoản" : "Đăng nhập ngay");
  }

  function V() {
    var a = u.value.trim().toLowerCase();
    if (!/^[a-z0-9_]{4,24}$/.test(a)) return "Tên đăng nhập 4–24 ký tự, chỉ gồm chữ không dấu, số và dấu _.";
    if (!p.value) return "Mật khẩu không được để trống.";
    if (M === "register") {
      if (p.value.length < 6) return "Mật khẩu tối thiểu 6 ký tự.";
      if (p.value !== c.value) return "Mật khẩu nhập lại không khớp.";
    }
    return null;
  }

  function E(a) {
    if (a && typeof a.status === "number") return a.message || "Sai tên đăng nhập hoặc mật khẩu.";
    return "Không kết nối được máy chủ. Kiểm tra lại mạng hoặc thử lại sau.";
  }

  function F(j, q) {
    q = q || {};
    var x = new AbortController();
    var h = setTimeout(function () { x.abort(); }, 20000);
    var e = { "Content-Type": "application/json" };
    var k = null;
    try { k = localStorage.getItem(T); } catch (i) { k = null; }
    if (!k) { try { k = sessionStorage.getItem(T); } catch (i) { k = null; } }
    if (k) e.Authorization = "Bearer " + k;
    var n = { method: q.method || "GET", headers: e, credentials: "include", cache: "no-store", signal: x.signal };
    if (q.body != null) n.body = JSON.stringify(q.body);
    return fetch(A + j, n).then(function (y) {
      return y.text().then(function (b) {
        var d = null;
        try { d = b ? JSON.parse(b) : null; } catch (i) { d = null; }
        if (!y.ok) {
          var g = new Error((d && (d.message || d.error)) || ("HTTP " + y.status));
          g.status = y.status; g.data = d;
          throw g;
        }
        return d;
      });
    }).then(function (a) { clearTimeout(h); return a; }, function (a) { clearTimeout(h); throw a; });
  }

  function K() { if (window.AnhDevAuth) window.AnhDevAuth.clearToken(); }
  function S(t, role) { if (window.AnhDevAuth) window.AnhDevAuth.saveToken(t, !!(r && r.checked), role); }

  function H() {
    if (typeof window.__afterLogin === "function") { window.__afterLogin(); return; }
    location.href = "index.html";
  }

  function Y(n) {
    D(false);
    n = n || u.value.trim().toLowerCase();
    p.value = ""; c.value = "";
    N("Chào " + n + "! Đang chuyển về cửa hàng…", "success");
    setTimeout(H, 600);
  }

  function G(a) {
    var t = (a && (a.token || a.access_token || a.jwt)) || null;
    if (t) S(t, a && a.user && a.user.role);
    F("/api/auth/me").then(function (m) {
      Y(m && m.user && m.user.username);
    }, function () { Y(null); });
  }

  /* Chuyen tab Dang nhap / Dang ky */
  z.forEach(function (a) {
    a.addEventListener("click", function () {
      M = a.getAttribute("data-mode");
      z.forEach(function (b) { b.classList.toggle("active", b === a); });
      var k = M === "register";
      g.classList.toggle("hidden", !k);
      if (refGroup) refGroup.classList.toggle("hidden", !k);
      c.required = k;
      v.classList.toggle("hidden", k);
      p.autocomplete = k ? "new-password" : "current-password";
      p.placeholder = k ? "Mật khẩu (từ 6 ký tự)" : "Mật khẩu";
      l.textContent = k ? "Tạo tài khoản" : "Đăng nhập ngay";
      C();
    });
  });

  /* Hien / an mat khau */
  document.querySelectorAll(".toggle-password").forEach(function (a) {
    a.addEventListener("click", function () {
      var i = document.getElementById(a.getAttribute("data-target"));
      if (!i) return;
      var x = i.type === "password";
      i.type = x ? "text" : "password";
      a.querySelector(".icon-eye").classList.toggle("hidden", x);
      a.querySelector(".icon-eye-off").classList.toggle("hidden", !x);
      a.setAttribute("aria-label", x ? "Ẩn mật khẩu" : "Hiện mật khẩu");
      i.focus();
    });
  });

  /* Xoa loi inline ngay khi sua lai o nhap */
  [u, p, c].forEach(function (a) { a.addEventListener("input", C); });

  /* Gui form: dang nhap / dang ky that qua backend */
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (B) return;
    C();
    var y = V();
    if (y) { N(y, "error"); return; }
    D(true);
    var h = setTimeout(function () {
      if (B) N("Máy chủ đang khởi động, vui lòng chờ thêm một lát…", "info");
    }, 8000);
    var j = M === "register" ? "/api/auth/register" : "/api/auth/login";
    var q = { username: u.value.trim().toLowerCase(), password: p.value, remember: !!(r && r.checked) };
    if (M === "register") { q.password_confirm = c.value; var _rc = ((refInp && refInp.value) || REF_LINK || "").trim(); if (_rc) q.ref_code = _rc; }
    F(j, { method: "POST", body: q }).then(function (a) {
      clearTimeout(h);
      G(a);
    }).catch(function (a) {
      clearTimeout(h);
      D(false);
      N(E(a), "error");
    });
  });

  if (REF_LINK) { var _rt = document.querySelector('[data-mode="register"]'); if (_rt) _rt.click(); }
  /* Quen mat khau: backend chua co endpoint — dan sang admin qua bot */
  document.getElementById("forgotLink").addEventListener("click", function (e) {
    e.preventDefault();
    N("Quên mật khẩu? Mở bot @devbn_bot và nhắn cho admin để được đặt lại mật khẩu.", "info");
  });

  /* Dang nhap Telegram THAT (Telegram Login Widget goi ham nay).
     Luu phien dung dinh dang cua store (key "anhdev_user", co telegram_id)
     de index.html/app.js khoi phuc phien; xoa token web nhu app.js. */
  window.onTelegramAuth = function (a) {
    if (!a || !a.id) return;
    var n = [a.first_name, a.last_name].filter(Boolean).join(" ") || a.username || "Khách Telegram";
    var d = [];
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === null || v === undefined || v === "") return;
      d.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
    });
    try {
      K();
      localStorage.setItem(U, JSON.stringify({
        name: n,
        username: a.username || ("tg" + a.id),
        telegram_id: a.id,
        photo_url: a.photo_url || null,
        auth_date: a.auth_date || null,
        via: "Telegram",
        login_data: d.join("&")
      }));
    } catch (i) {}
    N("Đăng nhập Telegram thành công, chào " + n + "! Đang chuyển về cửa hàng…", "success");
    setTimeout(H, 600);
  };

  /* Telegram Mini App: tu nhan dien tai khoan Telegram */
  document.addEventListener("DOMContentLoaded", function () {
    try {
      var t = window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.user;
      if (!t) return;
      Telegram.WebApp.ready(); Telegram.WebApp.expand();
      var n = [t.first_name, t.last_name].filter(Boolean).join(" ") || t.username || "Khách Telegram";
      K();
      localStorage.setItem(U, JSON.stringify({
        name: n,
        username: t.username || ("tg" + t.id),
        telegram_id: t.id,
        photo_url: t.photo_url || null,
        via: "Telegram Mini App"
      }));
      H();
    } catch (i) {}
  });

  /* Khoi phuc phien: neu da co token thi xac thuc lai roi ve cua hang.
     "Khong ghi nho" (R = "0") + phien trinh duyet moi -> xoa token.
     Chi xoa token khi /me tra 401/403; loi mang thi giu token. */
  (function () {
    try { if (new URLSearchParams(location.search).get("manual") === "1") return; } catch (i) {}
    var m = false;
    try { m = !sessionStorage.getItem("anhdev_web_alive"); } catch (i) { m = false; }
    try { sessionStorage.setItem("anhdev_web_alive", "1"); } catch (i) {}
    var t = window.AnhDevAuth ? window.AnhDevAuth.loadToken() : null;
    if (m) {
      var q = null;
      try { q = localStorage.getItem(R); } catch (i) { q = null; }
      if (q === "0") { K(); t = null; }
    }
    if (!t) return;
    F("/api/auth/me").then(function () { H(); }).catch(function (a) {
      if (a && (a.status === 401 || a.status === 403)) K();
    });
  })();
})();

/* ==========================================================================
   Chú thích biến (QT-48) — biến 1 chữ cái cho logic nội bộ:
   A: API_BASE_URL (backend Render) | B: busy, dang gui (chong double-submit)
   C: ham xoa notice | D: ham dat trang thai busy | E: ham lay thong bao loi
   F: ham goi API JSON (fetch + timeout 60s) | G: ham xu ly sau khi auth xong
   H: ham chuyen ve index.html | K: ham xoa token web | M: mode ("login"/"register")
   N: ham hien notice | R: key localStorage "anhdev_web_remember"
   S: ham luu phien (token + co ghi nho) | T: key token web (localStorage neu ghi nho / sessionStorage neu khong)
   U: key localStorage "anhdev_user" (phien Telegram) | V: ham kiem tra form
   Y: ham hien loi chao + chuyen trang | c: o xac nhan mat khau
   f: form | g: nhom o xac nhan | l: nhan nut gui | o: o notice
   p: o mat khau | r: checkbox ghi nho | s: nut gui | u: o ten dang nhap
   v: khoi tuy chon dang nhap | w: vong xoay mini 14px | z: danh sach tab
   Bien cuc bo trong ham (a, b, d, e, g, h, i, j, k, m, n, q, t, x, y):
   dung lai theo pham vi ham — xem chu thich tai cho trong code.
   Mat khau KHONG bao gio luu vao localStorage/sessionStorage.
   ========================================================================== */
