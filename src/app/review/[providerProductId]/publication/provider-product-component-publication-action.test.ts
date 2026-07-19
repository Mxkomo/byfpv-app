import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  getProviderProductReviewRuntime: vi.fn(),
  createLifecycle: vi.fn(),
  executeAction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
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
vi.mock("@/server/provider-product-component-publication-action", () => ({
  executeProviderProductComponentPublicationAction: mocks.executeAction,
}));

import {
  submitProviderProductComponentPublicationAction,
} from "./provider-product-component-publication-action";

const previousState = { kind: "idle" } satisfies
  ProviderProductComponentPublicationActionState;

beforeEach(() => {
  vi.clearAllMocks();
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
    mocks.getProviderProductReviewRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql,
    });
    mocks.createLifecycle.mockReturnValue(lifecycleService);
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
});
