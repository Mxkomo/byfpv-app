// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import type { BuilderPublicMarketOffer } from "../../../../features/builder/builder-public-market-offer";
import type { SelectionPageOption } from "../builder-selection-adapters";
import { createBuilderCatalogsFixture } from "../builder-test-fixtures";
import { createEmptyBuilderSelectionIds } from "../builder-selection-state";
import { ComponentCard, ComponentSelectionPage } from "./component-selection-page";

vi.mock("../builder-comparison-selection-provider", () => ({
  useBuilderComparisonSelection: () => ({
    isReady: true,
    isSelected: () => false,
    toggleProduct: vi.fn(),
  }),
}));

const routerPush = vi.fn();

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../../../i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => createElement("a", props),
  useRouter: () => ({ push: routerPush }),
}));
vi.mock("next-intl", async () => {
  const messages = (
    await import("../../../../../messages/fr.json")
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
const resetSelectionMock = vi.fn();

vi.mock("../builder-selection-provider", () => ({
  useBuilderSelection: () => ({
    setSelection: vi.fn(),
    resetSelection: resetSelectionMock,
  }),
}));
vi.mock("../use-sanitized-builder-selection", () => ({
  useSanitizedBuilderSelection: () => ({
    selection: createEmptyBuilderSelectionIds(),
    isReady: true,
  }),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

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
    digital_vtx_mount_patterns_mm: null,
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

function videoTransmitter(
  overrides: Partial<CatalogVideoTransmitter> = {},
): CatalogVideoTransmitter {
  return {
    id: "vtx-good",
    brand: "ByFPV Demo",
    model: "VTX",
    slug: "vtx-good",
    description: "Demo",
    imageUrl: null,
    priceCents: 2499,
    specifications: {
      transmitter_type: "Standalone VTX",
      video_system: "Analog",
      frequency_band: "5.8 GHz",
      channel_count: 8,
      min_battery_cells: 2,
      max_battery_cells: 6,
      power_source: "direct-battery" as const,
      max_output_power_mw: 200,
      fc_connection: "UART",
      uart_count_required: 1,
      antenna_connector: "U.FL",
      pit_mode_supported: true,
      microphone_supported: false,
      vtx_weight_grams: 4.5,
    },
    ...overrides,
  };
}

describe("filtres de la page de sélection — clic sur un chip", () => {
  afterEach(() => {
    routerPush.mockClear();
  });

  it("met à jour l'URL et le rendu sans planter en cliquant un chip de filtre", async () => {
    const catalogs = createBuilderCatalogsFixture({
      videoTransmitters: [
        videoTransmitter({ id: "vtx-1", slug: "vtx-1" }),
        videoTransmitter({
          id: "vtx-2",
          slug: "vtx-2",
          specifications: {
            ...videoTransmitter().specifications,
            max_output_power_mw: 600,
          },
        }),
      ],
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <ComponentSelectionPage
            componentType="video-transmitter"
            catalogs={catalogs}
          />,
        );
      });

      const chipButton = [...container.querySelectorAll("button")].find(
        (button) => button.textContent?.includes("200mW"),
      );
      expect(chipButton).not.toBeUndefined();

      await act(async () => {
        chipButton!.click();
      });

      expect(window.location.search).toContain("max_output_power=200");
      expect(chipButton!.getAttribute("aria-pressed")).toBe("true");
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
    }
  });
});

describe("filtres de la page de sélection — pas d'effet de bord dans un updater setFilterValues", () => {
  // Le bug (audit du 2026-09-01, erreur React "Cannot update a component
  // (Router) while rendering a different component") venait de
  // writeFilterValuesToUrl (window.history.replaceState, qui déclenche une
  // mise à jour interne du routeur Next.js réel) appelé À L'INTÉRIEUR de
  // l'updater passé à setFilterValues, un effet de bord dans une fonction
  // que React peut invoquer pendant le rendu. Le routeur Next.js étant mocké
  // dans ce fichier de test (comme le reste de la suite), un rendu DOM ne
  // peut pas reproduire l'avertissement lui-même — seul un vrai navigateur
  // avec le routeur App Router réel le déclenche (reproduit et vérifié
  // manuellement pendant l'audit et la correction). On vérifie donc
  // directement l'invariant structurel de la correction : la source ne doit
  // plus jamais appeler writeFilterValuesToUrl depuis l'intérieur d'un
  // updater setFilterValues, et doit la synchroniser via un useEffect séparé.
  const source = readFileSync(
    join(import.meta.dirname, "component-selection-page.tsx"),
    "utf8",
  );

  it("n'appelle pas writeFilterValuesToUrl à l'intérieur d'un updater setFilterValues", () => {
    const sideEffectInsideUpdater =
      /setFilterValues\(\s*\(current\)\s*=>\s*\{[^}]*writeFilterValuesToUrl/;

    expect(sideEffectInsideUpdater.test(source)).toBe(false);
  });

  it("synchronise l'URL des filtres via un useEffect dépendant de filterValues", () => {
    expect(source).toMatch(
      /useEffect\(\(\) => \{\s*writeFilterValuesToUrl\(filterValues\);\s*\}, \[filterValues\]\);/,
    );
  });
});

describe("page de sélection — récupération après une exception de getSelectionPageState", () => {
  afterEach(() => {
    resetSelectionMock.mockClear();
  });

  it("affiche un message clair et un bouton de réinitialisation au lieu de planter", async () => {
    const catalogs = createBuilderCatalogsFixture();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        // "route-inconnue" ne correspond à aucun slug de catégorie du
        // builder : getBuilderComponentRoute renvoie null et
        // getSelectionPageState lève une vraie exception (pas simulée) —
        // exactement le genre de situation qu'une URL/route périmée peut
        // provoquer aujourd'hui, sans passer par un mock du module.
        root.render(
          <ComponentSelectionPage
            componentType={
              "route-inconnue" as unknown as Parameters<
                typeof ComponentSelectionPage
              >[0]["componentType"]
            }
            catalogs={catalogs}
          />,
        );
      });

      expect(container.textContent).toContain(
        "Cette liste de composants n'a pas pu être chargée",
      );
      expect(container.textContent).not.toContain(
        "Couldn't load the configurator",
      );

      const resetButton = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "Réinitialiser la configuration",
      );
      expect(resetButton).not.toBeUndefined();

      await act(async () => {
        resetButton!.click();
      });

      expect(resetSelectionMock).toHaveBeenCalledOnce();
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
    }
  });
});
