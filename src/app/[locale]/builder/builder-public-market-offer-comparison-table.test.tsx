import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BuilderPublicComponentMarketOffer } from "@/server/builder-public-market-offers";

vi.mock("../../../i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => createElement("a", props),
}));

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
    ...overrides,
  };
}

describe("comparateur de prix multi-offres", () => {
  it("n'affiche rien avec zéro ou une seule offre", () => {
    expect(
      renderToStaticMarkup(
        <BuilderPublicMarketOfferComparisonTable offers={[]} />,
      ),
    ).toBe("");
    expect(
      renderToStaticMarkup(
        <BuilderPublicMarketOfferComparisonTable offers={[offer()]} />,
      ),
    ).toBe("");
  });

  it("affiche une ligne par offre avec vendeur, prix et lien sortant interne", () => {
    const html = renderToStaticMarkup(
      <BuilderPublicMarketOfferComparisonTable
        offers={[
          offer({
            id: "11111111-1111-4111-8111-111111111111",
            priceAmount: "19.90",
          }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            priceAmount: "25.79",
          }),
        ]}
      />,
    );

    expect(html).toContain("Comparer les prix");
    expect(html).toContain("2 offres disponibles");
    expect(html).toContain("19,90");
    expect(html).toContain("25,79");
    expect(html).toContain("/out/offer/11111111-1111-4111-8111-111111111111");
    expect(html).toContain("/out/offer/44444444-4444-4444-8444-444444444444");
    expect(html).not.toContain("https://affiliate.example.test");
  });

  it("marque une offre sans lien affilié comme indisponible plutôt que d'omettre le CTA", () => {
    const html = renderToStaticMarkup(
      <BuilderPublicMarketOfferComparisonTable
        offers={[
          offer({ id: "11111111-1111-4111-8111-111111111111" }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            affiliateUrl: null,
          }),
        ]}
      />,
    );

    expect(html).toContain("Indisponible");
  });

  it("marque une offre en rupture comme indisponible même avec un lien affilié", () => {
    const html = renderToStaticMarkup(
      <BuilderPublicMarketOfferComparisonTable
        offers={[
          offer({ id: "11111111-1111-4111-8111-111111111111" }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            availability: "out-of-stock",
          }),
        ]}
      />,
    );

    expect(html).toContain("Indisponible");
  });

  it("affiche « Prix inconnu » pour une offre sans prix", () => {
    const html = renderToStaticMarkup(
      <BuilderPublicMarketOfferComparisonTable
        offers={[
          offer({ id: "11111111-1111-4111-8111-111111111111" }),
          offer({
            id: "44444444-4444-4444-8444-444444444444",
            priceAmount: null,
            priceCurrency: null,
          }),
        ]}
      />,
    );

    expect(html).toContain("Prix inconnu");
  });
});
