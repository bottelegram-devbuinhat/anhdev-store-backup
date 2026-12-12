/* order-detail-backup-fix-v1
   Xem -> resource rows + copy, owner/admin only (server enforces).
   Resource text is rendered with textContent only, never innerHTML,
   never logged, and cleared from the DOM when the dialog closes. */
(function () {
  "use strict";
  var API = (window.ANHDEV_BACKEND_URL || window.API_BASE_URL ||
             "https://api-shoplq.duckdns.org").replace(/\/$/, "");
  var admin = /admin\.html/.test(location.pathname);

  function token() {
    try {
      if (typeof window.__anhdevToken === "function") {
        var t = window.__anhdevToken();
        if (t) return t;
      }
    } catch (e) { /* fall through to storage */ }
    try {
      return sessionStorage.getItem("anhdev_web_token") ||
             localStorage.getItem("anhdev_web_token") || "";
    } catch (e) { return ""; }
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function copyText(text, btn) {
    function done() {
      var old = btn.textContent;
      btn.textContent = "Đã chép";
      setTimeout(function () { btn.textContent = old; }, 1200);
    }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { btn.textContent = "Chép thủ công"; }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else { fallback(); }
  }

  function close(modal) {
    modal.remove(); /* drops resource text from the DOM */
    document.removeEventListener("keydown", onKey, true);
  }
  function onKey(ev) {
    if (ev.key === "Escape") {
      var m = document.getElementById("odrModal");
      if (m) close(m);
    }
  }

  function showDetail(data) {
    var old = document.getElementById("odrModal");
    if (old) old.remove();
    var order = data.order || {};
    var resources = data.resources || [];

    var modal = el("div", "odr-modal");
    modal.id = "odrModal";
    var dialog = el("div", "odr-dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");

    var closeBtn = el("button", "odr-close", "×");
    closeBtn.setAttribute("aria-label", "Đóng");
    closeBtn.onclick = function () { close(modal); };
    dialog.appendChild(closeBtn);
    dialog.appendChild(el("h3", null,
      "Chi tiết đơn " + (order.transaction_code || "")));

    var table = el("table", "odr-table");
    var thead = el("thead");
    var htr = el("tr");
    ["#", "Thông tin tài nguyên", "Thao tác"].forEach(function (h) {
      htr.appendChild(el("th", null, h));
    });
    thead.appendChild(htr);
    table.appendChild(thead);

    var tbody = el("tbody");
    if (!resources.length) {
      var tr0 = el("tr");
      var td0 = el("td", "odr-muted", "Chưa có tài nguyên");
      td0.colSpan = 3;
      tr0.appendChild(td0);
      tbody.appendChild(tr0);
    }
    resources.forEach(function (r, i) {
      var tr = el("tr");
      tr.appendChild(el("td", null, String(i + 1)));
      var info = el("td");
      var act = el("td");
      if (r.locked || !r.resource) {
        info.appendChild(el("span", "odr-muted",
          r.note || "Chưa mở được thông tin tài nguyên"));
      } else {
        var code = el("code", "odr-resource");
        code.textContent = r.resource; /* textContent only */
        info.appendChild(code);
        var btn = el("button", "odr-copy", "Sao Chép");
        btn.onclick = function () { copyText(r.resource, btn); };
        act.appendChild(btn);
      }
      if (r.code) info.appendChild(el("div", "odr-muted", r.code));
      tr.appendChild(info);
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    dialog.appendChild(table);
    modal.appendChild(dialog);
    modal.onclick = function (ev) { if (ev.target === modal) close(modal); };
    document.body.appendChild(modal);
    document.addEventListener("keydown", onKey, true);
  }

  function openDetail(id, btn) {
    var base = admin ? "/api/admin/order-history" : "/api/order-history";
    var headers = {};
    var t = token();
    if (t) headers.Authorization = "Bearer " + t;
    if (btn) btn.disabled = true;
    fetch(API + base + "/" + encodeURIComponent(id), {
      method: "GET", headers: headers,
      credentials: "include", cache: "no-store"
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.message || d.error || ("HTTP " + r.status));
        return d;
      });
    }).then(showDetail).catch(function (e) {
      /* Message only; never log response bodies or resource values. */
      alert("Không mở được chi tiết đơn: " + e.message);
    }).then(function () { if (btn) btn.disabled = false; });
  }

  /* Capture phase: take over Xem buttons from older order-history builds
     (backup modal showed summary only) without touching Tải/Xoá. */
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-view]") : null;
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    openDetail(b.dataset.view, b);
  }, true);
})();
