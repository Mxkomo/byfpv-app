import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogFcEscStack } from "../../../../../features/catalog/get-fc-esc-stacks";
import type { BuilderSelectionIds } from "../../builder-battery-selection";
import { createBuilderCatalogsFixture } from "../../builder-test-fixtures";
import { createEmptyBuilderSelectionIds } from "../../builder-selection-state";
import { FcEscStackSelectionEmptyState } from "./stack-selection-empty-state";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "../../../../../features/builder/builder-public-market-offer";

const { loadBuilderCatalogs, getActiveMarketCountryCode, loadBestMarketOffersSafely, loadAllTargetMarketOffersSafely } =
  vi.hoisted(() => ({
    loadBuilderCatalogs: vi.fn(),
    getActiveMarketCountryCode: vi.fn(),
    loadBestMarketOffersSafely: vi.fn(),
    loadAllTargetMarketOffersSafely: vi.fn(),
  }));
const clientState = vi.hoisted(() => ({
  isReady: false,
  selection: null as BuilderSelectionIds | null,
  setSelection: vi.fn(),
  push: vi.fn(),
}));

vi.mock("../../load-builder-catalogs", () => ({
  loadBuilderCatalogs,
}));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode }));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestMarketOffersSafely,
  loadAllTargetMarketOffersSafely,
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../../../../i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => createElement("a", props),
  useRouter: () => ({ push: clientState.push }),
}));
vi.mock("next-intl", async () => {
  const messages = (
    await import("../../../../../../messages/fr.json")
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

  return {
    useLocale: () => "fr",
    useTranslations: (namespace?: string) =>
      (key: string, params?: Record<string, unknown>) => {
        const value = resolve(namespace ? `${namespace}.${key}` : key);

        if (typeof value !== "string") {
          return key;
        }

        return params
          ? Object.entries(params).reduce(
              (text, [paramKey, paramValue]) =>
                text.replaceAll(`{${paramKey}}`, String(paramValue)),
              value,
            )
          : value;
      },
  };
});
vi.mock("../../builder-selection-provider", () => ({
  useBuilderSelection: () => ({ setSelection: clientState.setSelection }),
}));
vi.mock("../../use-sanitized-builder-selection", () => ({
  useSanitizedBuilderSelection: () => ({
    selection: clientState.selection,
    isReady: clientState.isReady,
  }),
}));
vi.mock("../../builder-comparison-selection-provider", () => ({
  useBuilderComparisonSelection: () => ({
    isReady: true,
    isSelected: () => false,
    toggleProduct: vi.fn(),
  }),
}));

const stack: CatalogFcEscStack = {
  id: "10000000-0000-4000-8000-000000000001",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  priceCents: 9490,
  market: "FR",
  catalogStatus: "active",
  flightControllerSpecifications: {
    controller_type: "Standalone FC",
    mcu: "F7",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 8,
  },
  escSpecifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 55,
    burst_current_amps: 65,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 17,
  },
};

describe("route native de sélection FC + ESC Stack", () => {
  beforeEach(() => {
    loadBuilderCatalogs.mockReset();
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    // The safe loaders log a failure and degrade to "no offers" themselves
    // (see load-market-offers-safely.test.ts); pages only pass it through.
    loadBestMarketOffersSafely.mockReset().mockResolvedValue({});
    loadAllTargetMarketOffersSafely.mockReset().mockResolvedValue([]);
    clientState.isReady = false;
    clientState.selection = createEmptyBuilderSelectionIds();
    clientState.setSelection.mockReset();
    clientState.push.mockReset();
  });

  it("charge les catalogues et rend la page Stack dédiée", async () => {
    const catalogs = createBuilderCatalogsFixture();
    loadBuilderCatalogs.mockResolvedValue(catalogs);
    const { default: FcEscStackSelectionRoute } = await import("./page");
    const { FcEscStackSelectionPage } = await import("./stack-selection-page");

    const element = await FcEscStackSelectionRoute();

    expect(element.type).toBe(FcEscStackSelectionPage);
    expect(element.props).toEqual({ catalogs, marketOffers: {} });
  });

  it("ne dépend ni du validateur unitaire ni de notFound", () => {
    const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

    expect(source).not.toContain("isBuilderComponentRouteSlug");
    expect(source).not.toContain("PUBLIC_COMPONENT_ROUTE_SLUGS");
    expect(source).not.toContain("notFound");
  });

  it("affiche un état vide explicite sans 404", () => {
    const html = renderToStaticMarkup(<FcEscStackSelectionEmptyState />);

    expect(html).toContain(
      "Aucune stack FC + ESC n’est disponible pour ce marché.",
    );
  });

  it("affiche un état de chargement visible tant que la sélection n'est pas prête", async () => {
    const { FcEscStackSelectionPage } = await import("./stack-selection-page");
    const html = renderToStaticMarkup(
      <FcEscStackSelectionPage catalogs={createBuilderCatalogsFixture()} />,
    );

    expect(html).toContain("Chargement des stacks…");
    expect(html).toContain('role="status"');
  });

  it("affiche l'état vide lorsque la sélection est prête et le catalogue vide", async () => {
    clientState.isReady = true;
    const { FcEscStackSelectionPage } = await import("./stack-selection-page");
    const html = renderToStaticMarkup(
      <FcEscStackSelectionPage catalogs={createBuilderCatalogsFixture()} />,
    );

    expect(html).toContain(
      "Aucune stack FC + ESC n’est disponible pour ce marché.",
    );
  });

  it("affiche une carte lorsque la sélection est prête et une stack existe", async () => {
    clientState.isReady = true;
    const { FcEscStackSelectionPage } = await import("./stack-selection-page");
    const html = renderToStaticMarkup(
      <FcEscStackSelectionPage
        catalogs={createBuilderCatalogsFixture({ fcEscStacks: [stack] })}
      />,
    );

    expect(html).toContain("Core F7 55A Stack");
    expect(html).toContain("Voir la fiche");
  });

  it("prise à remplacer (XT30 sur une stack XT60 à câble à souder) : stack « À vérifier » avec le message, sélectionnable", async () => {
    clientState.isReady = true;
    const previousSelection = clientState.selection;
    clientState.selection = { ...createEmptyBuilderSelectionIds(), batteryId: "battery-xt30" };
    try {
      const { FcEscStackSelectionPage } = await import("./stack-selection-page");
      const html = renderToStaticMarkup(
        <FcEscStackSelectionPage
          catalogs={createBuilderCatalogsFixture({
            fcEscStacks: [
              { ...stack, escSpecifications: { ...stack.escSpecifications, power_connector_mounting: "pigtail" } },
            ],
            batteries: [
              {
                id: "battery-xt30",
                brand: "ByFPV Test Lab",
                model: "4S 850mAh XT30",
                specifications: { cell_count: 4, connector_type: "XT30" },
              } as never,
            ],
          })}
        />,
      );

      const text = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
      expect(text).toContain("À vérifier · 1");
      expect(text).not.toContain("Compatibles ·");
      expect(text).toMatch(/XT30.*XT60|XT60.*XT30/);
      expect(html).not.toMatch(/<button[^>]*disabled[^>]*aria-pressed/);
    } finally {
      clientState.selection = previousSelection;
    }
  });

  it("ESC déjà choisi seul : bandeau « la stack le remplacera », stack sélectionnable", async () => {
    clientState.isReady = true;
    const previousSelection = clientState.selection;
    clientState.selection = { ...createEmptyBuilderSelectionIds(), escId: "esc-solo" };
    try {
      const { FcEscStackSelectionPage } = await import("./stack-selection-page");
      const html = renderToStaticMarkup(
        <FcEscStackSelectionPage
          catalogs={createBuilderCatalogsFixture({
            fcEscStacks: [stack],
            escs: [{ id: "esc-solo", brand: "Aikon", model: "AK32 55A" } as never],
          })}
        />,
      );

      expect(html).toContain("Tu as choisi l’ESC Aikon AK32 55A seul. Choisir une stack le remplacera");
      expect(html).toContain("Choisir à la place");
      expect(html).not.toMatch(/<button[^>]*disabled[^>]*aria-pressed/);
    } finally {
      clientState.selection = previousSelection;
    }
  });
});

function stackOffer(
  overrides: Partial<BuilderPublicMarketOffer> = {},
): BuilderPublicMarketOffer {
  return {
    id: "offer-stack-1",
    targetType: "bundle",
    targetId: stack.id,
    scope: "listing",
    provider: "aliexpress",
    market: "FR",
    currency: "EUR",
    priceCents: 2_899,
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

describe("prix des cartes de la page de sélection FC + ESC Stack", () => {
  beforeEach(() => {
    clientState.isReady = true;
  });

  it("affiche le prix du catalogue quand aucune offre n'est disponible", async () => {
    const { FcEscStackSelectionPage } = await import("./stack-selection-page");
    const html = renderToStaticMarkup(
      <FcEscStackSelectionPage
        catalogs={createBuilderCatalogsFixture({ fcEscStacks: [stack] })}
      />,
    );

    expect(html).not.toContain("prix de l’annonce");
  });

  it("n'échoue pas quand marketOffers n'est pas fourni du tout (repli try/catch)", async () => {
    const { FcEscStackSelectionPage } = await import("./stack-selection-page");

    expect(() =>
      renderToStaticMarkup(
        <FcEscStackSelectionPage
          catalogs={createBuilderCatalogsFixture({ fcEscStacks: [stack] })}
        />,
      ),
    ).not.toThrow();
  });

  it("affiche le prix de l'offre publique du bundle avec la mention « Prix de l’annonce »", async () => {
    const { FcEscStackSelectionPage } = await import("./stack-selection-page");
    const html = renderToStaticMarkup(
      <FcEscStackSelectionPage
        catalogs={createBuilderCatalogsFixture({ fcEscStacks: [stack] })}
        marketOffers={{
          [createBuilderPublicMarketOfferTargetKey("bundle", stack.id)]:
            stackOffer(),
        }}
      />,
    );

    expect(html).toContain(
      new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
      }).format(28.99),
    );
    expect(html).toContain("À partir de (prix de l’annonce)");
  });
});
