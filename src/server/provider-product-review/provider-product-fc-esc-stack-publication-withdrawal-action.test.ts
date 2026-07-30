import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ProviderProductComponentLifecycleService,
} from "../provider-product-component-lifecycle/provider-product-component-lifecycle-types";
import {
  FcEscStackPublicationWithdrawalError,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-errors";
import {
  FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS,
  type WithdrawPublishedFcEscStackInput,
  type WithdrawPublishedFcEscStackResult,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-types";
import type {
  ProviderProductFcEscStackLifecycleService,
} from "../provider-product-fc-esc-stack-lifecycle/provider-product-fc-esc-stack-lifecycle-types";
import type { ProviderProductReviewRuntime } from "./provider-product-review-runtime";
import {
  parseProviderProductFcEscStackPublicationWithdrawalActionInput,
  ProviderProductFcEscStackPublicationWithdrawalActionInputError,
} from "./provider-product-fc-esc-stack-publication-withdrawal-action-input";

type ExecuteWithdrawal =
  ProviderProductFcEscStackLifecycleService["executeWithdrawal"];

vi.mock("server-only", () => ({}));

const actionMocks = vi.hoisted(() => ({
  getRuntime: vi.fn(),
  revalidatePath: vi.fn(),
  executeWithdrawal: vi.fn<ExecuteWithdrawal>(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: actionMocks.revalidatePath,
}));

vi.mock("./provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: actionMocks.getRuntime,
}));

import { withdrawProviderProductFcEscStackPublicationAction } from "./provider-product-fc-esc-stack-publication-withdrawal-action";

const VALID_FORM_VALUES = Object.freeze({
  providerProductId: "provider-product-stack",
  reasonCode: "test-data",
  note: "Note de retrait",
});

function validFormData(
  overrides: Readonly<Record<string, string | null>> = {},
) {
  const formData = new FormData();
  const values = { ...VALID_FORM_VALUES, ...overrides };

  for (const [field, value] of Object.entries(values)) {
    if (value !== null) formData.set(field, value);
  }

  return formData;
}

function parserError(formData: FormData) {
  try {
    parseProviderProductFcEscStackPublicationWithdrawalActionInput(formData);
  } catch (error) {
    expect(error).toBeInstanceOf(
      ProviderProductFcEscStackPublicationWithdrawalActionInputError,
    );
    return error as ProviderProductFcEscStackPublicationWithdrawalActionInputError;
  }

  throw new Error("Expected withdrawal action input to be invalid.");
}

describe("parseProviderProductFcEscStackPublicationWithdrawalActionInput", () => {
  it("parses and normalizes a complete withdrawal input", () => {
    const parsed =
      parseProviderProductFcEscStackPublicationWithdrawalActionInput(
        validFormData({
          providerProductId: "  provider-product-stack  ",
          reasonCode: "  test-data  ",
          note: "  Note de retrait  ",
        }),
      );

    const typed: WithdrawPublishedFcEscStackInput = parsed;

    expect(typed).toEqual({
      providerProductId: "provider-product-stack",
      reasonCode: "test-data",
      note: "Note de retrait",
    });
  });

  it("normalizes an empty optional note to null", () => {
    const parsed =
      parseProviderProductFcEscStackPublicationWithdrawalActionInput(
        validFormData({ note: "   " }),
      );

    expect(parsed.note).toBeNull();
  });

  it.each([
    ["providerProductId", null],
    ["providerProductId", "   "],
    ["reasonCode", null],
    ["reasonCode", "   "],
    ["reasonCode", "unknown-reason"],
  ])("rejects invalid %s values", (field, value) => {
    const error = parserError(validFormData({ [field]: value }));

    expect(error.code).toBe("invalid-input");
    expect(error.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
  });

  it.each(["providerProductId", "reasonCode", "note"])(
    "rejects duplicate %s values",
    (field) => {
      const formData = validFormData();
      formData.append(field, "duplicate");

      const error = parserError(formData);

      expect(error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field, code: "duplicate-field" }),
        ]),
      );
    },
  );

  it("rejects unknown business fields and tolerates Next transport fields", () => {
    const formData = validFormData();
    formData.set("$ACTION_ID", "transport");
    formData.set("unexpected", "value");

    const error = parserError(formData);

    expect(error.issues).toEqual([
      {
        field: "unexpected",
        code: "unsupported-field",
        message: "Valeur de formulaire invalide.",
      },
    ]);
  });

  it("rejects File values", () => {
    const formData = validFormData();
    formData.set("note", new Blob(["file-value"], { type: "text/plain" }));

    const error = parserError(formData);

    expect(error.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "note" })]),
    );
  });

  it("enforces the existing publication note limit", () => {
    const error = parserError(validFormData({ note: "x".repeat(2001) }));

    expect(error.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "note" })]),
    );
  });

  it("does not mutate FormData and preserves the canonical reason code set", () => {
    const formData = validFormData();
    const before = [...formData.entries()];
    const parsed =
      parseProviderProductFcEscStackPublicationWithdrawalActionInput(
        formData,
      );

    expect([...formData.entries()]).toEqual(before);
    expect(FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS).toContain(
      parsed.reasonCode,
    );
  });
});

const executeComponentWithdrawal = vi.fn();
const componentLifecycle: ProviderProductComponentLifecycleService =
  Object.freeze({
    executePublication: vi.fn(),
    executeWithdrawal: executeComponentWithdrawal,
  });
const fcEscStackLifecycle: ProviderProductFcEscStackLifecycleService =
  Object.freeze({
    executePublication: vi.fn(),
    executeWithdrawal: actionMocks.executeWithdrawal,
  });
const runtime = Object.freeze({
  componentLifecycle,
  fcEscStackLifecycle,
}) satisfies Pick<
  ProviderProductReviewRuntime,
  "componentLifecycle" | "fcEscStackLifecycle"
>;

const withdrawnAt = new Date("2026-07-23T12:34:56.000Z");
const withdrawalResult = Object.freeze({
  providerProductId: "provider-product-stack",
  publicationId: "publication-stack",
  publicBundleId: "bundle-stack",
  bundleType: "fc-esc-stack" as const,
  publicationStatus: "withdrawn" as const,
  bundleCatalogStatus: "withdrawn" as const,
  reasonCode: "test-data" as const,
  withdrawnAt,
  changed: true,
}) satisfies WithdrawPublishedFcEscStackResult;

beforeEach(() => {
  vi.clearAllMocks();
  actionMocks.getRuntime.mockReturnValue(runtime);
  actionMocks.executeWithdrawal.mockResolvedValue(withdrawalResult);
});

describe("withdrawProviderProductFcEscStackPublicationAction", () => {
  it("rejects invalid input before loading the runtime", async () => {
    const result =
      await withdrawProviderProductFcEscStackPublicationAction(
        validFormData({ reasonCode: "unknown-reason" }),
      );

    expect(result).toMatchObject({ ok: false, code: "invalid-input" });
    expect(result).not.toBeInstanceOf(Error);
    expect(actionMocks.getRuntime).not.toHaveBeenCalled();
    expect(actionMocks.executeWithdrawal).not.toHaveBeenCalled();
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("withdraws through the stack lifecycle and serializes the date", async () => {
    const result =
      await withdrawProviderProductFcEscStackPublicationAction(
        validFormData({
          providerProductId: "  provider-product-stack  ",
          reasonCode: "  test-data  ",
          note: "  Note de retrait  ",
        }),
      );
    const input = actionMocks.executeWithdrawal.mock.calls[0]?.[0].input;

    expect(actionMocks.getRuntime).toHaveBeenCalledOnce();
    expect(actionMocks.executeWithdrawal).toHaveBeenCalledOnce();
    expect(input).toEqual({
      providerProductId: "provider-product-stack",
      reasonCode: "test-data",
      note: "Note de retrait",
    });
    expect(executeComponentWithdrawal).not.toHaveBeenCalled();
    expect(result).toEqual({
      ok: true,
      providerProductId: "provider-product-stack",
      publicationId: "publication-stack",
      publicBundleId: "bundle-stack",
      bundleType: "fc-esc-stack",
      publicationStatus: "withdrawn",
      bundleCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      withdrawnAt: "2026-07-23T12:34:56.000Z",
      changed: true,
    });
    expect(actionMocks.revalidatePath.mock.calls).toEqual([
      ["/review/provider-product-stack"],
      ["/review/provider-product-stack/publication"],
    ]);
  });

  it("preserves an idempotent historical result without revalidation", async () => {
    const historicalResult = {
      ...withdrawalResult,
      reasonCode: "duplicate" as const,
      withdrawnAt: new Date("2026-07-20T08:00:00.000Z"),
      changed: false,
    } satisfies WithdrawPublishedFcEscStackResult;
    actionMocks.executeWithdrawal.mockResolvedValue(historicalResult);

    const result =
      await withdrawProviderProductFcEscStackPublicationAction(
        validFormData({
          reasonCode: "discontinued",
          note: "Nouvelle demande",
        }),
      );

    expect(result).toEqual({
      ok: true,
      providerProductId: "provider-product-stack",
      publicationId: "publication-stack",
      publicBundleId: "bundle-stack",
      bundleType: "fc-esc-stack",
      publicationStatus: "withdrawn",
      bundleCatalogStatus: "withdrawn",
      reasonCode: "duplicate",
      withdrawnAt: "2026-07-20T08:00:00.000Z",
      changed: false,
    });
    expect(actionMocks.executeWithdrawal).toHaveBeenCalledOnce();
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["provider-product-not-found", "provider-product-not-found"],
    ["publication-not-found", "publication-not-found"],
    ["publication-target-conflict", "publication-target-conflict"],
    ["publication-not-published", "publication-not-published"],
    ["public-bundle-not-found", "public-bundle-not-found"],
    ["unsupported-bundle-type", "unsupported-bundle-type"],
    ["invalid-publication-state", "invalid-publication-state"],
    ["invalid-bundle-state", "invalid-bundle-state"],
  ] as const)(
    "maps the safe withdrawal error %s",
    async (serviceCode, actionCode) => {
      actionMocks.executeWithdrawal.mockRejectedValue(
        new FcEscStackPublicationWithdrawalError(
          serviceCode,
          "internal message",
        ),
      );

      const result =
        await withdrawProviderProductFcEscStackPublicationAction(
          validFormData(),
        );

      expect(result).toMatchObject({ ok: false, code: actionCode });
      expect(result).not.toHaveProperty("message", "internal message");
      expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
    },
  );

  it.each([
    "publication-foundation-failed",
    "invalid-database-data",
    "repository-error",
  ] as const)("maps %s to the generic withdrawal failure", async (code) => {
    actionMocks.executeWithdrawal.mockRejectedValue(
      new FcEscStackPublicationWithdrawalError(code, "internal message"),
    );

    const result = await withdrawProviderProductFcEscStackPublicationAction(
      validFormData(),
    );

    expect(result).toEqual({
      ok: false,
      code: "withdrawal-failed",
      message: "Retrait de la stack FC/ESC impossible pour le moment.",
      issues: [],
    });
  });

  it("masks an unexpected error without exposing its message", async () => {
    actionMocks.executeWithdrawal.mockRejectedValue(
      new Error("postgres://secret-host/raw-driver-error"),
    );

    const result =
      await withdrawProviderProductFcEscStackPublicationAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: false,
      code: "withdrawal-failed",
      message: "Retrait de la stack FC/ESC impossible pour le moment.",
      issues: [],
    });
    expect(JSON.stringify(result)).not.toContain("secret-host");
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });
});
