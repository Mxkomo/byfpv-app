// @vitest-environment happy-dom

import { createElement, act, useSyncExternalStore, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { BuilderPublicMarketOffer } from "../../../../features/builder/builder-public-market-offer";
import { createBuilderCatalogsFixture } from "../builder-test-fixtures";
import { createEmptyBuilderSelectionIds } from "../builder-selection-state";
import type { BuilderSelectionIds } from "../builder-battery-selection";
import type { SelectionPageOption, SelectionPageState } from "../builder-selection-adapters";
import { getBuilderComponentRoute } from "../../../../features/builder/builder-component-routes";
import { ComponentSelectionPage } from "./component-selection-page";
import { SelectionPrice } from "./selection-price";

vi.mock("../builder-comparison-selection-provider", () => ({
  useBuilderComparisonSelection: () => ({
    isReady: true,
    isSelected: () => false,
    toggleProduct: vi.fn(),
  }),
}));

const routerPush = vi.fn();

// L'URL de happy-dom sert de source : useSearchParams la relit après chaque
// pushState / replaceState, comme le routeur de Next.
const historyListeners = new Set<() => void>();
for (const method of ["pushState", "replaceState"] as const) {
  const original = window.history[method].bind(window.history);
  window.history[method] = (...args: Parameters<History["pushState"]>) => {
    original(...args);
    historyListeners.forEach((listener) => listener());
  };
}
vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (listener) => {
          historyListeners.add(listener);
          return () => historyListeners.delete(listener);
        },
        () => window.location.search,
      ),
    ),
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
let currentSelection: BuilderSelectionIds = createEmptyBuilderSelectionIds();
// Remplace l'état calculé de la page (options + verdicts) pour un test de
// mise en page ; la règle VTX / antenne elle-même est testée ailleurs.
let pageStateOverride: SelectionPageState | null = null;
vi.mock("../builder-selection-adapters", async (importOriginal) => {
  const original = await importOriginal<typeof import("../builder-selection-adapters")>();
  return {
    ...original,
    getSelectionPageState: (params: Parameters<typeof original.getSelectionPageState>[0]) =>
      pageStateOverride ?? original.getSelectionPageState(params),
  };
});
vi.mock("../use-sanitized-builder-selection", () => ({
  useSanitizedBuilderSelection: () => ({
    selection: currentSelection,
    isReady: true,
  }),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const frameId = "frame-good";

function offer(overrides: Partial<BuilderPublicMarketOffer> = {}): BuilderPublicMarketOffer {
  return {
    id: "offer-1",
    targetType: "component",
    targetId: frameId,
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

const euros = (amount: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);

describe("prix d'une carte de sélection", () => {
  it("affiche « Prix inconnu » quand aucune offre n'est disponible", () => {
    const html = renderToStaticMarkup(<SelectionPrice offer={null} fallbackPriceCents={null} />);

    expect(html).toContain("Prix inconnu");
    expect(html).not.toContain("prix de l’annonce");
  });

  it("affiche le prix de l'offre avec la mention « Prix de l’annonce » pour une offre listing", () => {
    const html = renderToStaticMarkup(<SelectionPrice offer={offer()} fallbackPriceCents={null} />);

    expect(html).toContain(euros(63.39));
    expect(html).toContain("À partir de (prix de l’annonce)");
  });

  it("n'affiche pas la mention « Prix de l’annonce » pour une offre exacte (variant)", () => {
    const html = renderToStaticMarkup(<SelectionPrice offer={offer({ scope: "variant" })} fallbackPriceCents={null} />);

    expect(html).not.toContain("prix de l’annonce");
    expect(html).toContain(euros(63.39));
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

function videoAntenna(
  id: string,
  model: string,
  overrides: Partial<CatalogVideoAntenna["specifications"]> = {},
): CatalogVideoAntenna {
  return {
    id,
    brand: "Diatone",
    model,
    slug: id,
    description: "Demo",
    imageUrl: null,
    priceCents: null,
    specifications: {
      antenna_type: "Omnidirectional",
      frequency_band: "5.8 GHz",
      polarization: "RHCP",
      connector_type: "U.FL",
      gain_dbi: 2,
      impedance_ohms: 50,
      vswr: 1.4,
      max_input_power_watts: 2,
      cable_length_mm: 50,
      antenna_length_mm: 35,
      mounting_style: "Stubby",
      weather_resistant: false,
      antenna_weight_grams: 1.8,
      ...overrides,
    },
  };
}

async function renderPage(element: React.ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
  });
  return {
    container,
    cleanup: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("page de sélection — filtres dans l'URL", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/fr/builder/select/video-transmitter");
    currentSelection = createEmptyBuilderSelectionIds();
  });
  afterEach(() => {
    routerPush.mockClear();
  });

  it("cocher une valeur filtre la liste et ajoute une entrée d'historique", async () => {
    const catalogs = createBuilderCatalogsFixture({
      videoTransmitters: [
        videoTransmitter({ id: "vtx-1", slug: "vtx-1", model: "VTX 200" }),
        videoTransmitter({
          id: "vtx-2",
          slug: "vtx-2",
          model: "VTX 600",
          specifications: { ...videoTransmitter().specifications, max_output_power_mw: 600 },
        }),
      ],
    });
    const { container, cleanup } = await renderPage(
      <ComponentSelectionPage componentType="video-transmitter" catalogs={catalogs} />,
    );

    try {
      const checkbox = container.querySelector<HTMLInputElement>("#select-video-transmitter-side-max_output_power-200")!;
      expect(checkbox.closest("label")?.textContent).toContain("200 mW");
      const before = window.history.length;

      await act(async () => {
        checkbox.click();
      });

      expect(window.location.search).toBe("?max_output_power=200");
      expect(window.history.length).toBe(before + 1);
      expect(checkbox.checked).toBe(true);
      expect([...container.querySelectorAll("article h3")].map((heading) => heading.textContent)).toEqual(["VTX 200"]);
    } finally {
      cleanup();
    }
  });

  it("étape précédente manquante : liste sans verdict, bandeau neutre et lien vers l'étape, jamais « Incompatible »", async () => {
    const catalogs = createBuilderCatalogsFixture({
      videoAntennas: [videoAntenna("ant-1", "Antenne U.FL")],
    });
    const { container, cleanup } = await renderPage(
      <ComponentSelectionPage componentType="video-antenna" catalogs={catalogs} />,
    );

    try {
      expect(container.textContent).toContain("Sélectionne d’abord un émetteur vidéo.");
      const link = [...container.querySelectorAll("a")].find((anchor) => anchor.textContent === "Choisir un émetteur vidéo");
      expect(link?.getAttribute("href")).toBe("/builder/select/video-transmitter");
      expect(container.textContent).not.toContain("Incompatible");
      expect(container.querySelector("article")?.textContent).toContain("Antenne U.FL");
      expect(container.querySelector<HTMLButtonElement>("article button[aria-pressed]")?.disabled).toBe(true);
    } finally {
      cleanup();
    }
  });

  it("avec un VTX U.FL : compatibles d'abord, une ligne par famille, la variante compatible affichée, incompatibles repliés", async () => {
    const antennas = [
      videoAntenna("mamba-sma", "Mamba Ultras SMA RHCP", { connector_type: "SMA" }),
      videoAntenna("mamba-ufl", "Mamba Ultras U.FL RHCP", { connector_type: "U.FL" }),
      videoAntenna("other-mmcx", "Autre MMCX", { connector_type: "MMCX" }),
      videoAntenna("long-range", "Antenne 1,3 GHz", { frequency_band: "1.3 GHz" }),
    ];
    const statuses: SelectionPageOption["compatibilityStatus"][] = ["warning", "compatible", "warning", "incompatible"];
    pageStateOverride = {
      route: getBuilderComponentRoute("video-antenna")!,
      isDisabled: false,
      message: null,
      changePrerequisiteRedirect: null,
      options: antennas.map((component, index) => ({
        component,
        compatibilityStatus: statuses[index]!,
        isCompatible: statuses[index] !== "incompatible",
        isDisabled: statuses[index] === "incompatible",
        isSelected: false,
        compatibilityMessages: [],
        incompatibilityMessages: statuses[index] === "compatible" ? [] : [`raison ${index}`],
        primaryDetails: [],
        secondaryDetails: [],
      })),
    };
    const catalogs = createBuilderCatalogsFixture({ videoAntennas: antennas });
    const families = {
      "mamba-sma": { slug: "mamba-ultras", name: "Mamba Ultras 5.8G", brand: "Diatone" },
      "mamba-ufl": { slug: "mamba-ultras", name: "Mamba Ultras 5.8G", brand: "Diatone" },
    };
    window.history.replaceState(null, "", "/fr/builder/select/video-antenna");
    const { container, cleanup } = await renderPage(
      <ComponentSelectionPage componentType="video-antenna" catalogs={catalogs} families={families} />,
    );

    try {
      const sections = [...container.querySelectorAll("section[aria-labelledby]")];
      expect(sections.map((section) => section.querySelector("h2")?.textContent)).toEqual([
        "Compatibles · 1",
        "À vérifier · 1",
        "Incompatibles · 1",
      ]);
      const family = sections[0]!.querySelector("article")!;
      expect(family.querySelector("h3")?.textContent).toBe("Mamba Ultras 5.8G");
      expect(family.textContent).toContain("Variante affichée : U.FL");
      const variantButtons = [...family.querySelectorAll("ul[aria-label='Variantes de Mamba Ultras 5.8G'] button")];
      expect(variantButtons.map((button) => [button.textContent, button.getAttribute("aria-pressed"), button.getAttribute("aria-label")])).toEqual([
        ["SMA", "false", "SMA, À vérifier"],
        ["U.FL", "true", "U.FL, Compatible"],
      ]);
      const toggle = sections[2]!.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(sections[2]!.querySelector<HTMLElement>("[hidden]")).not.toBeNull();

      await act(async () => {
        toggle.click();
      });
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      expect(sections[2]!.querySelector("article h3")?.textContent).toBe("Antenne 1,3 GHz");
    } finally {
      pageStateOverride = null;
      cleanup();
    }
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
