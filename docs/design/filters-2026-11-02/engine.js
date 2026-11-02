// Maquette : logique de filtres commune proposée (catalogue + Builder).
// Volontairement en JS simple et lisible ; l'implémentation réelle serait un
// module TypeScript pur, testé, partagé par toutes les pages.
(function () {
  const params = new URLSearchParams(location.search);
  const LANG = params.get("lang") === "en" ? "en" : "fr";
  document.documentElement.lang = LANG;

  const T = {
    fr: {
      filters: "Filtres", clearAll: "Tout effacer", search: "Marque ou modèle…",
      searchLabel: "Rechercher", sortLabel: "Trier par",
      sort: { relevance: "Pertinence", "price-asc": "Prix croissant", "price-desc": "Prix décroissant", name: "Nom (A → Z)" },
      sortBuilder: "Compatibilité puis prix",
      products: (n) => `${n} produit${n > 1 ? "s" : ""}`,
      variants: (n) => `${n} variante${n > 1 ? "s" : ""}`,
      showResults: (n) => `Voir ${n} résultat${n > 1 ? "s" : ""}`,
      remove: (l) => `Retirer le filtre : ${l}`,
      showMore: (n) => `Voir ${n} de plus`, showLess: "Voir moins",
      min: "Min", max: "Max", to: "à",
      offerOnly: "Avec une offre disponible", offerHint: "Offre FR relue il y a moins de 7 jours",
      noPrice: "Pas d'offre pour l'instant", indicative: "meilleure offre",
      from: "dès", lot: "",
      details: "Voir la fiche", compare: "Comparer",
      select: "Choisir cette variante", selectOne: "Choisir", incompatibleBtn: "Incompatible",
      family: (n) => `${n} variantes`,
      variantShown: "Variante affichée :",
      otherVariants: "Variantes",
      nomatch: "ne correspond pas aux filtres",
      empty: "Aucun produit ne correspond à ces filtres.", emptyHint: "Retire un filtre :",
      unknown: "Non renseigné",
      groups: { compatible: "Compatibles", warning: "À vérifier", incompatible: "Incompatibles" },
      groupHints: {
        compatible: "Se montent directement sur ta configuration.",
        warning: "Possible avec un adaptateur, ou donnée manquante.",
        incompatible: "Gardées en fin de liste, avec la raison.",
      },
      status: { compatible: "Compatible", warning: "Adaptateur", "missing-data": "À vérifier", incompatible: "Incompatible" },
      yes: "Oui", no: "Non",
    },
    en: {
      filters: "Filters", clearAll: "Clear all", search: "Brand or model…",
      searchLabel: "Search", sortLabel: "Sort by",
      sort: { relevance: "Relevance", "price-asc": "Price: low to high", "price-desc": "Price: high to low", name: "Name (A → Z)" },
      sortBuilder: "Compatibility, then price",
      products: (n) => `${n} product${n > 1 ? "s" : ""}`,
      variants: (n) => `${n} variant${n > 1 ? "s" : ""}`,
      showResults: (n) => `Show ${n} result${n > 1 ? "s" : ""}`,
      remove: (l) => `Remove filter: ${l}`,
      showMore: (n) => `Show ${n} more`, showLess: "Show less",
      min: "Min", max: "Max", to: "to",
      offerOnly: "With an available offer", offerHint: "FR offer checked within 7 days",
      noPrice: "No offer yet", indicative: "best offer",
      from: "from", lot: "",
      details: "View details", compare: "Compare",
      select: "Choose this variant", selectOne: "Choose", incompatibleBtn: "Incompatible",
      family: (n) => `${n} variants`,
      variantShown: "Showing variant:",
      otherVariants: "Variants",
      nomatch: "does not match the filters",
      empty: "No product matches these filters.", emptyHint: "Remove a filter:",
      unknown: "Not specified",
      groups: { compatible: "Compatible", warning: "To check", incompatible: "Incompatible" },
      groupHints: {
        compatible: "Fit your build directly.",
        warning: "Possible with an adapter, or missing data.",
        incompatible: "Kept at the end of the list, with the reason.",
      },
      status: { compatible: "Compatible", warning: "Adapter", "missing-data": "To check", incompatible: "Incompatible" },
      yes: "Yes", no: "No",
    },
  }[LANG];

  const num = (n, d = 1) => new Intl.NumberFormat(LANG === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: d }).format(n);
  const money = (n) => new Intl.NumberFormat(LANG === "fr" ? "fr-FR" : "en-IE", { style: "currency", currency: "EUR" }).format(n);
  const slug = (v) => String(v).toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-|-$/g, "");

  // ---- Normalisation des valeurs (dérivée, aucune donnée modifiée) --------
  const STD_BANDS = [1.3, 2.4, 4.9, 5.8];
  function bandsOf(raw) {
    if (!raw) return [];
    const s = raw.replace(/[–—]/g, "-").replace(/,/g, ".");
    const m = s.match(/(\d+(?:\.\d+)?)\s*(?:g(?:hz)?)?\s*-\s*(\d+(?:\.\d+)?)/i);
    const lo = m ? Number(m[1]) : Number((s.match(/\d+(?:\.\d+)?/) || [])[0]);
    const hi = m ? Number(m[2]) : lo;
    if (!Number.isFinite(lo)) return [];
    return STD_BANDS.filter((b) => b >= lo - 0.05 && b <= hi + 0.05).map(String);
  }
  const connectorOf = (v) => (v.connector ? v.connector.replace(/^u\.fl$/i, "U.FL") : null);
  const polsOf = (v) => (v.pol ? v.pol.split("/").map((p) => p.trim()) : []);
  function lengthBin(v) {
    if (v.length_mm == null) return [];
    return [v.length_mm <= 60 ? "short" : v.length_mm <= 100 ? "medium" : "long"];
  }
  function cellsOf(v) {
    if (v.min_cells == null || v.max_cells == null) return [];
    const out = [];
    for (let c = v.min_cells; c <= v.max_cells; c++) out.push(String(c));
    return out;
  }
  const statorOf = (v) => (v.sw != null ? [`${Math.round(v.sw)}${String(Math.round(v.sh)).padStart(2, "0")}`] : []);

  // ---- Définition des filtres par catégorie -------------------------------
  const L = (fr, en) => (LANG === "fr" ? fr : en);
  const brandFacet = { key: "brand", label: L("Marque", "Brand"), type: "multi", values: (v) => [v.brand], top: 6, open: false };
  const priceFacet = { key: "price", label: L("Prix", "Price"), type: "range", unit: "€", get: (v) => v.price ?? null, open: true, step: 1 };
  const offerFacet = { key: "offer", type: "toggle", label: T.offerOnly, hint: T.offerHint, test: (v) => v.price != null };

  const CATEGORIES = {
    "video-antenna": {
      label: L("Antennes vidéo", "Video antennas"), singular: L("antenne vidéo", "video antenna"),
      axes: ["connector", "pol", "length"],
      facets: [
        { key: "band", label: L("Bande", "Band"), type: "multi", values: (v) => bandsOf(v.band),
          fmt: (x) => `${num(Number(x))} GHz`, order: (a, b) => Number(b === "5.8") - Number(a === "5.8") || Number(a) - Number(b), open: true },
        { key: "connector", label: L("Connecteur", "Connector"), type: "multi", values: (v) => (connectorOf(v) ? [connectorOf(v)] : []), open: true },
        { key: "pol", label: L("Polarisation", "Polarization"), type: "multi", values: polsOf, fmt: (x) => (x === "Linear" ? L("Linéaire", "Linear") : x), open: true },
        { key: "length", label: L("Longueur", "Length"), type: "multi", values: lengthBin,
          fmt: (x) => ({ short: L("Courte (≤ 60 mm)", "Short (≤ 60 mm)"), medium: L("Moyenne (61–100 mm)", "Medium (61–100 mm)"), long: L("Longue (> 100 mm)", "Long (> 100 mm)") })[x],
          order: (a, b) => ["short", "medium", "long"].indexOf(a) - ["short", "medium", "long"].indexOf(b), open: false },
        priceFacet, brandFacet, offerFacet,
      ],
      specs: (v) => [bandsOf(v.band).map((b) => `${num(Number(b))} GHz`).join(" / ") || null, connectorOf(v), v.pol && v.pol.replace("Linear", L("Linéaire", "Linear")),
        v.length_mm != null ? `${num(v.length_mm, 0)} mm` : null, v.gain != null ? `${num(v.gain)} dBi` : null].filter(Boolean),
    },
    motor: {
      label: L("Moteurs", "Motors"), singular: L("moteur", "motor"),
      axes: ["kv", "rotation"],
      facets: [
        { key: "kv", label: "KV", type: "range", unit: "KV", get: (v) => v.kv ?? null, open: true, step: 50 },
        { key: "stator", label: L("Stator", "Stator"), type: "multi", values: statorOf, open: true },
        { key: "cells", label: L("Batterie supportée", "Supported battery"), type: "multi", values: cellsOf, fmt: (x) => `${x}S`, order: (a, b) => a - b, open: true },
        priceFacet, brandFacet, offerFacet,
      ],
      specs: (v) => [statorOf(v)[0], v.kv ? `${v.kv} KV` : null, v.min_cells ? `${v.min_cells}–${v.max_cells}S` : null, v.weight ? `${num(v.weight)} g` : null].filter(Boolean),
    },
  };

  // ---- Lignes « famille » -------------------------------------------------
  function buildRows(items) {
    const rows = new Map();
    for (const v of items) {
      const key = v.family_slug || v.slug;
      if (!rows.has(key)) rows.set(key, { key, brand: v.brand, name: v.family || v.model, isFamily: !!v.family, variants: [] });
      rows.get(key).variants.push(v);
    }
    return [...rows.values()];
  }

  function axisLabel(cat, v, row) {
    // Étiquette courte d'une variante : seulement les axes qui varient dans la famille.
    const parts = [];
    for (const axis of CATEGORIES[cat].axes) {
      const val = (x) => (axis === "connector" ? connectorOf(x) : axis === "pol" ? x.pol : axis === "length" ? x.length_mm : axis === "kv" ? x.kv : x.rotation);
      const distinct = new Set(row.variants.map(val));
      if (distinct.size < 2) continue;
      const value = val(v);
      parts.push(value == null ? "?" : axis === "length" ? `${value} mm` : axis === "kv" ? `${value} KV` : value);
    }
    return parts.join(" · ") || v.model;
  }

  // ---- État + URL ---------------------------------------------------------
  function readState(cat) {
    const p = new URLSearchParams(location.search);
    const state = { q: p.get("q") || "", sort: p.get("sort") || "relevance", values: {} };
    for (const f of CATEGORIES[cat].facets) {
      if (f.type === "multi" && p.get(f.key)) state.values[f.key] = new Set(p.get(f.key).split(",").filter(Boolean));
      if (f.type === "range") {
        const min = p.get(`${f.key}_min`), max = p.get(`${f.key}_max`);
        if (min || max) state.values[f.key] = { min: min ? Number(min) : null, max: max ? Number(max) : null };
      }
      if (f.type === "toggle" && p.get(f.key) === "1") state.values[f.key] = true;
    }
    return state;
  }
  function stateToQuery(cat, state) {
    const p = new URLSearchParams();
    if (LANG === "en") p.set("lang", "en");
    if (state.q) p.set("q", state.q);
    for (const f of CATEGORIES[cat].facets) {
      const val = state.values[f.key];
      if (!val) continue;
      if (f.type === "multi" && val.size) p.set(f.key, [...val].join(","));
      if (f.type === "range") { if (val.min != null) p.set(`${f.key}_min`, val.min); if (val.max != null) p.set(`${f.key}_max`, val.max); }
      if (f.type === "toggle") p.set(f.key, "1");
    }
    if (state.sort !== "relevance") p.set("sort", state.sort);
    return p.toString();
  }

  // ---- Correspondance (au niveau de la variante) --------------------------
  function facetTest(f, v, val) {
    if (f.type === "multi") {
      const vs = f.values(v).map(slug);
      const want = [...val];
      return want.some((w) => (w === "unknown" ? vs.length === 0 : vs.includes(w)));
    }
    if (f.type === "range") {
      const x = f.get(v);
      if (x == null) return false;
      return (val.min == null || x >= val.min) && (val.max == null || x <= val.max);
    }
    if (f.type === "toggle") return f.test(v);
    return true;
  }
  function isActive(f, val) {
    if (!val) return false;
    if (f.type === "multi") return val.size > 0;
    if (f.type === "range") return val.min != null || val.max != null;
    return val === true;
  }
  function variantMatches(cat, v, state, exceptKey) {
    if (state.q) {
      const hay = `${v.brand} ${v.model} ${v.family || ""}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      const words = state.q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/).filter(Boolean);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return CATEGORIES[cat].facets.every((f) => f.key === exceptKey || !isActive(f, state.values[f.key]) || facetTest(f, v, state.values[f.key]));
  }

  const STATUS_RANK = { compatible: 0, warning: 1, "missing-data": 1, incompatible: 2 };

  function pickVariant(row, matching, compat) {
    // Variante proposée : la plus compatible, puis avec un prix, puis la moins chère.
    return [...matching].sort((a, b) =>
      (compat ? STATUS_RANK[compat(a).status] - STATUS_RANK[compat(b).status] : 0) ||
      (a.price == null) - (b.price == null) || (a.price ?? 0) - (b.price ?? 0) ||
      a.model.localeCompare(b.model))[0];
  }

  function computeRows(cat, rows, state, compat) {
    const out = [];
    for (const row of rows) {
      const matching = row.variants.filter((v) => variantMatches(cat, v, state));
      if (!matching.length) continue;
      const shown = row.chosen && row.variants.includes(row.chosen) ? row.chosen : pickVariant(row, matching, compat);
      out.push({ row, matching, shown, status: compat ? compat(shown).status : null });
    }
    const byName = (a, b) => `${a.row.brand} ${a.row.name}`.localeCompare(`${b.row.brand} ${b.row.name}`);
    const price = (r) => r.shown.price;
    const sorters = {
      relevance: (a, b) => (price(a) == null) - (price(b) == null) || Number(b.row.isFamily) - Number(a.row.isFamily) || byName(a, b),
      "price-asc": (a, b) => (price(a) == null) - (price(b) == null) || price(a) - price(b) || byName(a, b),
      "price-desc": (a, b) => (price(a) == null) - (price(b) == null) || price(b) - price(a) || byName(a, b),
      name: byName,
    };
    const base = sorters[state.sort] || sorters.relevance;
    out.sort(compat ? (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || base(a, b) : base);
    return out;
  }

  // Compte disjonctif : combien de produits si on ajoutait cette valeur,
  // les autres filtres restant appliqués.
  function optionCount(cat, rows, state, f, value) {
    const val = new Set([value]);
    return rows.filter((row) => row.variants.some((v) => variantMatches(cat, v, state, f.key) && facetTest(f, v, val))).length;
  }

  window.FilterMock = { LANG, T, num, money, slug, CATEGORIES, buildRows, axisLabel, readState, stateToQuery, variantMatches, computeRows, optionCount, isActive, facetTest, bandsOf, connectorOf, STATUS_RANK };
})();
