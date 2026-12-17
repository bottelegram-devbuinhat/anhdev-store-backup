/* Seller combo posting panel (2026-12-11). Backend /api/seller/combos
   already scopes every combo to the signed-in seller and draws only
   from that seller's own available stock. This file only adds the UI. */
(function () {
  "use strict";
  if (!/seller\.html/.test(location.pathname)) return;
  var API = (window.API_BASE_URL || window.API_BASE ||
    "https://api-shoplq.duckdns.org").replace(/\/$/, "");
  var loadedToken = "", loadingToken = "", categories = [];

  function jwtShape(v) {
    var m = String(v || "").match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
    return m ? m[0] : "";
  }
  function token() {
    try {
      if (!!window.AnhDevAuth) {
        var t = jwtShape((window.AnhDevAuth&&window.AnhDevAuth.claims?JSON.stringify(window.AnhDevAuth.claims()):''));
        if (t) return t;
      }
    } catch (e) {}
    var keys = ["anhdev_seller_token", "seller_token", "anhdev_web_token",
      "web_token", "token", "jwt"];
    var stores = [];
    try { stores.push(sessionStorage); } catch (e) {}
    try { stores.push(localStorage); } catch (e) {}
    for (var i = 0; i < stores.length; i++) {
      for (var k = 0; k < keys.length; k++) {
        var v = "";
        try { v = stores[i].getItem(keys[k]) || ""; } catch (e) {}
        var found = jwtShape(v);
        if (found) return found;
      }
    }
    return "";
  }
  function req(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign(
      { Authorization: "Bearer " + token() }, opts.headers || {});
    if (opts.body && typeof opts.body === "object") {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return { ok: false }; })
        .then(function (d) { d._status = r.status; return d; });
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function field(label, input, hint) {
    var wrap = el("label", "sc-field");
    wrap.appendChild(el("span", "sc-label", label));
    wrap.appendChild(input);
    if (hint) wrap.appendChild(el("small", "sc-hint", hint));
    return wrap;
  }
  function input(id, type, value, min) {
    var n = el("input", "sc-input");
    n.id = id; n.type = type || "text";
    if (value != null) n.value = value;
    if (min != null) n.min = min;
    return n;
  }
  function money(v) {
    return Number(v || 0).toLocaleString("vi-VN") + "đ";
  }

  var box = el("section", "seller-combos");
  box.id = "sellerComboManager";
  box.hidden = true;
  box.setAttribute("aria-hidden", "true");
  box.appendChild(el("h2", "sc-title", "Đăng combo acc"));
  box.appendChild(el("p", "sc-sub",
    "Combo lấy acc khả dụng trong gian hàng của bạn. Acc combo không hoàn tiền."));
  var notice = el("div", "sc-notice"); notice.hidden = true; box.appendChild(notice);

  var form = el("div", "sc-grid");
  var name = input("scName"); name.maxLength = 120;
  var gameName = input("scGameName"); gameName.maxLength = 60;
  gameName.placeholder = "Vd: FC Mobile, Liên Quân";
  name.placeholder = "Vd: Combo 5 acc Random";
  var qty = input("scQty", "number", 5, 1);
  var price = input("scPrice", "number", "", 1);
  price.placeholder = "Vd: 10000";
  var original = input("scOriginal", "number", "", 0);
  original.placeholder = "Để trống nếu không giảm";
  var kind = el("select", "sc-input"); kind.id = "scKind";
  [["random", "Acc Random"], ["info", "Acc sẵn thông tin"],
   ["white", "Acc trắng thông tin"]].forEach(function (pair) {
    var o = el("option", "", pair[1]); o.value = pair[0]; kind.appendChild(o);
  });
  var poolCategory = input("scPoolCategory");
  poolCategory.maxLength = 100;
  poolCategory.placeholder = "Để trống = mọi acc cùng loại";
  var category = el("select", "sc-input"); category.id = "scCategory";
  var active = input("scActive", "checkbox"); active.checked = true;
  var checkBan = input("scCheckBan", "checkbox"); checkBan.checked = true;
  var isNew = input("scIsNew", "checkbox");
  var newDays = input("scNewDays", "number", 7, 1); newDays.max = 365;

  form.appendChild(field("Tên combo", name));
  form.appendChild(field("Tên game *", gameName, "Seller tự nhập; card combo sẽ hiện đúng tên game này."));
  form.appendChild(field("Số acc / combo", qty));
  form.appendChild(field("Giá bán (đ)", price));
  form.appendChild(field("Giá gốc (đ)", original));
  form.appendChild(field("Loại acc trong kho", kind));
  form.appendChild(field("Nhóm acc trong kho", poolCategory,
    "Chỉ điền khi acc của bạn có nhóm riêng; phải khớp đúng nhóm đã đăng."));
  form.appendChild(field("Danh mục hiển thị", category,
    "Danh mục riêng của gian hàng; có thể để Tất Cả."));
  var checkWrap = el("label", "sc-check");
  checkWrap.appendChild(checkBan);
  checkWrap.appendChild(el("span", "", "Cho khách mua thêm check ban"));
  form.appendChild(checkWrap);
  form.appendChild(el("p", "sc-meta", "Bật thì khách tự tích khi mua, phí tự tính theo giá toàn cục/acc. Tắt cho acc game khác không check được. Acc combo không hoàn tiền."));
  var newWrap = el("label", "sc-check");
  newWrap.appendChild(isNew);
  newWrap.appendChild(el("span", "", "Nhãn NEW"));
  form.appendChild(newWrap);
  form.appendChild(field("NEW trong (ngày)", newDays, "1–365 ngày, hết hạn nhãn tự tắt."));
  var activeWrap = el("label", "sc-check");
  activeWrap.appendChild(active);
  activeWrap.appendChild(el("span", "", "Đang bán"));
  form.appendChild(activeWrap);
  box.appendChild(form);

  var create = el("button", "sc-primary", "+ Đăng combo");
  create.type = "button";
  box.appendChild(create);
  var msg = el("div", "sc-msg"); box.appendChild(msg);
  box.appendChild(el("h3", "sc-heading", "Combo của gian hàng"));
  var list = el("div", "sc-list", "Đang tải…"); box.appendChild(list);

  function say(text) { msg.textContent = text || ""; }
  function setControls(on) {
    box.querySelectorAll("input,select,button").forEach(function (n) {
      n.disabled = !on;
    });
  }
  function dashboardVisible() {
    var dash = document.querySelector("#dashSec");
    var login = document.querySelector("#loginSec");
    return !!(dash && !dash.hidden && !dash.classList.contains("hidden") &&
      (!login || login.hidden || login.classList.contains("hidden")));
  }
  function mount() {
    var dash = document.querySelector("#dashSec");
    if (!dash) return false;
    if (!dash.contains(box)) dash.appendChild(box);
    return true;
  }
  function hide() {
    if (box.hidden) return;
    box.hidden = true;
    box.setAttribute("aria-hidden", "true");
    loadedToken = ""; categories = [];
    list.textContent = ""; say("");
    notice.hidden = true; notice.textContent = "";
  }
  function fillCategories() {
    category.textContent = "";
    var all = el("option", "", "Tất Cả"); all.value = "";
    category.appendChild(all);
    categories.forEach(function (c) {
      var o = el("option", "", c.name); o.value = c.id;
      category.appendChild(o);
    });
  }
  function assignCategory(comboId, categoryId) {
    if (!categoryId) return Promise.resolve({ ok: true });
    return req("/api/seller/categories/assign", {
      method: "POST",
      body: { category_id: Number(categoryId), combo_ids: [comboId] }
    });
  }
  function render(combos) {
    list.textContent = "";
    if (!combos.length) {
      list.appendChild(el("p", "sc-empty", "Chưa có combo nào."));
      return;
    }
    combos.forEach(function (c) {
      var card = el("div", "sc-card");
      var head = el("div", "sc-card-head");
      head.appendChild(el("strong", "", c.name));
      head.appendChild(el("span", "sc-badge",
        c.active ? "Đang bán" : "Đã tắt"));
      card.appendChild(head);
      card.appendChild(el("p", "sc-meta",
        c.qty + " acc/combo · " + money(c.price) + " · còn " +
        (c.available_combos || 0) + " combo (" +
        (c.pool_available || 0) + " acc phù hợp)"));
      card.appendChild(el("p", "sc-meta",
        "Loại: " + c.kind +
        (c.category ? " · Nhóm kho: " + c.category : "") +
(c.check_ban_enabled === false
          ? " · Check ban: Tắt"
          : " · Check ban: +" + money(c.check_ban_price) + " (" + money(c.check_ban_price_per_acc || 200) + "/acc)") +
        (c.is_new ? " · NEW" + (c.new_until ? " đến " + (window.AnhDevTime ? AnhDevTime.vnDate(c.new_until) : String(c.new_until).slice(0, 10)) /* server-time-vn-v1 */ : "") : "")));
      var row = el("div", "sc-row");
      var sel = el("select", "sc-input");
      var all = el("option", "", "Tất Cả"); all.value = "";
      sel.appendChild(all);
      categories.forEach(function (cat) {
        var o = el("option", "", cat.name); o.value = cat.id;
        if (Number(c.category_id) === Number(cat.id)) o.selected = true;
        sel.appendChild(o);
      });
      var assign = el("button", "sc-secondary", "Gán danh mục");
      assign.type = "button";
      assign.onclick = function () {
        if (!sel.value) { say("Chọn danh mục riêng để gán."); return; }
        assign.disabled = true;
        assignCategory(c.id, sel.value).then(function (r) {
          say(r.ok ? "Đã gán combo vào danh mục."
            : (r.message || "Gán danh mục thất bại."));
          load(true);
        }).catch(function () {
          assign.disabled = false; say("Lỗi mạng khi gán danh mục.");
        });
      };
      var del = el("button", "sc-danger", "Xóa");
      del.type = "button";
      del.onclick = function () {
        if (!confirm("Xóa combo này? Đơn đã mua không bị ảnh hưởng.")) return;
        del.disabled = true;
        req("/api/seller/combos/" + c.id, { method: "DELETE" })
          .then(function (r) {
            say(r.ok ? "Đã xóa combo." : (r.message || "Xóa thất bại."));
            load(true);
          }).catch(function () {
            del.disabled = false; say("Lỗi mạng khi xóa combo.");
          });
      };
      var editRow = el("div", "sc-row");
      var chk = input("", "checkbox"); chk.checked = c.check_ban_enabled !== false;
      var chkWrap = el("label", "sc-check"); chkWrap.appendChild(chk);
      chkWrap.appendChild(el("span", "", "Check ban"));
      var nw = input("", "checkbox"); nw.checked = !!c.is_new;
      var nwWrap = el("label", "sc-check"); nwWrap.appendChild(nw);
      nwWrap.appendChild(el("span", "", "NEW"));
      var nd = input("", "number", 7, 1); nd.max = 365; nd.style.width = "76px";
      if (c.new_until) {
        var ms = (window.AnhDevTime ? AnhDevTime.parse(c.new_until) : Date.parse(String(c.new_until).replace(" ", "T") + "Z")) - (window.AnhDevTime ? AnhDevTime.now() : Date.now()); /* server-time-vn-v1 */
        nd.value = Math.min(365, Math.max(1, Math.ceil(ms / 86400000) || 7));
      }
      var gn = input("", "text"); gn.maxLength = 60; gn.value = c.game_name || "";
      gn.placeholder = "Tên game"; gn.style.width = "150px";
      var save = el("button", "sc-secondary", "Lưu check/NEW");
      save.type = "button";
      save.onclick = function () {
        var days = Number(nd.value);
        if (gn.value.trim().length < 2 || gn.value.trim().length > 60 || /[<>]/.test(gn.value)) {
          say("Nhập Tên game (2–60 ký tự)."); return;
        }
        if (nw.checked && (!Number.isInteger(days) || days < 1 || days > 365)) {
          say("NEW phải từ 1 đến 365 ngày."); return;
        }
        save.disabled = true;
        req("/api/seller/combos/" + c.id, { method: "PATCH", body: {
          game_name: gn.value.trim(), check_ban_enabled: chk.checked, is_new: nw.checked, new_days: days
        } }).then(function (r) {
          say(r.ok ? "Đã lưu check ban/NEW." : (r.message || "Lưu thất bại."));
          load(true);
        }).catch(function () {
          save.disabled = false; say("Lỗi mạng khi lưu.");
        });
      };
      editRow.appendChild(gn); editRow.appendChild(chkWrap); editRow.appendChild(nwWrap);
      editRow.appendChild(nd); editRow.appendChild(save);
      card.appendChild(editRow);
      row.appendChild(sel); row.appendChild(assign); row.appendChild(del);
      card.appendChild(row);
      list.appendChild(card);
    });
  }
  function load(force) {
    var t = token();
    if (!t || !dashboardVisible()) { hide(); return; }
    if (loadingToken === t) return;
    if (!force && loadedToken === t) return;
    loadingToken = t;
    box.hidden = false;
    box.removeAttribute("aria-hidden");
    Promise.all([
      req("/api/seller/combos"),
      req("/api/seller/categories").catch(function () { return { ok: false }; })
    ]).then(function (results) {
      if (token() !== t || !dashboardVisible()) { hide(); return; }
      var d = results[0], cats = results[1];
      if (!d.ok) {
        if (d._status === 401) { hide(); return; }
        notice.hidden = false;
        notice.textContent = d._status === 403
          ? "Chỉ tài khoản seller mới đăng combo được."
          : (d.message || "Không tải được combo.");
        setControls(false);
        list.textContent = "";
        loadedToken = t;
        return;
      }
      notice.hidden = true;
      categories = cats && cats.ok ? (cats.categories || []) : [];
      fillCategories();
      setControls(true);
      render(d.combos || []);
      loadedToken = t;
    }).catch(function () {
      if (token() !== t || !dashboardVisible()) { hide(); return; }
      notice.hidden = false;
      notice.textContent = "Lỗi mạng khi tải combo — tải lại trang để thử lại.";
      setControls(false);
    }).finally(function () {
      if (loadingToken === t) loadingToken = "";
    });
  }
  function sync() {
    mount();
    if (!dashboardVisible() || !token()) { hide(); return; }
    load(false);
  }

  create.onclick = function () {
    var payload = {
      name: name.value.trim(),
      game_name: gameName.value.trim(),
      qty: Number(qty.value),
      price: Number(price.value),
      kind: kind.value,
      category: poolCategory.value.trim(),
      active: active.checked,
      check_ban_enabled: checkBan.checked,
      is_new: isNew.checked,
      new_days: Number(newDays.value)
    };
    if (original.value !== "") payload.original_price = Number(original.value);
    if (!payload.name) { say("Nhập tên combo."); return; }
    if (payload.game_name.length < 2 || payload.game_name.length > 60 || /[<>]/.test(payload.game_name)) {
      say("Nhập Tên game (2–60 ký tự)."); return;
    }
    if (!Number.isInteger(payload.qty) || payload.qty < 1) {
      say("Số acc / combo phải từ 1."); return;
    }
    if (payload.is_new && (!Number.isInteger(payload.new_days) ||
        payload.new_days < 1 || payload.new_days > 365)) {
      say("NEW phải từ 1 đến 365 ngày."); return;
    }
    if (!Number.isInteger(payload.price) || payload.price < 1) {
      say("Giá bán phải lớn hơn 0."); return;
    }
    if (payload.original_price != null &&
        (!Number.isInteger(payload.original_price) ||
         payload.original_price < payload.price)) {
      say("Giá gốc phải lớn hơn hoặc bằng giá bán."); return;
    }
    create.disabled = true;
    say("Đang đăng combo…");
    req("/api/seller/combos", { method: "POST", body: payload })
      .then(function (r) {
        if (!r.ok) throw new Error(r.message || "Đăng combo thất bại.");
        return assignCategory(r.combo.id, category.value)
          .then(function (a) {
            if (a.ok) return r;
            return req("/api/seller/combos/" + r.combo.id,
              { method: "DELETE" }).then(function () {
                throw new Error(a.message ||
                  "Gán danh mục thất bại, combo chưa được đăng.");
              });
          });
      }).then(function () {
        say("Đã đăng combo.");
        name.value = ""; gameName.value = ""; price.value = ""; original.value = ""; checkBan.checked = true; isNew.checked = false; newDays.value = 7;
        load(true);
      }).catch(function (e) {
        say(e.message || "Đăng combo thất bại.");
      }).finally(function () { create.disabled = false; });
  };

  var timer = null, authObserver = null, bootObserver = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null; observe(); sync();
    }, 50);
  }
  function observe() {
    if (!window.MutationObserver) return;
    var dash = document.querySelector("#dashSec");
    var login = document.querySelector("#loginSec");
    if (dash && login) {
      if (bootObserver) { bootObserver.disconnect(); bootObserver = null; }
      if (!authObserver) {
        authObserver = new MutationObserver(schedule);
        authObserver.observe(dash, {
          attributes: true, attributeFilter: ["class", "hidden"] });
        authObserver.observe(login, {
          attributes: true, attributeFilter: ["class", "hidden"] });
      }
    } else if (!bootObserver && document.body) {
      bootObserver = new MutationObserver(schedule);
      bootObserver.observe(document.body, { childList: true });
    }
  }
  mount(); observe(); sync();
  document.addEventListener("anhdev:auth", schedule);
  window.addEventListener("storage", schedule);
})();
/* seller-combo-posting-v1 */

/* combo-check-price-per-acc-v1 */

/* combo-check-cleanup-v1 */

/* combo-check-toggle-v1 */

/* product-card-game-label-v1 */
