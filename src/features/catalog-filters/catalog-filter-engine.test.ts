import { describe, expect, it } from "vitest";
import frMessages from "../../../messages/fr.json";
import enMessages from "../../../messages/en.json";
import {
  buildFilterRows,
  chooseDisplayedEntry,
  clearFilters,
  describeActiveFilters,
  describeFacets,
  EMPTY_CATALOG_FILTER_STATE,
  filterRows,
  sanitizeFilterState,
  setRangeValue,
  setToggleValue,
  sortDisplayedRows,
  toggleChoiceValue,
  type CatalogFilterState,
  type FilterFamilyRef,
  type FilterTranslator,
} from "./catalog-filter-engine";
import { getCategoryFilterDefinitions, type CatalogFilterEntry } from "./category-filter-definitions";

type Antenna = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  specifications: {
    frequency_band: string;
    connector_type: string;
    polarization: string | null;
    antenna_length_mm: number | null;
  };
};

function translator(messages: unknown): FilterTranslator {
  return (key, values) => {
    let value: unknown = (messages as { CatalogFilters: unknown }).CatalogFilters;
    for (const part of key.split(".")) value = (value as Record<string, unknown> | undefined)?.[part];
    if (typeof value !== "string") throw new Error(`message manquant : CatalogFilters.${key}`);
    return Object.entries(values ?? {}).reduce((text, [name, param]) => text.replaceAll(`{${name}}`, String(param)), value);
  };
}
const fr = { t: translator(frMessages), locale: "fr" };
const en = { t: translator(enMessages), locale: "en" };

function antenna(
  slug: string,
  brand: string,
  model: string,
  connector: string,
  polarization: string | null,
  band = "5.8GHz",
  priceCents: number | null = null,
  length: number | null = null,
): CatalogFilterEntry<Antenna> {
  return {
    component: { id: slug, slug, brand, model, specifications: { frequency_band: band, connector_type: connector, polarization, antenna_length_mm: length } },
    priceCents,
    hasOffer: priceCents !== null,
  };
}

// Familles réelles du catalogue : Lollipop 4 Plus (MMCX RHCP + SMA RHCP),
// Mamba Ultras (SMA/U.FL × LHCP/RHCP), Cherry II (vendue LHCP/RHCP).
const entries = [
  antenna("lollipop-mmcx", "Foxeer", "Lollipop 4 Plus MMCX RHCP", "MMCX", "RHCP", "5.5–6.0 GHz", 2259, 60),
  antenna("lollipop-sma", "Foxeer", "Lollipop 4 Plus SMA RHCP", "SMA", "RHCP", "5.5-6.0 GHz", 2899, 60),
  antenna("mamba-sma-lhcp", "Diatone", "Mamba Ultras SMA LHCP", "SMA", "LHCP", "5.8G", 349),
  antenna("mamba-ufl-rhcp", "Diatone", "Mamba Ultras U.FL RHCP", "u.FL", "RHCP", "5.8G", 349),
  antenna("cherry-mmcx", "RushFPV", "Cherry II MMCX", "MMCX", "LHCP/RHCP", "5.8 GHz", 739, 85),
  antenna("hammer-dual", "HGLRC", "5.8G Hammer Dual SMA LHCP", "SMA", "LHCP", "4.9-6.1 GHz", 1519),
  antenna("airscrew", "TBS", "Airscrew MMCX RHCP", "MMCX", "RHCP", "5.8GHz", null),
  antenna("orphan", "Flyfish RC", "Osprey MMCX", "MMCX", null, "5.8GHz", null),
];
const families: Record<string, FilterFamilyRef> = {
  "lollipop-mmcx": { slug: "lollipop-4-plus", name: "Lollipop 4 Plus", brand: "Foxeer" },
  "lollipop-sma": { slug: "lollipop-4-plus", name: "Lollipop 4 Plus", brand: "Foxeer" },
  "mamba-sma-lhcp": { slug: "mamba-ultras", name: "Mamba Ultras 5.8G", brand: "Diatone" },
  "mamba-ufl-rhcp": { slug: "mamba-ultras", name: "Mamba Ultras 5.8G", brand: "Diatone" },
};
const rows = buildFilterRows(entries, (entry) => families[entry.component.slug] ?? null);
const definitions = getCategoryFilterDefinitions("video-antenna") as unknown as Parameters<typeof filterRows<CatalogFilterEntry<Antenna>>>[1];

function state(choices: Record<string, string[]> = {}, extra: Partial<CatalogFilterState> = {}): CatalogFilterState {
  return { ...EMPTY_CATALOG_FILTER_STATE, choices, ...extra };
}
const titles = (matches: ReturnType<typeof filterRows<CatalogFilterEntry<Antenna>>>) =>
  matches.map((match) => match.row.family?.name ?? match.row.entries[0]!.component.model);

describe("lignes famille", () => {
  it("une ligne par famille, une ligne par fiche seule", () => {
    expect(rows.map((row) => row.key)).toEqual([
      "family:lollipop-4-plus",
      "family:mamba-ultras",
      "component:cherry-mmcx",
      "component:hammer-dual",
      "component:airscrew",
      "component:orphan",
    ]);
    expect(rows[0]!.entries).toHaveLength(2);
  });

  it("une famille est retenue quand une même variante satisfait tous les filtres", () => {
    // Mamba : SMA existe (en LHCP) et RHCP existe (en U.FL), mais pas SMA + RHCP.
    expect(titles(filterRows(rows, definitions, state({ connector: ["sma"], polarization: ["rhcp"] })))).toEqual([
      "Lollipop 4 Plus",
    ]);
    const lollipop = filterRows(rows, definitions, state({ connector: ["mmcx"] }))[0]!;
    expect(lollipop.matching.map((entry) => entry.component.slug)).toEqual(["lollipop-mmcx"]);
  });

  it("« LHCP/RHCP » répond à LHCP comme à RHCP, une plage couvrant 5,8 GHz à 5,8 GHz", () => {
    expect(titles(filterRows(rows, definitions, state({ polarization: ["lhcp"] })))).toContain("Cherry II MMCX");
    expect(titles(filterRows(rows, definitions, state({ polarization: ["rhcp"] })))).toContain("Cherry II MMCX");
    expect(titles(filterRows(rows, definitions, state({ frequency_band: ["4.9ghz"] })))).toEqual(["5.8G Hammer Dual SMA LHCP"]);
    expect(filterRows(rows, definitions, state({ frequency_band: ["5.8ghz"] }))).toHaveLength(6);
  });

  it("« Non renseigné » retrouve les fiches sans la donnée", () => {
    expect(titles(filterRows(rows, definitions, state({ polarization: ["unknown"] })))).toEqual(["Osprey MMCX"]);
  });

  it("recherche, plage de prix et offre disponible", () => {
    expect(titles(filterRows(rows, definitions, state({}, { query: "lollipop" })))).toEqual(["Lollipop 4 Plus"]);
    expect(titles(filterRows(rows, definitions, setRangeValue(state(), "price", { min: null, max: 10 })))).toEqual([
      "Mamba Ultras 5.8G",
      "Cherry II MMCX",
    ]);
    expect(filterRows(rows, definitions, setToggleValue(state(), "offer", true))).toHaveLength(4);
  });
});

describe("panneau de filtres", () => {
  const facets = describeFacets(rows, definitions, state({ connector: ["mmcx"] }), fr);
  const facet = (key: string) => facets.find((candidate) => candidate.key === key)!;

  it("valeurs normalisées, étiquetées en FR, sans doublon", () => {
    const band = facet("frequency_band");
    expect(band.kind === "choice" && band.options.map((option) => option.label)).toEqual(["4,9 GHz", "5,8 GHz"]);
    const connector = facet("connector");
    expect(connector.kind === "choice" && connector.options.map((option) => option.label)).toEqual(["MMCX", "SMA", "U.FL"]);
  });

  it("comptes disjonctifs : en produits, les autres filtres appliqués", () => {
    const connector = facet("connector");
    // Dans le filtre connecteur lui-même, le choix courant n'est pas appliqué.
    expect(connector.kind === "choice" && connector.options.map((option) => [option.value, option.count, option.isSelected])).toEqual([
      ["mmcx", 4, true],
      ["sma", 3, false],
      ["u.fl", 1, false],
    ]);
    const polarization = facet("polarization");
    expect(polarization.kind === "choice" && polarization.options.map((option) => [option.label, option.count])).toEqual([
      ["LHCP", 1],
      ["RHCP", 3],
      ["Non renseigné", 1],
    ]);
  });

  it("libellés traduits en anglais (aucun libellé FR codé en dur)", () => {
    const enFacets = describeFacets(rows, definitions, state(), en);
    const length = enFacets.find((candidate) => candidate.key === "length")!;
    expect(length.kind === "choice" && length.options.map((option) => option.label)).toEqual([
      "Short (< 70 mm)",
      "Medium (70–110 mm)",
      "Not specified",
    ]);
    const band = enFacets.find((candidate) => candidate.key === "frequency_band")!;
    expect(band.kind === "choice" && band.options[1]!.label).toBe("5.8 GHz");
  });

  it("plage de prix bornée par les données, bascule « offre » proposée", () => {
    expect(facet("price")).toMatchObject({ kind: "range", bounds: { min: 3, max: 29 } });
    expect(facet("offer")).toMatchObject({ kind: "toggle", count: 2 });
  });

  it("pastilles des filtres actifs, chacune retirable", () => {
    const current = setRangeValue(state({ connector: ["mmcx"], polarization: ["rhcp"] }, { query: "fox" }), "price", { min: null, max: 25 });
    const chips = describeActiveFilters(current, describeFacets(rows, definitions, current, fr), (range) => `≤ ${range.max}`);
    expect(chips.map((chip) => [chip.labelKey, chip.valueLabel])).toEqual([
      [null, "fox"],
      ["connector", "MMCX"],
      ["polarization", "RHCP"],
      ["price", "≤ 25"],
    ]);
    expect(chips[1]!.remove(current).choices).toEqual({ polarization: ["rhcp"] });
    expect(clearFilters({ ...current, sort: "name" })).toEqual({ ...EMPTY_CATALOG_FILTER_STATE, sort: "name" });
  });

  it("retire une valeur d'ancien lien qui n'existe pas (jamais de liste vide sans pastille)", () => {
    const current = state({ connector: ["mmcx", "5.5-6.0-ghz"], gone: ["x"] });
    expect(sanitizeFilterState(current, describeFacets(rows, definitions, current, fr)).choices).toEqual({ connector: ["mmcx"] });
  });

  it("ajoute puis retire une valeur", () => {
    const added = toggleChoiceValue(state(), "connector", "sma");
    expect(added.choices).toEqual({ connector: ["sma"] });
    expect(toggleChoiceValue(added, "connector", "sma").choices).toEqual({});
  });
});

describe("variante affichée et tri", () => {
  it("la mieux classée, puis avec un prix, puis la moins chère ; la variante déjà choisie reste", () => {
    const lollipop = rows[0]!.entries;
    expect(chooseDisplayedEntry(lollipop).component.slug).toBe("lollipop-mmcx");
    expect(chooseDisplayedEntry(lollipop, { rank: (entry) => (entry.component.slug === "lollipop-sma" ? 0 : 1) }).component.slug).toBe("lollipop-sma");
    expect(chooseDisplayedEntry(lollipop, { isPreferred: (entry) => entry.component.slug === "lollipop-sma" }).component.slug).toBe("lollipop-sma");
  });

  it("prix croissant (sans prix en dernier, par nom), pertinence = avec offre d'abord", () => {
    const displayed = filterRows(rows, definitions, state()).map((match) => ({ ...match, displayed: chooseDisplayedEntry(match.matching) }));
    const names = (sorted: typeof displayed) => sorted.map((row) => row.displayed.component.slug);
    expect(names(sortDisplayedRows(displayed, "price-asc"))).toEqual([
      "mamba-sma-lhcp",
      "cherry-mmcx",
      "hammer-dual",
      "lollipop-mmcx",
      "orphan",
      "airscrew",
    ]);
    expect(names(sortDisplayedRows(displayed, "relevance")).slice(-2)).toEqual(["orphan", "airscrew"]);
    expect(names(sortDisplayedRows(displayed, "relevance", { rank: (entry) => (entry.component.slug === "airscrew" ? 0 : 1) }))[0]).toBe("airscrew");
  });
});
