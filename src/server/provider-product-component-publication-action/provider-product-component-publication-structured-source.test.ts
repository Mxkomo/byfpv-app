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

function repositoryWithMotorRevision(revision = 5) {
  const getSource = vi.fn(async () => ({
    id: "source-motor-1",
    providerProductId: "provider-product-1",
    category: "motor" as const,
    sourceVersion: "motor-draft-v1" as const,
    revision,
    currentExtractionId: `extraction-motor-${revision}`,
    specs: {
      stator_width_mm: 22,
      stator_height_mm: 7,
      kv: 1750,
      mount_pattern_mm: "16x16",
      propeller_mount_type: "standard-shaft",
      shaft_diameter_mm: 5,
      motor_weight_grams: 30.5,
      min_battery_cells: 6,
      max_battery_cells: 6,
    },
    createdBy: "review-manual-spec-edit",
    createdAt: new Date("2026-07-31T12:00:00.000Z"),
    updatedAt: new Date("2026-08-01T09:00:00.000Z"),
  }));

  return {
    getSource,
    saveSourceAndExtraction: vi.fn(),
    getFcEscStackSource: vi.fn(),
    saveFcEscStackSourceAndExtraction: vi.fn(),
  } as unknown as ProviderProductStructuredSpecSourceRepository;
}

function repositoryWithFrameRevision(revision = 1) {
  const getSource = vi.fn(async () => ({
    id: "source-frame-1",
    providerProductId: "provider-product-1",
    category: "frame" as const,
    sourceVersion: "frame-draft-v1" as const,
    revision,
    currentExtractionId: "extraction-frame-1",
    specs: {
      wheelbase_mm: 218,
      max_prop_size_inches: 5,
      motor_mount_patterns_mm: ["16x16"],
      stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
      camera_widths_mm: null,
      frame_weight_grams: null,
      frame_format: null,
    },
    createdBy: "review-manual-spec-edit",
    createdAt: new Date("2026-08-07T10:00:00.000Z"),
    updatedAt: new Date("2026-08-07T10:00:00.000Z"),
  }));

  return {
    getSource,
    saveSourceAndExtraction: vi.fn(),
    getFcEscStackSource: vi.fn(),
    saveFcEscStackSourceAndExtraction: vi.fn(),
  } as unknown as ProviderProductStructuredSpecSourceRepository;
}

describe("structured source publication form hydration", () => {
  it("hydrates a frame source with unconfirmed camera width, weight and format as empty, not \"null\" or a crash", async () => {
    const formData = new FormData();
    formData.set("intent", "preview");
    formData.set(STRUCTURED_SOURCE_REVISION_FORM_FIELD, "1");

    const result =
      await hydrateProviderProductComponentPublicationFormFromStructuredSource({
        category: "frame",
        providerProductId: "provider-product-1",
        formData,
        repository: repositoryWithFrameRevision(),
      });

    expect(result.revision).toBe(1);
    expect(result.formData.get("frame_weight_grams")).toBe("");
    expect(result.formData.get("frame_format")).toBe("");
    expect(result.formData.getAll("camera_widths_mm")).toEqual([""]);
    expect(result.formData.get("wheelbase_mm")).toBe("218");
  });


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

  it("refreshes an unconfirmed motor preview from the current server revision", async () => {
    const formData = new FormData();
    formData.set("intent", "preview");
    formData.set("structuredSourceRevision", "4");
    formData.set("kv", "9999");

    const result =
      await hydrateProviderProductComponentPublicationFormFromStructuredSource({
        category: "motor",
        providerProductId: "provider-product-1",
        formData,
        repository: repositoryWithMotorRevision(5),
      });

    expect(result.revision).toBe(5);
    expect(result.formData.get("structuredSourceRevision")).toBe("5");
    expect(result.formData.get("kv")).toBe("1750");
  });

  it("rejects technical confirmation tied to an obsolete motor revision", async () => {
    const formData = new FormData();
    formData.set("intent", "preview");
    formData.set("confirmSpecifications", "on");
    formData.set("structuredSourceRevision", "4");

    await expect(
      hydrateProviderProductComponentPublicationFormFromStructuredSource({
        category: "motor",
        providerProductId: "provider-product-1",
        formData,
        repository: repositoryWithMotorRevision(5),
      }),
    ).rejects.toMatchObject({
      code: "invalid-form-data",
      message:
        "Les données techniques ont changé. Recalculez l’aperçu avant de publier.",
    });
  });
});
