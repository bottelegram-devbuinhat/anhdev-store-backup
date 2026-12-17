/* Category manager panel for admin.html / seller.html (2026-12-11).
   UI refresh: emerald/gold card layout, readable labels, responsive.
   Logic unchanged from category-system + category-grid-fix-v1. */
(function () {
  "use strict";
  var seller = /seller\.html/.test(location.pathname);
  var BASE = seller ? "/api/seller/categories" : "/api/admin/categories";
  var API = (window.API_BASE_URL || window.API_BASE ||
    "https://api-shoplq.duckdns.org").replace(/\/$/, "");

  function jwtShape(v) {
    var m = String(v || "").match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
    return m ? m[0] : "";
  }
  function token() {
    try {
      if (window.AnhDevAuth && window.AnhDevAuth.hasSession &&
          window.AnhDevAuth.hasSession()) return "session"; /* admin-auth-bridge-fix-v1 */
    } catch (e) {}
    var keys = ["anhdev_web_token", "anhdev_admin_token",
                "anhdev_seller_token", "web_token", "admin_token",
                "seller_token", "token", "jwt"];
    var stores = [];
    try { stores.push(sessionStorage); } catch (e) {}
    try { stores.push(localStorage); } catch (e) {}
    for (var i = 0; i < stores.length; i++) {
      for (var k = 0; k < keys.length; k++) {
        var v = "";
        try { v = stores[i].getItem(keys[k]) || ""; } catch (e) {}
        var t2 = jwtShape(v);
        if (t2) return t2;
      }
    }
    for (var a = 0; a < stores.length; a++) {
      try {
        for (var j = 0; j < stores[a].length; j++) {
          var t3 = jwtShape(stores[a].getItem(stores[a].key(j)));
          if (t3) return t3;
        }
      } catch (e) {}
    }
    return "";
  }
  function req(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({}, opts.headers || {});
    var _tk = token();
    if (_tk && _tk !== "session")
      opts.headers.Authorization = "Bearer " + _tk; /* admin-auth-bridge-fix-v1 */
    if (opts.body && typeof opts.body === "object" &&
        !(opts.body instanceof FormData)) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    if (ctrl) opts.signal = ctrl.signal;
    var _fetch = (window.AnhDevAuth && window.AnhDevAuth.fetch)
      ? function (u, o) { return window.AnhDevAuth.fetch(u, o); }
      : fetch;
    return _fetch(API + path, opts).then(function (r) { /* admin-auth-bridge-fix-v1 */
      if (timer) clearTimeout(timer);
      return r.json().catch(function () {
        return { ok: false, message: "Lỗi " + r.status };
      }).then(function (d) { d._status = r.status; return d; });
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    }); /* category-grid-fix-v1 */
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
               "'": "&#39;" }[c];
    });
  }

  /* ---- scoped styles (emerald / champagne gold) ---- */
  /* styles: assets/category-admin.css (CSP-safe external stylesheet) */
  

  var box = document.createElement("section");
  box.id = "categoryManager";
  box.hidden = true;
  box.setAttribute("aria-hidden", "true"); /* category-panel-auth-hide-v1 category-panel-perf-fix-v1 */
  var lastToken = null, loadInFlightToken = "", loadedToken = "";
  var loadQueued = false, syncTimer = null;
  var authObserver = null, bootObserver = null;
  box.innerHTML =
    "<div class='cm-head'><div class='cm-badge'>🗂️</div><div>" +
    "<h2>Danh mục sản phẩm" + (seller ? " của shop" : "") + "</h2>" +
    "<p class='cm-sub'>" + (seller
      ? "Danh mục riêng của gian hàng — khách bấm danh mục để lọc acc/combo của bạn."
      : "Danh mục toàn shop — khách bấm danh mục ở trang chủ để lọc sản phẩm.") +
    "</p></div></div>" +

    "<div class='cm-sec'><h3>Danh sách danh mục</h3>" +
    "<div id='catList'><div class='cm-empty'>Đang tải…</div></div></div>" +

    "<div class='cm-sec'><h3>Thêm danh mục mới</h3>" +
    "<div class='cm-form'>" +
    "<div><label class='cm-lab' for='catName'>Tên danh mục</label>" +
    "<input id='catName' type='text' placeholder='Vd: SOURCE &amp; TUT GIÁ RẺ'></div>" +
    "<div><label class='cm-lab' for='catOrder'>Thứ tự</label>" +
    "<input id='catOrder' type='number' value='0'>" +
    "<div class='cm-hint'>Số nhỏ hiện trước</div></div>" +
    "<button id='catAdd' class='cm-primary'>+ Thêm danh mục</button>" +
    "</div></div>" +

    "<div class='cm-sec'><h3>Gán sản phẩm / combo vào danh mục</h3>" +
    "<div class='cm-assign'>" +
    "<div class='cm-wide'><label class='cm-lab' for='catAssignSel'>Danh mục đích</label>" +
    "<select id='catAssignSel'></select></div>" +
    "<div><label class='cm-lab' for='catCodes'>Mã acc</label>" +
    "<textarea id='catCodes' placeholder='Mỗi dòng 1 mã&#10;Vd: LQ0001'></textarea>" +
    "<div class='cm-hint'>Dán nhiều mã, mỗi mã một dòng</div></div>" +
    "<div><label class='cm-lab' for='catComboIds'>ID combo</label>" +
    "<input id='catComboIds' type='text' placeholder='Vd: 3, 5, 8'>" +
    "<div class='cm-hint'>Nhiều ID cách nhau dấu phẩy</div></div>" +
    "<div class='cm-wide'><button id='catAssign' class='cm-gold'>Gán vào danh mục</button></div>" +
    "</div></div>" +
    "<div id='catMsg' role='status'></div>";
  function dashboardVisible() {
    var dash = document.querySelector("#dashSec");
    var login = document.querySelector("#loginSec");
    return !!(dash && !dash.hidden && !dash.classList.contains("hidden") &&
      (!login || login.hidden || login.classList.contains("hidden")));
  }
  function mountPanel() {
    var dash = document.querySelector("#dashSec");
    if (!dash) return false;
    var features = dash.querySelector("#sec-features");
    if (features && features.parentNode) {
      if (box.parentNode !== features.parentNode ||
          box.previousSibling !== features) {
        features.parentNode.insertBefore(box, features.nextSibling);
      }
    } else if (!dash.contains(box)) {
      dash.appendChild(box);
    }
    return true;
  }
  function scheduleSync() {
    if (syncTimer) return;
    syncTimer = setTimeout(function () {
      syncTimer = null;
      observeAuthSections();
      syncVisibility(true);
    }, 50);
  }
  function observeAuthSections() {
    if (!window.MutationObserver) return;
    var dash = document.querySelector("#dashSec");
    var login = document.querySelector("#loginSec");
    if (dash && login) {
      if (bootObserver) { bootObserver.disconnect(); bootObserver = null; }
      if (!authObserver) {
        authObserver = new MutationObserver(scheduleSync);
        authObserver.observe(dash, {
          attributes: true, attributeFilter: ["class", "hidden"]
        });
        authObserver.observe(login, {
          attributes: true, attributeFilter: ["class", "hidden"]
        });
      }
    } else if (!bootObserver && document.body) {
      bootObserver = new MutationObserver(scheduleSync);
      bootObserver.observe(document.body, { childList: true });
    }
  }
  mountPanel();
  observeAuthSections();
  /* category-panel-ui-fix-v1 */
  var msg = box.querySelector("#catMsg");
  function say(t) { msg.textContent = t; }
  function notice(t) {
    box.querySelector("#catList").innerHTML =
      "<div class='cm-notice'>" + esc(t) + "</div>";
  }
  function clearPanel() {
    box.querySelector("#catList").innerHTML = "";
    box.querySelector("#catAssignSel").innerHTML = "";
    ["#catName", "#catCodes", "#catComboIds"].forEach(function (s) {
      box.querySelector(s).value = "";
    });
    say("");
  }
  function hidePanel() {
    if (box.hidden) return;
    box.hidden = true;
    box.setAttribute("aria-hidden", "true");
    loadedToken = "";
    loadQueued = false;
    lastToken = null;
    clearPanel();
  }
  function syncVisibility(shouldLoad) {
    mountPanel();
    var t = token();
    if (!dashboardVisible() || !t) { hidePanel(); return false; }
    var wasHidden = box.hidden;
    if (wasHidden) {
      box.hidden = false;
      box.removeAttribute("aria-hidden");
    }
    if (shouldLoad && (wasHidden || t !== loadedToken)) load();
    return true;
  }

  function processImage(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type || "")) {
        reject(new Error("format")); return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var side = Math.min(img.naturalWidth, img.naturalHeight);
          if (!side) throw new Error("empty");
          var canvas = document.createElement("canvas");
          canvas.width = 256; canvas.height = 256;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#eef4ff";
          ctx.fillRect(0, 0, 256, 256);
          ctx.drawImage(img, (img.naturalWidth - side) / 2,
                        (img.naturalHeight - side) / 2, side, side,
                        0, 0, 256, 256);
          URL.revokeObjectURL(url);
          canvas.toBlob(function (blob) {
            if (blob && blob.type === "image/webp") resolve(blob);
            else canvas.toBlob(function (png) {
              if (png) resolve(png);
              else if (file.size <= 5 * 1024 * 1024) resolve(file);
              else reject(new Error("canvas"));
            }, "image/png");
          }, "image/webp", 0.82);
        } catch (e) {
          URL.revokeObjectURL(url);
          if (file.size <= 5 * 1024 * 1024) resolve(file);
          else reject(e);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("decode"));
      };
      img.src = url;
    });
  }

  /* lastToken state declared above */
  function setControls(on) {
    box.querySelectorAll("#catName,#catOrder,#catAdd,#catAssignSel," +
      "#catCodes,#catComboIds,#catAssign").forEach(function (el) {
      el.disabled = !on;
    });
    box.classList.toggle("cm-disabled", !on);
  }
  function finishLoad(t, ok) {
    if (loadInFlightToken === t) loadInFlightToken = "";
    if (ok && token() === t && dashboardVisible()) loadedToken = t;
    if (loadQueued) {
      loadQueued = false;
      if (token() === t && dashboardVisible()) load(true);
    }
  }
  function load(force) {
    var t = token();
    if (!t || !dashboardVisible()) { hidePanel(); return; }
    if (loadInFlightToken === t) {
      if (force) loadQueued = true;
      return;
    }
    if (!force && loadedToken === t) { lastToken = t; return; }
    lastToken = t;
    loadInFlightToken = t;
    if (box.hidden) {
      box.hidden = false;
      box.removeAttribute("aria-hidden");
    }
    req(BASE).then(function (d) {
      if (!dashboardVisible() || token() !== t) {
        finishLoad(t, false); hidePanel(); return;
      }
      if (!d.ok) {
        if (d._status === 401 || (!seller && d._status === 403)) {
          finishLoad(t, false); hidePanel(); return;
        }
        if (seller && (d.error === "seller_only" || d._status === 403)) {
          notice("👁️ Bạn đang xem bằng quyền admin — danh mục riêng chỉ " +
            "seller quản lý được. Danh mục toàn shop quản lý ở trang Admin.");
        } else {
          notice(d.message || "Không tải được danh mục (đăng nhập lại?).");
        }
        setControls(false);
        finishLoad(t, !!(seller &&
          (d.error === "seller_only" || d._status === 403)));
        return;
      }
      setControls(true);
      var list = box.querySelector("#catList");
      var sel = box.querySelector("#catAssignSel");
      sel.innerHTML = "";
      var cards = d.categories.map(function (c) {
        sel.innerHTML += "<option value='" + c.id + "'>" + esc(c.name) + "</option>";
        return "<div class='cm-card'>" +
          "<div class='cm-card-top'>" +
          (c.image_url
            ? "<img class='cm-thumb' alt='' src='" + API + c.image_url + "'>"
            : "<span class='cm-thumb'>🗂️</span>") +
          "<div><div style='font-weight:800;color:#17233b'>" + esc(c.name) + "</div>" +
          "<div class='cm-counts'>" + (c.stock_count || 0) + " acc · " +
          (c.combo_count || 0) + " combo</div></div></div>" +
          "<div class='cm-row'>" +
          "<div class='cm-grow'><label class='cm-lab'>Tên danh mục</label>" +
          "<input type='text' data-name='" + c.id + "' value='" + esc(c.name) + "'></div>" +
          "<div class='cm-order'><label class='cm-lab'>Thứ tự</label>" +
          "<input type='number' data-order='" + c.id + "' value='" + c.sort_order + "'></div>" +
          "</div>" +
          "<div class='cm-actions'>" +
          "<label class='cm-upload'>🖼️ Tải ảnh<input data-img='" + c.id +
          "' type='file' accept='image/jpeg,image/png,image/webp,image/gif' hidden></label>" +
          "<button class='cm-primary' data-save='" + c.id + "'>Lưu</button>" +
          "<button class='cm-danger' data-del='" + c.id + "'>Xóa</button>" +
          "</div></div>";
      }).join("");
      list.innerHTML = cards
        ? "<div class='cm-grid'>" + cards + "</div>"
        : "<div class='cm-empty'>Chưa có danh mục nào — thêm ở mục bên dưới.</div>";
      list.querySelectorAll("[data-save]").forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute("data-save");
          req(BASE + "/" + id, { method: "PATCH", body: {
            name: list.querySelector("[data-name='" + id + "']").value,
            sort_order: +list.querySelector("[data-order='" + id + "']").value || 0
          } }).then(function (r) { say(r.ok ? "Đã lưu." : r.message); load(true); });
        };
      });
      list.querySelectorAll("[data-del]").forEach(function (b) {
        b.onclick = function () {
          if (!confirm("Xóa danh mục? Sản phẩm/combo sẽ về Tất Cả.")) return;
          req(BASE + "/" + b.getAttribute("data-del"), { method: "DELETE" })
            .then(function (r) { say(r.ok ? "Đã xóa." : r.message); load(true); });
        };
      });
      list.querySelectorAll("[data-img]").forEach(function (inp) {
        inp.onchange = function () {
          if (!inp.files[0]) return;
          var file = inp.files[0];
          say("Đang cắt vuông + thu nhỏ ảnh 256×256…");
          processImage(file).then(function (blob) {
            var fd = new FormData();
            fd.append("image", blob, "category." +
              (blob.type === "image/png" ? "png" : "webp"));
            return req(BASE + "/" + inp.getAttribute("data-img") + "/image",
                       { method: "POST", body: fd });
          }).then(function (r) {
            say(r.ok ? "Đã đổi ảnh." : (r.message || "Tải ảnh thất bại."));
            load(true);
          }).catch(function () { say("Ảnh không đọc được."); });
        };
      });
      finishLoad(t, true);
    }).catch(function () {
      finishLoad(t, false);
      if (!dashboardVisible() || token() !== t) { hidePanel(); return; }
      notice("Lỗi mạng khi tải danh mục — tải lại trang để thử lại.");
      setControls(false);
    });
  }
  box.querySelector("#catAdd").onclick = function () {
    req(BASE, { method: "POST", body: {
      name: box.querySelector("#catName").value,
      sort_order: +box.querySelector("#catOrder").value || 0
    } }).then(function (r) {
      say(r.ok ? "Đã thêm danh mục." : r.message);
      box.querySelector("#catName").value = "";
      load(true);
    });
  };
  box.querySelector("#catAssign").onclick = function () {
    var codes = box.querySelector("#catCodes").value.split(/[\s,]+/)
      .filter(Boolean);
    var combos = box.querySelector("#catComboIds").value.split(/[\s,]+/)
      .filter(Boolean).map(Number);
    req(BASE + "/assign", { method: "POST", body: {
      category_id: +box.querySelector("#catAssignSel").value,
      stock_codes: codes, combo_ids: combos
    } }).then(function (r) {
      say(r.ok ? ("Đã gán " + r.stock_updated + "/" + r.stock_requested +
        " acc, " + r.combos_updated + "/" + r.combos_requested + " combo.")
        : r.message);
      load(true);
    });
  };
  syncVisibility(true);
  document.addEventListener("anhdev:auth", scheduleSync);
  window.addEventListener("storage", scheduleSync);
})();

/* category-panel-color-v1 */
