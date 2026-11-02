import { describe, expect, it } from "vitest";
import { EMPTY_CATALOG_FILTER_STATE } from "./catalog-filter-engine";
import { parseCatalogFilterState, serializeCatalogFilterState } from "./catalog-filter-url";
import { getCategoryFilterDefinitions, LEGACY_FILTER_URL_KEYS } from "./category-filter-definitions";

const antennas = getCategoryFilterDefinitions("video-antenna");
const motors = getCategoryFilterDefinitions("motor");

describe("état des filtres dans l'URL", () => {
  it("aller-retour : mêmes paramètres, dans l'ordre des filtres", () => {
    const params = new URLSearchParams("sort=price-asc&polarization=rhcp&connector=mmcx,u.fl&price_max=20&offer=1&q=cherry");
    const state = parseCatalogFilterState(params, antennas);

    expect(state).toEqual({
      query: "cherry",
      sort: "price-asc",
      choices: { connector: ["mmcx", "u.fl"], polarization: ["rhcp"] },
      ranges: { price: { min: null, max: 20 } },
      toggles: { offer: true },
    });
    expect(serializeCatalogFilterState(state, antennas).toString()).toBe(
      "q=cherry&connector=mmcx%2Cu.fl&polarization=rhcp&price_max=20&offer=1&sort=price-asc",
    );
  });

  it("sans paramètre : état vide, URL vide (tri par défaut omis)", () => {
    const state = parseCatalogFilterState(new URLSearchParams(), antennas);
    expect(state).toEqual(EMPTY_CATALOG_FILTER_STATE);
    expect(serializeCatalogFilterState(state, antennas).toString()).toBe("");
  });

  it("anciens liens des pages de sélection : valeurs brutes lues", () => {
    const state = parseCatalogFilterState(
      new URLSearchParams("connector=MMCX&frequency_band=5.5-6.0%20GHz&polarization=LHCP/RHCP"),
      antennas,
    );
    expect(state.choices.connector).toEqual(["mmcx"]);
    // La valeur brute donne aussi sa clé telle quelle, retirée ensuite par
    // sanitizeFilterState puisqu'elle n'existe pas dans le panneau.
    expect(state.choices.frequency_band).toContain("5.8ghz");
    expect(state.choices.polarization).toEqual(expect.arrayContaining(["lhcp", "rhcp"]));
  });

  it("ancienne clé renommée (max_battery_cells -> cells) et plage KV inchangée", () => {
    const state = parseCatalogFilterState(new URLSearchParams("max_battery_cells=6&kv_min=1800&kv_max=2000"), motors, {
      legacyKeys: LEGACY_FILTER_URL_KEYS.motor,
    });
    expect(state.choices).toEqual({ cells: ["6"] });
    expect(state.ranges).toEqual({ kv: { min: 1800, max: 2000 } });
  });

  it("ignore un tri inconnu, inverse une plage min > max, borne la recherche", () => {
    const state = parseCatalogFilterState(new URLSearchParams(`sort=popular&price_min=30&price_max=10&q=${"x".repeat(150)}`), antennas);
    expect(state.sort).toBe("relevance");
    expect(state.ranges.price).toEqual({ min: 10, max: 30 });
    expect(state.query).toHaveLength(100);
  });
});
