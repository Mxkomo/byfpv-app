import type { Sql } from "postgres";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type {
  ProviderProductComponentLifecycleService,
} from "../provider-product-component-lifecycle/provider-product-component-lifecycle-types";
import type {
  ProviderProductFcEscStackLifecycleService,
} from "../provider-product-fc-esc-stack-lifecycle/provider-product-fc-esc-stack-lifecycle-types";

vi.mock("server-only", () => ({}));

const runtimeMocks = vi.hoisted(() => ({
  postgres: vi.fn(),
  loadConfig: vi.fn(),
  reviewRepository: vi.fn(),
  readinessRepository: vi.fn(),
  componentLifecycle: vi.fn(),
  fcEscStackLifecycle: vi.fn(),
  propellerPublicationRepository: vi.fn(),
  propellerWithdrawalRepository: vi.fn(),
  publicationReadModel: vi.fn(),
  structuredSpecSourceRepository: vi.fn(),
  variantReviewResolutionRepository: vi.fn(),
  frameCommercialConfigurationResolutionRepository: vi.fn(),
  resolveVariant: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
  revalidatePath: vi.fn(),
  runtimeGetter: vi.fn(),
}));

vi.mock("postgres", () => ({ default: runtimeMocks.postgres }));
vi.mock("next/navigation", () => ({
  redirect: runtimeMocks.redirect,
  notFound: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: runtimeMocks.revalidatePath }));
vi.mock("@/server/provider-product-review/provider-product-review-errors", () => ({
  ProviderProductReviewError: class ProviderProductReviewError extends Error {},
}));
vi.mock("@/server/provider-product-review/provider-product-review", () => ({
  reviewProviderProduct: vi.fn(),
}));
// app/review/actions reaches the runtime through this delegating mock, which
// forwards to the real getter loaded below with vi.importActual (both paths
// are the same module now that Vitest resolves "@/").
vi.mock("@/server/provider-product-review/provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: (...args: unknown[]) =>
    runtimeMocks.runtimeGetter(...args),
}));

// Same module as "@/server/provider-product-review/provider-product-review-ui-access"
// (imported that way by app/review/actions): one mock serves both paths.
vi.mock("./provider-product-review-ui-access", () => ({
  loadProviderProductReviewUiDatabaseConfig: runtimeMocks.loadConfig,
  ProviderProductReviewUiAccessError:
    class ProviderProductReviewUiAccessError extends Error {},
}));

vi.mock("./postgres-provider-product-review-repository", () => ({
  createPostgresProviderProductReviewRepository:
    runtimeMocks.reviewRepository,
}));

vi.mock(
  "../provider-publication-readiness/postgres-provider-publication-readiness-repository",
  () => ({
    createPostgresProviderPublicationReadinessRepository:
      runtimeMocks.readinessRepository,
  }),
);

vi.mock(
  "../provider-product-component-lifecycle/postgres-provider-product-component-lifecycle",
  () => ({
    createPostgresProviderProductComponentLifecycleService:
      runtimeMocks.componentLifecycle,
  }),
);

vi.mock(
  "../provider-product-fc-esc-stack-lifecycle/postgres-provider-product-fc-esc-stack-lifecycle",
  () => ({
    createPostgresProviderProductFcEscStackLifecycleService:
      runtimeMocks.fcEscStackLifecycle,
  }),
);

vi.mock(
  "../propeller-publication/postgres-propeller-publication-repository",
  () => ({
    createPostgresPropellerPublicationRepository:
      runtimeMocks.propellerPublicationRepository,
  }),
);

vi.mock("../propeller-publication-withdrawal", () => ({
  createPostgresPropellerPublicationWithdrawalRepository:
    runtimeMocks.propellerWithdrawalRepository,
}));

vi.mock(
  "../provider-product-publication/postgres-provider-product-publication-read-model",
  () => ({
    createPostgresProviderProductPublicationReadModel:
      runtimeMocks.publicationReadModel,
  }),
);

vi.mock("../provider-product-structured-spec-source", () => ({
  createPostgresProviderProductStructuredSpecSourceRepository:
    runtimeMocks.structuredSpecSourceRepository,
}));

// Also serves "@/server/provider-product-variants" (app/review/actions): with
// "@/" resolved, both paths are the same module and may only be mocked once.
vi.mock("../provider-product-variants", () => ({
  createPostgresProviderProductVariantReviewResolutionRepository:
    runtimeMocks.variantReviewResolutionRepository,
  resolveProviderProductMotorVariant: runtimeMocks.resolveVariant,
  cancelProviderProductMotorVariantResolution: vi.fn(),
  ProviderProductVariantReviewResolutionError:
    class ProviderProductVariantReviewResolutionError extends Error {},
}));

vi.mock("../frame-commercial-configuration-resolution", () => ({
  FrameCommercialConfigurationResolutionError: class extends Error {},
}));
vi.mock(
  "../frame-commercial-configuration-resolution/postgres-frame-commercial-configuration-resolution-repository",
  () => ({
    createPostgresFrameCommercialConfigurationResolutionRepository:
      runtimeMocks.frameCommercialConfigurationResolutionRepository,
  }),
);

import type { ProviderProductReviewRuntime } from "./provider-product-review-runtime";

const { getProviderProductReviewRuntime } = await vi.importActual<
  typeof import("./provider-product-review-runtime")
>("./provider-product-review-runtime");

const config = Object.freeze({
  databaseUrl: "postgres://not-contacted.test/provider-product-review-runtime",
});
const sqlEffects = {
  begin: vi.fn(),
  end: vi.fn(),
};
const sql = sqlEffects as unknown as Sql;

const repository = Object.freeze({ name: "review-repository" });
const publicationReadinessRepository = Object.freeze({
  name: "readiness-repository",
});
const propellerPublicationRepository = Object.freeze({
  name: "propeller-publication-repository",
});
const propellerPublicationWithdrawalRepository = Object.freeze({
  name: "propeller-withdrawal-repository",
});
const publicationReadModel = Object.freeze({ name: "publication-read-model" });
const structuredSpecSourceRepository = Object.freeze({
  name: "structured-spec-source-repository",
});
const variantReviewResolutionRepository = Object.freeze({
  name: "variant-review-resolution-repository",
  withTransaction: vi.fn(),
});
const frameCommercialConfigurationResolutionRepository = Object.freeze({
  name: "frame-commercial-configuration-resolution-repository",
});

const componentLifecycle: ProviderProductComponentLifecycleService =
  Object.freeze({
    executePublication: vi.fn(),
    executeWithdrawal: vi.fn(),
  });
const fcEscStackLifecycle: ProviderProductFcEscStackLifecycleService =
  Object.freeze({
    executePublication: vi.fn(),
    executeWithdrawal: vi.fn(),
  });

function configureRuntimeFactories() {
  runtimeMocks.loadConfig.mockReturnValue(config);
  runtimeMocks.postgres.mockReturnValue(sql);
  runtimeMocks.reviewRepository.mockReturnValue(repository);
  runtimeMocks.readinessRepository.mockReturnValue(
    publicationReadinessRepository,
  );
  runtimeMocks.componentLifecycle.mockReturnValue(componentLifecycle);
  runtimeMocks.fcEscStackLifecycle.mockReturnValue(fcEscStackLifecycle);
  runtimeMocks.propellerPublicationRepository.mockReturnValue(
    propellerPublicationRepository,
  );
  runtimeMocks.propellerWithdrawalRepository.mockReturnValue(
    propellerPublicationWithdrawalRepository,
  );
  runtimeMocks.publicationReadModel.mockReturnValue(publicationReadModel);
  runtimeMocks.structuredSpecSourceRepository.mockReturnValue(
    structuredSpecSourceRepository,
  );
  runtimeMocks.variantReviewResolutionRepository.mockReturnValue(
    variantReviewResolutionRepository,
  );
  runtimeMocks.frameCommercialConfigurationResolutionRepository.mockReturnValue(
    frameCommercialConfigurationResolutionRepository,
  );
  runtimeMocks.runtimeGetter.mockImplementation(
    getProviderProductReviewRuntime,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.byfpvProviderProductReviewRuntime = undefined;
  configureRuntimeFactories();
});

afterEach(() => {
  globalThis.byfpvProviderProductReviewRuntime = undefined;
});

describe("provider product review runtime contract", () => {
  it("requires distinct component and FC ESC stack lifecycle services", () => {
    expectTypeOf<
      ProviderProductReviewRuntime["componentLifecycle"]
    >().toEqualTypeOf<ProviderProductComponentLifecycleService>();
    expectTypeOf<
      ProviderProductReviewRuntime["fcEscStackLifecycle"]
    >().toEqualTypeOf<ProviderProductFcEscStackLifecycleService>();
    expectTypeOf<keyof ProviderProductReviewRuntime>().toEqualTypeOf<
      | "databaseUrl"
      | "sql"
      | "repository"
      | "publicationReadinessRepository"
      | "componentLifecycle"
      | "fcEscStackLifecycle"
      | "propellerPublicationRepository"
      | "propellerPublicationWithdrawalRepository"
      | "publicationReadModel"
      | "structuredSpecSourceRepository"
      | "variantReviewResolutionRepository"
      | "frameCommercialConfigurationResolutionRepository"
    >();
  });

  it("exposes both lifecycle identities without executing them", () => {
    const runtime = getProviderProductReviewRuntime({});

    expect(runtime.componentLifecycle).toBe(componentLifecycle);
    expect(runtime.fcEscStackLifecycle).toBe(fcEscStackLifecycle);
    expect(componentLifecycle.executePublication).not.toHaveBeenCalled();
    expect(componentLifecycle.executeWithdrawal).not.toHaveBeenCalled();
    expect(fcEscStackLifecycle.executePublication).not.toHaveBeenCalled();
    expect(fcEscStackLifecycle.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("preserves every historical runtime property by identity", () => {
    const runtime = getProviderProductReviewRuntime({});

    expect(runtime).toMatchObject({
      databaseUrl: config.databaseUrl,
      sql,
      repository,
      publicationReadinessRepository,
      propellerPublicationRepository,
      propellerPublicationWithdrawalRepository,
      publicationReadModel,
      structuredSpecSourceRepository,
      variantReviewResolutionRepository,
      frameCommercialConfigurationResolutionRepository,
    });
    expect(runtime.variantReviewResolutionRepository).toBeDefined();
  });
});

describe("provider product review PostgreSQL runtime wiring", () => {
  it("uses one shared Sql and config for both lifecycle factories", () => {
    const environment = Object.freeze({ REVIEW_RUNTIME_TEST: "1" });

    getProviderProductReviewRuntime(environment);

    expect(runtimeMocks.loadConfig).toHaveBeenCalledWith(environment);
    expect(runtimeMocks.postgres).toHaveBeenCalledOnce();
    expect(runtimeMocks.postgres).toHaveBeenCalledWith(config.databaseUrl, {
      max: 1,
    });
    expect(runtimeMocks.componentLifecycle).toHaveBeenCalledOnce();
    expect(runtimeMocks.componentLifecycle).toHaveBeenCalledWith({
      config,
      sql,
    });
    expect(runtimeMocks.fcEscStackLifecycle).toHaveBeenCalledOnce();
    expect(runtimeMocks.fcEscStackLifecycle).toHaveBeenCalledWith({
      config,
      sql,
    });
  });

  it("keeps every historical factory on the same shared Sql", () => {
    getProviderProductReviewRuntime({});

    for (const factory of [
      runtimeMocks.reviewRepository,
      runtimeMocks.readinessRepository,
      runtimeMocks.propellerPublicationRepository,
      runtimeMocks.propellerWithdrawalRepository,
      runtimeMocks.publicationReadModel,
      runtimeMocks.structuredSpecSourceRepository,
      runtimeMocks.variantReviewResolutionRepository,
      runtimeMocks.frameCommercialConfigurationResolutionRepository,
    ]) {
      expect(factory).toHaveBeenCalledOnce();
      expect(factory).toHaveBeenCalledWith({ config, sql });
    }
  });

  it("has no transaction, close, publication, or withdrawal effect during construction", () => {
    getProviderProductReviewRuntime({});

    expect(sqlEffects.begin).not.toHaveBeenCalled();
    expect(sqlEffects.end).not.toHaveBeenCalled();
    expect(componentLifecycle.executePublication).not.toHaveBeenCalled();
    expect(componentLifecycle.executeWithdrawal).not.toHaveBeenCalled();
    expect(fcEscStackLifecycle.executePublication).not.toHaveBeenCalled();
    expect(fcEscStackLifecycle.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("reuses the complete runtime for the same database URL", () => {
    const first = getProviderProductReviewRuntime({});
    const second = getProviderProductReviewRuntime({});

    expect(second).toBe(first);
    expect(runtimeMocks.postgres).toHaveBeenCalledOnce();
    expect(runtimeMocks.componentLifecycle).toHaveBeenCalledOnce();
    expect(runtimeMocks.fcEscStackLifecycle).toHaveBeenCalledOnce();
  });

  it("reconstruit un ancien cache global qui ne possède pas le repository variants", () => {
    const legacyRuntime = {
      databaseUrl: config.databaseUrl,
      sql,
      repository,
    };
    Reflect.set(
      globalThis,
      "byfpvProviderProductReviewRuntime",
      legacyRuntime,
    );

    const runtime = getProviderProductReviewRuntime({});

    expect(runtime).not.toBe(legacyRuntime);
    expect(runtime.variantReviewResolutionRepository).toBe(
      variantReviewResolutionRepository,
    );
    expect(runtimeMocks.variantReviewResolutionRepository).toHaveBeenCalledOnce();
  });

  it("refuse explicitement un runtime dont la factory variants retourne undefined", () => {
    runtimeMocks.variantReviewResolutionRepository.mockReturnValueOnce(undefined);

    expect(() => getProviderProductReviewRuntime({})).toThrow(
      "Runtime Review invalide : le repository de résolution des variantes est absent.",
    );
  });

  it("fournit à l'action Review le même repository construit par le runtime réel", async () => {
    runtimeMocks.resolveVariant.mockResolvedValue({ changed: false });
    const { resolveProviderProductVariantAction } = await import(
      "../../app/review/actions"
    );
    const formData = new FormData();
    formData.set("providerProductId", "product-1");
    formData.set("candidateKey", "motor-candidate-v1:1750:6:2207");

    await expect(resolveProviderProductVariantAction(formData)).rejects.toThrow(
      "redirect:/review/product-1?review=variant-unchanged",
    );

    expect(runtimeMocks.resolveVariant).toHaveBeenCalledWith({
      repository: variantReviewResolutionRepository,
      providerProductId: "product-1",
      candidateKey: "motor-candidate-v1:1750:6:2207",
    });
  });

  it("rebuilds all capabilities together when the database URL changes", () => {
    const nextConfig = Object.freeze({
      databaseUrl: "postgres://not-contacted.test/next-review-runtime",
    });
    const nextSql = Object.freeze({
      begin: vi.fn(),
      end: vi.fn(),
    }) as unknown as Sql;
    runtimeMocks.loadConfig
      .mockReturnValueOnce(config)
      .mockReturnValueOnce(nextConfig);
    runtimeMocks.postgres
      .mockReturnValueOnce(sql)
      .mockReturnValueOnce(nextSql);

    const first = getProviderProductReviewRuntime({});
    const second = getProviderProductReviewRuntime({});

    expect(second).not.toBe(first);
    expect(runtimeMocks.componentLifecycle).toHaveBeenLastCalledWith({
      config: nextConfig,
      sql: nextSql,
    });
    expect(runtimeMocks.fcEscStackLifecycle).toHaveBeenLastCalledWith({
      config: nextConfig,
      sql: nextSql,
    });
  });
});
