import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PropellerPublicationWithdrawalActionState } from "./provider-publication-draft-ui";

type ActionMocks = {
  revalidatePath: ReturnType<typeof vi.fn>;
  getProviderProductReviewRuntime: ReturnType<typeof vi.fn>;
  withdrawPublishedPropeller: ReturnType<typeof vi.fn>;
};

type FormDataLike = FormData & {
  get: ReturnType<typeof vi.fn>;
};

const previousState = {
  status: "idle",
  message: null,
} satisfies PropellerPublicationWithdrawalActionState;

function throwingFormData() {
  return {
    get: vi.fn(() => {
      throw new Error("FormData must not be read.");
    }),
  } as unknown as FormDataLike;
}

function validWithdrawalFormData() {
  const values = new Map<string, string>([
    ["confirmWithdrawal", "on"],
    ["reasonCode", "test-data"],
  ]);

  return {
    get: vi.fn((key: string) => values.get(key) ?? null),
  } as unknown as FormDataLike;
}

async function loadWithdrawalAction() {
  const revalidatePath = vi.fn();
  const getProviderProductReviewRuntime = vi.fn();
  const withdrawPublishedPropeller = vi.fn();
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
  vi.doMock("@/server/propeller-publication-withdrawal", () => {
    class PropellerPublicationWithdrawalError extends Error {
      readonly code: string;

      constructor(code: string, message: string) {
        super(message);
        this.code = code;
        this.name = "PropellerPublicationWithdrawalError";
      }
    }

    return {
      PropellerPublicationWithdrawalError,
      isPropellerPublicationWithdrawalReasonCode: (value: string) =>
        [
          "incorrect-data",
          "duplicate",
          "discontinued",
          "test-data",
          "other",
        ].includes(value),
      withdrawPublishedPropeller,
    };
  });
  vi.doMock("./provider-publication-draft-action", () => ({
    submitPropellerPublicationDraft: vi.fn(),
  }));

  const actionsModule = await import("./actions");

  return {
    withdrawPropellerPublicationAction:
      actionsModule.withdrawPropellerPublicationAction,
    mocks: {
      revalidatePath,
      getProviderProductReviewRuntime,
      withdrawPublishedPropeller,
    } satisfies ActionMocks,
  };
}

function expectNoBusinessDependencyCalled({
  mocks,
  formData,
}: {
  mocks: ActionMocks;
  formData: FormDataLike;
}) {
  expect(formData.get).not.toHaveBeenCalled();
  expect(mocks.getProviderProductReviewRuntime).not.toHaveBeenCalled();
  expect(mocks.withdrawPublishedPropeller).not.toHaveBeenCalled();
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
}

describe("withdraw propeller publication action feature gate behavior", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("refuses before reading the form when publication gate is disabled", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "0");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const { withdrawPropellerPublicationAction, mocks } =
      await loadWithdrawalAction();
    const formData = throwingFormData();

    const result = await withdrawPropellerPublicationAction(
      "provider-product-1",
      "/builder/components/propeller/smoke",
      previousState,
      formData,
    );

    expect(result).toEqual({
      status: "error",
      message: "Retrait du catalogue désactivé.",
    });
    expect(result.message).not.toContain("PROVIDER_PRODUCT");
    expect(result.message).not.toContain("DATABASE_URL");
    expect(result.message).not.toContain("SQL");
    expectNoBusinessDependencyCalled({ mocks, formData });
  });

  it("refuses before reading the form when withdrawal gate is disabled", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "0");
    const { withdrawPropellerPublicationAction, mocks } =
      await loadWithdrawalAction();
    const formData = throwingFormData();

    const result = await withdrawPropellerPublicationAction(
      "provider-product-1",
      "/builder/components/propeller/smoke",
      previousState,
      formData,
    );

    expect(result).toEqual({
      status: "error",
      message: "Retrait du catalogue désactivé.",
    });
    expectNoBusinessDependencyCalled({ mocks, formData });
  });

  it("refuses before reading the form when withdrawal gate is absent", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", undefined);
    const { withdrawPropellerPublicationAction, mocks } =
      await loadWithdrawalAction();
    const formData = throwingFormData();

    const result = await withdrawPropellerPublicationAction(
      "provider-product-1",
      "/builder/components/propeller/smoke",
      previousState,
      formData,
    );

    expect(result).toEqual({
      status: "error",
      message: "Retrait du catalogue désactivé.",
    });
    expectNoBusinessDependencyCalled({ mocks, formData });
  });

  it("runs the existing withdrawal path when both gates are enabled", async () => {
    vi.stubEnv("PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED", "1");
    vi.stubEnv("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED", "1");
    const repository = { kind: "withdrawal-repository" };
    const { withdrawPropellerPublicationAction, mocks } =
      await loadWithdrawalAction();
    const formData = validWithdrawalFormData();

    mocks.getProviderProductReviewRuntime.mockReturnValue({
      propellerPublicationWithdrawalRepository: repository,
    });
    mocks.withdrawPublishedPropeller.mockResolvedValue({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicComponentId: "component-1",
      publicationStatus: "withdrawn",
      catalogStatus: "withdrawn",
      changed: true,
    });

    const result = await withdrawPropellerPublicationAction(
      "provider-product-1",
      "/builder/components/propeller/smoke",
      previousState,
      formData,
    );

    expect(formData.get).toHaveBeenCalledWith("confirmWithdrawal");
    expect(formData.get).toHaveBeenCalledWith("reasonCode");
    expect(mocks.getProviderProductReviewRuntime).toHaveBeenCalledTimes(1);
    expect(mocks.withdrawPublishedPropeller).toHaveBeenCalledTimes(1);
    expect(mocks.withdrawPublishedPropeller).toHaveBeenCalledWith({
      repository,
      input: {
        providerProductId: "provider-product-1",
        reasonCode: "test-data",
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/components");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/components/propeller");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/builder/select/propeller",
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/review/provider-product-1",
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/review/provider-product-1/publication",
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/builder/components/propeller/smoke",
    );
    expect(result).toEqual({
      status: "withdrawn",
      message: "Composant retiré du catalogue public.",
    });
  });
});
