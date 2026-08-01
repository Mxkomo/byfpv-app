import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createInMemoryMotorPublicationRepository } from "../../../../server/motor-publication";
import { MotorPublicationError } from "../../../../server/motor-publication";
import type {
  MotorPublicationSource,
} from "../../../../server/motor-publication";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../../../../server/product-spec-extraction/product-spec-extractor";
import {
  prepareMotorPublicationDraft,
} from "../../../../server/provider-publication-readiness/motor-publication-draft";
import { ProviderPublicationDraftError } from "../../../../server/provider-publication-readiness";
import { getPropellerPublicationPageMode } from "./provider-publication-draft-ui";
import {
  loadMotorPublicationDraftViewModel,
  motorPublicationDraftLoadFailureFor,
  motorPublicationDraftLoadFailureMessageFor,
  motorPublicationErrorMessageFor,
  submitMotorPublicationDraft,
} from "./motor-publication-draft-action";
import {
  createMotorPublicationDraftViewModel,
  parseMotorPublicationDraftOverrides,
  parseMotorPublicationQualityAcknowledgements,
  type MotorPublicationDraftActionState,
} from "./motor-publication-draft-ui";
import { MotorPublicationDraftForm } from "./motor-publication-draft-form";

type ActionMocks = {
  revalidatePath: ReturnType<typeof vi.fn>;
  getProviderProductReviewRuntime: ReturnType<typeof vi.fn>;
  createPostgresMotorPublicationRepository: ReturnType<typeof vi.fn>;
  submitMotorPublicationDraft: ReturnType<typeof vi.fn>;
};

type FormDataLike = FormData & {
  get: ReturnType<typeof vi.fn>;
};

function source(
  overrides: Partial<MotorPublicationSource["providerProduct"]> = {},
): MotorPublicationSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "T-Motor F60 Pro V 2207 1950KV brushless motor",
      imageUrl: "https://example.test/provider-motor.jpg",
      classification: { category: "motor", confidence: "high" },
      ...overrides,
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "motor",
      specifications: {
        kv: { value: 1950, confidence: "high", evidence: "1950KV" },
        statorDiameterMm: { value: 22, confidence: "high", evidence: "2207" },
        statorHeightMm: { value: 7, confidence: "high", evidence: "2207" },
        mountPatternMm: { value: "16x16", confidence: "high", evidence: "16x16" },
        propellerMountType: { value: "standard-shaft", confidence: "high", evidence: "M5" },
        shaftDiameterMm: { value: 5, confidence: "high", evidence: "5mm shaft" },
        motorWeightGrams: { value: 33.5, confidence: "high", evidence: "33.5g" },
        inputCellMin: { value: 4, confidence: "high", evidence: "4S" },
        inputCellMax: { value: 6, confidence: "high", evidence: "6S" },
      },
    },
    structuredSource: {
      revision: 4,
      currentExtractionId: "extraction-4",
      sourceSnapshotId: "snapshot-1",
    },
  };
}

function repository(sources: MotorPublicationSource[] = [source()]) {
  return createInMemoryMotorPublicationRepository({ sources });
}

function motorExtraction() {
  const extraction = source().extraction;

  if (!extraction || extraction.category !== "motor") {
    throw new Error("Expected motor extraction fixture.");
  }

  return extraction;
}

function formData(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

function fullMotorFormData({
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
    brand: "T-Motor",
    model: "F60 Pro V",
    slug: "t-motor-f60-pro-v-1950kv",
    description: "",
    imageUrl: "",
    stator_width_mm: "22",
    stator_height_mm: "7",
    kv: "1950",
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: "5",
    motor_weight_grams: "33.5",
    min_battery_cells: "4",
    max_battery_cells: "6",
    ...extra,
  });
  data.set("structuredSourceRevision", "4");
  data.set("variantResolutionKey", "variant-resolution:unavailable");

  if (confirm) {
    data.set("confirmPublication", "on");
    data.set("confirmIdentity", "on");
    data.set("confirmSpecifications", "on");
  }

  return data;
}

function previousState(): MotorPublicationDraftActionState {
  return {
    status: "idle",
    draft: null,
    message: null,
    publication: null,
  };
}

function throwingFormData() {
  return {
    get: vi.fn(() => {
      throw new Error("FormData must not be read.");
    }),
  } as unknown as FormDataLike;
}

async function loadMotorAction() {
  const revalidatePath = vi.fn();
  const getProviderProductReviewRuntime = vi.fn();
  const createPostgresMotorPublicationRepository = vi.fn();
  const submitMotorPublicationDraftMock = vi.fn();

  class ProviderProductReviewUiAccessError extends Error {
    readonly code: string;

    constructor(code: string, message: string) {
      super(message);
      this.code = code;
      this.name = "ProviderProductReviewUiAccessError";
    }
  }

  vi.doMock("server-only", () => ({}));
  vi.doMock("next/cache", () => ({ revalidatePath }));
  vi.doMock("next/navigation", () => ({
    notFound: vi.fn(() => {
      throw new Error("notFound");
    }),
  }));
  vi.doMock("@/server/provider-product-review/provider-product-review-runtime", () => ({
    getProviderProductReviewRuntime,
  }));
  vi.doMock(
    "../../../../server/motor-publication/postgres-motor-publication-repository",
    () => ({
      createPostgresMotorPublicationRepository,
    }),
  );
  vi.doMock("@/server/provider-product-review/provider-product-review-ui-access", () => ({
    ProviderProductReviewUiAccessError,
  }));
  vi.doMock(
    "@/server/provider-product-publication/provider-product-publication-ui-access",
    () => ({
      assertProviderProductPublicationUiEnabled: () => {
        if (process.env.PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED !== "1") {
          throw new ProviderProductReviewUiAccessError(
            "disabled",
            "Publication fournisseur désactivée.",
          );
        }
      },
      assertProviderProductWithdrawalUiEnabled: () => {
        if (
          process.env.PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED !== "1" ||
          process.env.PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED !== "1"
        ) {
          throw new ProviderProductReviewUiAccessError(
            "disabled",
            "Retrait fournisseur désactivé.",
          );
        }
      },
    }),
  );
  vi.doMock("./provider-publication-draft-action", () => ({
    submitPropellerPublicationDraft: vi.fn(),
  }));
  vi.doMock("./motor-publication-draft-action", () => ({
    submitMotorPublicationDraft: submitMotorPublicationDraftMock,
  }));
  vi.doMock("@/server/propeller-publication-withdrawal", () => ({
    PropellerPublicationWithdrawalError: class PropellerPublicationWithdrawalError extends Error {
      readonly code = "repository-error";
    },
    isPropellerPublicationWithdrawalReasonCode: () => false,
    withdrawPublishedPropeller: vi.fn(),
  }));

  const actionsModule = await import("./actions");

  return {
    previewMotorPublicationDraftAction:
      actionsModule.previewMotorPublicationDraftAction,
    mocks: {
      revalidatePath,
      getProviderProductReviewRuntime,
      createPostgresMotorPublicationRepository,
      submitMotorPublicationDraft: submitMotorPublicationDraftMock,
    } satisfies ActionMocks,
  };
}

describe("motor publication loader and presentation", () => {
  it("creates a motor form draft for an approved reviewed motor", async () => {
    const store = repository();
    const result = await loadMotorPublicationDraftViewModel({
      repository: store.repository,
      providerProductId: "provider-product-1",
    });

    expect(result.draft.reviewedCategory).toBe("motor");
  });

  it("returns a safe not-found error when the provider is absent", async () => {
    await expect(
      loadMotorPublicationDraftViewModel({
        repository: repository([]).repository,
        providerProductId: "missing",
      }),
    ).rejects.toMatchObject({ code: "provider-product-not-found" });
  });

  it("does not create a publishable draft for pending products", async () => {
    await expect(
      loadMotorPublicationDraftViewModel({
        repository: repository([source({ reviewStatus: "pending" })]).repository,
        providerProductId: "provider-product-1",
      }),
    ).rejects.toBeInstanceOf(ProviderPublicationDraftError);
  });

  it("does not create a publishable draft for rejected products", async () => {
    await expect(
      loadMotorPublicationDraftViewModel({
        repository: repository([source({ reviewStatus: "rejected" })]).repository,
        providerProductId: "provider-product-1",
      }),
    ).rejects.toBeInstanceOf(ProviderPublicationDraftError);
  });

  it("does not create a motor form for a non-motor reviewed category", async () => {
    await expect(
      loadMotorPublicationDraftViewModel({
        repository: repository([source({ reviewedCategory: "propeller" })]).repository,
        providerProductId: "provider-product-1",
      }),
    ).rejects.toBeInstanceOf(ProviderPublicationDraftError);
  });

  it("keeps a missing extraction incomplete without invented values", async () => {
    const store = repository([{ ...source(), extraction: null }]);
    const result = await loadMotorPublicationDraftViewModel({
      repository: store.repository,
      providerProductId: "provider-product-1",
    });

    expect(result.draft.readiness.status).toBe("incomplete");
    expect(
      result.draft.specificationFields.find((field) => field.name === "kv")
        ?.suggestion,
    ).toBeNull();
  });

  it("uses the published page mode for an existing published publication", () => {
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "published",
        publicComponentId: "component-1",
      }),
    ).toBe("published");
  });

  it("uses the withdrawn page mode for an existing withdrawn publication", () => {
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "withdrawn",
        publicComponentId: "component-1",
      }),
    ).toBe("withdrawn");
  });
});

describe("motor publication form parsing", () => {
  it("parses a complete motor form submission", () => {
    const parsed = parseMotorPublicationDraftOverrides(fullMotorFormData());

    expect(parsed.specifications).toMatchObject({
      kv: 1950,
      mount_pattern_mm: "16x16",
      max_battery_cells: 6,
    });
  });

  it("trims brand, model and slug", () => {
    const parsed = parseMotorPublicationDraftOverrides(
      fullMotorFormData({
        extra: {
          brand: " T-Motor ",
          model: " F60 Pro V ",
          slug: " t-motor-f60-pro-v-1950kv ",
        },
      }),
    );

    expect(parsed).toMatchObject({
      brand: "T-Motor",
      model: "F60 Pro V",
      slug: "t-motor-f60-pro-v-1950kv",
    });
  });

  it("parses kv and battery cell counts as integers", () => {
    const parsed = parseMotorPublicationDraftOverrides(fullMotorFormData());

    expect(parsed.specifications?.kv).toBe(1950);
    expect(parsed.specifications?.min_battery_cells).toBe(4);
    expect(parsed.specifications?.max_battery_cells).toBe(6);
  });

  it("parses dimensions and weight as decimal numbers", () => {
    const parsed = parseMotorPublicationDraftOverrides(fullMotorFormData());

    expect(parsed.specifications?.stator_width_mm).toBe(22);
    expect(parsed.specifications?.motor_weight_grams).toBe(33.5);
  });

  it("rejects invalid numeric text", () => {
    expect(() =>
      parseMotorPublicationDraftOverrides(
        fullMotorFormData({ extra: { stator_width_mm: "22mm" } }),
      ),
    ).toThrowError("stator_width_mm");
  });

  it("rejects NaN and Infinity", () => {
    expect(() =>
      parseMotorPublicationDraftOverrides(
        fullMotorFormData({ extra: { kv: "NaN" } }),
      ),
    ).toThrowError("kv");
    expect(() =>
      parseMotorPublicationDraftOverrides(
        fullMotorFormData({ extra: { kv: "Infinity" } }),
      ),
    ).toThrowError("kv");
  });

  it("keeps preview partial but rejects empty required fields before publish IO", async () => {
    const partial = parseMotorPublicationDraftOverrides(
      fullMotorFormData({ intent: "preview", extra: { brand: " " } }),
      { mode: "partial" },
    );
    const initial = await loadMotorPublicationDraftViewModel({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      overrides: parseMotorPublicationDraftOverrides(fullMotorFormData()),
    });
    const repositoryMock = {
      withTransaction: vi.fn(),
    };
    const result = await submitMotorPublicationDraft({
      repository: repositoryMock,
      providerProductId: "provider-product-1",
      previousState: {
        status: "idle",
        draft: initial.draft,
        message: null,
        publication: null,
      },
      formData: fullMotorFormData({
        extra: { brand: " ", model: "Current form model" },
      }),
    });

    expect(partial).not.toHaveProperty("brand");
    expect(() =>
      parseMotorPublicationDraftOverrides(
        fullMotorFormData({ extra: { brand: " " } }),
        { mode: "strict" },
      ),
    ).toThrowError("brand");
    expect(repositoryMock.withTransaction).not.toHaveBeenCalled();
    expect(result.status).toBe("error");
    expect(
      result.draft?.identityFields.find((field) => field.name === "model")
        ?.value,
    ).toBe("Current form model");
  });

  it("keeps description and image URL nullable", () => {
    const parsed = parseMotorPublicationDraftOverrides(fullMotorFormData());

    expect(parsed.description).toBeNull();
    expect(parsed.imageUrl).toBeNull();
  });

  it("parses quality acknowledgements as code and fingerprint pairs", () => {
    const data = fullMotorFormData();
    data.set(
      "qualityWarningAcknowledgement",
      JSON.stringify({
        code: "classification-unknown",
        fingerprint: "motor-quality-v1:fingerprint",
      }),
    );

    expect(parseMotorPublicationQualityAcknowledgements(data)).toEqual([
      {
        code: "classification-unknown",
        fingerprint: "motor-quality-v1:fingerprint",
      },
    ]);
  });

  it("does not accept forbidden publication fields as overrides", () => {
    const parsed = parseMotorPublicationDraftOverrides(
      fullMotorFormData({
        extra: {
          priceCents: "1234",
          publicComponentId: "component-1",
          catalogStatus: "withdrawn",
        },
      }),
    );

    expect(parsed).not.toHaveProperty("priceCents");
    expect(parsed).not.toHaveProperty("publicComponentId");
    expect(parsed).not.toHaveProperty("catalogStatus");
  });
});

describe("motor publication server action and submit behavior", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("refuses before reading FormData or runtime when the gate is disabled", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "0");
    const { previewMotorPublicationDraftAction, mocks } = await loadMotorAction();
    const form = throwingFormData();

    const result = await previewMotorPublicationDraftAction(
      "provider-product-1",
      previousState(),
      form,
    );

    expect(result.message).toBe("Publication fournisseur désactivée.");
    expect(form.get).not.toHaveBeenCalled();
    expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
    expect(mocks.createPostgresMotorPublicationRepository).not.toHaveBeenCalled();
    expect(mocks.submitMotorPublicationDraft).not.toHaveBeenCalled();
  });

  it("uses the motor submit path when the gate is enabled", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    const repositoryRef = { kind: "motor-repository" };
    const sqlRef = { kind: "shared-sql" };
    const { previewMotorPublicationDraftAction, mocks } = await loadMotorAction();
    const form = fullMotorFormData();

    mocks.createPostgresMotorPublicationRepository.mockReturnValue(repositoryRef);
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql: sqlRef,
    });
    mocks.submitMotorPublicationDraft.mockResolvedValue({
      status: "preview-success",
      draft: null,
      message: "ok",
      publication: null,
    });

    await previewMotorPublicationDraftAction(
      "provider-product-1",
      previousState(),
      form,
    );

    expect(mocks.createPostgresMotorPublicationRepository).toHaveBeenCalledWith({
      config: { databaseUrl: "postgres://local.test/db" },
      sql: sqlRef,
    });
    expect(mocks.submitMotorPublicationDraft).toHaveBeenCalledWith({
      repository: repositoryRef,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: form,
      publicationFeatureEnabled: true,
    });
  });

  it("builds publish input without price or catalog state", async () => {
    const store = repository();

    await submitMotorPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: fullMotorFormData(),
    });

    expect(store.components[0]).toMatchObject({
      priceCents: null,
      catalogStatus: "active",
      withdrawnAt: null,
    });
  });

  it("does not confirm identity or specifications on preview without explicit confirmations", async () => {
    const data = fullMotorFormData({ intent: "preview", confirm: false });
    const store = repository();
    const result = await submitMotorPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: data,
    });

    expect(result.status).toBe("preview-success");
    expect(result.draft?.identityFields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "brand",
          suggestion: "T-Motor",
          statusLabel: "Valeur proposée — confirmation requise",
        }),
        expect.objectContaining({
          name: "model",
          suggestion: "F60 Pro V",
          statusLabel: "Valeur proposée — confirmation requise",
        }),
        expect.objectContaining({
          name: "slug",
          suggestion: "t-motor-f60-pro-v-1950kv",
          statusLabel: "Valeur proposée — confirmation requise",
        }),
      ]),
    );
    expect(result.draft?.readiness.fieldsRequiringHumanConfirmation).toEqual(
      expect.arrayContaining([
        "identity.model",
        "specifications.kv",
      ]),
    );
    expect(store.components).toHaveLength(0);
    expect(store.publications).toHaveLength(0);
  });

  it("requires both explicit human confirmation groups before direct publication", async () => {
    const data = fullMotorFormData({ confirm: false });
    data.set("confirmPublication", "on");
    const result = await submitMotorPublicationDraft({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: data,
    });

    expect(result.status).toBe("error");
    expect(result.publication).toBeNull();
    expect(result.draft?.readiness.fieldsRequiringHumanConfirmation).not.toEqual([]);
  });

  it("uses server extraction values when technical confirmation is checked", async () => {
    const data = fullMotorFormData({ intent: "preview", confirm: false });
    data.set("confirmSpecifications", "on");
    data.set("kv", "9999");
    const result = await submitMotorPublicationDraft({
      repository: repository().repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: data,
    });

    expect(result.status).toBe("preview-success");
    expect(result.draft?.specificationFields.find((field) => field.name === "kv")).toMatchObject({
      value: "1950",
      statusLabel: "Confirmé humainement",
    });
  });

  it("returns displayable warnings when they are not acknowledged", async () => {
    const store = repository([
      source({ classification: { category: "unknown", confidence: "high" } }),
    ]);
    const result = await submitMotorPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: fullMotorFormData(),
    });

    expect(result.status).toBe("error");
    expect(result.draft?.quality?.warnings[0]?.code).toBe("classification-unknown");
  });

  it("transmits exact warning acknowledgements", async () => {
    const store = repository([
      source({ classification: { category: "unknown", confidence: "high" } }),
    ]);
    const preview = await loadMotorPublicationDraftViewModel({
      repository: store.repository,
      providerProductId: "provider-product-1",
      overrides: parseMotorPublicationDraftOverrides(fullMotorFormData()),
    });
    const data = fullMotorFormData();
    const acknowledgement = preview.draft.quality?.warnings[0]?.acknowledgementValue;

    if (!acknowledgement) throw new Error("Expected warning acknowledgement.");
    data.set("qualityWarningAcknowledgement", acknowledgement);

    const result = await submitMotorPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: data,
    });

    expect(result.status).toBe("published");
    expect(result.publication?.acknowledgedWarningCodes).toEqual([
      "classification-unknown",
    ]);
  });

  it("returns a safe state for stale acknowledgements", async () => {
    const data = fullMotorFormData();
    data.set(
      "qualityWarningAcknowledgement",
      JSON.stringify({
        code: "classification-unknown",
        fingerprint: "motor-quality-v1:stale",
      }),
    );
    const result = await submitMotorPublicationDraft({
      repository: repository([
        source({ classification: { category: "unknown", confidence: "high" } }),
      ]).repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: data,
    });

    expect(result.message).toContain("confirmations qualité");
    expect(result.publication).toBeNull();
  });

  it("returns a safe state for quality blockers", async () => {
    const result = await submitMotorPublicationDraft({
      repository: repository([
        source({ classification: { category: "frame", confidence: "high" } }),
      ]).repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: fullMotorFormData(),
    });

    expect(result.message).toContain("qualité du brouillon bloque");
  });

  it("preserves form values when a slug conflict occurs", async () => {
    const store = createInMemoryMotorPublicationRepository({
      sources: [source()],
      slugConflicts: [{ id: "component-1", slug: "t-motor-f60-pro-v-1950kv" }],
    });
    const result = await submitMotorPublicationDraft({
      repository: store.repository,
      providerProductId: "provider-product-1",
      previousState: previousState(),
      formData: fullMotorFormData(),
    });

    expect(result.message).toContain("slug");
    expect(
      result.draft?.identityFields.find((field) => field.name === "slug")?.value,
    ).toBe("t-motor-f60-pro-v-1950kv");
  });

  it("revalidates motor paths after a successful Server Action publish", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    const { previewMotorPublicationDraftAction, mocks } = await loadMotorAction();
    const repositoryRef = { kind: "motor-repository" };
    const sqlRef = { kind: "shared-sql" };

    mocks.createPostgresMotorPublicationRepository.mockReturnValue(repositoryRef);
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql: sqlRef,
    });
    mocks.submitMotorPublicationDraft.mockResolvedValue({
      status: "published",
      draft: null,
      message: "published",
      publication: {
        providerProductId: "provider-product-1",
        publicComponentId: "component-1",
        publicationId: "publication-1",
        category: "motor",
        slug: "t-motor-f60-pro-v-1950kv",
        publicationStatus: "published",
        componentCatalogStatus: "active",
        acknowledgedWarningCodes: [],
        changed: true,
        publicComponentHref:
          "/builder/components/motor/t-motor-f60-pro-v-1950kv",
      },
    });

    await previewMotorPublicationDraftAction(
      "provider-product-1",
      previousState(),
      fullMotorFormData(),
    );

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/builder/select/motor");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/builder/components/motor/t-motor-f60-pro-v-1950kv",
    );
  });

  it("does not leak sensitive foundation, repository or loader details", () => {
    const message = motorPublicationErrorMessageFor(
      new MotorPublicationError(
        "publication-foundation-failed",
        "postgres://user:secret@remote.example/db SQL failed",
      ),
    );
    const loadFailure = motorPublicationDraftLoadFailureFor(
      new MotorPublicationError(
        "repository-error",
        "postgres://user:secret@remote.example/db SQL failed",
      ),
    );
    const loadMessage = motorPublicationDraftLoadFailureMessageFor(loadFailure);

    expect(message).toBe("Publication moteur impossible pour le moment.");
    expect(message).not.toContain("postgres://");
    expect(message).not.toContain("SQL");
    expect(loadFailure).toBe("unavailable");
    expect(loadMessage).toBe(
      "Le brouillon moteur est temporairement indisponible.",
    );
    expect(loadMessage).not.toContain("postgres://");
    expect(loadMessage).not.toContain("SQL");
    expect(loadMessage).not.toContain("hélice ou moteur");
  });
});

describe("motor publication interface and propeller non-regression", () => {
  it("defines the nine motor specification fields", () => {
    const draft = prepareMotorPublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "motor",
        title: "T-Motor F60 Pro V",
        imageUrl: null,
      },
      extraction: motorExtraction(),
    });

    expect(createMotorPublicationDraftViewModel(draft).specificationFields).toHaveLength(
      9,
    );
  });

  it("shows KV and stator suggestions without confirming them", () => {
    const draft = prepareMotorPublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "motor",
        title: "T-Motor F60 Pro V",
        imageUrl: null,
      },
      extraction: motorExtraction(),
    });
    const viewModel = createMotorPublicationDraftViewModel(draft);

    expect(
      viewModel.specificationFields.find((field) => field.name === "kv")
        ?.suggestion,
    ).toBe("1950");
    expect(
      viewModel.specificationFields.find(
        (field) => field.name === "stator_width_mm",
      )?.value,
    ).toBe("");
  });

  it("shows the provider image only as a suggestion", () => {
    const draft = prepareMotorPublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "motor",
        title: "T-Motor F60 Pro V",
        imageUrl: "https://example.test/provider.jpg",
      },
      extraction: motorExtraction(),
    });
    const viewModel = createMotorPublicationDraftViewModel(draft);
    const html = renderToStaticMarkup(
      createElement(MotorPublicationDraftForm, {
        initialState: {
          status: "idle",
          draft: viewModel,
          message: null,
          publication: null,
        },
        action: async (state) => state,
        publicationEnabled: true,
        marketOffer: {
          marketLabel: "France (FR)",
          scope: "listing",
          formattedPrice: "29,90 €",
          affiliateHref: "https://affiliate.example/motor",
          affiliateDisplayValue: "https://affiliate.example/motor",
          availabilityLabel: "Disponible",
        },
      }),
    );

    expect(viewModel.providerImageSuggestionUrl).toBe(
      "https://example.test/provider.jpg",
    );
    expect(html).toContain("Offre fournisseur");
    expect(html).toContain("France (FR)");
    expect(html).toContain("29,90 €");
    expect(html).toContain("https://affiliate.example/motor");
    expect(html).toContain("Ouvrir l");
    expect(html).not.toMatch(
      /name="(?:market|price|affiliateUrl|affiliateHref|offerId)"/,
    );
  });

  it("does not prefill the final imageUrl input from the provider image", () => {
    const draft = prepareMotorPublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "motor",
        title: "T-Motor F60 Pro V",
        imageUrl: "https://example.test/provider.jpg",
      },
      extraction: motorExtraction(),
    });
    const field = createMotorPublicationDraftViewModel(draft).identityFields.find(
      (candidate) => candidate.name === "imageUrl",
    );

    expect(field?.value).toBe("");
  });

  it("uses fingerprint-based render keys for warning checkboxes", async () => {
    const first = await loadMotorPublicationDraftViewModel({
      repository: repository([
        source({ title: "Generic spare part" }),
      ]).repository,
      providerProductId: "provider-product-1",
      overrides: parseMotorPublicationDraftOverrides(fullMotorFormData()),
    });
    const repeat = await loadMotorPublicationDraftViewModel({
      repository: repository([
        source({ title: "Generic spare part" }),
      ]).repository,
      providerProductId: "provider-product-1",
      overrides: parseMotorPublicationDraftOverrides(fullMotorFormData()),
    });
    const acknowledgement = JSON.parse(
      first.draft.quality?.warnings[0]?.acknowledgementValue ?? "{}",
    );
    const changed = await loadMotorPublicationDraftViewModel({
      repository: repository([
        source({ title: "Generic spare item" }),
      ]).repository,
      providerProductId: "provider-product-1",
      overrides: parseMotorPublicationDraftOverrides(fullMotorFormData()),
      acknowledgedWarnings: [acknowledgement],
    });

    expect(first.draft.quality?.warnings[0]?.acknowledgementValue).toContain(
      "motor-quality-v1:",
    );
    expect(first.draft.quality?.warnings[0]?.renderKey).toBe(
      repeat.draft.quality?.warnings[0]?.renderKey,
    );
    expect(first.draft.quality?.warnings[0]?.code).toBe(
      changed.draft.quality?.warnings[0]?.code,
    );
    expect(first.draft.quality?.warnings[0]?.fields).toEqual(
      changed.draft.quality?.warnings[0]?.fields,
    );
    expect(first.draft.quality?.warnings[0]?.renderKey).not.toBe(
      changed.draft.quality?.warnings[0]?.renderKey,
    );
    expect(changed.draft.quality?.warnings[0]?.acknowledged).toBe(false);
    expect(changed.draft.quality?.warnings[0]?.message).not.toContain(
      "motor-quality-v1:",
    );
  });

  it("does not expose raw fingerprints as visible warning text", () => {
    const sourceCode = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-motor-publication-form.tsx",
      "utf8",
    );

    expect(sourceCode).not.toContain("{issue.fingerprint}");
    expect(sourceCode).toContain("ProviderProductMarketOfferCard");
    expect(sourceCode).not.toContain('name="affiliateUrl"');
    expect(
      readFileSync(
        "src/app/review/[providerProductId]/publication/page.tsx",
        "utf8",
      ),
    ).toContain(
      'submitProviderProductComponentPublicationAction.bind(\n' +
        '          null,\n' +
        '          "motor",',
    );
  });

  it("published mode hides the motor form", () => {
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "published",
        publicComponentId: "component-1",
      }),
    ).not.toBe("form");
  });

  it("leaves the existing propeller publication interface in place", () => {
    const sourceCode = readFileSync(
      "src/app/review/[providerProductId]/publication/publication-draft-form.tsx",
      "utf8",
    );

    expect(sourceCode).toContain("Specifications hélice");
    expect(sourceCode).toContain("Publier le composant");
  });
});
