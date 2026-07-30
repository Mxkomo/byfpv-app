import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createInMemoryProviderPublicationReadinessRepository,
  preparePropellerPublicationDraft,
  type DraftField,
} from "../../../../server/provider-publication-readiness";
import {
  PropellerPublicationError,
  createInMemoryPropellerPublicationRepository,
  type PropellerPublicationRepository,
} from "../../../../server/propeller-publication";
import { parseProviderProductPublicationUiStateRow } from "../../../../server/provider-product-publication/provider-product-publication-ui-state";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../../../../server/product-spec-extraction/product-spec-extractor";
import type { ProviderProductReviewProduct } from "../../../../server/provider-product-review/provider-product-review-types";
import {
  previewPropellerPublicationDraft,
  submitPropellerPublicationDraft,
} from "./provider-publication-draft-action";
import {
  canPrepareProviderProductPublicationDraft,
  canPreparePropellerPublicationDraft,
  createPropellerPublicationDraftViewModel,
  canRenderPropellerPublicationWithdrawal,
  canSubmitPropellerPublication,
  type PropellerPublicationDraftActionState,
  getDraftConfidenceLabel,
  getDraftFieldStatusLabel,
  getPropellerPublicationPageMode,
  getReadinessStatusLabel,
  parsePropellerPublicationDraftOverrides,
} from "./provider-publication-draft-ui";
import { getPublicationSubmitButtonPresentation } from "./publication-draft-form";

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

function readinessSource(
  overrides: Partial<ReturnType<typeof readinessSourceBase>["providerProduct"]> = {},
) {
  return {
    ...readinessSourceBase(),
    providerProduct: {
      ...readinessSourceBase().providerProduct,
      ...overrides,
    },
  };
}

function readinessSourceBase() {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved" as const,
      reviewedCategory: "propeller" as const,
      title: "HQProp 5x4.3x3 propeller",
      imageUrl: null,
    },
    extractions: [
      {
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        category: "propeller" as const,
        specifications: {
          diameterIn: {
            value: 5,
            confidence: "high" as const,
            evidence: "5 inch",
          },
        },
      },
    ],
  };
}

function repository() {
  return createInMemoryProviderPublicationReadinessRepository({
    sources: [readinessSource()],
  });
}

function publicationStore(
  options: Parameters<typeof createInMemoryPropellerPublicationRepository>[0] = {},
) {
  return createInMemoryPropellerPublicationRepository({
    readinessSources: [readinessSource()],
    ...options,
  });
}

function previousActionState(
  draft = createPropellerPublicationDraftViewModel(baseDraft()),
): PropellerPublicationDraftActionState {
  return {
    status: "idle",
    draft,
    message: null,
    publication: null,
  };
}

function fullFormData({
  intent = "publish",
  confirm = true,
  extra = {},
}: {
  intent?: string;
  confirm?: boolean;
  extra?: Record<string, string>;
} = {}) {
  const data = formData({
    intent,
    brand: "HQProp",
    model: "Ethix S5",
    slug: "hqprop-ethix-s5",
    diameter_inches: "5",
    pitch_inches: "4.3",
    blade_count: "3",
    shaft_hole_mm: "5",
    hub_thickness_mm: "6",
    propeller_weight_grams: "4.2",
    material: "polycarbonate",
    mount_type: "t-mount",
    ...extra,
  });

  if (confirm) {
    data.set("confirmPublication", "on");
  }

  return data;
}

function failingPublicationRepository(
  code: ConstructorParameters<typeof PropellerPublicationError>[0],
): PropellerPublicationRepository {
  return {
    async withTransaction() {
      throw new PropellerPublicationError(code, "safe failure");
    },
  };
}

async function submitDraft({
  readiness = repository(),
  publication = publicationStore(),
  form = fullFormData(),
  previousState = previousActionState(),
  publicationFeatureEnabled = true,
}: {
  readiness?: ReturnType<typeof repository>;
  publication?: ReturnType<typeof publicationStore>;
  form?: FormData;
  previousState?: PropellerPublicationDraftActionState;
  publicationFeatureEnabled?: boolean;
} = {}) {
  const result = await submitPropellerPublicationDraft({
    readinessRepository: readiness.repository,
    publicationRepository: publication.repository,
    providerProductId: "provider-product-1",
    previousState,
    formData: form,
    publicationFeatureEnabled,
  });

  return { result, readiness, publication };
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

    expect(result.status).toBe("preview-success");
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
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "propeller" }),
        publicationEnabled: true,
      }),
    ).toBe(true);
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "motor" }),
        publicationEnabled: true,
      }),
    ).toBe(true);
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
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewStatus: "pending", reviewedCategory: "motor" }),
        publicationEnabled: true,
      }),
    ).toBe(false);
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "motor" }),
        publicationEnabled: false,
      }),
    ).toBe(false);
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: null }),
        publicationEnabled: true,
      }),
    ).toBe(false);
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "frame" }),
        publicationEnabled: true,
      }),
    ).toBe(true);
  });

  it("makes approved frame products eligible for publication preparation", () => {
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "frame" }),
        publicationEnabled: true,
      }),
    ).toBe(true);
  });

  it("keeps approved motor products eligible for publication preparation", () => {
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "motor" }),
        publicationEnabled: true,
      }),
    ).toBe(true);
  });

  it("keeps approved propeller products eligible for publication preparation", () => {
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "propeller" }),
        publicationEnabled: true,
      }),
    ).toBe(true);
  });

  it("makes approved battery products eligible for publication preparation", () => {
    expect(
      canPrepareProviderProductPublicationDraft({
        product: product({ reviewedCategory: "battery" }),
        publicationEnabled: true,
      }),
    ).toBe(true);
  });

  it("keeps the remaining unavailable component categories ineligible", () => {
    const unavailableCategories = [
      "radio-receiver",
      "video-transmitter",
      "gps-module",
      "buzzer",
      "fpv-camera",
      "video-antenna",
    ] as const;

    for (const reviewedCategory of unavailableCategories) {
      expect(
        canPrepareProviderProductPublicationDraft({
          product: product({ reviewedCategory }),
          publicationEnabled: true,
        }),
      ).toBe(false);
    }
  });

  it.each(["esc", "flight-controller", "fc-esc-stack"] as const)(
    "makes approved %s products eligible for publication preparation",
    (reviewedCategory) => {
      expect(
        canPrepareProviderProductPublicationDraft({
          product: product({ reviewedCategory }),
          publicationEnabled: true,
        }),
      ).toBe(true);
    },
  );

  it("refuses action execution when the feature gate is disabled", async () => {
    const result = await previewPropellerPublicationDraft({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      formData: formData({}),
      featureEnabled: false,
    });

    expect(result).toMatchObject({ status: "error" });
  });

  it("does not include direct SQL mutation in page or action", () => {
    const actionSource = readFileSync(
      "src/app/review/[providerProductId]/publication/actions.ts",
      "utf8",
    );
    const pageSource = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    expect(`${actionSource}\n${pageSource}`).not.toMatch(
      /\b(insert|update|delete)\s+/i,
    );
  });
});

describe("propeller publication action intent and confirmation", () => {
  it("accepts preview intent", async () => {
    const { result } = await submitDraft({
      form: fullFormData({ intent: "preview", confirm: false }),
    });

    expect(result.status).toBe("preview-success");
    expect(
      getPublicationSubmitButtonPresentation({
        intent: "preview",
        pending: true,
        pendingIntent: "preview",
        label: "Recalculer le brouillon",
        pendingLabel: "Recalcul en cours",
      }).label,
    ).toBe("Recalcul en cours");
    expect(
      getPublicationSubmitButtonPresentation({
        intent: "publish",
        pending: true,
        pendingIntent: "preview",
        label: "Publier le composant",
        pendingLabel: "Publication en cours",
      }).label,
    ).toBe("Publier le composant");
  });

  it("accepts publish intent", async () => {
    const { result } = await submitDraft();

    expect(result.status).toBe("published");
    expect(
      getPublicationSubmitButtonPresentation({
        intent: "publish",
        pending: true,
        pendingIntent: "publish",
        label: "Publier le composant",
        pendingLabel: "Publication en cours",
      }).label,
    ).toBe("Publication en cours");
    expect(
      getPublicationSubmitButtonPresentation({
        intent: "preview",
        pending: true,
        pendingIntent: "publish",
        label: "Recalculer le brouillon",
        pendingLabel: "Recalcul en cours",
      }).label,
    ).toBe("Recalculer le brouillon");
  });

  it("rejects missing intent", async () => {
    const data = fullFormData();
    data.delete("intent");
    const { result } = await submitDraft({ form: data });

    expect(result.status).toBe("error");
  });

  it("rejects unknown intent", async () => {
    const { result } = await submitDraft({
      form: fullFormData({ intent: "delete" }),
    });

    expect(result.status).toBe("error");
  });

  it("rejects publish without explicit confirmation", async () => {
    const publication = publicationStore();
    const { result } = await submitDraft({
      publication,
      form: fullFormData({ confirm: false }),
    });

    expect(result.status).toBe("error");
    expect(publication.components).toHaveLength(0);
  });

  it("accepts publish with explicit confirmation", async () => {
    const { result } = await submitDraft({
      form: fullFormData({ confirm: true }),
    });

    expect(result.status).toBe("published");
  });
});

describe("propeller publication action preview behaviour", () => {
  it("calls the read-only loader for preview", async () => {
    const { readiness } = await submitDraft({
      form: fullFormData({ intent: "preview", confirm: false }),
    });

    expect(readiness.reads).toHaveLength(1);
  });

  it("does not publish during preview", async () => {
    const publication = publicationStore();

    await submitDraft({
      publication,
      form: fullFormData({ intent: "preview", confirm: false }),
    });

    expect(publication.components).toHaveLength(0);
  });

  it("preserves overrides in preview", async () => {
    const form = fullFormData({
        intent: "preview",
        confirm: false,
        extra: { brand: "Gemfan" },
      });
    form.append(
      "qualityWarningAcknowledgement",
      "missing-propeller-title-signal",
    );
    const { result } = await submitDraft({
      form,
    });

    expect(
      result.draft?.identityFields.find((field) => field.name === "brand")
        ?.value,
    ).toBe("Gemfan");
    expect(result.status).toBe("preview-success");
    expect(result.draft?.quality?.warnings.some((warning) => warning.acknowledged)).toBe(false);
  });

  it("keeps the previous draft on parsing error", async () => {
    const previousState = previousActionState();
    const { result } = await submitDraft({
      previousState,
      form: fullFormData({
        intent: "preview",
        confirm: false,
        extra: { diameter_inches: "5abc" },
      }),
    });

    expect(result.status).toBe("error");
    expect(result.draft).toBe(previousState.draft);
  });

  it("returns the new readiness after preview", async () => {
    const { result } = await submitDraft({
      form: fullFormData({ intent: "preview", confirm: false }),
    });

    expect(result.draft?.readiness.status).toBe(
      "ready-for-publication-validation",
    );
  });
});

describe("propeller publication action publish behaviour", () => {
  it("calls the transactional publication service", async () => {
    const publication = publicationStore();

    await submitDraft({ publication });

    expect(publication.components).toHaveLength(1);
  });

  it("passes the bound providerProductId", async () => {
    const { result } = await submitDraft();

    expect(result.publication?.providerProductId).toBe("provider-product-1");
  });

  it("passes overrides to the publication service", async () => {
    const publication = publicationStore();

    await submitDraft({
      publication,
      form: fullFormData({ extra: { brand: "Gemfan" } }),
    });

    expect(publication.components[0]?.brand).toBe("Gemfan");
  });

  it("maps the published result", async () => {
    const { result } = await submitDraft();

    expect(result).toMatchObject({
      status: "published",
      publication: { publicationStatus: "published" },
    });
  });

  it("returns the public slug", async () => {
    const { result } = await submitDraft();

    expect(result.publication?.publicComponentSlug).toBe("hqprop-ethix-s5");
  });

  it("does not accept a client draft as publication truth", async () => {
    const { result } = await submitDraft({
      form: formData({
        intent: "publish",
        confirmPublication: "on",
        readiness: "ready-for-publication-validation",
        brand: "HQProp",
      }),
    });

    expect(result.status).toBe("error");
    expect(result.message).toContain("brouillon");
  });

  it("returns a safe already-published state on a second call", async () => {
    const publication = publicationStore();

    await submitDraft({ publication });
    const { result } = await submitDraft({ publication });

    expect(result).toMatchObject({
      status: "error",
      message: "Ce produit fournisseur est déjà publié.",
    });
  });

  it("rejects publish when the publication feature gate is disabled", async () => {
    const { result } = await submitDraft({ publicationFeatureEnabled: false });

    expect(result).toMatchObject({
      status: "error",
      message: "Publication fournisseur désactivée.",
    });
  });
});

describe("propeller publication action business errors", () => {
  it("maps publication-not-ready", async () => {
    const { result } = await submitDraft({
      form: formData({ intent: "publish", confirmPublication: "on" }),
    });

    expect(result.message).toBe(
      "Le brouillon doit être entièrement complété et confirmé avant publication.",
    );
  });

  it("maps slug-conflict", async () => {
    const { result } = await submitDraft({
      publication: publicationStore({
        slugConflicts: [{ id: "component-existing", slug: "hqprop-ethix-s5" }],
      }),
    });

    expect(result.message).toBe("Ce slug est déjà utilisé. Choisissez un autre slug.");
  });

  it("maps already-published", async () => {
    const { result } = await submitDraft({
      publication: {
        repository: failingPublicationRepository("already-published"),
      } as ReturnType<typeof publicationStore>,
    });

    expect(result.message).toBe("Ce produit fournisseur est déjà publié.");
  });

  it("maps withdrawn republication", async () => {
    const { result } = await submitDraft({
      publication: {
        repository: failingPublicationRepository(
          "withdrawn-republication-not-supported",
        ),
      } as ReturnType<typeof publicationStore>,
    });

    expect(result.message).toContain("publication retirée");
  });

  it("maps existing component links", async () => {
    const { result } = await submitDraft({
      publication: {
        repository: failingPublicationRepository("existing-component-link"),
      } as ReturnType<typeof publicationStore>,
    });

    expect(result.message).toBe("Une liaison avec un composant public existe déjà.");
  });

  it("maps not-found", async () => {
    const { result } = await submitDraft({
      publication: {
        repository: failingPublicationRepository("not-found"),
      } as ReturnType<typeof publicationStore>,
    });

    expect(result.message).toBe("Le produit fournisseur est introuvable.");
  });

  it("maps repository-error without leaking internals", async () => {
    const { result } = await submitDraft({
      publication: {
        repository: failingPublicationRepository("repository-error"),
      } as ReturnType<typeof publicationStore>,
    });

    expect(result.message).toBe("Publication impossible pour le moment.");
    expect(result.message).not.toContain("DATABASE_URL");
  });
});

describe("propeller publication quality UI and action", () => {
  it("exposes blockers in the draft view model", () => {
    const viewModel = createPropellerPublicationDraftViewModel(
      baseDraft({ ...fullOverrides(), brand: "todo" }),
      {
        blockers: [
          {
            code: "placeholder-brand",
            severity: "blocking",
            field: "brand",
            message: "Marque placeholder.",
            evidence: ["brand"],
          },
        ],
        warnings: [],
        acknowledgedWarningCodes: [],
        missingAcknowledgementCodes: [],
        canPublish: false,
      },
    );

    expect(viewModel.quality?.blockers[0]?.code).toBe("placeholder-brand");
  });

  it("exposes warning checkboxes by stable code", () => {
    const viewModel = createPropellerPublicationDraftViewModel(baseDraft(), {
      blockers: [],
      warnings: [
        {
          code: "missing-propeller-title-signal",
          severity: "warning",
          field: "providerProduct.title",
          message: "Signal hélice manquant.",
          evidence: ["signal insuffisant"],
        },
      ],
      acknowledgedWarningCodes: ["missing-propeller-title-signal"],
      missingAcknowledgementCodes: [],
      canPublish: true,
    });

    expect(viewModel.quality?.warnings[0]).toMatchObject({
      code: "missing-propeller-title-signal",
      acknowledged: true,
    });
  });

  it("disables publish when blockers are present", () => {
    const viewModel = createPropellerPublicationDraftViewModel(baseDraft(), {
      blockers: [
        {
          code: "placeholder-brand",
          severity: "blocking",
          field: "brand",
          message: "Marque placeholder.",
          evidence: ["brand"],
        },
      ],
      warnings: [],
      acknowledgedWarningCodes: [],
      missingAcknowledgementCodes: [],
      canPublish: false,
    });

    expect(canSubmitPropellerPublication(viewModel)).toBe(false);
  });

  it("transmits acknowledged warnings by code", async () => {
    const source = readinessSource({ title: "FPV spare parts" });
    const readiness = createInMemoryProviderPublicationReadinessRepository({
      sources: [source],
    });
    const publication = publicationStore({ readinessSources: [source] });
    const form = fullFormData({
      extra: {
        qualityWarningAcknowledgement: "missing-propeller-title-signal",
      },
    });

    form.append(
      "qualityWarningAcknowledgement",
      "missing-propeller-title-signal",
    );
    const { result } = await submitDraft({ readiness, publication, form });

    expect(result.status).toBe("published");
    expect(publication.events[0]?.note).toBe(
      "quality-warnings-acknowledged:missing-propeller-title-signal",
    );
  });

  it("keeps user values after a stale quality acknowledgement error", async () => {
    const source = readinessSource();
    const readiness = createInMemoryProviderPublicationReadinessRepository({
      sources: [source],
    });
    const publication = publicationStore({ readinessSources: [source] });
    const form = fullFormData({
      extra: { brand: "Gemfan" },
    });
    form.append(
      "qualityWarningAcknowledgement",
      "missing-propeller-title-signal",
    );
    const { result } = await submitDraft({
      readiness,
      publication,
      form,
    });

    expect(result.status).toBe("error");
    expect(result.message).toBe(
      "Les confirmations qualité ne sont plus valides. Recalculez le brouillon.",
    );
    expect(
      result.draft?.identityFields.find((field) => field.name === "brand")
        ?.value,
    ).toBe("Gemfan");
    expect(result.draft?.quality?.warnings.some((warning) => warning.acknowledged)).toBe(false);
    expect(publication.operationLog).toEqual([]);
  });

  it("returns safe quality errors without leaking internals", async () => {
    const source = readinessSource({ title: "5 inch freestyle frame kit" });
    const readiness = createInMemoryProviderPublicationReadinessRepository({
      sources: [source],
    });
    const publication = publicationStore({ readinessSources: [source] });
    const { result } = await submitDraft({ readiness, publication });

    expect(result.message).toBe(
      "La qualité du brouillon bloque la publication. Corrigez les points obligatoires.",
    );
    expect(result.message).not.toContain("DATABASE_URL");
  });
});

describe("propeller publication existing page state", () => {
  it("shows the form when no publication exists", () => {
    expect(getPropellerPublicationPageMode({ kind: "none" })).toBe("form");
  });

  it("shows the form for unpublished without link", () => {
    expect(() =>
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "unpublished",
        public_component_id: null,
        public_component_slug: "hqprop-ethix-s5",
        public_component_category_slug: null,
      }),
    ).toThrowError();
    expect(() =>
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "unpublished",
        public_component_id: null,
        public_component_slug: null,
        public_component_category_slug: "propeller",
      }),
    ).toThrowError();
    expect(
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "unpublished",
        public_component_id: null,
        public_component_slug: null,
        public_component_category_slug: null,
      }),
    ).toMatchObject({
      kind: "publication",
      publicationStatus: "unpublished",
      publicComponentSlug: null,
    });
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "unpublished",
        publicComponentId: null,
      }),
    ).toBe("form");
  });

  it("shows the published state for published publications", () => {
    expect(() =>
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "published",
        public_component_id: null,
        public_component_slug: null,
        public_component_category_slug: null,
      }),
    ).toThrowError();
    expect(
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "published",
        public_component_id: "component-1",
        public_component_slug: "hqprop-ethix-s5",
        public_component_category_slug: "propeller",
      }),
    ).toMatchObject({
      kind: "publication",
      publicationStatus: "published",
      publicComponentSlug: "hqprop-ethix-s5",
    });
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "published",
        publicComponentId: "component-1",
      }),
    ).toBe("published");
  });

  it("shows the withdrawn state for withdrawn publications", () => {
    expect(() =>
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "withdrawn",
        public_component_id: "component-1",
        public_component_slug: null,
        public_component_category_slug: "propeller",
      }),
    ).toThrowError();
    expect(() =>
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "withdrawn",
        public_component_id: "component-1",
        public_component_slug: "hqprop-ethix-s5",
        public_component_category_slug: null,
      }),
    ).toThrowError();
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "withdrawn",
        publicComponentId: "component-1",
      }),
    ).toBe("withdrawn");
  });

  it("shows the linked state for unpublished component links", () => {
    expect(() =>
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "unpublished",
        public_component_id: "component-1",
        public_component_slug: "hqprop-ethix-s5",
        public_component_category_slug: "not-a-category",
      }),
    ).toThrowError();
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "unpublished",
        publicComponentId: "component-1",
      }),
    ).toBe("existing-component-link");
  });
});

describe("propeller publication withdrawal gate rendering", () => {
  it("hides withdrawal when publication is active but withdrawal is disabled", () => {
    expect(
      canRenderPropellerPublicationWithdrawal({
        withdrawalEnabled: false,
        publicationState: { publicationStatus: "published" },
      }),
    ).toBe(false);
  });

  it("shows withdrawal when publication and withdrawal are active", () => {
    expect(
      canRenderPropellerPublicationWithdrawal({
        withdrawalEnabled: true,
        publicationState: { publicationStatus: "published" },
      }),
    ).toBe(true);
  });

  it("preserves publication-disabled behavior by hiding withdrawal", () => {
    expect(
      canRenderPropellerPublicationWithdrawal({
        withdrawalEnabled: false,
        publicationState: { publicationStatus: "published" },
      }),
    ).toBe(false);
  });

  it("does not render withdrawal for non-published states", () => {
    expect(
      canRenderPropellerPublicationWithdrawal({
        withdrawalEnabled: true,
        publicationState: { publicationStatus: "withdrawn" },
      }),
    ).toBe(false);
    expect(
      canRenderPropellerPublicationWithdrawal({
        withdrawalEnabled: true,
        publicationState: { publicationStatus: "unpublished" },
      }),
    ).toBe(false);
  });
});

describe("propeller publication action safety", () => {
  it("has no mutation SQL in the page or action", () => {
    const source = `${readFileSync("src/app/review/[providerProductId]/publication/page.tsx", "utf8")}\n${readFileSync("src/app/review/[providerProductId]/publication/actions.ts", "utf8")}`;

    expect(source).not.toMatch(/\b(insert|update|delete)\s+/i);
  });

  it("reuses the transactional publication service", () => {
    const source = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-publication-draft-action.ts",
      "utf8",
    );

    expect(source).toContain("publishPropellerProviderProduct");
  });

  it("does not read provider global prices", () => {
    const source = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-publication-draft-action.ts",
      "utf8",
    );

    expect(source).not.toContain("price_amount");
    expect(source).not.toContain("price_currency");
  });

  it("does not read market offers", () => {
    const source = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-publication-draft-action.ts",
      "utf8",
    );

    expect(source).not.toContain("provider_product_market");
  });

  it("does not expose raw payload", () => {
    const source = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-publication-draft-action.ts",
      "utf8",
    );

    expect(source).not.toContain("raw_payload");
  });
});
