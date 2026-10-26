import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import { createBuilderCatalogsFixture } from "../[locale]/builder/builder-test-fixtures";
import { createEmptyBuilderSelectionIds } from "../[locale]/builder/builder-selection-state";

const { loadBestMarketOffersSafely, getLocale } = vi.hoisted(() => ({
  loadBestMarketOffersSafely: vi.fn(),
  getLocale: vi.fn(),
}));

vi.mock("next-intl/server", () => ({
  getLocale,
  getTranslations: vi.fn(async (namespace: string) =>
    (key: string, values?: Record<string, unknown>) =>
      values ? `${namespace}.${key}${JSON.stringify(values)}` : `${namespace}.${key}`,
  ),
}));
vi.mock("@/lib/market/market-server", () => ({
  getActiveMarketCountryCode: vi.fn().mockResolvedValue("FR"),
}));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestMarketOffersSafely,
}));

import { BuildConfigDisplay } from "./build-config-display";

// Real components carry no catalog price (price_cents is null): prices only
// exist as market offers.
const frame: CatalogFrame = {
  id: "frame-1",
  brand: "SpeedyBee",
  model: "Mario 5",
  slug: "speedybee-mario-5",
  description: null,
  imageUrl: null,
  priceCents: null,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16"],
    stack_mount_patterns_mm: ["20x20"],
    camera_widths_mm: [19],
    frame_weight_grams: 129,
    frame_format: "freestyle-x",
    digital_vtx_mount_patterns_mm: null,
  },
};

const propeller: CatalogPropeller = {
  id: "prop-1",
  brand: "HQProp",
  model: "5X4.3X3 V2S 5043",
  slug: "hqprop-5x4-3x3-v2s-5043",
  description: null,
  imageUrl: null,
  priceCents: null,
  specifications: {
    diameter_inches: 5,
    pitch_inches: 4.3,
    blade_count: 3,
    shaft_hole_mm: 5,
    hub_thickness_mm: 6.2,
    material: "polycarbonate",
    mount_type: "standard-shaft",
    propeller_weight_grams: 3.8,
  },
};

function listingOffer(
  targetId: string,
  priceCents: number,
  pack: { packUnitCount: number | null; requiredUnitCount: number } = {
    packUnitCount: null,
    requiredUnitCount: 1,
  },
): BuilderPublicMarketOffer {
  return {
    ...pack,
    id: `offer-${targetId}`,
    targetType: "component",
    targetId,
    scope: "listing",
    provider: "aliexpress",
    market: "FR",
    currency: "EUR",
    priceCents,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: "unknown",
    affiliateUrlAvailable: true,
    isActive: true,
    updatedAt: "2026-09-27T00:00:00.000Z",
  };
}

async function render() {
  const catalogs = createBuilderCatalogsFixture({
    frames: [frame],
    propellers: [propeller],
  });
  const element = await BuildConfigDisplay({
    build: {
      id: "post-1",
      name: "First drone build",
      createdAt: "2026-09-19T18:06:38.987Z",
      updatedAt: "2026-09-19T18:06:38.987Z",
      selection: {
        ...createEmptyBuilderSelectionIds(),
        frameId: frame.id,
        propellerId: propeller.id,
      },
    },
    catalogs,
  });
  return renderToStaticMarkup(element);
}

beforeEach(() => {
  loadBestMarketOffersSafely.mockReset();
  getLocale.mockReset().mockResolvedValue("fr");
});

describe("BuildConfigDisplay market offer prices", () => {
  it("prices each line from its best offer and recomputes the total", async () => {
    loadBestMarketOffersSafely.mockResolvedValue({
      [createBuilderPublicMarketOfferTargetKey("component", frame.id)]:
        listingOffer(frame.id, 6199),
      // A lot of 2 pairs: the 4 propellers of a quad are one lot, 3,19 €.
      [createBuilderPublicMarketOfferTargetKey("component", propeller.id)]:
        listingOffer(propeller.id, 319, { packUnitCount: 4, requiredUnitCount: 4 }),
    });

    const html = await render();

    expect(loadBestMarketOffersSafely).toHaveBeenCalledWith("FR");
    expect(html).toContain("61,99");
    expect(html).toContain("3,19");
    expect(html).toContain("65,18");
    expect(html).not.toContain("12,76");
    expect(html).toContain("OfferPack.toBuy");
    expect(html).toContain("Builder.result.informativeTotalPrice");
    expect(html).not.toContain("SpecValue.unknownPrice");
  });

  it("never multiplies a lot of unknown content: shown, left out of the total", async () => {
    loadBestMarketOffersSafely.mockResolvedValue({
      [createBuilderPublicMarketOfferTargetKey("component", frame.id)]:
        listingOffer(frame.id, 6199),
      [createBuilderPublicMarketOfferTargetKey("component", propeller.id)]:
        listingOffer(propeller.id, 319, { packUnitCount: null, requiredUnitCount: 4 }),
    });

    const html = await render();

    expect(html).not.toContain("12,76");
    expect(html).not.toContain("74,75");
    expect(html).toContain("OfferPack.unverifiedShort");
    expect(html).toContain("OfferPack.excludedFromTotal");
  });

  it("leaves a line without a proposable offer unpriced and says it is excluded", async () => {
    loadBestMarketOffersSafely.mockResolvedValue({
      [createBuilderPublicMarketOfferTargetKey("component", frame.id)]:
        listingOffer(frame.id, 6199),
    });

    const html = await render();

    expect(html).toContain("SpecValue.unknownPrice");
    expect(html).toContain("Builder.result.excludedFromTotal");
    expect(html).toContain("Builder.categories.propeller");
  });

  it("formats amounts for English pages without changing the currency", async () => {
    getLocale.mockResolvedValue("en");
    loadBestMarketOffersSafely.mockResolvedValue({
      [createBuilderPublicMarketOfferTargetKey("component", frame.id)]:
        listingOffer(frame.id, 6199),
      [createBuilderPublicMarketOfferTargetKey("component", propeller.id)]:
        listingOffer(propeller.id, 319, { packUnitCount: 4, requiredUnitCount: 4 }),
    });

    const html = await render();

    expect(html).toContain("€61.99");
    expect(html).toContain("€3.19");
    expect(html).toContain("€65.18");
    expect(html).not.toContain("65,18");
  });

  it("still renders without prices when offers could not be loaded", async () => {
    loadBestMarketOffersSafely.mockResolvedValue({});

    const html = await render();

    expect(html).toContain("SpecValue.unknownPrice");
    expect(html).not.toContain("€");
  });
});
