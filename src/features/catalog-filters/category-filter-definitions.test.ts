import { describe, expect, it } from "vitest";
import frMessages from "../../../messages/fr.json";
import enMessages from "../../../messages/en.json";
import { BUILDER_COMPONENT_ROUTES } from "@/features/builder/builder-component-routes";
import { buildFilterRows, describeFacets, EMPTY_CATALOG_FILTER_STATE, type FilterTranslator } from "./catalog-filter-engine";
import { FC_ESC_STACK_FILTERS, getCategoryFilterDefinitions } from "./category-filter-definitions";

const catalogFilters = { fr: frMessages.CatalogFilters, en: enMessages.CatalogFilters } as Record<string, unknown>;

function lookup(locale: string, key: string) {
  return key.split(".").reduce<unknown>((value, part) => (value as Record<string, unknown> | undefined)?.[part], catalogFilters[locale]);
}

function translator(locale: string): FilterTranslator {
  return (key) => {
    const value = lookup(locale, key);
    if (typeof value !== "string") throw new Error(`message manquant (${locale}) : CatalogFilters.${key}`);
    return value;
  };
}

describe("définitions de filtres par catégorie", () => {
  const all = [...BUILDER_COMPONENT_ROUTES.map((route) => getCategoryFilterDefinitions(route.slug)), FC_ESC_STACK_FILTERS];

  it("chaque catégorie a ses filtres, puis prix, marque et offre disponible", () => {
    for (const definitions of all) {
      expect(definitions.slice(-3).map((definition) => definition.key)).toEqual(["price", "brand", "offer"]);
      expect(definitions.length).toBeGreaterThan(3);
    }
  });

  it("chaque libellé existe en français et en anglais", () => {
    for (const locale of ["fr", "en"]) {
      for (const definitions of all) {
        for (const definition of definitions) {
          expect(typeof lookup(locale, `labels.${definition.labelKey}`), `${locale} labels.${definition.labelKey}`).toBe("string");
          if (definition.kind === "toggle" && definition.hintKey) {
            expect(typeof lookup(locale, `labels.${definition.hintKey}`)).toBe("string");
          }
        }
      }
    }
  });

  it("Oui / Non traduits (boussole du GPS)", () => {
    const gps = (id: string, compass: boolean) => ({
      component: { id, slug: id, brand: "BN", model: id, specifications: { fc_connection: "UART", compass_supported: compass } },
      priceCents: null,
      hasOffer: false,
    });
    const rows = buildFilterRows([gps("a", true), gps("b", false)], () => null);
    const labels = (locale: string) => {
      const facet = describeFacets(rows, getCategoryFilterDefinitions("gps-module"), EMPTY_CATALOG_FILTER_STATE, {
        t: translator(locale),
        locale,
      }).find((candidate) => candidate.key === "compass_supported")!;
      return facet.kind === "choice" ? facet.options.map((option) => option.label) : [];
    };
    expect(labels("fr")).toEqual(["Oui", "Non"]);
    expect(labels("en")).toEqual(["Yes", "No"]);
  });
});
