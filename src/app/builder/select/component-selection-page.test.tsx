import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { BuilderPublicMarketOffer } from "../../../features/builder/builder-public-market-offer";
import type { SelectionPageOption } from "../builder-selection-adapters";
import { ComponentCard } from "./component-selection-page";

vi.mock("../builder-comparison-selection-provider", () => ({
  useBuilderComparisonSelection: () => ({
    isReady: true,
    isSelected: () => false,
    toggleProduct: vi.fn(),
  }),
}));

const frame: CatalogFrame = {
  id: "frame-good",
  brand: "ByFPV",
  model: "Frame X",
  slug: "byfpv-frame-x",
  description: null,
  imageUrl: null,
  priceCents: null,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16"],
    stack_mount_patterns_mm: ["20x20"],
    camera_widths_mm: [19],
    frame_weight_grams: 118,
    frame_format: "freestyle-x",
  },
};

function option(overrides: Partial<SelectionPageOption> = {}): SelectionPageOption {
  return {
    component: frame,
    compatibilityStatus: "compatible",
    isCompatible: true,
    isDisabled: false,
    isSelected: false,
    compatibilityMessages: [],
    incompatibilityMessages: [],
    primaryDetails: [],
    secondaryDetails: [],
    ...overrides,
  };
}

function offer(overrides: Partial<BuilderPublicMarketOffer> = {}): BuilderPublicMarketOffer {
  return {
    id: "offer-1",
    targetType: "component",
    targetId: frame.id,
    scope: "listing",
    provider: "aliexpress",
    market: "FR",
    currency: "EUR",
    priceCents: 6339,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: "in-stock",
    affiliateUrlAvailable: true,
    isActive: true,
    updatedAt: "2026-08-06T10:00:00.000Z",
    ...overrides,
  };
}

describe("carte de sélection de composant — prix", () => {
  it("affiche « Prix inconnu » quand aucune offre n'est disponible", () => {
    const html = renderToStaticMarkup(
      <ComponentCard
        option={option()}
        componentType="frame"
        offer={null}
        onSelect={() => {}}
      />,
    );

    expect(html).toContain("Prix inconnu");
    expect(html).not.toContain("Prix de l’annonce");
  });

  it("affiche le prix de l'offre avec la mention « Prix de l’annonce » pour une offre listing", () => {
    const html = renderToStaticMarkup(
      <ComponentCard
        option={option()}
        componentType="frame"
        offer={offer()}
        onSelect={() => {}}
      />,
    );

    expect(html).toContain(
      new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
      }).format(63.39),
    );
    expect(html).toContain("Prix de l’annonce");
  });

  it("n'affiche pas la mention « Prix de l’annonce » pour une offre exacte (variant)", () => {
    const html = renderToStaticMarkup(
      <ComponentCard
        option={option()}
        componentType="frame"
        offer={offer({ scope: "variant" })}
        onSelect={() => {}}
      />,
    );

    expect(html).not.toContain("Prix de l’annonce");
    expect(html).toContain(
      new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
      }).format(63.39),
    );
  });
});
