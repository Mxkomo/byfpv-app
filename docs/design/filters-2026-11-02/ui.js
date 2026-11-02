// Maquette : rendu commun (panneau de filtres, pastilles, résultats, panneau mobile).
(function () {
  const M = window.FilterMock;
  const { T, CATEGORIES } = M;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  window.mountListing = function mountListing(cfg) {
    // cfg: { cat, mode: "catalog" | "builder", compat?, basePath }
    const cat = cfg.cat;
    const def = CATEGORIES[cat];
    const items = window.MOCK_DATA.filter((x) => x.cat === cat);
    const rows = M.buildRows(items);
    let state = M.readState(cat);
    const expanded = new Set(["band", "connector", "pol", "price", "kv", "stator", "cells"]);
    const showAll = new Set();
    let showIncompatible = false;

    const $ = (sel) => document.querySelector(sel);
    const sidebar = $("#filters"), sheetBody = $("#sheet-body"), results = $("#results");
    const pillsBox = $("#pills"), countBox = $("#result-count"), urlBox = $("#mock-url");

    // ---- options d'un filtre (valeurs présentes dans la catégorie) ----------
    function optionsFor(f) {
      const map = new Map();
      let unknown = false;
      for (const v of items) {
        const vals = f.values(v);
        if (!vals.length) unknown = true;
        for (const raw of vals) map.set(M.slug(raw), raw);
      }
      let opts = [...map.entries()].map(([value, raw]) => ({ value, raw, label: f.fmt ? f.fmt(raw) : raw }));
      opts.sort(f.order ? (a, b) => f.order(a.raw, b.raw) : (a, b) => a.label.localeCompare(b.label));
      if (unknown) opts.push({ value: "unknown", raw: null, label: T.unknown });
      return opts;
    }
    function rangeBounds(f) {
      const xs = items.map(f.get).filter((x) => x != null);
      return { min: Math.floor(Math.min(...xs)), max: Math.ceil(Math.max(...xs)) };
    }

    // ---- panneau (rendu deux fois : barre latérale et panneau mobile) -------
    function panelHtml(prefix) {
      const activeCount = activeFilters().length;
      let h = `<div class="filters-head"><h2 id="${prefix}filters-title">${esc(T.filters)}</h2>
        <button type="button" class="link-btn" data-clear ${activeCount ? "" : "disabled"}>${esc(T.clearAll)}</button></div>
        <div class="search"><label class="sr-only" for="${prefix}q">${esc(T.searchLabel)}</label>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="M20 20l-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <input id="${prefix}q" type="search" data-q value="${esc(state.q)}" placeholder="${esc(T.search)}" autocomplete="off"></div>`;
      for (const f of def.facets) {
        const val = state.values[f.key];
        if (f.type === "toggle") {
          h += `<div class="facet"><label class="switch" for="${prefix}${f.key}"><span>${esc(f.label)}<small>${esc(f.hint)}</small></span>
            <input type="checkbox" role="switch" id="${prefix}${f.key}" data-toggle="${f.key}" ${val ? "checked" : ""}></label></div>`;
          continue;
        }
        const n = f.type === "multi" ? (val ? val.size : 0) : M.isActive(f, val) ? 1 : 0;
        const open = expanded.has(f.key) || n > 0;
        h += `<details class="facet" data-facet="${f.key}" ${open ? "open" : ""}><summary><span>${esc(f.label)}${n ? `<span class="badge" aria-label="${n} actif">${n}</span>` : ""}</span></summary>`;
        if (f.type === "multi") {
          const opts = optionsFor(f);
          const limit = f.top && !showAll.has(f.key) ? f.top : Infinity;
          h += `<fieldset><legend>${esc(f.label)}</legend>`;
          opts.forEach((o, i) => {
            const checked = val && val.has(o.value);
            const count = M.optionCount(cat, rows, state, f, o.value);
            if (i >= limit && !checked) return;
            const id = `${prefix}${f.key}-${o.value}`;
            h += `<label class="opt ${count === 0 && !checked ? "zero" : ""}" for="${id}">
              <input type="checkbox" id="${id}" data-multi="${f.key}" value="${esc(o.value)}" ${checked ? "checked" : ""} ${count === 0 && !checked ? "disabled" : ""}>
              <span>${esc(o.label)}</span><span class="count" aria-label="${count} ${esc(T.products(count).replace(/^\d+ /, ""))}">${count}</span></label>`;
          });
          if (opts.length > (f.top || Infinity)) {
            h += `<button type="button" class="link-btn more" data-more="${f.key}" aria-expanded="${showAll.has(f.key)}">${esc(showAll.has(f.key) ? T.showLess : T.showMore(opts.length - f.top))}</button>`;
          }
          h += `</fieldset>`;
        } else {
          const b = rangeBounds(f);
          h += `<fieldset><legend>${esc(f.label)}</legend><div class="range">
            <label for="${prefix}${f.key}-min">${esc(T.min)} (${esc(f.unit)})<input id="${prefix}${f.key}-min" type="number" inputmode="decimal" step="${f.step}" data-range="${f.key}" data-bound="min" placeholder="${b.min}" value="${val?.min ?? ""}"></label>
            <span aria-hidden="true">–</span>
            <label for="${prefix}${f.key}-max">${esc(T.max)} (${esc(f.unit)})<input id="${prefix}${f.key}-max" type="number" inputmode="decimal" step="${f.step}" data-range="${f.key}" data-bound="max" placeholder="${b.max}" value="${val?.max ?? ""}"></label>
            </div></fieldset>`;
        }
        h += `</details>`;
      }
      return h;
    }

    // ---- pastilles des filtres actifs ----------------------------------------
    function activeFilters() {
      const out = [];
      if (state.q) out.push({ label: `« ${state.q} »`, remove: (s) => { s.q = ""; } });
      for (const f of def.facets) {
        const val = state.values[f.key];
        if (!M.isActive(f, val)) continue;
        if (f.type === "multi") {
          const opts = optionsFor(f);
          for (const v of val) {
            const o = opts.find((x) => x.value === v);
            out.push({ label: `${f.label} : ${o ? o.label : v}`, remove: (s) => { s.values[f.key].delete(v); if (!s.values[f.key].size) delete s.values[f.key]; } });
          }
        } else if (f.type === "range") {
          const u = f.unit === "€" ? (x) => M.money(x) : (x) => `${x} ${f.unit}`;
          const txt = val.min != null && val.max != null ? `${u(val.min)} – ${u(val.max)}` : val.min != null ? `≥ ${u(val.min)}` : `≤ ${u(val.max)}`;
          out.push({ label: `${f.label} : ${txt}`, remove: (s) => { delete s.values[f.key]; } });
        } else {
          out.push({ label: f.label, remove: (s) => { delete s.values[f.key]; } });
        }
      }
      return out;
    }

    // ---- cartes ----------------------------------------------------------------
    function cardHtml(r) {
      const { row, shown, matching } = r;
      const c = cfg.compat ? cfg.compat(shown) : null;
      const specs = def.specs(shown).join(" · ");
      const title = row.isFamily ? `${row.name}` : shown.model;
      let h = `<article class="card ${c ? `is-${c.status}` : ""}" aria-labelledby="t-${esc(row.key)}">
        <div class="media ${shown.img ? "" : "noimg"}" ${shown.img ? `style="background-image:url('${esc(shown.img)}')"` : ""} role="img" aria-label="${esc(shown.brand)} ${esc(shown.model)}">
          ${shown.img ? "" : "Image à venir"}
          ${row.isFamily ? `<span class="fam-tag">${esc(T.family(row.variants.length))}</span>` : ""}
          ${c ? `<span class="status ${c.status}">${esc(T.status[c.status])}</span>` : ""}
        </div>
        <div class="body">
          <span class="brand">${esc(row.brand)}</span>
          <h3 id="t-${esc(row.key)}"><a href="#fiche-${esc(row.isFamily ? row.key : shown.slug)}">${esc(title)}</a></h3>`;
      if (row.isFamily) {
        h += `<span class="variant-name">${esc(T.variantShown)} <strong>${esc(M.axisLabel(cat, shown, row))}</strong></span>`;
      }
      if (specs) h += `<span class="specs">${esc(specs)}</span>`;
      if (row.isFamily) {
        h += `<div class="variants" role="group" aria-label="${esc(T.otherVariants)}">`;
        const sorted = [...row.variants].sort((a, b) => M.axisLabel(cat, a, row).localeCompare(M.axisLabel(cat, b, row)));
        for (const v of sorted) {
          const match = matching.includes(v);
          const vc = cfg.compat ? cfg.compat(v) : null;
          const lbl = M.axisLabel(cat, v, row);
          const extra = [vc ? T.status[vc.status] : null, match ? null : T.nomatch].filter(Boolean).join(", ");
          h += `<button type="button" class="vchip ${match ? "" : "nomatch"}" aria-pressed="${v === shown}" data-row="${esc(row.key)}" data-variant="${esc(v.slug)}" ${extra ? `aria-label="${esc(lbl)} (${esc(extra)})" title="${esc(extra)}"` : ""}>${vc ? `<span class="d ${vc.status}" aria-hidden="true"></span>` : ""}${esc(lbl)}</button>`;
        }
        h += `</div>`;
      }
      if (c && c.status !== "compatible") h += `<p class="compat-msg ${c.status}">${esc(c.message)}</p>`;
      else if (c) h += `<p class="compat-msg compatible">${esc(c.message)}</p>`;
      h += `<div class="price">${shown.price != null ? `<b>${M.money(shown.price)}</b><small>${esc(T.indicative)}</small>` : `<span class="none">${esc(T.noPrice)}</span>`}</div>
        </div><div class="actions">`;
      if (cfg.mode === "builder") {
        const disabled = c && c.status === "incompatible";
        h += `<button type="button" class="btn primary" ${disabled ? "disabled" : ""}>${esc(disabled ? T.incompatibleBtn : row.isFamily ? T.select : T.selectOne)}</button>
          <a class="btn icon" href="#fiche-${esc(shown.slug)}" aria-label="${esc(T.details)} — ${esc(shown.model)}" title="${esc(T.details)}">ⓘ</a>`;
      } else {
        h += `<a class="btn" href="#fiche-${esc(row.isFamily ? row.key : shown.slug)}">${esc(T.details)}</a>
          <button type="button" class="btn icon" aria-label="${esc(T.compare)} — ${esc(shown.model)}" title="${esc(T.compare)}">⇄</button>`;
      }
      return h + `</div></article>`;
    }

    function render({ keepFocus = true } = {}) {
      const focusId = keepFocus && document.activeElement && document.activeElement.id;
      const caret = focusId && document.activeElement.selectionStart;

      sidebar.innerHTML = panelHtml("");
      sheetBody.innerHTML = panelHtml("m-");

      const computed = M.computeRows(cat, rows, state, cfg.compat);
      const variantCount = computed.reduce((n, r) => n + r.matching.length, 0);
      countBox.innerHTML = `${esc(T.products(computed.length))} <small>· ${esc(T.variants(variantCount))}</small>`;
      document.querySelectorAll("[data-results-count]").forEach((el) => { el.textContent = T.showResults(computed.length); });
      const nActive = activeFilters().length;
      document.querySelectorAll("[data-active-badge]").forEach((el) => { el.textContent = nActive || ""; el.hidden = !nActive; });
      document.querySelectorAll("[data-sort]").forEach((el) => { el.value = state.sort; });

      const pills = activeFilters();
      pillsBox.innerHTML = pills.map((p, i) => `<button type="button" class="pill" data-pill="${i}" aria-label="${esc(T.remove(p.label))}">${esc(p.label)}<span class="x" aria-hidden="true">✕</span></button>`).join("") +
        (pills.length > 1 ? `<button type="button" class="link-btn pill-clear" data-clear>${esc(T.clearAll)}</button>` : "");

      if (!computed.length) {
        results.innerHTML = `<div class="empty" role="status"><strong>${esc(T.empty)}</strong>${esc(T.emptyHint)}<div class="pills">${pills.map((p, i) => `<button type="button" class="pill" data-pill="${i}" aria-label="${esc(T.remove(p.label))}">${esc(p.label)}<span class="x" aria-hidden="true">✕</span></button>`).join("")}</div></div>`;
      } else if (cfg.mode === "builder") {
        const groups = { compatible: [], warning: [], incompatible: [] };
        for (const r of computed) groups[r.status === "missing-data" ? "warning" : r.status].push(r);
        let h = "";
        for (const g of ["compatible", "warning", "incompatible"]) {
          if (!groups[g].length) continue;
          const head = `<span class="dot ${g}" aria-hidden="true"></span>${esc(T.groups[g])} <small>· ${groups[g].length} — ${esc(T.groupHints[g])}</small>`;
          if (g === "incompatible") {
            h += `<section class="group" aria-labelledby="g-${g}"><h2 class="sr-only" id="g-${g}">${esc(T.groups[g])}</h2>
              <button type="button" class="group-toggle" aria-expanded="${showIncompatible}" aria-controls="grid-${g}" data-toggle-group>${head}</button>
              <div class="grid" id="grid-${g}" style="margin-top:12px" ${showIncompatible ? "" : "hidden"}>${groups[g].map(cardHtml).join("")}</div></section>`;
          } else {
            h += `<section class="group" aria-labelledby="g-${g}"><h2 class="group-head" id="g-${g}">${head}</h2><div class="grid">${groups[g].map(cardHtml).join("")}</div></section>`;
          }
        }
        results.innerHTML = h;
      } else {
        results.innerHTML = `<div class="grid">${computed.map(cardHtml).join("")}</div>`;
      }

      const query = M.stateToQuery(cat, state);
      const shownQuery = query.replace(/(^|&)lang=en(&|$)/, "$1").replace(/^&|&$/g, "");
      urlBox.innerHTML = `${M.LANG === "en" ? "/en" : ""}${esc(cfg.basePath)}${shownQuery ? `?<b>${esc(decodeURIComponent(shownQuery))}</b>` : ""}`;

      if (focusId) {
        const el = document.getElementById(focusId);
        if (el) { el.focus(); if (caret != null && el.setSelectionRange && el.type === "search") el.setSelectionRange(caret, caret); }
      }
    }

    function commit(mutate, { push = true } = {}) {
      mutate(state);
      const q = M.stateToQuery(cat, state);
      try { history[push ? "pushState" : "replaceState"](null, "", `${location.pathname}${q ? `?${q}` : ""}`); } catch (e) { /* file:// : URL simulée seulement */ }
      render();
    }

    let debounce;
    function onInput(e) {
      const t = e.target;
      if (t.matches("[data-q]")) {
        clearTimeout(debounce);
        const value = t.value;
        debounce = setTimeout(() => commit((s) => { s.q = value.trim(); }, { push: false }), 250);
      } else if (t.matches("[data-range]")) {
        clearTimeout(debounce);
        const key = t.dataset.range, bound = t.dataset.bound, value = t.value;
        debounce = setTimeout(() => commit((s) => {
          const cur = s.values[key] || { min: null, max: null };
          cur[bound] = value === "" ? null : Number(value);
          if (cur.min == null && cur.max == null) delete s.values[key]; else s.values[key] = cur;
        }, { push: false }), 400);
      }
    }
    function onChange(e) {
      const t = e.target;
      if (t.matches("[data-multi]")) {
        const key = t.dataset.multi;
        commit((s) => {
          const set = s.values[key] || new Set();
          t.checked ? set.add(t.value) : set.delete(t.value);
          if (set.size) s.values[key] = set; else delete s.values[key];
        });
      } else if (t.matches("[data-toggle]")) {
        const key = t.dataset.toggle;
        commit((s) => { if (t.checked) s.values[key] = true; else delete s.values[key]; });
      } else if (t.matches("[data-sort]")) {
        commit((s) => { s.sort = t.value; });
      }
    }
    function onClick(e) {
      const t = e.target.closest("button, summary");
      if (!t) return;
      if (t.matches("[data-clear]")) {
        commit((s) => { s.values = {}; s.q = ""; });
        countBox.focus();
      } else if (t.matches("[data-pill]")) {
        const pills = activeFilters();
        const i = Number(t.dataset.pill);
        commit((s) => pills[i].remove(s));
        const next = document.querySelector(`[data-pill="${Math.min(i, activeFilters().length - 1)}"]`);
        (next || countBox).focus();
      } else if (t.matches("[data-more]")) {
        const k = t.dataset.more;
        showAll.has(k) ? showAll.delete(k) : showAll.add(k);
        render({ keepFocus: false });
        document.querySelector(`#${t.closest("#sheet") ? "sheet-body" : "filters"} [data-more="${k}"]`)?.focus();
      } else if (t.matches("[data-variant]")) {
        const row = rows.find((r) => r.key === t.dataset.row);
        row.chosen = row.variants.find((v) => v.slug === t.dataset.variant);
        render({ keepFocus: false });
        document.querySelector(`[data-row="${t.dataset.row}"][data-variant="${t.dataset.variant}"]`)?.focus();
      } else if (t.matches("[data-toggle-group]")) {
        showIncompatible = !showIncompatible;
        render({ keepFocus: false });
        document.querySelector("[data-toggle-group]")?.focus();
      } else if (t.matches("summary")) {
        const k = t.parentElement.dataset.facet;
        setTimeout(() => { t.parentElement.open ? expanded.add(k) : expanded.delete(k); }, 0);
      }
    }
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange);
    document.addEventListener("click", onClick);
    window.addEventListener("popstate", () => { state = M.readState(cat); render({ keepFocus: false }); });

    // ---- panneau mobile (dialogue modal) --------------------------------------
    const sheet = $("#sheet"), backdrop = $("#sheet-backdrop"), opener = $("#open-filters");
    function openSheet() {
      sheet.hidden = false; backdrop.hidden = false; document.body.style.overflow = "hidden";
      $("#sheet-close").focus();
    }
    function closeSheet() {
      sheet.hidden = true; backdrop.hidden = true; document.body.style.overflow = "";
      opener.focus();
    }
    opener.addEventListener("click", openSheet);
    $("#sheet-close").addEventListener("click", closeSheet);
    $("#sheet-apply").addEventListener("click", closeSheet);
    backdrop.addEventListener("click", closeSheet);
    sheet.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeSheet();
      if (e.key !== "Tab") return;
      const f = [...sheet.querySelectorAll("button:not([disabled]), input:not([disabled]), summary, select, a[href]")].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    if (new URLSearchParams(location.search).get("sheet") === "1") openSheet();

    // libellés statiques
    document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = T[el.dataset.t]; });
    document.querySelectorAll("[data-sort]").forEach((sel) => {
      sel.innerHTML = Object.entries(T.sort).map(([k, l]) => `<option value="${k}">${esc(cfg.mode === "builder" && k === "relevance" ? T.sortBuilder : l)}</option>`).join("");
    });
    render({ keepFocus: false });
  };
})();
