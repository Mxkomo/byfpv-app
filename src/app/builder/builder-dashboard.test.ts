import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  getBuilderDashboardSlotStates,
  getBuilderSelectionProgress,
} from "./builder-dashboard-state";
import { createBuilderCatalogsFixture, createBuilderSelectionFixture } from "./builder-test-fixtures";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { BUILDER_SELECTION_SLOT_SLUGS } from "../../features/builder/builder-component-routes";
import { formatComponentPrice } from "../../features/builder/format-component-price";

const stack = { id: "stack-id", brand: "ByFPV", model: "Stack" } as BuilderCatalogs["fcEscStacks"][number];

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
    expect(slots.find((slot) => slot.category.slug === "esc")?.status).toBe("Désactivé");
    expect(slots.find((slot) => slot.category.slug === "flight-controller")?.status).toBe("Désactivé");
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
      expect(stackSlot?.status).toBe("Désactivé");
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
    expect(progress.totalCount).toBe(11);
  });

  it("conserve les tokens critiques et le shell responsive du frame Figma", () => {
    const styles = readFileSync(
      new URL("../globals.css", import.meta.url),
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
