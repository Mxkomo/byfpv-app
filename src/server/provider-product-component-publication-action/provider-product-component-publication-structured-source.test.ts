import { describe, expect, it, vi } from "vitest";
import type {
  ProviderProductStructuredSpecSourceRepository,
} from "../provider-product-structured-spec-source";
import {
  hydrateProviderProductComponentPublicationFormFromStructuredSource,
  STRUCTURED_SOURCE_REVISION_FORM_FIELD,
} from "./provider-product-component-publication-structured-source";

function repositoryWithPropellerRevision(revision = 2) {
  const getSource = vi.fn(async () => ({
    id: "source-1",
    providerProductId: "provider-product-1",
    category: "propeller" as const,
    sourceVersion: "propeller-draft-v1" as const,
    revision,
    currentExtractionId: "extraction-1",
    specs: {
      diameter_inches: 5.1,
      pitch_inches: 4.66,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6.2,
      material: "polycarbonate",
      mount_type: "M5",
      propeller_weight_grams: 4.4,
    },
    createdBy: "reviewer",
    createdAt: new Date("2026-07-25T12:00:00.000Z"),
    updatedAt: new Date("2026-07-25T12:30:00.000Z"),
  }));

  return {
    getSource,
    saveSourceAndExtraction: vi.fn(),
    getFcEscStackSource: vi.fn(),
    saveFcEscStackSourceAndExtraction: vi.fn(),
  } as unknown as ProviderProductStructuredSpecSourceRepository;
}

describe("structured source publication form hydration", () => {
  it("replaces client specification values with the current canonical source", async () => {
    const formData = new FormData();
    formData.set("intent", "preview");
    formData.set("brand", "Gemfan");
    formData.set("diameter_inches", "999");
    formData.set(STRUCTURED_SOURCE_REVISION_FORM_FIELD, "2");

    const result =
      await hydrateProviderProductComponentPublicationFormFromStructuredSource({
        category: "propeller",
        providerProductId: "provider-product-1",
        formData,
        repository: repositoryWithPropellerRevision(),
      });

    expect(result.revision).toBe(2);
    expect(result.formData.get("brand")).toBe("Gemfan");
    expect(result.formData.get("diameter_inches")).toBe("5.1");
    expect(result.formData.get("propeller_weight_grams")).toBe("4.4");
    expect(
      result.formData.has(STRUCTURED_SOURCE_REVISION_FORM_FIELD),
    ).toBe(false);
  });

  it("rejects a stale revision instead of publishing unseen technical changes", async () => {
    const formData = new FormData();
    formData.set("intent", "publish");
    formData.set(STRUCTURED_SOURCE_REVISION_FORM_FIELD, "1");

    await expect(
      hydrateProviderProductComponentPublicationFormFromStructuredSource({
        category: "propeller",
        providerProductId: "provider-product-1",
        formData,
        repository: repositoryWithPropellerRevision(2),
      }),
    ).rejects.toMatchObject({
      code: "invalid-form-data",
      message:
        "Les données techniques ont changé. Recalculez l’aperçu avant de publier.",
    });
  });

  it("requires a persisted source revision", async () => {
    const formData = new FormData();
    formData.set("intent", "preview");

    await expect(
      hydrateProviderProductComponentPublicationFormFromStructuredSource({
        category: "propeller",
        providerProductId: "provider-product-1",
        formData,
        repository: repositoryWithPropellerRevision(),
      }),
    ).rejects.toMatchObject({
      code: "invalid-form-data",
      message:
        "Enregistrez les données techniques avant de préparer la publication.",
    });
  });
});
