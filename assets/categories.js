/* Category rows (2026-12-11): global storefront + seller-shop detail.
   Prefers app.js hooks (__setCategory/__setSellerCategory, injected
   inside its IIFE); falls back to hiding rendered cards via the public
   assignments map, re-applied by MutationObserver after rerenders. */
(function () {
  "use strict";
  var API = (window.ANHDEV_BACKEND_URL || window.API_BASE_URL ||
    "https://api-shoplq.duckdns.org").replace(/\/$/, "");
  var globalActive = null, sellerActive = null, sellerSlug = null;
  var globalMap = null, sellerMap = null;
  var globalMapPromise = null, sellerMapPromise = null;
  var requiredIds = {};

  function style() {
    if (document.getElementById("catRowStyle")) return;
    var s = document.createElement("style");
    s.id = "catRowStyle";
    s.textContent = ".cat-row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0;max-width:100%;box-sizing:border-box}\n.cat-btn{display:inline-flex;align-items:center;gap:8px;border:1px solid #1f5c4a;border-radius:999px;padding:8px 14px;background:#0d1f1a;color:#dff7ec;font-weight:800;cursor:pointer;font-size:14px;line-height:1.2;min-height:44px;box-sizing:border-box}\n.cat-btn img,.cat-icon{width:26px;height:26px;border-radius:7px;flex:0 0 auto}\n.cat-btn img{object-fit:cover}.cat-icon{display:grid;place-items:center;background:#e8eef5;color:#52657d}\n.cat-btn.on{background:#0b2e25;color:#fff;box-shadow:0 8px 22px rgba(0,0,0,.3)}\n@media(max-width:640px){.cat-row{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;padding:2px 2px 8px;margin:10px 0;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}.cat-row::-webkit-scrollbar{display:none}.cat-btn{flex:0 0 auto;white-space:nowrap;max-width:82vw;padding:8px 12px;gap:7px;font-size:13px}.cat-btn img,.cat-icon{width:24px;height:24px}}"; /* store-page-size-12-v1 */
    document.head.appendChild(s);
  }
  function cardCode(card) {
    var buy = card.querySelector("[data-buy]");
    if (buy) {
      var id = buy.getAttribute("data-buy") || "";
      if (id.indexOf("api-") === 0) return id.slice(4);
    }
    var name = card.querySelector(".name");
    var m = name && name.textContent.match(/\b(LQ\d+)\b/i);
    return m ? m[1].toUpperCase() : null;
  }
  function domFilter(scope, map, activeId) {
    if (!scope || !map) return;
    scope.querySelectorAll("article.card").forEach(function (card) {
      if (activeId == null) { card.style.display = ""; return; }
      var comboBtn = card.querySelector("[data-combo-buy]");
      var catId;
      if (comboBtn) catId = map.combos[String(comboBtn.getAttribute("data-combo-buy"))];
      else { var code = cardCode(card); catId = code ? map.stock[code] : undefined; }
      card.style.display = (catId === activeId) ? "" : "none";
    });
  }
  function ensureGlobalMap() {
    if (globalMap) return Promise.resolve(globalMap);
    if (!globalMapPromise) {
      globalMapPromise = fetchJson("/api/categories/assignments")
        .then(function (d) {
          if (d && d.ok) globalMap = d;
          return globalMap;
        }).catch(function () { return null; })
        .then(function (d) { globalMapPromise = null; return d; });
    }
    return globalMapPromise;
  }
  function ensureSellerMap() {
    if (sellerMap || !sellerSlug) return Promise.resolve(sellerMap);
    if (!sellerMapPromise) {
      var slug = sellerSlug;
      sellerMapPromise = fetchJson(
        "/api/categories/assignments?seller_slug=" +
        encodeURIComponent(slug)).then(function (d) {
          if (d && d.ok && sellerSlug === slug) sellerMap = d;
          return sellerMap;
        }).catch(function () { return null; })
        .then(function (d) { sellerMapPromise = null; return d; });
    }
    return sellerMapPromise;
  }
  function applyGlobal() {
    if (typeof window.__setCategory === "function") window.__setCategory(globalActive);
    else if (globalActive == null) {
      domFilter(document.getElementById("productArea"), globalMap, null);
      domFilter(document.getElementById("comboGrid"), globalMap, null);
    } else {
      ensureGlobalMap().then(function () {
        domFilter(document.getElementById("productArea"), globalMap, globalActive);
        domFilter(document.getElementById("comboGrid"), globalMap, globalActive);
      });
    }
  }
  function applySeller() {
    if (typeof window.__setSellerCategory === "function") {
      window.__setSellerCategory(sellerActive, sellerSlug);
    } else {
      domFilter(document.getElementById("shopDetailGrid"), sellerMap, sellerActive);
    }
    if (sellerActive != null && !sellerMap) {
      ensureSellerMap().then(function () { applySeller(); });
      return;
    }
    if (sellerMap) { /* seller combos live in the shared combo grid */
      var grid = document.getElementById("comboGrid");
      if (grid) grid.querySelectorAll("article.card").forEach(function (card) {
        var b = card.querySelector("[data-combo-buy]");
        if (!b) return;
        var catId = sellerMap.combos[String(b.getAttribute("data-combo-buy"))];
        if (sellerActive == null) card.style.display = "";
        else if (catId !== undefined) card.style.display = catId === sellerActive ? "" : "none";
      });
    }
  }
  function mark(row, btn) {
    row.querySelectorAll(".cat-btn").forEach(function (b) {
      b.classList.toggle("on", b === btn);
    });
  }
  function buildRow(id, cats, onSelect, counts) { /* seller-shop-sample-ui-v1 */
    var row = document.createElement("div");
    row.id = id; row.className = id === "sellerCatRow" ? "cat-row seller-cat-row" : "cat-row";
    var all = document.createElement("button");
    all.className = "cat-btn on";
    if (id === "sellerCatRow") {
      all.innerHTML = '<span class="cat-icon" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg></span><span>Tất cả</span>' +
        (counts ? '<span class="seller-cat-count">(' + counts.total + ')</span>' : '');
    } else all.textContent = "🛒 Tất Cả Sản Phẩm";
    all.onclick = function () { mark(row, all); onSelect(null); };
    row.appendChild(all);
    cats.forEach(function (c) {
      var b = document.createElement("button");
      b.className = "cat-btn";
      var icon = document.createElement("span");
      icon.className = "cat-icon"; icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h10"/></svg>';
      if (c.image_url) {
        var img = document.createElement("img");
        img.src = API + c.image_url; img.alt = "";
        img.onerror = function () { img.replaceWith(icon); };
        b.appendChild(img);
      } else b.appendChild(icon); /* store-search-image-clean-v1 */
      b.appendChild(document.createTextNode(c.name));
      if (counts) {
        var cnt = document.createElement("span");
        cnt.className = "seller-cat-count";
        cnt.textContent = "(" + (counts.byId[String(c.id)] || 0) + ")";
        b.appendChild(cnt);
      }
      b.onclick = function () { mark(row, b); onSelect(c.id); };
      row.appendChild(b);
    });
    return row;
  }
  function rememberRequired(cats) {
    requiredIds = {};
    (cats || []).forEach(function (c) { requiredIds[c.name] = c.id; });
    window.__inferCategoryId = function (p) {
      return p && p.category_id != null ? p.category_id : null;
    };
  }
  function renderGlobal(cats) {
    style(); /* search stays visible */ rememberRequired(cats);
    var old = document.getElementById("catRow");
    if (old) old.remove();
    var area = document.getElementById("productArea") ||
      document.getElementById("products") || document.getElementById("shopList");
    if (!area || !area.parentNode) return;
    area.parentNode.insertBefore(buildRow("catRow", cats, function (id) {
      globalActive = id; applyGlobal();
    }), area);
  }
  function renderSeller(cats, counts) {
    style();
    var det = document.getElementById("shopDetail");
    var grid = document.getElementById("shopDetailGrid");
    if (!det || !grid) return;
    var old = document.getElementById("sellerCatRow");
    if (old) old.remove();
    det.insertBefore(buildRow("sellerCatRow", cats, function (id) {
      sellerActive = id; applySeller();
    }, counts), grid);
  }
  function fetchJson(path) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    return fetch(API + path, {
      cache: "no-store", signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }
  function loadGlobal() {
    fetchJson("/api/categories").then(function (d) {
      if (!d || !d.ok) return;
      renderGlobal(d.categories || []);
    }).catch(function () {});
  }
  function loadSeller(slug) {
    if (slug === "anhdev-store") { /* admin-as-shop-v1 */
      sellerSlug = slug; sellerActive = null; sellerMap = null;
      sellerMapPromise = null;
      Promise.all([
        fetchJson("/api/categories"),
        fetchJson("/api/seller/shops/anhdev-store/accounts?page=1&per_page=1")
          .catch(function () { return null; })
      ]).then(function (res) {
        var d = res[0], acc = res[1];
        if (!d || !d.ok || sellerSlug !== slug) return;
        var byId = {};
        Object.keys((acc && acc.category_counts) || {}).forEach(function (k) {
          byId[String(k)] = acc.category_counts[k];
        });
        (d.categories || []).forEach(function (c) {
          var n = (typeof c.stock_count === "number" ? c.stock_count : 0) +
                  (typeof c.combo_count === "number" ? c.combo_count : 0);
          if (n > (byId[String(c.id)] || 0)) byId[String(c.id)] = n;
        });
        var total = acc && typeof acc.product_total === "number"
          ? acc.product_total
          : Object.keys(byId).reduce(function (s, k) { return s + byId[k]; }, 0);
        renderSeller(d.categories || [], { total: total, byId: byId });
      }).catch(function () {});
      return;
    }
    if (!slug) return;
    sellerSlug = slug; sellerActive = null; sellerMap = null;
    sellerMapPromise = null;
    Promise.all([
      fetchJson("/api/categories?seller_slug=" + encodeURIComponent(slug)),
      fetchJson("/api/categories/assignments?seller_slug=" + encodeURIComponent(slug)).catch(function () { return null; }),
      fetchJson("/api/seller/shops/" + encodeURIComponent(slug) + "/accounts").catch(function () { return null; })
    ]).then(function (res) {
        var d = res[0], assign = res[1], acc = res[2];
        if (!d || !d.ok || sellerSlug !== slug) return;
        if (assign && assign.ok) sellerMap = assign;
        var byId = {}, assigned = 0;
        [assign && assign.stock, assign && assign.combos].forEach(function (m) {
          Object.keys(m || {}).forEach(function (k) {
            var key = String(m[k]); byId[key] = (byId[key] || 0) + 1; assigned++;
          });
        });
        (d.categories || []).forEach(function (c) {
          var n = (typeof c.stock_count === "number" ? c.stock_count : 0) +
                  (typeof c.combo_count === "number" ? c.combo_count : 0);
          if (n > (byId[String(c.id)] || 0)) byId[String(c.id)] = n;
        });
        var accList = acc && (acc.accounts || acc.items || acc.results);
        var comboTotal = assign && assign.combos ? Object.keys(assign.combos).length : 0;
        var total = Array.isArray(accList) ? accList.length + comboTotal : assigned;
        renderSeller(d.categories || [], { total: total, byId: byId });
      }).catch(function () {});
  }
  function closeSeller() {
    sellerSlug = null; sellerActive = null; sellerMap = null;
    sellerMapPromise = null;
    var row = document.getElementById("sellerCatRow");
    if (row) row.remove();
    if (typeof window.__setSellerCategory === "function") window.__setSellerCategory(null, null);
  }
  document.addEventListener("anhdev:seller-shop-open", function (e) {
    loadSeller(e.detail && e.detail.slug);
  });
  document.addEventListener("anhdev:seller-shop-close", closeSeller);
  document.addEventListener("click", function (e) {
    var sb = e.target.closest && e.target.closest("[data-shop]");
    if (sb) { loadSeller(sb.getAttribute("data-shop")); return; }
    if (e.target.closest && e.target.closest("#shopBack")) closeSeller();
  });
  var applying = false;
  function observe(id, fn) {
    var el = document.getElementById(id);
    if (!el || !window.MutationObserver) return;
    new MutationObserver(function () {
      if (applying) return;
      applying = true;
      try { fn(); } finally { applying = false; }
    }).observe(el, { childList: true, subtree: true });
  }
  function init() {
    /* store-shops-only-v1: no global category row */
    observe("shopDetailGrid", function () {
      if (sellerActive != null && typeof window.__setSellerCategory !== "function") applySeller();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* store-shops-only-v1 */
