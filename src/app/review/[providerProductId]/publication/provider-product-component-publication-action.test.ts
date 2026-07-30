import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";
import {
  prepareFramePublicationDraft,
} from "../../../../server/provider-publication-readiness";
import {
  ProviderProductReviewUiAccessError,
} from "../../../../server/provider-product-review/provider-product-review-ui-access";

const mocks = vi.hoisted(() => ({
  assertPublicationUiEnabled: vi.fn(),
  revalidatePath: vi.fn(),
  getProviderProductReviewRuntime: vi.fn(),
  createLifecycle: vi.fn(),
  createEvaluation: vi.fn(),
  executeAction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock(
  "@/server/provider-product-publication/provider-product-publication-ui-access",
  () => ({
    assertProviderProductPublicationUiEnabled:
      mocks.assertPublicationUiEnabled,
  }),
);
vi.mock(
  "@/server/provider-product-review/provider-product-review-runtime",
  () => ({
    getProviderProductReviewRuntime: mocks.getProviderProductReviewRuntime,
  }),
);
vi.mock("@/server/provider-product-component-lifecycle", () => ({
  createPostgresProviderProductComponentLifecycleService:
    mocks.createLifecycle,
}));
vi.mock(
  "@/server/provider-product-component-publication-evaluation",
  () => ({
    createPostgresProviderProductComponentPublicationEvaluationService:
      mocks.createEvaluation,
  }),
);
vi.mock("@/server/provider-product-component-publication-action", () => ({
  executeProviderProductComponentPublicationAction: mocks.executeAction,
}));

import {
  submitProviderProductComponentPublicationAction,
} from "./provider-product-component-publication-action";

const previousState = { kind: "idle" } satisfies
  ProviderProductComponentPublicationActionState;
const previewState = {
  kind: "validated-preview",
  category: "frame",
  parsedForm: {
    category: "frame",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-product-preview",
        overrides: {},
        acknowledgedQualityWarnings: [],
      },
    },
  },
  evaluation: {
    category: "frame",
    draft: prepareFramePublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-preview",
        reviewStatus: "approved",
        reviewedCategory: "frame",
        title: "ByFPV Frame",
        imageUrl: null,
      },
      extraction: null,
    }),
    quality: {
      blockers: [],
      warnings: [],
      acknowledgedWarnings: [],
      unacknowledgedWarnings: [],
      staleAcknowledgements: [],
      canProceedToPublicationValidation: false,
    },
  },
} satisfies ProviderProductComponentPublicationActionState;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.assertPublicationUiEnabled.mockImplementation(() => undefined);
  mocks.createEvaluation.mockReturnValue({ kind: "evaluation" });
});

describe("generic publication server action", () => {
  it("uses the existing provider product review runtime", async () => {
    const runtime = { databaseUrl: "postgres://local", sql: { kind: "sql" } };
    mocks.getProviderProductReviewRuntime.mockReturnValue(runtime);
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "frame",
      "provider-product-1",
      previousState,
      new FormData(),
    );

    expect(mocks.getProviderProductReviewRuntime).toHaveBeenCalledTimes(1);
  });

  it("constructs the lifecycle once with the exact shared Sql and config", async () => {
    const sql = { kind: "shared-sql" };
    const lifecycleService = { kind: "lifecycle" };
    const evaluationService = { kind: "evaluation" };
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql,
    });
    mocks.createLifecycle.mockReturnValue(lifecycleService);
    mocks.createEvaluation.mockReturnValue(evaluationService);
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });
    const formData = new FormData();

    await submitProviderProductComponentPublicationAction(
      "motor",
      "provider-product-2",
      previousState,
      formData,
    );

    expect(mocks.createLifecycle).toHaveBeenCalledTimes(1);
    expect(mocks.createLifecycle).toHaveBeenCalledWith({
      config: { databaseUrl: "postgres://local" },
      sql,
    });
    expect(mocks.executeAction).toHaveBeenCalledWith({
      category: "motor",
      providerProductId: "provider-product-2",
      formData,
      lifecycleService,
      evaluationService,
      structuredSpecSourceRepository: undefined,
      previousState,
    });
  });

  it("revalidates each path returned by the pure core", async () => {
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: { kind: "sql" },
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: ["/components", "/builder/select/propeller"],
    });

    await submitProviderProductComponentPublicationAction(
      "propeller",
      "provider-product-3",
      previousState,
      new FormData(),
    );

    expect(mocks.revalidatePath.mock.calls).toEqual([
      ["/components"],
      ["/builder/select/propeller"],
    ]);
  });

  it("returns the exact core state without redirect", async () => {
    const state = {
      kind: "error",
      category: "frame",
      code: "confirmation-required",
      message: "Confirmez explicitement la publication.",
      issues: [],
    } satisfies ProviderProductComponentPublicationActionState;
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: { kind: "sql" },
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state,
      revalidationPaths: [],
    });

    const result = await submitProviderProductComponentPublicationAction(
      "frame",
      "provider-product-4",
      previousState,
      new FormData(),
    );

    expect(result).toBe(state);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("calls the historical publication feature gate exactly once", async () => {
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: { kind: "sql" },
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "frame",
      "provider-product-5",
      previousState,
      new FormData(),
    );

    expect(mocks.assertPublicationUiEnabled).toHaveBeenCalledTimes(1);
  });

  it("checks the feature gate before acquiring the review runtime", async () => {
    const events: string[] = [];
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      events.push("gate");
    });
    mocks.getProviderProductReviewRuntime.mockImplementation(() => {
      events.push("runtime");
      return { databaseUrl: "postgres://local", sql: { kind: "sql" } };
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "frame",
      "provider-product-6",
      previousState,
      new FormData(),
    );

    expect(events).toEqual(["gate", "runtime"]);
  });

  it("checks the feature gate before constructing the lifecycle", async () => {
    const events: string[] = [];
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      events.push("gate");
    });
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: { kind: "sql" },
    });
    mocks.createLifecycle.mockImplementation(() => {
      events.push("lifecycle");
      return { kind: "lifecycle" };
    });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "motor",
      "provider-product-7",
      previousState,
      new FormData(),
    );

    expect(events).toEqual(["gate", "lifecycle"]);
  });

  it("checks the feature gate before calling the generic action core", async () => {
    const events: string[] = [];
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      events.push("gate");
    });
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: { kind: "sql" },
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockImplementation(() => {
      events.push("core");
      return Promise.resolve({
        state: previousState,
        revalidationPaths: [],
      });
    });

    await submitProviderProductComponentPublicationAction(
      "propeller",
      "provider-product-8",
      previousState,
      new FormData(),
    );

    expect(events).toEqual(["gate", "core"]);
  });

  it("does not acquire the review runtime when the feature gate refuses", async () => {
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      throw new ProviderProductReviewUiAccessError(
        "disabled",
        "Publication fournisseur désactivée.",
      );
    });

    await expect(
      submitProviderProductComponentPublicationAction(
        "frame",
        "provider-product-9",
        previousState,
        new FormData(),
      ),
    ).rejects.toBeInstanceOf(ProviderProductReviewUiAccessError);

    expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
  });

  it("does not construct, execute, or revalidate when the gate refuses", async () => {
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      throw new ProviderProductReviewUiAccessError(
        "disabled",
        "Publication fournisseur désactivée.",
      );
    });

    await expect(
      submitProviderProductComponentPublicationAction(
        "motor",
        "provider-product-10",
        previousState,
        new FormData(),
      ),
    ).rejects.toBeInstanceOf(ProviderProductReviewUiAccessError);

    expect(mocks.createLifecycle).not.toHaveBeenCalled();
    expect(mocks.createEvaluation).not.toHaveBeenCalled();
    expect(mocks.executeAction).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("preserves the exact historical feature gate error", async () => {
    const error = new ProviderProductReviewUiAccessError(
      "disabled",
      "Publication fournisseur désactivée.",
    );
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      throw error;
    });

    await expect(
      submitProviderProductComponentPublicationAction(
        "propeller",
        "provider-product-11",
        previousState,
        new FormData(),
      ),
    ).rejects.toBe(error);
  });

  it("keeps the enabled flow and returns the core state by identity", async () => {
    const events: string[] = [];
    const sql = { kind: "shared-sql" };
    const lifecycleService = { kind: "lifecycle" };
    const evaluationService = { kind: "evaluation" };
    const state = {
      kind: "published",
      category: "frame",
      result: {
        providerProductId: "provider-product-12",
        publicComponentId: "component-12",
        publicationId: "publication-12",
        category: "frame",
        slug: "frame-12",
        publicationStatus: "published",
        componentCatalogStatus: "active",
        acknowledgedWarningCodes: [],
        changed: true,
      },
    } satisfies ProviderProductComponentPublicationActionState;
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      events.push("gate");
    });
    mocks.getProviderProductReviewRuntime.mockImplementation(() => {
      events.push("runtime");
      return { databaseUrl: "postgres://local", sql };
    });
    mocks.createLifecycle.mockImplementation(() => {
      events.push("lifecycle");
      return lifecycleService;
    });
    mocks.createEvaluation.mockImplementation(() => {
      events.push("evaluation");
      return evaluationService;
    });
    mocks.executeAction.mockImplementation(() => {
      events.push("core");
      return Promise.resolve({
        state,
        revalidationPaths: ["/components"],
      });
    });
    mocks.revalidatePath.mockImplementation(() => {
      events.push("revalidate");
    });
    const formData = new FormData();

    const result = await submitProviderProductComponentPublicationAction(
      "frame",
      "provider-product-12",
      previousState,
      formData,
    );

    expect(result).toBe(state);
    expect(events).toEqual([
      "gate",
      "runtime",
      "lifecycle",
      "evaluation",
      "core",
      "revalidate",
    ]);
    expect(mocks.createLifecycle).toHaveBeenCalledWith({
      config: { databaseUrl: "postgres://local" },
      sql,
    });
    expect(mocks.executeAction).toHaveBeenCalledWith({
      category: "frame",
      providerProductId: "provider-product-12",
      formData,
      lifecycleService,
      evaluationService,
      structuredSpecSourceRepository: undefined,
      previousState,
    });
  });
});

describe("generic publication evaluation service wiring", () => {
  it("runs the feature gate before acquiring the runtime", async () => {
    const events: string[] = [];
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      events.push("gate");
    });
    mocks.getProviderProductReviewRuntime.mockImplementation(() => {
      events.push("runtime");
      return {
        databaseUrl: "postgres://local",
        sql: { kind: "sql" },
      };
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "frame",
      "provider-product-gate-order",
      previousState,
      new FormData(),
    );

    expect(events).toEqual(["gate", "runtime"]);
  });

  it("does not construct evaluation when the feature gate refuses", async () => {
    mocks.assertPublicationUiEnabled.mockImplementation(() => {
      throw new ProviderProductReviewUiAccessError(
        "disabled",
        "Publication fournisseur désactivée.",
      );
    });

    await expect(
      submitProviderProductComponentPublicationAction(
        "frame",
        "provider-product-disabled",
        previousState,
        new FormData(),
      ),
    ).rejects.toBeInstanceOf(ProviderProductReviewUiAccessError);

    expect(mocks.createEvaluation).not.toHaveBeenCalled();
    expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
  });

  it("constructs evaluation once after acquiring the runtime", async () => {
    const events: string[] = [];
    mocks.getProviderProductReviewRuntime.mockImplementation(() => {
      events.push("runtime");
      return {
        databaseUrl: "postgres://local",
        sql: { kind: "sql" },
      };
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.createEvaluation.mockImplementation(() => {
      events.push("evaluation");
      return { kind: "evaluation" };
    });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "motor",
      "provider-product-evaluation",
      previousState,
      new FormData(),
    );

    expect(mocks.createEvaluation).toHaveBeenCalledTimes(1);
    expect(events).toEqual(["runtime", "evaluation"]);
  });

  it("constructs the lifecycle exactly once", async () => {
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: { kind: "sql" },
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "propeller",
      "provider-product-lifecycle",
      previousState,
      new FormData(),
    );

    expect(mocks.createLifecycle).toHaveBeenCalledTimes(1);
  });

  it("passes the same config and shared Sql to both factories", async () => {
    const sql = { kind: "shared-sql" };
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql,
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [],
    });

    await submitProviderProductComponentPublicationAction(
      "frame",
      "provider-product-shared-dependencies",
      previousState,
      new FormData(),
    );

    const lifecycleOptions = mocks.createLifecycle.mock.calls[0]?.[0];
    const evaluationOptions = mocks.createEvaluation.mock.calls[0]?.[0];
    expect(evaluationOptions?.config).toBe(lifecycleOptions?.config);
    expect(lifecycleOptions?.sql).toBe(sql);
    expect(evaluationOptions?.sql).toBe(sql);
  });

  it("does not revalidate when the core returns an evaluated preview", async () => {
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: { kind: "sql" },
    });
    mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
    mocks.executeAction.mockResolvedValue({
      state: previewState,
      revalidationPaths: [],
    });

    const result =
      await submitProviderProductComponentPublicationAction(
        "frame",
        "provider-product-preview",
        previousState,
        new FormData(),
      );

    expect(result).toBe(previewState);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
