import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canRenderPropellerPublicationWithdrawal,
} from "./provider-publication-draft-ui";
import {
  MOTOR_PUBLICATION_WITHDRAWAL_REASONS,
  canRenderMotorPublicationWithdrawal,
  createIdleMotorPublicationWithdrawalActionState,
  parseMotorPublicationWithdrawalForm,
  type MotorPublicationWithdrawalActionState,
} from "./motor-publication-withdrawal-ui";

type FormDataLike = FormData & {
  get: ReturnType<typeof vi.fn>;
};

type ActionMocks = {
  revalidatePath: ReturnType<typeof vi.fn>;
  getProviderProductReviewRuntime: ReturnType<typeof vi.fn>;
  createPostgresMotorPublicationWithdrawalRepository: ReturnType<typeof vi.fn>;
  withdrawPublishedMotor: ReturnType<typeof vi.fn>;
};

function fakeFormData(values: Record<string, unknown>) {
  return {
    get: vi.fn((key: string) => values[key] ?? null),
  } as unknown as FormDataLike;
}

function validWithdrawalFormData(extra: Record<string, unknown> = {}) {
  return fakeFormData({
    confirmWithdrawal: "on",
    reasonCode: "test-data",
    note: "",
    ...extra,
  });
}

function throwingFormData() {
  return {
    get: vi.fn(() => {
      throw new Error("FormData must not be read.");
    }),
  } as unknown as FormDataLike;
}

function idleState(): MotorPublicationWithdrawalActionState {
  return createIdleMotorPublicationWithdrawalActionState();
}

async function loadMotorWithdrawalAction() {
  const revalidatePath = vi.fn();
  const getProviderProductReviewRuntime = vi.fn();
  const createPostgresMotorPublicationWithdrawalRepository = vi.fn();
  const withdrawPublishedMotor = vi.fn();

  class ProviderProductReviewUiAccessError extends Error {
    readonly code: string;

    constructor(code: string, message: string) {
      super(message);
      this.code = code;
      this.name = "ProviderProductReviewUiAccessError";
    }
  }

  class MotorPublicationWithdrawalError extends Error {
    readonly code: string;

    constructor(code: string, message: string) {
      super(message);
      this.code = code;
      this.name = "MotorPublicationWithdrawalError";
    }
  }

  vi.doMock("server-only", () => ({}));
  vi.doMock("next/cache", () => ({ revalidatePath }));
  vi.doMock("@/server/provider-product-review/provider-product-review-runtime", () => ({
    getProviderProductReviewRuntime,
  }));
  vi.doMock("@/server/provider-product-review/provider-product-review-ui-access", () => ({
    ProviderProductReviewUiAccessError,
  }));
  vi.doMock(
    "@/server/provider-product-publication/provider-product-publication-ui-access",
    () => ({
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
  vi.doMock("@/server/motor-publication-withdrawal", () => ({
    MotorPublicationWithdrawalError,
    withdrawPublishedMotor,
  }));
  vi.doMock(
    "@/server/motor-publication-withdrawal/postgres-motor-publication-withdrawal-repository",
    () => ({
      createPostgresMotorPublicationWithdrawalRepository,
    }),
  );

  const [actionModule, supportModule] = await Promise.all([
    import("./motor-publication-withdrawal-action"),
    import("./motor-publication-withdrawal-action-support"),
  ]);

  return {
    withdrawMotorPublicationAction: actionModule.withdrawMotorPublicationAction,
    revalidateMotorWithdrawalPaths: supportModule.revalidateMotorWithdrawalPaths,
    motorWithdrawalMessageFor: supportModule.motorWithdrawalMessageFor,
    MotorPublicationWithdrawalError,
    mocks: {
      revalidatePath,
      getProviderProductReviewRuntime,
      createPostgresMotorPublicationWithdrawalRepository,
      withdrawPublishedMotor,
    } satisfies ActionMocks,
  };
}

function expectNoMotorWithdrawalBusinessDependencyCalled({
  mocks,
  formData,
}: {
  mocks: ActionMocks;
  formData: FormDataLike;
}) {
  expect(formData.get).not.toHaveBeenCalled();
  expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
  expect(
    mocks.createPostgresMotorPublicationWithdrawalRepository,
  ).not.toHaveBeenCalled();
  expect(mocks.withdrawPublishedMotor).not.toHaveBeenCalled();
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
}

describe("motor publication withdrawal gates and eligibility", () => {
  it("renders for published motor with both gates enabled", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-1",
        publicComponentCategory: "motor",
      }),
    ).toBe(true);
  });

  it("does not render when the publication gate is disabled", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: false,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-1",
        publicComponentCategory: "motor",
      }),
    ).toBe(false);
  });

  it("does not render when the withdrawal gate is disabled", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: false,
        publicationStatus: "published",
        publicComponentId: "component-1",
        publicComponentCategory: "motor",
      }),
    ).toBe(false);
  });

  it("does not render for unpublished publications", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "unpublished",
        publicComponentId: "component-1",
        publicComponentCategory: "motor",
      }),
    ).toBe(false);
  });

  it("does not render for withdrawn publications", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "withdrawn",
        publicComponentId: "component-1",
        publicComponentCategory: "motor",
      }),
    ).toBe(false);
  });

  it("does not render when the publication is not linked", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: null,
        publicComponentCategory: "motor",
      }),
    ).toBe(false);
  });

  it("does not render for non-motor public components", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-1",
        publicComponentCategory: "propeller",
      }),
    ).toBe(false);
  });

  it("does not depend on reviewStatus or reviewedCategory", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-1",
        publicComponentCategory: "motor",
        reviewStatus: "rejected",
        reviewedCategory: "frame",
      } as never),
    ).toBe(true);
  });
});

describe("motor publication withdrawal form parsing", () => {
  it("accepts every structured withdrawal reason", () => {
    expect(
      MOTOR_PUBLICATION_WITHDRAWAL_REASONS.map((reasonCode) =>
        parseMotorPublicationWithdrawalForm({
          providerProductId: " provider-product-1 ",
          formData: validWithdrawalFormData({ reasonCode }),
        }),
      ),
    ).toEqual(
      MOTOR_PUBLICATION_WITHDRAWAL_REASONS.map((reasonCode) => ({
        providerProductId: "provider-product-1",
        reasonCode,
        note: null,
      })),
    );
  });

  it("rejects unknown reasons", () => {
    expect(() =>
      parseMotorPublicationWithdrawalForm({
        providerProductId: "provider-product-1",
        formData: validWithdrawalFormData({ reasonCode: "bad" }),
      }),
    ).toThrowError("invalide");
  });

  it("rejects missing reasons", () => {
    expect(() =>
      parseMotorPublicationWithdrawalForm({
        providerProductId: "provider-product-1",
        formData: fakeFormData({ confirmWithdrawal: "on" }),
      }),
    ).toThrowError("invalide");
  });

  it("rejects non-string FormData values", () => {
    expect(() =>
      parseMotorPublicationWithdrawalForm({
        providerProductId: "provider-product-1",
        formData: validWithdrawalFormData({ reasonCode: { bad: true } }),
      }),
    ).toThrowError("invalide");
  });

  it("rejects blank provider product ids", () => {
    expect(() =>
      parseMotorPublicationWithdrawalForm({
        providerProductId: " ",
        formData: validWithdrawalFormData(),
      }),
    ).toThrowError("invalide");
  });

  it("rejects missing confirmation", () => {
    expect(() =>
      parseMotorPublicationWithdrawalForm({
        providerProductId: "provider-product-1",
        formData: fakeFormData({ reasonCode: "test-data" }),
      }),
    ).toThrowError("Confirmez");
  });

  it("rejects incorrect confirmation values", () => {
    expect(() =>
      parseMotorPublicationWithdrawalForm({
        providerProductId: "provider-product-1",
        formData: validWithdrawalFormData({ confirmWithdrawal: "yes" }),
      }),
    ).toThrowError("Confirmez");
  });

  it("normalizes optional notes", () => {
    expect(
      parseMotorPublicationWithdrawalForm({
        providerProductId: "provider-product-1",
        formData: validWithdrawalFormData({ note: "  checked internally  " }),
      }),
    ).toMatchObject({ note: "checked internally" });
  });
});

describe("motor publication withdrawal Server Action", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("checks gates before reading FormData", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "0");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();
    const formData = throwingFormData();

    const result = await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      formData,
    );

    expect(result.message).toBe("Retrait du catalogue désactivé.");
    expectNoMotorWithdrawalBusinessDependencyCalled({ mocks, formData });
  });

  it("checks gates before loading runtime", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "0");
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();
    const formData = throwingFormData();

    await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      formData,
    );

    expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
  });

  it("does not build the repository when the gate is disabled", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "false");
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();

    await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      throwingFormData(),
    );

    expect(
      mocks.createPostgresMotorPublicationWithdrawalRepository,
    ).not.toHaveBeenCalled();
  });

  it("does not build the repository when the form is invalid", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();

    const result = await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      fakeFormData({ confirmWithdrawal: "on", reasonCode: "bad" }),
    );

    expect(result.status).toBe("error");
    expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
    expect(
      mocks.createPostgresMotorPublicationWithdrawalRepository,
    ).not.toHaveBeenCalled();
  });

  it("calls withdrawPublishedMotor with only providerProductId, reasonCode and note", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const repository = { kind: "motor-withdrawal-repository" };
    const sql = { kind: "shared-sql", end: vi.fn() };
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql,
    });
    mocks.createPostgresMotorPublicationWithdrawalRepository.mockReturnValue(
      repository,
    );
    mocks.withdrawPublishedMotor.mockResolvedValue({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicComponentId: "component-1",
      category: "motor",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      changed: true,
      withdrawnAt: new Date("2026-07-18T10:00:00.000Z"),
    });

    await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      validWithdrawalFormData({ note: "  checked  " }),
    );

    expect(mocks.withdrawPublishedMotor).toHaveBeenCalledWith({
      repository,
      input: {
        providerProductId: "provider-product-1",
        reasonCode: "test-data",
        note: "checked",
      },
    });
  });

  it("maps known business errors to safe messages", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawMotorPublicationAction, mocks, MotorPublicationWithdrawalError } =
      await loadMotorWithdrawalAction();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql: {},
      publicationReadModel: {
        getPublicationUiState: vi.fn(async () => ({
          kind: "publication",
          publicationId: "publication-1",
          publicationStatus: "withdrawn",
          publicComponentId: "component-1",
          publicComponentSlug: "server-slug",
          publicComponentCategorySlug: "motor",
        })),
      },
    });
    mocks.createPostgresMotorPublicationWithdrawalRepository.mockReturnValue({});
    mocks.withdrawPublishedMotor.mockRejectedValue(
      new MotorPublicationWithdrawalError(
        "publication-not-linked",
        "internal",
      ),
    );

    const result = await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      validWithdrawalFormData(),
    );

    expect(result.message).toBe(
      "La publication moteur est introuvable ou incomplète.",
    );
  });

  it("maps unexpected errors to a generic message", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql: {},
      publicationReadModel: {
        getPublicationUiState: vi.fn(async () => ({
          kind: "publication",
          publicationId: "publication-1",
          publicationStatus: "withdrawn",
          publicComponentId: "component-1",
          publicComponentSlug: "server-slug",
          publicComponentCategorySlug: "motor",
        })),
      },
    });
    mocks.createPostgresMotorPublicationWithdrawalRepository.mockReturnValue({});
    mocks.withdrawPublishedMotor.mockRejectedValue(new Error("boom"));

    const result = await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      validWithdrawalFormData(),
    );

    expect(result.message).toBe(
      "Le retrait du moteur est temporairement indisponible.",
    );
  });

  it("does not leak sensitive SQL details", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawMotorPublicationAction, mocks, MotorPublicationWithdrawalError } =
      await loadMotorWithdrawalAction();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql: {},
      publicationReadModel: {
        getPublicationUiState: vi.fn(async () => ({
          kind: "publication",
          publicationId: "publication-1",
          publicationStatus: "withdrawn",
          publicComponentId: "component-1",
          publicComponentSlug: "server-slug",
          publicComponentCategorySlug: "motor",
        })),
      },
    });
    mocks.createPostgresMotorPublicationWithdrawalRepository.mockReturnValue({});
    mocks.withdrawPublishedMotor.mockRejectedValue(
      new MotorPublicationWithdrawalError(
        "repository-error",
        "postgres://user:secret@remote.example/db SQL failed",
      ),
    );

    const result = await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      validWithdrawalFormData(),
    );

    expect(result.message).toBe(
      "Le retrait du moteur est temporairement indisponible.",
    );
    expect(result.message).not.toContain("postgres://");
    expect(result.message).not.toContain("SQL");
    expect(result.message).not.toContain("secret");
  });

  it("uses the shared runtime SQL without closing it", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const sql = { end: vi.fn() };
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql,
    });
    mocks.createPostgresMotorPublicationWithdrawalRepository.mockReturnValue({});
    mocks.withdrawPublishedMotor.mockResolvedValue({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicComponentId: "component-1",
      category: "motor",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      changed: false,
      withdrawnAt: new Date("2026-07-18T10:00:00.000Z"),
    });

    await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      validWithdrawalFormData(),
    );

    expect(mocks.createPostgresMotorPublicationWithdrawalRepository).toHaveBeenCalledWith({
      config: { databaseUrl: "postgres://local.test/db" },
      sql,
    });
    expect(sql.end).not.toHaveBeenCalled();
  });

  it("returns a safe success state", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql: {},
    });
    mocks.createPostgresMotorPublicationWithdrawalRepository.mockReturnValue({});
    mocks.withdrawPublishedMotor.mockResolvedValue({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicComponentId: "component-1",
      category: "motor",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      changed: false,
      withdrawnAt: new Date("2026-07-18T10:00:00.000Z"),
    });

    const result = await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      validWithdrawalFormData(),
    );

    expect(result).toMatchObject({
      status: "withdrawn",
      changed: false,
      reasonCode: "test-data",
      message: "Le moteur était déjà retiré du catalogue public.",
    });
  });
});

describe("motor publication withdrawal revalidation and rendering", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("revalidates the review detail page", async () => {
    const { revalidateMotorWithdrawalPaths, mocks } =
      await loadMotorWithdrawalAction();

    revalidateMotorWithdrawalPaths({
      providerProductId: "provider-product-1",
      publicComponentHref: null,
    });

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/review/provider-product-1");
  });

  it("revalidates the publication page", async () => {
    const { revalidateMotorWithdrawalPaths, mocks } =
      await loadMotorWithdrawalAction();

    revalidateMotorWithdrawalPaths({
      providerProductId: "provider-product-1",
      publicComponentHref: null,
    });

    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/review/provider-product-1/publication",
    );
  });

  it("revalidates public motor surfaces", async () => {
    const {
      withdrawMotorPublicationAction,
      revalidateMotorWithdrawalPaths,
      motorWithdrawalMessageFor,
      mocks,
    } =
      await loadMotorWithdrawalAction();

    expect(withdrawMotorPublicationAction).toHaveLength(3);
    expect(typeof revalidateMotorWithdrawalPaths).toBe("function");
    expect(motorWithdrawalMessageFor(new Error("boom"))).toBe(
      "Le retrait du moteur est temporairement indisponible.",
    );

    revalidateMotorWithdrawalPaths({
      providerProductId: "provider-product-1",
      publicComponentHref: "/builder/components/motor/server-slug",
    });

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/components");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/builder/catalog");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/builder/select/motor");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/builder/components/motor/server-slug",
    );
  });

  it("does not trust a client supplied slug for revalidation", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawMotorPublicationAction, mocks } =
      await loadMotorWithdrawalAction();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local.test/db",
      sql: {},
      publicationReadModel: {
        getPublicationUiState: vi.fn(async () => ({
          kind: "publication",
          publicationId: "publication-1",
          publicationStatus: "withdrawn",
          publicComponentId: "component-1",
          publicComponentSlug: "server-slug",
          publicComponentCategorySlug: "motor",
        })),
      },
    });
    mocks.createPostgresMotorPublicationWithdrawalRepository.mockReturnValue({});
    mocks.withdrawPublishedMotor.mockResolvedValue({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicComponentId: "component-1",
      category: "motor",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      changed: true,
      withdrawnAt: new Date("2026-07-18T10:00:00.000Z"),
    });

    const hostileFormData = validWithdrawalFormData({
      slug: "/builder/components/motor/client-slug",
      href: "/builder/components/motor/client-slug",
    });

    expect(withdrawMotorPublicationAction).toHaveLength(3);

    await withdrawMotorPublicationAction(
      "provider-product-1",
      idleState(),
      hostileFormData,
    );

    expect(hostileFormData.get).not.toHaveBeenCalledWith("slug");
    expect(hostileFormData.get).not.toHaveBeenCalledWith("href");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/builder/components/motor/server-slug",
    );
    expect(mocks.revalidatePath).not.toHaveBeenCalledWith(
      "/builder/components/motor/client-slug",
    );
  });

  it("does not render the motor form for withdrawn publications", () => {
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "withdrawn",
        publicComponentId: "component-1",
        publicComponentCategory: "motor",
      }),
    ).toBe(false);
  });

  it("keeps the propeller withdrawal eligibility unchanged", () => {
    expect(
      canRenderPropellerPublicationWithdrawal({
        withdrawalEnabled: true,
        publicationState: {
          publicationStatus: "published",
        },
      }),
    ).toBe(true);
    expect(
      canRenderMotorPublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-1",
        publicComponentCategory: "propeller",
      }),
    ).toBe(false);
  });
});
