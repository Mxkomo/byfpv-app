import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BuilderPublicComponentMarketOffer } from "@/server/builder-public-market-offers";

vi.mock("../../../i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => createElement("a", props),
}));
vi.mock("next-intl/server", async () => {
  const messages = (
    await import("../../../../messages/fr.json")
  ).default as Record<string, unknown>;

  function resolve(path: string) {
    return path
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object"
            ? (acc as Record<string, unknown>)[part]
            : undefined,
        messages,
      );
  }

  function resolveIcuPlural(template: string, params: Record<string, unknown>) {
    return template.replaceAll(
      /\{(\w+),\s*plural,\s*((?:\w+\s*\{[^{}]*\}\s*)+)\}/g,
      (_match, argName: string, branches: string) => {
        const count = Number(params[argName]);
        const category = new Intl.PluralRules("fr").select(count);
        const branchMatch = new RegExp(
          `(?:${category}|other)\\s*\\{([^{}]*)\\}`,
        ).exec(branches);

        return (branchMatch?.[1] ?? "").replaceAll("#", String(count));
      },
    );
  }

  const translate =
    (namespace?: string) => (key: string, params?: Record<string, unknown>) => {
      const value = resolve(namespace ? `${namespace}.${key}` : key);

      if (typeof value !== "string") {
        return key;
      }

      const withPlurals = params ? resolveIcuPlural(value, params) : value;

      return params
        ? Object.entries(params).reduce(
            (text, [paramKey, paramValue]) =>
              text.replaceAll(`{${paramKey}}`, String(paramValue)),
            withPlurals,
          )
        : withPlurals;
    };

  return {
    getLocale: () => Promise.resolve("fr"),
    getTranslations: (namespace?: string) => Promise.resolve(translate(namespace)),
  };
});

import { BuilderPublicMarketOfferComparisonTable } from "./builder-public-market-offer-comparison-table";

function offer(
  overrides: Partial<BuilderPublicComponentMarketOffer> = {},
): BuilderPublicComponentMarketOffer {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    provider: "aliexpress",
    externalProductId: "1005006201205529",
    offerScope: "listing",
    priceAmount: "19.90",
    priceCurrency: "EUR",
    affiliateUrl: "https://affiliate.example.test/offer",
    availability: "in-stock",
    packUnitCount: null,
    requiredUnitCount: 1,
    ...overrides,
  };
}

describe("comparateur de prix multi-offres", () => {
  it("n'affiche rien avec zéro ou une seule offre", async () => {
    expect(
      renderToStaticMarkup(
        await BuilderPublicMarketOfferComparisonTable({ offers: [] }),
      ),
    ).toBe("");
    expect(
      renderToStaticMarkup(
        await BuilderPublicMarketOfferComparisonTable({ offers: [offer()] }),
      ),
    ).toBe("");
  });

  it("affiche une ligne par offre avec vendeur, prix et lien sortant interne", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferComparisonTable({
        offers: [
          offer({
            id: "11111111-1111-4111-8111-111111111111",
            priceAmount: "19.90",
          }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            priceAmount: "25.79",
          }),
        ],
      }),
    );

    expect(html).toContain("Comparer les prix");
    expect(html).toContain("2 offres disponibles");
    expect(html).toContain("19,90");
    expect(html).toContain("25,79");
    expect(html).toContain("/out/offer/11111111-1111-4111-8111-111111111111");
    expect(html).toContain("/out/offer/44444444-4444-4444-8444-444444444444");
    expect(html).not.toContain("https://affiliate.example.test");
  });

  it("indique « Pas de lien marchand » pour une offre disponible sans lien affilié, plutôt que « Indisponible »", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferComparisonTable({
        offers: [
          offer({ id: "11111111-1111-4111-8111-111111111111" }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            affiliateUrl: null,
          }),
        ],
      }),
    );

    expect(html).toContain("Pas de lien marchand");
    expect(html).not.toContain("Indisponible");
  });

  it("marque une offre en rupture comme indisponible même avec un lien affilié", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferComparisonTable({
        offers: [
          offer({ id: "11111111-1111-4111-8111-111111111111" }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            availability: "out-of-stock",
          }),
        ],
      }),
    );

    expect(html).toContain("Indisponible");
  });

  it("affiche « Prix inconnu » pour une offre sans prix", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferComparisonTable({
        offers: [
          offer({ id: "11111111-1111-4111-8111-111111111111" }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            priceAmount: null,
            priceCurrency: null,
          }),
        ],
      }),
    );

    expect(html).toContain("Prix inconnu");
  });
});
