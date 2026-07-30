import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { FcEscStackPublicationWithdrawalError } from "./fc-esc-stack-publication-withdrawal-errors";
import type {
  FcEscStackPublicationWithdrawalBundle,
  FcEscStackPublicationWithdrawalPublication,
  FcEscStackPublicationWithdrawalRepository,
  FcEscStackPublicationWithdrawalTransaction,
  WithdrawPublishedFcEscStackInput,
} from "./fc-esc-stack-publication-withdrawal-types";
import {
  FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS,
} from "./fc-esc-stack-publication-withdrawal-types";
import { withdrawPublishedFcEscStack } from "./fc-esc-stack-publication-withdrawal";

const publishedAt = new Date("2026-07-23T10:00:00.000Z");
const withdrawnAt = new Date("2026-07-23T12:00:00.000Z");

function publication(
  overrides: Partial<FcEscStackPublicationWithdrawalPublication> = {},
): FcEscStackPublicationWithdrawalPublication {
  return {
    id: "publication-1",
    providerProductId: "provider-product-1",
    publicComponentId: null,
    publicBundleId: "bundle-1",
    publicationStatus: "published",
    publishedAt,
    withdrawnAt: null,
    ...overrides,
  };
}

function bundle(
  overrides: Partial<FcEscStackPublicationWithdrawalBundle> = {},
): FcEscStackPublicationWithdrawalBundle {
  return {
    id: "bundle-1",
    bundleType: "fc-esc-stack",
    catalogStatus: "active",
    withdrawnAt: null,
    ...overrides,
  };
}

function transactionDouble({
  publicationValue = publication(),
  bundleValue = bundle(),
  providerLocked = true,
  historicalReasonCode = "duplicate",
  overrides = {},
}: {
  publicationValue?: FcEscStackPublicationWithdrawalPublication | null;
  bundleValue?: FcEscStackPublicationWithdrawalBundle | null;
  providerLocked?: boolean;
  historicalReasonCode?:
    | "incorrect-data"
    | "duplicate"
    | "discontinued"
    | "test-data"
    | "other"
    | null;
  overrides?: Partial<FcEscStackPublicationWithdrawalTransaction>;
} = {}) {
  const transaction: FcEscStackPublicationWithdrawalTransaction = {
    lockProviderProductForWithdrawal: vi.fn(async () => providerLocked),
    getPublicationByProviderProductId: vi.fn(async () => publicationValue),
    getPublicBundleForWithdrawal: vi.fn(async () => bundleValue),
    markPublicBundleWithdrawn: vi.fn(async ({ publicBundleId, withdrawnAt }) => ({
      id: publicBundleId,
      bundleType: "fc-esc-stack",
      catalogStatus: "withdrawn" as const,
      withdrawnAt,
    })),
    withdrawProviderProductPublication: vi.fn(
      async ({ providerProductId, publicationId, publicBundleId }) => ({
        providerProductId,
        publicationId,
        publicComponentId: null,
        publicBundleId,
        previousStatus: "published" as const,
        currentStatus: "withdrawn" as const,
        changed: true as const,
        eventId: "event-withdrawn-1",
      }),
    ),
    getWithdrawalEventReason: vi.fn(async () => historicalReasonCode),
    ...overrides,
  };

  return transaction;
}

function repositoryDouble(
  transaction: FcEscStackPublicationWithdrawalTransaction,
): FcEscStackPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      return operation(transaction);
    },
  };
}

function input(
  overrides: Partial<WithdrawPublishedFcEscStackInput> = {},
): WithdrawPublishedFcEscStackInput {
  return {
    providerProductId: "provider-product-1",
    reasonCode: "test-data",
    ...overrides,
  };
}

function withdraw({
  transaction = transactionDouble(),
  withdrawalInput = input(),
  clock = vi.fn(() => withdrawnAt),
}: {
  transaction?: FcEscStackPublicationWithdrawalTransaction;
  withdrawalInput?: WithdrawPublishedFcEscStackInput;
  clock?: () => Date;
} = {}) {
  return {
    clock,
    result: withdrawPublishedFcEscStack({
      repository: repositoryDouble(transaction),
      input: withdrawalInput,
      clock: { now: clock },
    }),
    transaction,
  };
}

describe("FC ESC stack publication withdrawal service", () => {
  it("exposes the canonical input and shared withdrawal reasons", () => {
    expectTypeOf<keyof WithdrawPublishedFcEscStackInput>().toEqualTypeOf<
      "providerProductId" | "reasonCode" | "note"
    >();
    expect(FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS).toEqual([
      "incorrect-data",
      "duplicate",
      "discontinued",
      "test-data",
      "other",
    ]);
  });

  it("withdraws a published stack once with normalized input and note", async () => {
    const transaction = transactionDouble();
    const clock = vi.fn(() => withdrawnAt);
    const operation = withdraw({
      transaction,
      clock,
      withdrawalInput: input({
        providerProductId: "  provider-product-1  ",
        note: "  Retrait demandé  ",
      }),
    });

    await expect(operation.result).resolves.toEqual({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      bundleType: "fc-esc-stack",
      publicationStatus: "withdrawn",
      bundleCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      withdrawnAt,
      changed: true,
    });
    expect(clock).toHaveBeenCalledOnce();
    expect(transaction.markPublicBundleWithdrawn).toHaveBeenCalledWith({
      publicBundleId: "bundle-1",
      withdrawnAt,
    });
    expect(
      transaction.withdrawProviderProductPublication,
    ).toHaveBeenCalledOnce();
    expect(
      transaction.withdrawProviderProductPublication,
    ).toHaveBeenCalledWith({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      withdrawnAt,
      note: "withdrawal-reason:test-data; note-uri:Retrait%20demand%C3%A9",
    });
  });

  it("locks and reads the publication and bundle before mutating", async () => {
    const transaction = transactionDouble();

    await withdraw({ transaction }).result;

    expect(
      vi.mocked(transaction.lockProviderProductForWithdrawal).mock
        .invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(transaction.getPublicationByProviderProductId).mock
        .invocationCallOrder[0] ?? 0,
    );
    expect(
      vi.mocked(transaction.getPublicationByProviderProductId).mock
        .invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(transaction.getPublicBundleForWithdrawal).mock
        .invocationCallOrder[0] ?? 0,
    );
    expect(
      vi.mocked(transaction.getPublicBundleForWithdrawal).mock
        .invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(transaction.markPublicBundleWithdrawn).mock
        .invocationCallOrder[0] ?? 0,
    );
  });

  it.each([
    ["empty provider product", input({ providerProductId: "   " })],
    [
      "unknown reason",
      input({ reasonCode: "unsafe-reason" as "test-data" }),
    ],
    ["oversized note", input({ note: "x".repeat(2001) })],
  ])("rejects %s before opening a transaction", async (_, withdrawalInput) => {
    const withTransaction = vi.fn();
    const repository = { withTransaction } as never;

    await expect(
      withdrawPublishedFcEscStack({
        repository,
        input: withdrawalInput,
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it("rejects an absent provider product before reading the publication", async () => {
    const transaction = transactionDouble({ providerLocked: false });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "provider-product-not-found",
    });
    expect(transaction.getPublicationByProviderProductId).not.toHaveBeenCalled();
  });

  it("rejects an absent publication without reading a bundle", async () => {
    const transaction = transactionDouble({ publicationValue: null });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "publication-not-found",
    });
    expect(transaction.getPublicBundleForWithdrawal).not.toHaveBeenCalled();
  });

  it.each([
    [
      "component target",
      publication({ publicComponentId: "component-1" }),
    ],
    ["missing bundle target", publication({ publicBundleId: null })],
  ])("refuses a publication with %s", async (_, publicationValue) => {
    const transaction = transactionDouble({ publicationValue });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "publication-target-conflict",
    });
    expect(transaction.getPublicBundleForWithdrawal).not.toHaveBeenCalled();
  });

  it("rejects an absent public bundle", async () => {
    const transaction = transactionDouble({ bundleValue: null });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "public-bundle-not-found",
    });
  });

  it("rejects a public bundle of another type", async () => {
    const transaction = transactionDouble({
      bundleValue: bundle({ bundleType: "other-bundle" }),
    });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "unsupported-bundle-type",
    });
  });

  it("rejects an unpublished publication", async () => {
    const transaction = transactionDouble({
      publicationValue: publication({
        publicationStatus: "unpublished",
        publishedAt: null,
      }),
    });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "publication-not-published",
    });
  });

  it("rejects a published publication with a withdrawal date", async () => {
    const transaction = transactionDouble({
      publicationValue: publication({ withdrawnAt }),
    });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "invalid-publication-state",
    });
  });

  it.each([
    [
      "withdrawn bundle",
      bundle({ catalogStatus: "withdrawn", withdrawnAt }),
    ],
    ["active bundle with withdrawal date", bundle({ withdrawnAt })],
  ])("rejects a published publication linked to an incoherent %s", async (_, bundleValue) => {
    const transaction = transactionDouble({ bundleValue });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "invalid-bundle-state",
    });
    expect(transaction.markPublicBundleWithdrawn).not.toHaveBeenCalled();
  });

  it("returns the historical result without clock or mutation when already withdrawn", async () => {
    const transaction = transactionDouble({
      publicationValue: publication({
        publicationStatus: "withdrawn",
        withdrawnAt,
      }),
      bundleValue: bundle({
        catalogStatus: "withdrawn",
        withdrawnAt,
      }),
      historicalReasonCode: "duplicate",
    });
    const clock = vi.fn(() => new Date("2030-01-01T00:00:00.000Z"));
    const operation = withdraw({ transaction, clock });

    await expect(operation.result).resolves.toEqual({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      bundleType: "fc-esc-stack",
      publicationStatus: "withdrawn",
      bundleCatalogStatus: "withdrawn",
      reasonCode: "duplicate",
      withdrawnAt,
      changed: false,
    });
    expect(clock).not.toHaveBeenCalled();
    expect(transaction.markPublicBundleWithdrawn).not.toHaveBeenCalled();
    expect(
      transaction.withdrawProviderProductPublication,
    ).not.toHaveBeenCalled();
  });

  it.each([
    [
      "active bundle",
      bundle(),
      "invalid-bundle-state",
    ],
    [
      "different withdrawal timestamp",
      bundle({
        catalogStatus: "withdrawn",
        withdrawnAt: new Date("2026-07-23T12:00:01.000Z"),
      }),
      "invalid-bundle-state",
    ],
  ])("rejects an already withdrawn publication with %s", async (_, bundleValue, code) => {
    const transaction = transactionDouble({
      publicationValue: publication({
        publicationStatus: "withdrawn",
        withdrawnAt,
      }),
      bundleValue,
    });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code,
    });
  });

  it("rejects an already withdrawn publication without one historical reason", async () => {
    const transaction = transactionDouble({
      publicationValue: publication({
        publicationStatus: "withdrawn",
        withdrawnAt,
      }),
      bundleValue: bundle({
        catalogStatus: "withdrawn",
        withdrawnAt,
      }),
      historicalReasonCode: null,
    });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "invalid-publication-state",
    });
  });

  it("rejects a transition result that is not correlated", async () => {
    const transaction = transactionDouble({
      overrides: {
        withdrawProviderProductPublication: vi.fn(async () => ({
          providerProductId: "provider-product-1",
          publicationId: "publication-1",
          publicComponentId: null,
          publicBundleId: "bundle-other",
          previousStatus: "published" as const,
          currentStatus: "withdrawn" as const,
          changed: true as const,
          eventId: "event-1",
        })),
      },
    });

    await expect(withdraw({ transaction }).result).rejects.toMatchObject({
      code: "publication-foundation-failed",
    });
  });

  it("preserves a safe repository error", async () => {
    const error = new FcEscStackPublicationWithdrawalError(
      "publication-foundation-failed",
      "Retrait de la publication de la stack impossible.",
    );
    const repository: FcEscStackPublicationWithdrawalRepository = {
      async withTransaction() {
        throw error;
      },
    };

    await expect(
      withdrawPublishedFcEscStack({ repository, input: input() }),
    ).rejects.toBe(error);
  });

  it("masks an unexpected repository error", async () => {
    const repository: FcEscStackPublicationWithdrawalRepository = {
      async withTransaction() {
        throw new Error(
          "postgres://user:password@remote.example SQL component_bundle_items",
        );
      },
    };

    await expect(
      withdrawPublishedFcEscStack({ repository, input: input() }),
    ).rejects.toEqual(
      new FcEscStackPublicationWithdrawalError(
        "repository-error",
        "Retrait de la stack FC/ESC impossible.",
      ),
    );
  });
});
