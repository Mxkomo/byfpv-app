import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createInMemoryProviderPublicationReadinessRepository,
  preparePropellerPublicationDraft,
  type DraftField,
} from "../../../../server/provider-publication-readiness";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../../../../server/product-spec-extraction/product-spec-extractor";
import type { ProviderProductReviewProduct } from "../../../../server/provider-product-review/provider-product-review-types";
import { previewPropellerPublicationDraft } from "./provider-publication-draft-action";
import {
  canPreparePropellerPublicationDraft,
  createPropellerPublicationDraftViewModel,
  getDraftConfidenceLabel,
  getDraftFieldStatusLabel,
  getReadinessStatusLabel,
  parsePropellerPublicationDraftOverrides,
} from "./provider-publication-draft-ui";

function formData(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

function baseDraft(overrides: Parameters<typeof preparePropellerPublicationDraft>[0]["overrides"] = {}) {
  return preparePropellerPublicationDraft({
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "HQProp 5x4.3x3 propeller",
      imageUrl: "https://example.test/propeller.jpg",
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "propeller",
      specifications: {
        diameterIn: {
          value: 5,
          confidence: "high",
          evidence: "5 inch",
        },
        pitchIn: {
          value: 4.3,
          confidence: "medium",
          evidence: "4.3 pitch",
        },
        bladeCount: {
          value: 3,
          confidence: "low",
          evidence: "3 blades",
        },
      },
    },
    overrides,
  });
}

function fullOverrides() {
  return {
    brand: "HQProp",
    model: "Ethix S5",
    slug: "hqprop-ethix-s5",
    specifications: {
      diameter_inches: 5,
      pitch_inches: 4.3,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6,
      propeller_weight_grams: 4.2,
      material: "polycarbonate",
      mount_type: "t-mount",
    },
  };
}

function repository() {
  return createInMemoryProviderPublicationReadinessRepository({
    sources: [
      {
        providerProduct: {
          id: "provider-product-1",
          reviewStatus: "approved",
          reviewedCategory: "propeller",
          title: "HQProp 5x4.3x3 propeller",
          imageUrl: null,
        },
        extractions: [
          {
            extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
            category: "propeller",
            specifications: {
              diameterIn: {
                value: 5,
                confidence: "high",
                evidence: "5 inch",
              },
            },
          },
        ],
      },
    ],
  });
}

function product(
  overrides: Partial<ProviderProductReviewProduct> = {},
): ProviderProductReviewProduct {
  return {
    id: "provider-product-1",
    provider: "aliexpress",
    externalProductId: "1005000000000001",
    title: "Propeller",
    reviewStatus: "approved",
    reviewedCategory: "propeller",
    price: null,
    marketOffer: null,
    supplierUrl: null,
    imageUrls: [],
    classification: {
      category: "propeller",
      confidence: "high",
      score: 90,
      version: "rules-v1",
    },
    specExtraction: null,
    createdAt: new Date("2026-07-15T12:00:00.000Z"),
    updatedAt: new Date("2026-07-15T12:00:00.000Z"),
    history: [],
    ...overrides,
  };
}

describe("provider publication draft form parsing", () => {
  it("trims required strings", () => {
    expect(parsePropellerPublicationDraftOverrides(formData({ brand: " HQProp " })).brand).toBe(
      "HQProp",
    );
  });

  it("treats empty required strings as absent", () => {
    expect(parsePropellerPublicationDraftOverrides(formData({ brand: " " }))).not.toHaveProperty(
      "brand",
    );
  });

  it("parses a valid decimal number", () => {
    expect(
      parsePropellerPublicationDraftOverrides(
        formData({ diameter_inches: "5.2" }),
      ).specifications?.diameter_inches,
    ).toBe(5.2);
  });

  it("treats empty numbers as absent", () => {
    expect(
      parsePropellerPublicationDraftOverrides(
        formData({ diameter_inches: "" }),
      ).specifications,
    ).toBeUndefined();
  });

  it("rejects invalid numbers", () => {
    expect(() =>
      parsePropellerPublicationDraftOverrides(
        formData({ diameter_inches: "5abc" }),
      ),
    ).toThrowError();
  });

  it("rejects Infinity and NaN", () => {
    expect(() =>
      parsePropellerPublicationDraftOverrides(
        formData({ diameter_inches: "Infinity" }),
      ),
    ).toThrowError();
    expect(() =>
      parsePropellerPublicationDraftOverrides(
        formData({ diameter_inches: "NaN" }),
      ),
    ).toThrowError();
  });

  it("turns empty description into null", () => {
    expect(
      parsePropellerPublicationDraftOverrides(formData({ description: "" }))
        .description,
    ).toBeNull();
  });

  it("turns empty imageUrl into null", () => {
    expect(
      parsePropellerPublicationDraftOverrides(formData({ imageUrl: "" })).imageUrl,
    ).toBeNull();
  });
});

describe("provider publication draft view model labels", () => {
  it("labels human fields as confirmed", () => {
    const field: DraftField<string> = {
      status: "confirmed",
      source: "human",
      value: "HQProp",
    };

    expect(getDraftFieldStatusLabel(field)).toBe("Confirmé humainement");
  });

  it("labels extracted fields as extracted suggestions", () => {
    const field: DraftField<number> = {
      status: "suggested",
      source: "extracted",
      value: 5,
      confidence: "high",
      evidence: "5 inch",
      requiresHumanConfirmation: true,
      variantSensitive: true,
    };

    expect(getDraftFieldStatusLabel(field)).toBe("Suggestion extraite");
  });

  it("labels derived fields as derived suggestions", () => {
    const field: DraftField<string> = {
      status: "suggested",
      source: "derived",
      value: "model",
      derivedFrom: ["providerProduct.title"],
      requiresHumanConfirmation: true,
    };

    expect(getDraftFieldStatusLabel(field)).toBe("Suggestion dérivée");
  });

  it("labels missing fields", () => {
    expect(getDraftFieldStatusLabel({ status: "missing", source: "missing" })).toBe(
      "Manquant",
    );
  });

  it("labels high confidence", () => {
    expect(getDraftConfidenceLabel("high")).toBe("Haute");
  });

  it("labels medium confidence", () => {
    expect(getDraftConfidenceLabel("medium")).toBe("Moyenne");
  });

  it("labels low confidence", () => {
    expect(getDraftConfidenceLabel("low")).toBe("Faible");
  });

  it("flags variant-sensitive extracted fields", () => {
    const viewModel = createPropellerPublicationDraftViewModel(baseDraft());

    expect(
      viewModel.specificationFields.find(
        (field) => field.name === "diameter_inches",
      )?.variantSensitive,
    ).toBe(true);
  });
});

describe("provider publication draft readiness UI", () => {
  it("labels incomplete readiness", () => {
    expect(getReadinessStatusLabel("incomplete")).toBe("Brouillon incomplet");
  });

  it("labels ready-for-publication-validation readiness", () => {
    expect(getReadinessStatusLabel("ready-for-publication-validation")).toBe(
      "Prêt pour validation de publication",
    );
  });

  it("counts missing fields", () => {
    expect(createPropellerPublicationDraftViewModel(baseDraft()).readiness.missingCount).toBeGreaterThan(
      0,
    );
  });

  it("counts confirmations", () => {
    expect(
      createPropellerPublicationDraftViewModel(baseDraft()).readiness
        .confirmationCount,
    ).toBeGreaterThan(0);
  });

  it("counts low-confidence fields", () => {
    expect(
      createPropellerPublicationDraftViewModel(baseDraft()).readiness
        .lowConfidenceCount,
    ).toBe(1);
  });

  it("warns that slug uniqueness remains required", () => {
    expect(
      createPropellerPublicationDraftViewModel(baseDraft(fullOverrides()))
        .readiness.slugUniquenessWarning,
    ).toContain("unicité");
  });
});

describe("provider publication draft server action service", () => {
  it("calls the loader with overrides", async () => {
    const store = repository();
    const result = await previewPropellerPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      formData: formData({ brand: "HQProp" }),
    });

    expect(result.status).toBe("success");
    expect(store.reads).toHaveLength(1);
  });

  it("turns brand into an override", async () => {
    const result = await previewPropellerPublicationDraft({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      formData: formData({ brand: "HQProp" }),
    });

    expect(
      result.draft?.identityFields.find((field) => field.name === "brand")
        ?.statusLabel,
    ).toBe("Confirmé humainement");
  });

  it("turns numeric specs into overrides", async () => {
    const result = await previewPropellerPublicationDraft({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      formData: formData({ diameter_inches: "5.2" }),
    });

    expect(
      result.draft?.specificationFields.find(
        (field) => field.name === "diameter_inches",
      )?.statusLabel,
    ).toBe("Confirmé humainement");
  });

  it("returns a safe state for parsing errors", async () => {
    const result = await previewPropellerPublicationDraft({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      formData: formData({ diameter_inches: "5abc" }),
    });

    expect(result).toMatchObject({ status: "error" });
    expect(result.message).not.toContain("DATABASE_URL");
  });

  it("returns a safe state for business errors", async () => {
    const result = await previewPropellerPublicationDraft({
      repository: repository().repository,
      providerProductId: "missing",
      formData: formData({}),
    });

    expect(result).toMatchObject({ status: "error" });
    expect(result.message).toBe("Produit fournisseur introuvable.");
  });

  it("does not persist overrides between calls", async () => {
    const store = repository();

    await previewPropellerPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      formData: formData({ brand: "HQProp" }),
    });
    const result = await previewPropellerPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      formData: formData({}),
    });

    expect(
      result.draft?.identityFields.find((field) => field.name === "brand")
        ?.statusLabel,
    ).toBe("Manquant");
  });
});

describe("provider publication draft eligibility and safety", () => {
  it("shows the publication preparation link for approved propellers", () => {
    expect(canPreparePropellerPublicationDraft(product())).toBe(true);
  });

  it("hides the publication preparation link for non-eligible products", () => {
    expect(
      canPreparePropellerPublicationDraft(product({ reviewStatus: "pending" })),
    ).toBe(false);
    expect(
      canPreparePropellerPublicationDraft(product({ reviewStatus: "rejected" })),
    ).toBe(false);
    expect(
      canPreparePropellerPublicationDraft(
        product({ reviewedCategory: "motor" }),
      ),
    ).toBe(false);
  });

  it("refuses action execution when the feature gate is disabled", async () => {
    const result = await previewPropellerPublicationDraft({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      formData: formData({}),
      featureEnabled: false,
    });

    expect(result).toMatchObject({ status: "error" });
  });

  it("does not include a publication write path", () => {
    const actionSource = readFileSync(
      "src/app/review/[providerProductId]/publication/actions.ts",
      "utf8",
    );
    const pageSource = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    expect(`${actionSource}\n${pageSource}`).not.toContain(
      "changeProviderProductPublication",
    );
    expect(`${actionSource}\n${pageSource}`).not.toMatch(
      /\b(insert|update|delete)\b/i,
    );
  });
});
