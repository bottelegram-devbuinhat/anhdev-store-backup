/* admin-status-suggest-v1
   Anh 2026-12-14: (1) "mấy cái trạng thái lúc hiện lúc ko" in Nhật ký
   admin — semantic audit rows (maintenance_on, stock_check_ban, ...)
   carry result=null while HTTP-middleware rows carry result=success,
   so the Kết quả column alternated "success" pill / "• —".
   (2) "mấy cái gợi ý ko nằm ngoài, khi bấm vào cái đó sẽ thả xuống" —
   suggestion chips (admin-presentation-actions) must not sit outside
   the input permanently; clicking/focusing the input drops them down.
   Fix: derive+always show a Vietnamese status in status/result
   columns; turn .ap-action-chips into a click-to-open dropdown. */
(function () {
  "use strict";

  /* Pure derivation, exported for tests. rowText = whole row text. */
  function deriveStatus(cellText, rowText) {
    var c = String(cellText || "").trim().toLowerCase();
    var r = String(rowText || "");
    if (c === "success" || c === "thành công" || c === "ok") return ["Thành công", "success"];
    if (c === "failed" || c === "thất bại" || c === "error" || c === "lỗi") return ["Thất bại", "danger"];
    if (c && c !== "—" && c !== "-" && c !== "• —" && c !== "•") return null; // real label, keep
    var m = r.match(/HTTP\s*(\d{3})/i);
    if (m) return +m[1] < 400 ? ["Thành công", "success"] : ["Thất bại", "danger"];
    var e = r.match(/errors?\s*=\s*(\d+)/i);
    if (e && +e[1] > 0) return ["Có lỗi", "danger"];
    if (/\b(failed|failure|error|lỗi|thất bại)\b/i.test(r)) return ["Thất bại", "danger"];
    /* Semantic audit row with no error evidence: the action was
       recorded after it ran (maintenance toggled, check done, ...). */
    return ["Thành công", "success"];
  }

  var HEAD_RE = /^(kết quả|trạng thái|status|result)$/i;
  function fixStatus(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll("table").forEach(function (table) {
      var heads = table.querySelectorAll("thead th, tr:first-child th");
      var cols = [];
      heads.forEach(function (th, i) {
        if (HEAD_RE.test(th.textContent.trim())) cols.push(i);
      });
      if (!cols.length) return;
      table.querySelectorAll("tbody tr, tr").forEach(function (tr) {
        var tds = tr.querySelectorAll(":scope > td");
        if (!tds.length) return;
        cols.forEach(function (i) {
          var td = tds[i];
          if (!td) return;
          var badge = td.querySelector(".badge,[class*='badge'],[data-status]");
          var host = badge || td;
          var derived = deriveStatus(host.textContent, tr.textContent);
          if (!derived) {
            host.classList && host.classList.add("as-status-on");
            return;
          }
          if (host.dataset && host.dataset.asStatus === derived[0] &&
              host.textContent.trim() === derived[0]) return;
          if (!badge) {
            badge = document.createElement("span");
            td.textContent = "";
            td.appendChild(badge);
            host = badge;
          }
          host.textContent = derived[0];
          host.className = String(host.className || "")
            .replace(/\b(success|danger|warning|gray|badge-\w+)\b/g, "").trim();
          host.classList.add("badge", derived[1], "as-status-on");
          if (host.dataset) host.dataset.asStatus = derived[0];
          host.hidden = false;
          if (host.style) { host.style.display = ""; host.style.visibility = ""; }
        });
      });
    });
  }

  /* ---- suggestion chips -> dropdown on input click/focus ---- */
  function setupDropdown(input) {
    if (!input || input.dataset.asSuggest === "1") return;
    var field = input.closest(".field") || input.parentElement;
    if (!field) return;
    var chips = field.querySelector(".ap-action-chips");
    if (!chips) return; // presentation layer has not built them yet
    input.dataset.asSuggest = "1";
    field.classList.add("as-suggest-field");
    chips.classList.add("as-suggest-dropdown");
    chips.setAttribute("role", "listbox");
    var hint = field.querySelector(".ap-action-hint");
    if (hint) chips.appendChild(hint); // hint lives inside dropdown
    input.setAttribute("aria-haspopup", "listbox");
    input.setAttribute("aria-expanded", "false");
    if (!/gợi ý/i.test(input.placeholder || ""))
      input.placeholder = "Bấm để chọn gợi ý hoặc nhập mã hành động…";
    function open() {
      field.classList.add("as-open");
      input.setAttribute("aria-expanded", "true");
    }
    function close() {
      field.classList.remove("as-open");
      input.setAttribute("aria-expanded", "false");
    }
    input.addEventListener("focus", open);
    input.addEventListener("click", open);
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { close(); input.blur(); }
      if (ev.key === "ArrowDown") open();
    });
    /* Keep focus while picking a chip, close after choosing. */
    chips.addEventListener("mousedown", function (ev) { ev.preventDefault(); });
    chips.addEventListener("click", function (ev) {
      if (ev.target.closest(".ap-action-chip")) close();
    });
    document.addEventListener("click", function (ev) {
      if (!field.contains(ev.target)) close();
    });
    input.addEventListener("blur", function () {
      setTimeout(function () {
        if (!field.contains(document.activeElement)) close();
      }, 120);
    });
  }
  function setupSuggests() {
    ["audAction", "balHistAction"].forEach(function (id) {
      setupDropdown(document.getElementById(id));
    });
    /* Any other action input that got chips, present or future. */
    document.querySelectorAll(".ap-action-chips").forEach(function (chips) {
      var field = chips.closest(".field") || chips.parentElement;
      var input = field && field.querySelector("input");
      if (input) setupDropdown(input);
    });
  }

  function run() { fixStatus(document); setupSuggests(); }
  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    var go = function () { queued = false; run(); };
    if (typeof requestAnimationFrame !== "undefined") requestAnimationFrame(go);
    else setTimeout(go, 0);
  }
  function init() {
    run();
    if (typeof MutationObserver !== "undefined" && document.body) {
      new MutationObserver(schedule).observe(document.body,
        { childList: true, subtree: true });
    }
    window.addEventListener("hashchange", schedule);
  }
  var api = { deriveStatus: deriveStatus, fixStatus: fixStatus, run: run };
  if (typeof window !== "undefined") window.__adminStatusSuggest = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})();
