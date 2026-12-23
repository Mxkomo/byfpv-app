import { describe, expect, it } from "vitest";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import type { RecentCatalogComponent } from "./get-recent-components";
import {
  RECENT_COMPONENT_CARD_COUNT,
  selectRecentComponentsWithOffer,
} from "./recent-components-with-offer";

function component(id: string, priceCents: number | null = null): RecentCatalogComponent {
  return {
    id,
    brand: "Brand",
    model: `Model ${id}`,
    slug: `model-${id}`,
    imageUrl: null,
    priceCents,
    categorySlug: "motor",
    categoryLabel: "Moteur",
  };
}

function offer(
  targetId: string,
  overrides: Partial<BuilderPublicMarketOffer> = {},
): BuilderPublicMarketOffer {
  return {
    id: `offer-${targetId}`,
    targetType: "component",
    targetId,
    scope: "variant",
    provider: "aliexpress",
    market: "FR",
    currency: "EUR",
    priceCents: 1999,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: "unknown",
    affiliateUrlAvailable: true,
    isActive: true,
    updatedAt: "2026-12-22T05:00:00Z",
    observedAt: "2026-12-22T05:00:00Z",
    ...overrides,
  };
}

function offersFor(...offers: BuilderPublicMarketOffer[]) {
  return Object.fromEntries(offers.map((item) => [`component:${item.targetId}`, item]));
}

describe("selectRecentComponentsWithOffer", () => {
  it("ne garde que les fiches qui ont une offre affichée, dans l'ordre des plus récentes", () => {
    const selected = selectRecentComponentsWithOffer({
      components: [component("a"), component("b", 4999), component("c")],
      marketOffers: offersFor(offer("a", { priceCents: 1200 }), offer("c", { priceCents: 3400 })),
    });

    expect(selected.map((item) => [item.component.id, item.priceCents])).toEqual([
      ["a", 1200],
      ["c", 3400],
    ]);
  });

  it("n'affiche jamais le prix figé du catalogue d'une fiche sans offre", () => {
    expect(
      selectRecentComponentsWithOffer({ components: [component("b", 4999)], marketOffers: {} }),
    ).toEqual([]);
  });

  it("écarte une offre sans prix connu ou en rupture", () => {
    const selected = selectRecentComponentsWithOffer({
      components: [component("a"), component("b"), component("c")],
      marketOffers: offersFor(
        offer("a", { priceCents: null }),
        offer("b", { availability: "out-of-stock" }),
        offer("c"),
      ),
    });

    expect(selected.map((item) => item.component.id)).toEqual(["c"]);
  });

  it("signale un prix d'annonce", () => {
    const [selected] = selectRecentComponentsWithOffer({
      components: [component("a")],
      marketOffers: offersFor(offer("a", { scope: "listing", priceCents: 850 })),
    });

    expect(selected).toMatchObject({ priceCents: 850, isListingPrice: true });
  });

  it("s'arrête au nombre de cartes prévu, et en montre moins plutôt que des cartes sans prix", () => {
    const components = Array.from({ length: 10 }, (_, index) => component(`c${index}`));
    const all = offersFor(...components.map((item) => offer(item.id)));

    expect(selectRecentComponentsWithOffer({ components, marketOffers: all })).toHaveLength(
      RECENT_COMPONENT_CARD_COUNT,
    );
    expect(
      selectRecentComponentsWithOffer({ components, marketOffers: offersFor(offer("c3"), offer("c7")) }),
    ).toHaveLength(2);
  });
});
