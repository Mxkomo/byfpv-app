import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  isMarketCountryCode,
  type MarketCountryCode,
} from "../../../../../lib/market/market-context";
import {
  createInMemoryPublicComponentMarketOffersRepository,
  PublicComponentMarketOffersError,
  type PublicComponentMarketOffersRepository,
  type PublicComponentMarketOffersResult,
} from "../../../../../server/public-component-market-offers";
import { isPublicComponentMarketOffersUiFeatureEnabled } from "../../../../../server/public-component-market-offers/public-component-market-offers-ui-feature";
import {
  PublicComponentMarketOffersSection,
  createPublicComponentMarketOffersViewModel,
  createUnavailablePublicComponentMarketOffersViewModel,
  formatPublicComponentMarketOfferPrice,
  loadPublicComponentMarketOffersSectionViewModel,
} from "./public-component-market-offers-section";

const observedAt = new Date("2026-07-16T08:00:00.000Z");
const sectionSource = "src/app/builder/components/[category]/[slug]/public-component-market-offers-section.tsx";
const pageSource = "src/app/builder/components/[category]/[slug]/page.tsx";
const gateAccessSource = "src/server/public-component-market-offers/public-component-market-offers-ui-access.ts";

function result(overrides: Partial<PublicComponentMarketOffersResult> = {}): PublicComponentMarketOffersResult {
  return {
    publicComponentId: overrides.publicComponentId ?? "component-1",
    market: overrides.market ?? "FR",
    currency: overrides.currency ?? "EUR",
    linkedPublishedProviderProductCount:
      overrides.linkedPublishedProviderProductCount ?? 1,
    offers:
      overrides.offers ??
      [
        {
          providerProductId: "provider-product-1",
          scope: "listing",
          provider: "aliexpress",
          externalProductId: "external-1",
          market: "FR",
          currency: "EUR",
          price: { amount: "12.50", currency: "EUR" },
          availabilityStatus: "available",
          productUrl: null,
          affiliateUrl: null,
          offerUrl: "https://merchant.test/offer",
          currentObservedAt: observedAt,
        },
      ],
  };
}

function renderSection(viewModel = createPublicComponentMarketOffersViewModel(result())) {
  return renderToStaticMarkup(
    <PublicComponentMarketOffersSection viewModel={viewModel} />,
  );
}

function createRecordingRepository() {
  const calls: Array<{ publicComponentId: string; market: MarketCountryCode }> = [];
  const repository: PublicComponentMarketOffersRepository = {
    async loadPublicComponentMarketOffersSource(input) {
      calls.push(input);

      return {
        publicComponentExists: true,
        publishedProviderProducts: [
          {
            providerProductId: "provider-product-1",
            provider: "aliexpress",
            externalProductId: "external-1",
          },
        ],
        currentOffers: [
          {
            providerProductId: "provider-product-1",
            scope: "listing",
            providerVariantId: null,
            countryCode: input.market,
            availabilityStatus: "available",
            priceAmount: input.market === "PL" ? "99.99" : "12.50",
            priceCurrency: input.market === "PL" ? "PLN" : "EUR",
            productUrl: "https://merchant.test/offer",
            affiliateUrl: null,
            currentObservedAt: observedAt,
          },
        ],
      };
    },
  };

  return { repository, calls };
}

describe("public component market offers feature gate", () => {
  it("enables the gate with value 1", () => {
    expect(
      isPublicComponentMarketOffersUiFeatureEnabled({
        PUBLIC_COMPONENT_MARKET_OFFERS_UI_ENABLED: "1",
      }),
    ).toBe(true);
  });

  it("disables the gate by default", () => {
    expect(isPublicComponentMarketOffersUiFeatureEnabled({})).toBe(false);
  });

  it("disables the gate for any other value", () => {
    expect(
      isPublicComponentMarketOffersUiFeatureEnabled({
        PUBLIC_COMPONENT_MARKET_OFFERS_UI_ENABLED: "true",
      }),
    ).toBe(false);
    expect(readFileSync(gateAccessSource, "utf8")).toContain('import "server-only"');
  });

  it("prevents offer loading when disabled", async () => {
    const repository: PublicComponentMarketOffersRepository = {
      async loadPublicComponentMarketOffersSource() {
        throw new Error("should not load");
      },
    };

    await expect(
      loadPublicComponentMarketOffersSectionViewModel({
        enabled: false,
        repository,
        publicComponentId: "component-1",
        market: "FR",
      }),
    ).resolves.toBeNull();
  });
});

describe("public component market offers market handling", () => {
  it("passes the active market to the loader", async () => {
    const { repository, calls } = createRecordingRepository();

    await loadPublicComponentMarketOffersSectionViewModel({
      enabled: true,
      repository,
      publicComponentId: "component-1",
      market: "PL",
    });

    expect(calls).toEqual([{ publicComponentId: "component-1", market: "PL" }]);
  });

  it("displays France for FR", () => {
    expect(renderSection()).toContain("France");
  });

  it("displays Pologne for PL", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(
        result({
          market: "PL",
          currency: "PLN",
          offers: [],
        }),
      ),
    );

    expect(html).toContain("Pologne");
  });

  it("displays the expected currency", () => {
    expect(renderSection()).toContain("Devise attendue : EUR");
  });

  it("does not accept a free-form market", () => {
    expect(isMarketCountryCode("US")).toBe(false);
    expect(readFileSync(sectionSource, "utf8")).not.toContain(
      'createUnavailablePublicComponentMarketOffersViewModel("FR")',
    );
  });
});

describe("public component market offers view model", () => {
  it("maps a loaded result", () => {
    const viewModel = createPublicComponentMarketOffersViewModel(result());

    expect(viewModel).toMatchObject({ state: "loaded", offerCount: 1 });
  });

  it("maps the provider label", () => {
    const viewModel = createPublicComponentMarketOffersViewModel(result());

    expect(viewModel.offers[0]?.providerLabel).toBe("AliExpress");
  });

  it("maps availability labels", () => {
    const viewModel = createPublicComponentMarketOffersViewModel(
      result({
        offers: [
          { ...result().offers[0]!, availabilityStatus: "available" },
          { ...result().offers[0]!, availabilityStatus: "unknown" },
          { ...result().offers[0]!, availabilityStatus: "unavailable" },
        ],
      }),
    );

    expect(viewModel.offers.map((offer) => offer.availabilityLabel)).toEqual([
      "Disponible",
      "Disponibilité inconnue",
      "Indisponible",
    ]);
  });

  it("maps a present price", () => {
    expect(formatPublicComponentMarketOfferPrice({ amount: "12.50", currency: "EUR" })).toBe(
      "12.50 EUR",
    );
  });

  it("qualifies a listing-level amount as an announcement price", () => {
    const viewModel = createPublicComponentMarketOffersViewModel(result());
    const html = renderSection(viewModel);

    expect(viewModel.offers[0]).toMatchObject({
      priceScopeLabel: "Prix de l’annonce",
      isListingLevel: true,
    });
    expect(html).toContain("Prix de l’annonce");
    expect(html).toContain("ne prouve pas le prix exact");
  });

  it("maps null price to Prix indisponible", () => {
    expect(formatPublicComponentMarketOfferPrice(null)).toBe("Prix indisponible");
  });

  it("exposes only the final offerUrl as href", () => {
    const viewModel = createPublicComponentMarketOffersViewModel(result());
    const serialized = JSON.stringify(viewModel);

    expect(viewModel.offers[0]?.href).toBe("https://merchant.test/offer");
    expect(serialized).not.toContain("affiliateUrl");
    expect(serialized).not.toContain("productUrl");
  });
});

describe("public component market offers UI states", () => {
  it("renders multiple offers", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(
        result({
          offers: [
            result().offers[0]!,
            { ...result().offers[0]!, provider: "other-provider", offerUrl: null },
          ],
        }),
      ),
    );

    expect(html.match(/Disponibilité/g)).toHaveLength(2);
  });

  it("preserves backend order", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(
        result({
          offers: [
            { ...result().offers[0]!, provider: "provider-b", offerUrl: null },
            { ...result().offers[0]!, provider: "provider-a", offerUrl: null },
          ],
        }),
      ),
    );

    expect(html.indexOf("provider-b")).toBeLessThan(html.indexOf("provider-a"));
  });

  it("renders an explicit empty state", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(result({ offers: [] })),
    );

    expect(html).toContain("Aucune offre disponible pour ce marché.");
  });

  it("renders an unavailable state", () => {
    const html = renderSection(
      createUnavailablePublicComponentMarketOffersViewModel("FR"),
    );

    expect(html).toContain("Les offres sont temporairement indisponibles.");
  });

  it("keeps the component display available when offers fail", async () => {
    for (const code of [
      "repository-error",
      "invalid-database-data",
    ] as const) {
      const repository: PublicComponentMarketOffersRepository = {
        async loadPublicComponentMarketOffersSource() {
          throw new PublicComponentMarketOffersError(
            code,
            "Offres indisponibles.",
          );
        },
      };
      const viewModel =
        await loadPublicComponentMarketOffersSectionViewModel({
          enabled: true,
          repository,
          publicComponentId: "component-1",
          market: "FR",
        });

      expect(viewModel?.state).toBe("unavailable");
    }
    const programmingError = new Error("programming failure");
    await expect(
      loadPublicComponentMarketOffersSectionViewModel({
        enabled: true,
        repository: {
          async loadPublicComponentMarketOffersSource() {
            throw programmingError;
          },
        },
        publicComponentId: "component-1",
        market: "FR",
      }),
    ).rejects.toBe(programmingError);
    await expect(
      loadPublicComponentMarketOffersSectionViewModel({
        enabled: true,
        repository: createInMemoryPublicComponentMarketOffersRepository({
          components: [{ id: "component-1" }],
        }).repository,
        publicComponentId: " ",
        market: "FR",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
    await expect(
      loadPublicComponentMarketOffersSectionViewModel({
        enabled: true,
        repository: createInMemoryPublicComponentMarketOffersRepository({
          components: [],
        }).repository,
        publicComponentId: "missing-component",
        market: "FR",
      }),
    ).rejects.toMatchObject({
      name: "PublicComponentMarketOffersError",
      code: "public-component-not-found",
    });
  });

  it("does not display another market offer", async () => {
    const memory = createInMemoryPublicComponentMarketOffersRepository({
      components: [{ id: "component-1" }],
      publications: [
        {
          publicComponentId: "component-1",
          publicationStatus: "published",
          providerProduct: {
            providerProductId: "provider-product-1",
            provider: "aliexpress",
            externalProductId: "external-1",
          },
        },
      ],
      currentOffers: [
        {
          providerProductId: "provider-product-1",
          scope: "listing",
          providerVariantId: null,
          countryCode: "FR",
          availabilityStatus: "available",
          priceAmount: "12.50",
          priceCurrency: "EUR",
          productUrl: null,
          affiliateUrl: null,
          currentObservedAt: observedAt,
        },
      ],
    });
    const viewModel = await loadPublicComponentMarketOffersSectionViewModel({
      enabled: true,
      repository: memory.repository,
      publicComponentId: "component-1",
      market: "PL",
    });

    expect(viewModel?.state).toBe("empty");
  });
});

describe("public component market offer links", () => {
  it("uses Voir l’offre for available offers with href", () => {
    expect(renderSection()).toContain("Voir l’offre");
  });

  it("uses Consulter l’offre for unknown offers with href", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(
        result({
          offers: [{ ...result().offers[0]!, availabilityStatus: "unknown" }],
        }),
      ),
    );

    expect(html).toContain("Consulter l’offre");
  });

  it("does not render an active CTA for unavailable offers", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(
        result({
          offers: [{ ...result().offers[0]!, availabilityStatus: "unavailable" }],
        }),
      ),
    );

    expect(html).not.toContain("Voir l’offre");
    expect(html).toContain(
      "Lien affilié indisponible pour ce marché",
    );
  });

  it("does not create a fake link without href", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(
        result({ offers: [{ ...result().offers[0]!, offerUrl: null }] }),
      ),
    );

    expect(html).not.toContain("<a ");
  });

  it("marks merchant links as sponsored noopener noreferrer", () => {
    expect(renderSection()).toContain('rel="sponsored noopener noreferrer"');
  });
});

describe("public component market offer price safety", () => {
  it("does not call Number on offer amounts", () => {
    expect(readFileSync(sectionSource, "utf8")).not.toContain("Number(");
  });

  it("does not call parseFloat on offer amounts", () => {
    expect(readFileSync(sectionSource, "utf8")).not.toContain("parseFloat");
  });

  it("does not fall back to public component price_cents", () => {
    expect(readFileSync(sectionSource, "utf8")).not.toContain("priceCents");
    expect(readFileSync(sectionSource, "utf8")).not.toContain("price_cents");
  });

  it("does not fall back to provider global price", () => {
    expect(readFileSync(sectionSource, "utf8")).not.toMatch(
      /price_amount|price_currency/,
    );
  });
});

describe("public component market offer permanent presentation", () => {
  it("always renders the offer section on the shared detail page", () => {
    const source = readFileSync(pageSource, "utf8");

    expect(source).toContain(
      "<BuilderPublicMarketOfferCard offer={marketOffer} />",
    );
    expect(source).toContain("Meilleure offre publique");
  });

  it("uses the active market for public offers", () => {
    const source = readFileSync(pageSource, "utf8");

    expect(source).toContain(
      "const activeMarket = await getActiveMarketCountryCode()",
    );
    expect(source).toContain("market: activeMarket");
  });

  it("renders the exact affiliate CTA", () => {
    const html = renderSection();

    expect(html).toContain("Voir l’offre");
    expect(html).toContain('href="https://merchant.test/offer"');
  });

  it("never renders an empty public offer link", () => {
    const html = renderSection(
      createPublicComponentMarketOffersViewModel(
        result({
          offers: [{ ...result().offers[0]!, offerUrl: null }],
        }),
      ),
    );

    expect(html).not.toContain("<a ");
    expect(html).not.toContain('href=""');
  });

  it("renders the explicit unavailable price state", () => {
    expect(
      renderSection(
        createPublicComponentMarketOffersViewModel(
          result({ offers: [] }),
        ),
      ),
    ).toContain("Prix indisponible");
  });

  it("renders the explicit unavailable affiliate state", () => {
    expect(
      renderSection(
        createPublicComponentMarketOffersViewModel(
          result({ offers: [] }),
        ),
      ),
    ).toContain("Lien affilié indisponible pour ce marché");
  });

  it("shares one secure offer card across component categories", () => {
    const source = readFileSync(pageSource, "utf8");

    expect(
      source.match(/<BuilderPublicMarketOfferCard/g),
    ).toHaveLength(1);
    expect(source).not.toMatch(
      /FrameMarketOffer|MotorMarketOffer|PropellerMarketOffer/,
    );
  });

  it("keeps private market offer reads outside client components", () => {
    const source = readFileSync(sectionSource, "utf8");

    expect(source).not.toContain('"use client"');
    expect(source).not.toContain("private.");
    expect(source).toContain("loadPublicComponentMarketOffers");
  });
});

describe("public component market offers architecture and safety", () => {
  it("reuses the backend loader", () => {
    expect(readFileSync(sectionSource, "utf8")).toContain(
      "loadPublicComponentMarketOffers",
    );
  });

  it("injects the public Builder offer repository and keeps notFound for the product", () => {
    const page = readFileSync(pageSource, "utf8");

    expect(page).toContain("getBuilderPublicMarketOffersRuntime");
    expect(page).toContain("loadBestBuilderPublicMarketOffers");
    expect(page).toContain("createBuilderPublicMarketOfferTargetKey");
    expect(page).toContain("notFound()");
  });

  it("does not put SQL in the React component", () => {
    expect(readFileSync(sectionSource, "utf8")).not.toContain("sql`");
    expect(readFileSync(pageSource, "utf8")).not.toContain("sql`");
  });

  it("does not expose raw payload", () => {
    expect(renderSection()).not.toContain("raw_payload");
  });

  it("does not contain mutation SQL", () => {
    const source = `${readFileSync(sectionSource, "utf8")}\n${readFileSync(pageSource, "utf8")}`;

    expect(source).not.toMatch(/\b(insert|update|delete|upsert)\b/i);
  });

  it("does not expose secrets or DATABASE_URL", () => {
    const html = renderSection(
      createUnavailablePublicComponentMarketOffersViewModel("FR"),
    );

    expect(html).not.toMatch(/DATABASE_URL|App Secret|App Key|token|Authorization/i);
  });
});
