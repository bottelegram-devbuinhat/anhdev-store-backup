/* account-white-exact-v1: white account layout, real profile data/handlers kept.
   Existing bottom navigation is intentionally not touched. */
(function () {
  "use strict";
  var totalsFor = "";
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return Number(n || 0).toLocaleString("vi-VN") + "đ"; }
  function parseMoney(s) {
    var n = Number(String(s || "").replace(/[^\d-]/g, ""));
    return isFinite(n) ? n : 0;
  }
  function token() {
    try {
      return sessionStorage.getItem("anhdev_web_token") ||
        localStorage.getItem("anhdev_web_token") || "";
    } catch (e) { return ""; }
  }
  function renameMenu() {
    var labels = { profile: "Thông tin cá nhân", logout: "Đăng Xuất" };
    Object.keys(labels).forEach(function (kind) {
      document.querySelectorAll('.aap-body .af-menu button[data-af="' + kind + '"]')
        .forEach(function (btn) {
          var spans = btn.querySelectorAll("span");
          var target = spans.length ? spans[spans.length - 1] : btn;
          if (target.textContent.trim() !== labels[kind]) target.textContent = labels[kind];
        });
    });
  }
  function referralNode(panel) {
    if (window.__awReferral && document.contains(window.__awReferral)) {
      return window.__awReferral;
    }
    var body = document.querySelector(".aap-body");
    if (!body) return null;
    var nodes = body.querySelectorAll("section,div");
    var best = null;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (panel.contains(n) || n.closest(".af-menu") || n.classList.contains("af-menu")) continue;
      var t = (n.textContent || "").toLowerCase();
      if (t.indexOf("hoa hồng") > -1 && t.length < 1200) {
        if (!best || t.length < (best.textContent || "").length) best = n;
      }
    }
    if (best) window.__awReferral = best;
    return best;
  }
  function loadTotals(card, balance) {
    var key = String(balance);
    if (totalsFor === key) return;
    var t = token();
    if (!t) return;
    totalsFor = key;
    fetch("/api/account-features/transactions?page_size=50", {
      headers: { Authorization: "Bearer " + t }
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !Array.isArray(d.items) || !document.contains(card)) return;
      var deposited = 0;
      d.items.forEach(function (x) {
        var amount = Number(x.amount || 0);
        if (amount > 0) deposited += amount;
      });
      var used = deposited - balance;
      var depEl = card.querySelector("[data-aw-deposited]");
      var usedEl = card.querySelector("[data-aw-used]");
      if (depEl) depEl.textContent = money(deposited);
      if (usedEl) usedEl.textContent = money(used);
    }).catch(function () { totalsFor = ""; });
  }
  function bindEdit(card) {
    var btn = card.querySelector("[data-aw-edit]");
    if (!btn || btn.dataset.awBound) return;
    btn.dataset.awBound = "1";
    btn.addEventListener("click", function () {
      var inputs = card.querySelectorAll("[data-aw-field]");
      var editing = btn.dataset.editing === "1";
      if (!editing) {
        btn.dataset.editing = "1";
        btn.textContent = "Lưu thông tin";
        inputs.forEach(function (input) {
          if (input.dataset.awField !== "username") input.removeAttribute("readonly");
        });
        var email = card.querySelector('[data-aw-field="email"]');
        if (email) email.focus();
        return;
      }
      btn.dataset.editing = "";
      btn.textContent = "Chỉnh sửa thông tin";
      inputs.forEach(function (input) { input.setAttribute("readonly", ""); });
      var msg = card.querySelector("[data-aw-msg]");
      if (msg) {
        msg.hidden = false;
        msg.textContent = "Hệ thống chưa có trường lưu Email/Số điện thoại nên chưa lưu hai mục này.";
      }
    });
  }
  function enhance() {
    renameMenu();
    var panel = document.getElementById("afPanel");
    if (!panel || panel.dataset.awDone) return;
    var table = panel.querySelector("table.af-table");
    if (!table) return;
    var rows = {}, order = [];
    table.querySelectorAll("tbody tr").forEach(function (tr) {
      var td = tr.querySelectorAll("td");
      if (td.length < 2) return;
      var k = td[0].textContent.trim();
      rows[k] = td[1].textContent.trim();
      order.push(k);
    });
    if (!rows["Tên đăng nhập"]) return;
    panel.dataset.awDone = "1";
    var balanceText = rows["Số dư"] || "0đ";
    var balance = parseMoney(balanceText);
    var metaKeys = order.filter(function (k) {
      return ["Tên đăng nhập", "Số dư", "Email", "Địa chỉ Email", "Số điện thoại"].indexOf(k) < 0;
    });
    var meta = metaKeys.map(function (k) {
      return "<div><span>" + esc(k) + "</span><b>" + esc(rows[k]) + "</b></div>";
    }).join("");
    var ref = referralNode(panel);
    panel.innerHTML =
      '<section class="aw-card"><div class="aw-card-head"><h4>Ví của tôi</h4></div>' +
      '<div class="aw-wallet-label">Số dư hiện tại</div>' +
      '<div class="aw-wallet-balance">' + esc(balanceText) + "</div>" +
      '<div class="aw-wallet-grid">' +
      "<div>Tổng tiền nạp<b data-aw-deposited>…</b></div>" +
      "<div>Số dư đã sử dụng<b data-aw-used>…</b></div></div>" +
      '<p class="aw-note">Tổng nạp tính từ 50 giao dịch gần nhất; đã sử dụng = tổng nạp − số dư hiện tại.</p></section>' +
      '<section class="aw-card" data-aw-profile><div class="aw-card-head">' +
      "<h4>Hồ sơ của bạn</h4>" +
      '<button type="button" class="aw-edit" data-aw-edit>Chỉnh sửa thông tin</button></div>' +
      '<div class="aw-fields">' +
      '<label>Tên đăng nhập<input data-aw-field="username" readonly value="' +
        esc(rows["Tên đăng nhập"]) + '"></label>' +
      '<label>Địa chỉ Email<input data-aw-field="email" type="email" readonly value="' +
        esc(rows["Địa chỉ Email"] || rows["Email"] || "") + '"></label>' +
      '<label>Số điện thoại<input data-aw-field="phone" type="tel" readonly value="' +
        esc(rows["Số điện thoại"] || "") + '"></label></div>' +
      (meta ? '<div class="aw-meta">' + meta + "</div>" : "") +
      '<p class="aw-msg" data-aw-msg hidden></p></section>';
    loadTotals(panel.querySelector(".aw-card"), balance);
    bindEdit(panel.querySelector("[data-aw-profile]"));
    if (ref) {
      var card = document.createElement("section");
      card.className = "aw-card";
      card.innerHTML = '<div class="aw-card-head"><h4>Hoa hồng &amp; giới thiệu</h4></div>';
      card.appendChild(ref);
      panel.appendChild(card);
    }
  }
  var timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var panel = document.getElementById("afPanel");
      if (panel && !panel.querySelector("table.af-table") &&
          !panel.querySelector("[data-aw-profile]")) {
        delete panel.dataset.awDone;
      }
      enhance();
    }, 120);
  }
  new MutationObserver(schedule).observe(document.documentElement,
    { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", schedule);
  schedule();
})();
