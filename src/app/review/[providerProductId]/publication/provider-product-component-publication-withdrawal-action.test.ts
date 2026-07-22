import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import type {
  AvailableComponentPublicationWithdrawalCategory,
} from "../../../../server/component-publication-withdrawal-registry";
import {
  ProviderProductReviewUiAccessError,
} from "../../../../server/provider-product-review/provider-product-review-ui-access";
import type {
  ProviderProductComponentPublicationWithdrawalActionState,
} from "../../../../server/provider-product-component-publication-withdrawal-action";

const mocks = vi.hoisted(() => ({
  assertWithdrawalUiEnabled: vi.fn(),
  getProviderProductReviewRuntime: vi.fn(),
  createLifecycle: vi.fn(),
  executeAction: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock(
  "@/server/provider-product-publication/provider-product-publication-ui-access",
  () => ({
    assertProviderProductWithdrawalUiEnabled:
      mocks.assertWithdrawalUiEnabled,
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
  "@/server/provider-product-component-publication-withdrawal-action",
  () => ({
    executeProviderProductComponentPublicationWithdrawalAction:
      mocks.executeAction,
  }),
);

import {
  submitProviderProductComponentPublicationWithdrawalAction,
} from "./provider-product-component-publication-withdrawal-action";

const previousState = {
  kind: "idle",
} satisfies ProviderProductComponentPublicationWithdrawalActionState;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.assertWithdrawalUiEnabled.mockImplementation(() => undefined);
  mocks.getProviderProductReviewRuntime.mockReturnValue({
    databaseUrl: "postgres://local",
    sql: { kind: "shared-sql" },
  });
  mocks.createLifecycle.mockReturnValue({ kind: "lifecycle" });
  mocks.executeAction.mockResolvedValue({
    state: previousState,
    revalidationPaths: [],
  });
});

describe("generic component publication withdrawal server action", () => {
  it("runs the feature gate before acquiring the runtime", async () => {
    expectTypeOf<
      Parameters<
        typeof submitProviderProductComponentPublicationWithdrawalAction
      >[0]
    >().toEqualTypeOf<AvailableComponentPublicationWithdrawalCategory>();
    expectTypeOf<
      Parameters<
        typeof submitProviderProductComponentPublicationWithdrawalAction
      >[1]
    >().toEqualTypeOf<string>();

    const events: string[] = [];
    mocks.assertWithdrawalUiEnabled.mockImplementation(() => {
      events.push("gate");
    });
    mocks.getProviderProductReviewRuntime.mockImplementation(() => {
      events.push("runtime");
      return {
        databaseUrl: "postgres://local",
        sql: { kind: "shared-sql" },
      };
    });

    await submitProviderProductComponentPublicationWithdrawalAction(
      "frame",
      "provider-frame",
      "/builder/components/frame/frame-slug",
      previousState,
      new FormData(),
    );

    expect(events).toEqual(["gate", "runtime"]);
  });

  it("prevents runtime acquisition when the gate refuses", async () => {
    const error = new ProviderProductReviewUiAccessError(
      "disabled",
      "Retrait fournisseur désactivé.",
    );
    mocks.assertWithdrawalUiEnabled.mockImplementation(() => {
      throw error;
    });

    await expect(
      submitProviderProductComponentPublicationWithdrawalAction(
        "frame",
        "provider-frame",
        null,
        previousState,
        new FormData(),
      ),
    ).rejects.toBe(error);
    expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
  });

  it("prevents lifecycle construction when the gate refuses", async () => {
    mocks.assertWithdrawalUiEnabled.mockImplementation(() => {
      throw new ProviderProductReviewUiAccessError(
        "disabled",
        "Retrait fournisseur désactivé.",
      );
    });

    await expect(
      submitProviderProductComponentPublicationWithdrawalAction(
        "frame",
        "provider-frame",
        null,
        previousState,
        new FormData(),
      ),
    ).rejects.toBeInstanceOf(ProviderProductReviewUiAccessError);
    expect(mocks.createLifecycle).not.toHaveBeenCalled();
    expect(mocks.executeAction).not.toHaveBeenCalled();
  });

  it("constructs the lifecycle exactly once", async () => {
    await submitProviderProductComponentPublicationWithdrawalAction(
      "frame",
      "provider-frame",
      null,
      previousState,
      new FormData(),
    );

    expect(mocks.createLifecycle).toHaveBeenCalledTimes(1);
  });

  it("passes the shared Sql by identity", async () => {
    const sql = { kind: "exact-sql" };
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql,
    });

    await submitProviderProductComponentPublicationWithdrawalAction(
      "frame",
      "provider-frame",
      null,
      previousState,
      new FormData(),
    );

    expect(mocks.createLifecycle.mock.calls[0]?.[0].sql).toBe(sql);
  });

  it("passes the exact database config to the lifecycle factory", async () => {
    await submitProviderProductComponentPublicationWithdrawalAction(
      "frame",
      "provider-frame",
      null,
      previousState,
      new FormData(),
    );

    expect(mocks.createLifecycle).toHaveBeenCalledWith({
      config: { databaseUrl: "postgres://local" },
      sql: expect.anything(),
    });
  });

  it("passes flight controller server bindings and browser FormData to the generic core", async () => {
    const browserFormData = new FormData();
    browserFormData.set("reasonCode", "test-data");
    browserFormData.set("confirmWithdrawal", "on");
    browserFormData.set("$ACTION_KEY", "k-flight-controller-withdrawal");

    await submitProviderProductComponentPublicationWithdrawalAction(
      "flight-controller",
      "provider-flight-controller",
      "/builder/components/flight-controller/server-slug",
      previousState,
      browserFormData,
    );

    expect(mocks.executeAction).toHaveBeenCalledWith({
      category: "flight-controller",
      providerProductId: "provider-flight-controller",
      publicComponentHref:
        "/builder/components/flight-controller/server-slug",
      formData: browserFormData,
      lifecycleService: mocks.createLifecycle.mock.results[0]?.value,
    });
  });

  it("revalidates only paths returned by the pure core", async () => {
    mocks.executeAction.mockResolvedValue({
      state: previousState,
      revalidationPaths: [
        "/components",
        "/builder/components/frame/frame-slug",
      ],
    });

    await submitProviderProductComponentPublicationWithdrawalAction(
      "frame",
      "provider-frame",
      "/builder/components/frame/frame-slug",
      previousState,
      new FormData(),
    );

    expect(mocks.revalidatePath.mock.calls).toEqual([
      ["/components"],
      ["/builder/components/frame/frame-slug"],
    ]);
  });

  it("does not revalidate when the pure core returns an error", async () => {
    const state = {
      kind: "error",
      category: "frame",
      code: "withdrawal-failed",
      message: "Retrait du composant impossible pour le moment.",
    } satisfies ProviderProductComponentPublicationWithdrawalActionState;
    mocks.executeAction.mockResolvedValue({
      state,
      revalidationPaths: [],
    });

    const result =
      await submitProviderProductComponentPublicationWithdrawalAction(
        "frame",
        "provider-frame",
        null,
        previousState,
        new FormData(),
      );

    expect(result).toBe(state);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
