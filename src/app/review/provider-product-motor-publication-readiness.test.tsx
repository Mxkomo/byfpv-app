import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { evaluateMotorStructuredSourcePublicationReadiness } from "../../server/provider-publication-readiness/motor-structured-source-readiness";
import { ProviderProductMotorPublicationReadiness } from "./provider-product-motor-publication-readiness";

describe("ProviderProductMotorPublicationReadiness", () => {
  it("affiche la distinction entre specs satisfaites et publication bloquée", () => {
    const readiness = evaluateMotorStructuredSourcePublicationReadiness({
      specifications: {
        stator_width_mm: 22,
        stator_height_mm: 7,
        kv: 1750,
        min_battery_cells: 6,
        max_battery_cells: 6,
      },
      automaticSuggestions: { shaft_diameter_mm: 5 },
      variantResolutionStatus: "resolved",
      reviewStatus: "pending",
      reviewedCategory: null,
    });
    const html = renderToStaticMarkup(
      <ProviderProductMotorPublicationReadiness
        readiness={readiness}
        revision={3}
      />,
    );

    expect(html).toContain("Technique incomplète");
    expect(html).toContain("La préparation globale reste bloquée.");
    expect(html).toContain('aria-label="Préparation technique Motor"');
    expect(html).toContain("Source structurée Motor · révision 3");
    expect(html).toContain("✓ 1750 KV");
    expect(html).toContain("Montage moteur");
    expect(html).toContain("✕ Manquant");
    expect(html).toContain("Suggestion locale à confirmer : 5 mm");
    expect(html).toContain("La revue humaine n’est pas approuvée.");
    expect(html).toContain("var(--byfpv-surface-raised)");
  });
});
