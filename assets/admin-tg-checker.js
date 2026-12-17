/* admin-tg-checker-v1 (2026-12-15): panel "Check acc qua bot Telegram"
   trong muc Quan ly check (#sec-checkmanage).
   - Bot chinh @shopngocbach_checker_bot: hien dang hoi bao nhieu giay (30s)
   - Bot phu  @aovchecker_bot: dung khi bot chinh dang hoi
   - So luot gui, thanh cong / that bai / loi, log gan nhat
   Panel chi doc thong ke tu /api/admin/checker-telegram/* (JWT admin qua
   AnhDevAuth.fetch). Khong hien tk/mk o bat ky dau. */
(function () {
  "use strict";
  if (window.__anhdevTgChecker) return;
  window.__anhdevTgChecker = 1;
  var API = "https://api-shoplq.duckdns.org/api/admin/checker-telegram";
  var data = null, fetchedAt = 0, filter = "";

  var LABEL = {
    clean: "Sạch", banned: "Bị ban", wrong_credentials: "Sai tk/mk",
    locked: "Khóa / cần xác minh", captcha: "Captcha",
    not_found: "Không tồn tại", unknown: "Không đọc được", error: "Lỗi"
  };
  var TONE = {
    clean: "#047857", banned: "#b91c1c", wrong_credentials: "#b45309",
    locked: "#b45309", captcha: "#b45309", not_found: "#6b7280",
    unknown: "#b91c1c", error: "#b91c1c"
  };

  function ce(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  }
  function fmtTime(ts) {
    if (!ts) return "—";
    var d = new Date(ts * 1000 + 7 * 3600 * 1000); /* gio VN UTC+7 */
    function p(x) { return (x < 10 ? "0" : "") + x; }
    return p(d.getUTCDate()) + "/" + p(d.getUTCMonth() + 1) + " " +
      p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds());
  }
  function toast(m, ok) {
    if (window.anhdevToast) window.anhdevToast(m, ok);
  }
  function apiFetch(path, opts) {
    if (window.AnhDevAuth && window.AnhDevAuth.fetch)
      return window.AnhDevAuth.fetch(API + path, opts || {});
    return fetch(API + path, opts || {});
  }

  function botCard(bot) {
    var card = ce("div",
      "flex:1 1 260px;border:1px solid rgba(0,0,0,.12);border-radius:14px;" +
      "padding:14px 16px;background:var(--card,#fff)");
    var head = ce("div", "display:flex;justify-content:space-between;gap:8px;align-items:center");
    head.appendChild(ce("strong", "word-break:break-all", "@" + bot.name));
    var readyIn = Math.max(0, (bot.ready_in_s || 0) -
      (Date.now() - fetchedAt) / 1000);
    var badge = ce("span",
      "white-space:nowrap;padding:3px 10px;border-radius:999px;font-size:13px;" +
      "font-weight:700;color:#fff;background:" + (readyIn <= 0 ? "#047857" : "#b45309"),
      readyIn <= 0 ? "Sẵn sàng" : "Đang hồi " + Math.ceil(readyIn) + "s");
    badge.setAttribute("data-tg-ready", bot.role);
    head.appendChild(badge);
    card.appendChild(head);
    card.appendChild(ce("p", "margin:6px 0 10px;opacity:.75;font-size:14px",
      bot.role === "primary"
        ? "Bot chính — nhanh nhất, chờ " + bot.cooldown_s + "s giữa 2 lần gửi"
        : "Bot phụ — dùng khi bot chính đang hồi / lỗi"));
    var rows = [
      ["Lượt gửi", bot.sends + " (hôm nay " + bot.sends_today + ")"],
      ["Thành công", bot.success], ["Thất bại", bot.failed],
      ["Lỗi", bot.error],
      ["Thời gian TB", bot.avg_elapsed_s == null ? "—" : bot.avg_elapsed_s + "s"],
      ["Lần cuối", bot.last_at
        ? fmtTime(bot.last_at) + " · " +
          (LABEL[bot.last_status] || bot.last_phase || "")
        : "Chưa gửi lần nào"]
    ];
    rows.forEach(function (r) {
      var line = ce("div",
        "display:flex;justify-content:space-between;gap:12px;padding:4px 0;" +
        "border-top:1px dashed rgba(0,0,0,.08);font-size:14px");
      line.appendChild(ce("span", "opacity:.75", r[0]));
      line.appendChild(ce("strong", "text-align:right", String(r[1])));
      card.appendChild(line);
    });
    return card;
  }

  function render(panel) {
    var body = panel.querySelector("[data-tg-body]");
    while (body.firstChild) body.removeChild(body.firstChild);
    if (!data) {
      body.appendChild(ce("p", "opacity:.75", "Đang tải trạng thái checker…"));
      return;
    }
    if (!data.configured || !data.telethon_installed) {
      var warn = ce("p",
        "background:#fef3c7;color:#92400e;border-radius:10px;padding:10px 12px");
      warn.textContent = "Chưa cấu hình đủ trên host: " +
        (data.missing_env.length
          ? "thiếu biến môi trường " + data.missing_env.join(", ") + ". "
          : "") +
        (data.telethon_installed ? "" : "Chưa cài thư viện telethon. ") +
        "Điền vào env của Python App rồi restart backend (không gửi qua chat).";
      body.appendChild(warn);
    }
    var cards = ce("div", "display:flex;flex-wrap:wrap;gap:12px;margin:12px 0");
    data.bots.forEach(function (b) { cards.appendChild(botCard(b)); });
    body.appendChild(cards);
    var t = data.totals;
    body.appendChild(ce("p", "font-size:14px",
      "Tổng: " + t.sends + " lượt gửi (hôm nay " + t.sends_today + ") · " +
      "thành công " + t.success + " · thất bại " + t.failed +
      " · lỗi " + t.error +
      "  —  thành công = đọc được ban/sạch, thất bại = sai tk/mk/khóa/" +
      "captcha/không tồn tại, lỗi = timeout/không đọc được."));
    /* Log gan nhat: chi ma acc + ket qua, khong tk/mk */
    var logs = (data.logs || []).filter(function (l) {
      return l.phase !== "send";
    });
    if (filter === "success")
      logs = logs.filter(function (l) {
        return l.status === "clean" || l.status === "banned"; });
    else if (filter === "failed")
      logs = logs.filter(function (l) {
        return ["wrong_credentials", "locked", "captcha", "not_found"]
          .indexOf(l.status) >= 0; });
    else if (filter === "error")
      logs = logs.filter(function (l) { return l.phase === "error"; });
    if (!logs.length) {
      body.appendChild(ce("p", "opacity:.75", "Chưa có log check nào."));
      return;
    }
    var wrap = ce("div", "overflow-x:auto");
    var table = ce("table",
      "width:100%;border-collapse:collapse;font-size:14px;min-width:560px");
    var thead = ce("thead"), htr = ce("tr");
    ["Thời gian (VN)", "Bot", "Mã acc", "Kết quả", "Mất", "Lỗi"].forEach(
      function (h) {
        htr.appendChild(ce("th",
          "text-align:left;padding:8px;border-bottom:2px solid rgba(0,0,0,.12)", h));
      });
    thead.appendChild(htr); table.appendChild(thead);
    var tbody = ce("tbody");
    logs.forEach(function (l) {
      var tr = ce("tr");
      var cells = [fmtTime(l.ts), "@" + l.bot, l.code || "—"];
      cells.forEach(function (c) {
        tr.appendChild(ce("td",
          "padding:8px;border-bottom:1px solid rgba(0,0,0,.07)", c));
      });
      var td = ce("td", "padding:8px;border-bottom:1px solid rgba(0,0,0,.07)");
      td.appendChild(ce("span",
        "padding:2px 10px;border-radius:999px;color:#fff;font-weight:700;" +
        "background:" + (TONE[l.status] || "#6b7280"),
        LABEL[l.status] || l.status || l.phase));
      tr.appendChild(td);
      tr.appendChild(ce("td",
        "padding:8px;border-bottom:1px solid rgba(0,0,0,.07)",
        l.elapsed_s == null ? "—" : l.elapsed_s + "s"));
      tr.appendChild(ce("td",
        "padding:8px;border-bottom:1px solid rgba(0,0,0,.07)",
        l.error_kind || "—"));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody); wrap.appendChild(table); body.appendChild(wrap);
  }

  function load(panel) {
    return apiFetch("/status").then(function (r) {
      if (r.status === 404)
        throw new Error("Backend chưa có endpoint checker Telegram — " +
          "deploy gói admin-tg-checker rồi restart backend.");
      if (r.status === 401 || r.status === 403)
        throw new Error("Phiên admin hết hạn — đăng nhập lại.");
      if (!r.ok) throw new Error("Lỗi tải trạng thái (HTTP " + r.status + ")");
      return r.json();
    }).then(function (d) {
      data = d; fetchedAt = Date.now(); render(panel);
    }).catch(function (e) {
      var body = panel.querySelector("[data-tg-body]");
      while (body.firstChild) body.removeChild(body.firstChild);
      body.appendChild(ce("p", "color:#b91c1c", e.message));
    });
  }

  function mount() {
    var sec = document.getElementById("sec-checkmanage");
    if (!sec || document.getElementById("tgCheckerPanel")) return;
    var panel = ce("div", "margin-top:20px;border-top:2px solid rgba(0,0,0,.1);padding-top:16px");
    panel.id = "tgCheckerPanel";
    panel.appendChild(ce("h3", "", "Check acc qua bot Telegram"));
    panel.appendChild(ce("p", "opacity:.75;margin:4px 0 8px",
      "Tool gửi tk|mk cho bot check có sẵn rồi đọc file hit trả về — " +
      "không proxy, không check trực tiếp. Bot chính hồi 30s thì tự " +
      "chuyển bot phụ. Log chỉ có mã acc + kết quả, không có tk/mk."));
    var bar = ce("div", "display:flex;flex-wrap:wrap;gap:8px;align-items:center");
    var sel = document.createElement("select");
    sel.className = "input";
    sel.style.cssText = "width:auto;min-height:44px";
    [["", "Tất cả kết quả"], ["success", "Thành công"],
     ["failed", "Thất bại"], ["error", "Lỗi"]].forEach(function (o) {
      var opt = document.createElement("option");
      opt.value = o[0]; opt.textContent = o[1]; sel.appendChild(opt);
    });
    sel.addEventListener("change", function () {
      filter = sel.value; render(panel);
    });
    var refresh = ce("button", "min-height:44px;padding:0 18px", "Làm mới");
    refresh.type = "button"; refresh.className = "btn btn-secondary";
    refresh.addEventListener("click", function () { load(panel); });
    var reset = ce("button", "min-height:44px;padding:0 18px", "Xoá thống kê");
    reset.type = "button"; reset.className = "btn btn-secondary";
    reset.addEventListener("click", function () {
      if (!window.confirm("Xoá toàn bộ thống kê + log check Telegram?"))
        return;
      apiFetch("/reset", { method: "POST" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        toast("Đã xoá thống kê checker."); load(panel);
      }).catch(function (e) {
        toast("Không xoá được: " + e.message, false);
      });
    });
    bar.appendChild(sel); bar.appendChild(refresh); bar.appendChild(reset);
    panel.appendChild(bar);
    var body = ce("div", ""); body.setAttribute("data-tg-body", "1");
    panel.appendChild(body);
    sec.appendChild(panel);
    render(panel);
    load(panel);
    /* Dem nguoc hoi chieu tai cho, khong goi API moi giay */
    setInterval(function () {
      if (!data || document.hidden) return;
      data.bots.forEach(function (bot) {
        var badge = panel.querySelector(
          '[data-tg-ready="' + bot.role + '"]');
        if (!badge) return;
        var readyIn = Math.max(0, (bot.ready_in_s || 0) -
          (Date.now() - fetchedAt) / 1000);
        badge.textContent = readyIn <= 0
          ? "Sẵn sàng" : "Đang hồi " + Math.ceil(readyIn) + "s";
        badge.style.background = readyIn <= 0 ? "#047857" : "#b45309";
      });
    }, 1000);
    /* Tu lam moi 15s khi panel dang hien + da dang nhap */
    setInterval(function () {
      if (document.hidden || !panel.offsetParent) return;
      if (window.AnhDevAuth && !window.AnhDevAuth.hasSession()) return;
      load(panel);
    }, 15000);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", mount);
  else mount();
  /* Section co the duoc dung lai sau login -> thu lai vai lan */
  var tries = 0;
  var iv = setInterval(function () {
    mount();
    if (document.getElementById("tgCheckerPanel") || ++tries > 20)
      clearInterval(iv);
  }, 1000);
})();
