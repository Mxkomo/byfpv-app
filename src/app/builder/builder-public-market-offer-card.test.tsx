import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BuilderPublicMarketOffer } from "../../features/builder/builder-public-market-offer";
import { BuilderPublicMarketOfferCard } from "./builder-public-market-offer-card";
import { ResultLineCard } from "./result/result-page";
import {
  ComparedComponentCard,
  type ComparisonEntryState,
} from "./compare/builder-component-comparison-page";
import type { BuilderComponentDetail } from "./builder-component-detail";

const offer: BuilderPublicMarketOffer = {
  id: "11111111-1111-4111-8111-111111111111",
  targetType: "component",
  targetId: "22222222-2222-4222-8222-222222222222",
  provider: "aliexpress",
  market: "FR",
  currency: "EUR",
  priceCents: 1_790,
  originalPriceCents: null,
  shippingPriceCents: null,
  totalPriceCents: null,
  sellerName: null,
  availability: "in-stock",
  affiliateUrlAvailable: true,
  isActive: true,
  updatedAt: "2026-07-31T10:00:00.000Z",
};

describe("CTA des offres publiques", () => {
  it("affiche le prix français et une route sortante interne", () => {
    const html = renderToStaticMarkup(
      <BuilderPublicMarketOfferCard offer={offer} />,
    );
    expect(html).toContain("17,90");
    expect(html).toContain("Livraison");
    expect(html).toContain("Non renseignée");
    expect(html).toContain(
      "/out/offer/11111111-1111-4111-8111-111111111111",
    );
    expect(html).not.toContain("https://");
  });

  it("n'affiche aucun CTA exploitable sans URL affiliée", () => {
    const html = renderToStaticMarkup(
      <BuilderPublicMarketOfferCard
        offer={{ ...offer, affiliateUrlAvailable: false }}
      />,
    );
    expect(html).toContain("Aucune offre disponible pour ce marché.");
    expect(html).not.toContain('href="/out/offer/');
  });

  it("garde un seul CTA pour quatre moteurs et leur sous-total", () => {
    const html = renderToStaticMarkup(
      <ResultLineCard
        line={{
          slug: "motor",
          componentSlug: "test-motor",
          category: "Moteur",
          brand: "ByFPV Test Lab",
          model: "2207 1950KV",
          quantity: 4,
          unitPriceCents: 1_790,
          subtotalPriceCents: 7_160,
          unitWeightGrams: 31,
          subtotalWeightGrams: 124,
        }}
        offer={offer}
      />,
    );
    expect(html).toContain("71,60");
    expect(html.match(/Voir l’offre/g)).toHaveLength(1);
  });

  it("affiche un CTA dans une colonne du comparateur", () => {
    const detail: BuilderComponentDetail = {
      categorySlug: "motor",
      categoryLabel: "Moteur",
      selectionRoute: "/builder/select/motor",
      componentId: offer.targetId,
      componentSlug: "test-motor",
      brand: "ByFPV Test Lab",
      model: "2207 1950KV",
      description: "",
      imageUrl: null,
      priceCents: 1_790,
      weightGrams: 31,
      formattedWeight: "31 g",
      specificationRows: [],
    };
    const state: ComparisonEntryState = {
      entry: { detailPath: "/builder/components/motor/test-motor" },
      isSelected: false,
      canSelect: true,
      isIncompatible: false,
      isUnavailable: false,
      messages: [],
    };
    const html = renderToStaticMarkup(
      <ComparedComponentCard
        detail={detail}
        state={state}
        onSelect={() => undefined}
        onRemove={() => undefined}
        offer={offer}
      />,
    );
    expect(html).toContain("Voir l’offre");
    expect(html).toContain("/out/offer/");
  });
});
