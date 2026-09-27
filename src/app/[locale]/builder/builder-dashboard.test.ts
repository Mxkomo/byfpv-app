import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  getBuilderDashboardSlotStates,
  getBuilderSelectionProgress,
} from "./builder-dashboard-state";
import { getBuilderDashboardStateSafely } from "./builder-dashboard";
import { createBuilderCatalogsFixture, createBuilderSelectionFixture } from "./builder-test-fixtures";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { BUILDER_SELECTION_SLOT_SLUGS } from "../../../features/builder/builder-component-routes";
import { formatComponentPrice } from "../../../features/builder/format-component-price";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";

const stack = { id: "stack-id", brand: "ByFPV", model: "Stack" } as BuilderCatalogs["fcEscStacks"][number];
const frame = {
  id: "frame-id",
  brand: "ByFPV",
  model: "Frame",
  priceCents: null,
} as BuilderCatalogs["frames"][number];

function frameOffer(
  overrides: Partial<BuilderPublicMarketOffer> = {},
): BuilderPublicMarketOffer {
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

describe("slots du dashboard builder", () => {
  it("produit une unique carte Stack issue des slots génériques", () => {
    const slots = getBuilderDashboardSlotStates({
      selection: createBuilderSelectionFixture(),
      catalogs: createBuilderCatalogsFixture({ fcEscStacks: [stack] }),
    });
    expect(slots.filter((slot) => slot.category.slug === "fc-esc-stack")).toHaveLength(1);
    expect(slots.map((slot) => slot.category.slug)).toEqual(
      BUILDER_SELECTION_SLOT_SLUGS,
    );
  });

  it("désactive ESC et FC quand une stack est sélectionnée", () => {
    const slots = getBuilderDashboardSlotStates({
      selection: createBuilderSelectionFixture({ fcEscStackId: stack.id }),
      catalogs: createBuilderCatalogsFixture({ fcEscStacks: [stack] }),
    });
    expect(slots.find((slot) => slot.category.slug === "esc")?.status).toBe("disabled");
    expect(slots.find((slot) => slot.category.slug === "flight-controller")?.status).toBe("disabled");
  });

  it("désactive la stratégie stack lorsqu'un ESC ou un FC autonome est choisi", () => {
    for (const selection of [
      createBuilderSelectionFixture({ escId: "esc" }),
      createBuilderSelectionFixture({ flightControllerId: "fc" }),
      createBuilderSelectionFixture({ escId: "esc", flightControllerId: "fc" }),
    ]) {
      const stackSlot = getBuilderDashboardSlotStates({
        selection,
        catalogs: createBuilderCatalogsFixture(),
      }).find((slot) => slot.category.slug === "fc-esc-stack");
      expect(stackSlot?.status).toBe("disabled");
    }
  });

  it.each([
    ["stack seule", createBuilderSelectionFixture({ fcEscStackId: stack.id }), 1],
    ["ESC et FC", createBuilderSelectionFixture({ escId: "esc", flightControllerId: "fc" }), 1],
    ["ESC seul", createBuilderSelectionFixture({ escId: "esc" }), 0],
    ["FC seul", createBuilderSelectionFixture({ flightControllerId: "fc" }), 0],
    ["aucun électronique", createBuilderSelectionFixture(), 0],
  ])("compte le groupe électronique une seule fois : %s", (_label, selection, expectedCount) => {
    const progress = getBuilderSelectionProgress(selection);

    expect(progress.selectedCount).toBe(expectedCount);
    expect(progress.totalCount).toBe(9);
  });

  it("conserve les tokens critiques et le shell responsive du frame Figma", () => {
    const styles = readFileSync(
      new URL("../../globals.css", import.meta.url),
      "utf8",
    );
    const dashboard = readFileSync(
      new URL("./builder-dashboard.tsx", import.meta.url),
      "utf8",
    );

    for (const token of [
      "--byfpv-bg: #0f0f0f",
      "--byfpv-surface: #1a1a1a",
      "--byfpv-border: #333333",
      "--byfpv-accent: #e8520a",
      "--byfpv-success: #34d399",
    ]) {
      expect(styles).toContain(token);
    }
    expect(dashboard).toContain("lg:grid-cols-[minmax(0,1fr)_360px]");
    expect(dashboard).toContain("lg:sticky");
    expect(dashboard).toContain("byfpv-builder-card");
  });

  it("formate le prix de la stack selon le marché français", () => {
    expect(formatComponentPrice(9490)).toBe(
      new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
      }).format(94.9),
    );
  });
});

describe("prix des slots du dashboard builder", () => {
  it("laisse le prix à null (libellé traduit côté vue) pour un composant sélectionné sans offre disponible", () => {
    const slots = getBuilderDashboardSlotStates({
      selection: createBuilderSelectionFixture({ frameId: frame.id }),
      catalogs: createBuilderCatalogsFixture({ frames: [frame] }),
    });

    expect(slots.find((slot) => slot.category.slug === "frame")?.priceLabel).toBeNull();
  });

  it("n'échoue pas quand aucune offre n'est fournie du tout (repli try/catch)", () => {
    expect(() =>
      getBuilderDashboardSlotStates({
        selection: createBuilderSelectionFixture({ frameId: frame.id }),
        catalogs: createBuilderCatalogsFixture({ frames: [frame] }),
      }),
    ).not.toThrow();
  });

  it("affiche le prix de l'offre publique quand elle est disponible", () => {
    const slots = getBuilderDashboardSlotStates({
      selection: createBuilderSelectionFixture({ frameId: frame.id }),
      catalogs: createBuilderCatalogsFixture({ frames: [frame] }),
      marketOffers: {
        [createBuilderPublicMarketOfferTargetKey("component", frame.id)]:
          frameOffer(),
      },
    });

    expect(slots.find((slot) => slot.category.slug === "frame")?.priceLabel).toBe(
      formatComponentPrice(6339),
    );
  });
});

describe("getBuilderDashboardStateSafely", () => {
  it("renvoie l'état du tableau de bord sans erreur pour un catalogue sain", () => {
    const result = getBuilderDashboardStateSafely({
      selection: createBuilderSelectionFixture(),
      catalogs: createBuilderCatalogsFixture(),
      marketOffers: {},
      t: (key: string) => key,
    });

    expect(result.hadError).toBe(false);
  });

  it("récupère un état vide et signale l'erreur si le calcul échoue", () => {
    const catalogs = createBuilderCatalogsFixture();
    // Simule un catalogue périmé/corrompu dont l'accès à une propriété lève
    // une exception — même technique que sanitizeBuilderSelectionIdsSafely
    // (use-sanitized-builder-selection.test.ts), reproduisant fidèlement ce
    // qui se produirait avec une sélection déjà assainie mais rencontrant
    // des données de catalogue que le calcul des slots ne peut plus résoudre.
    Object.defineProperty(catalogs, "fcEscStacks", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = getBuilderDashboardStateSafely({
      selection: createBuilderSelectionFixture(),
      catalogs,
      marketOffers: {},
      t: (key: string) => key,
    });

    expect(result.hadError).toBe(true);
    expect(result.slotStates).toBeNull();
    expect(result.resultCard).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();

    consoleErrorSpy.mockRestore();
  });
});
