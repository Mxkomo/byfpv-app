import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertEnabled: vi.fn(),
  createRepository: vi.fn(() => ({ name: "repository" })),
  republish: vi.fn(),
  getRuntime: vi.fn(() => ({ databaseUrl: "postgres://local", sql: {} })),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("../../../../server/provider-product-review/provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: mocks.getRuntime,
}));
vi.mock("@/server/frame-republication/index", () => {
  class FrameRepublicationError extends Error {
    constructor(readonly code: string, message: string) {
      super(message);
    }
  }
  return {
    FrameRepublicationError,
    FRAME_REPUBLICATION_CREATED_BY: "review-manual-frame-republication",
    assertFrameRepublicationUiEnabled: mocks.assertEnabled,
    createPostgresFrameRepublicationRepository: mocks.createRepository,
    republishProviderProductFramePublication: mocks.republish,
  };
});

import { republishProviderProductFrameAction } from "./provider-product-frame-republication-action";
import { PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE } from "./provider-product-frame-republication-action-state";
import { ProviderProductReviewUiAccessError } from "../../../../server/provider-product-review/provider-product-review-ui-access";

const productId = "c036bb35-0ba1-410b-8637-aeea2a534fb7";

function form(confirm = true) {
  const data = new FormData();
  data.set("expectedPublicationId", "9ea59158-be82-4381-8be9-72680617d36d");
  data.set("expectedPublicComponentId", "ae4dabc1-b595-4ca4-bc5f-693a86f2b943");
  data.set("expectedStructuredSourceRevision", "2");
  data.set("expectedSourceSnapshotId", "6cd1c695-72f2-413d-98f3-567bb5cd5449");
  data.set("expectedFrameConfigurationResolutionRevision", "1");
  data.set("expectedOldSlug", "old-slug");
  data.set("publicName", "GEPRC Mark5 O4 Pro Wide X");
  data.set("publicSlug", "geprc-mark5-o4-pro-wide-x");
  if (confirm) {
    data.set("confirmSpecifications", "on");
    data.set("confirmIdentity", "on");
    data.set("confirmRepublication", "on");
  }
  return data;
}

describe("frame republication action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.republish.mockResolvedValue({
      changed: true,
      slug: "geprc-mark5-o4-pro-wide-x",
      canonicalPath: "/builder/components/frame/geprc-mark5-o4-pro-wide-x",
    });
  });

  it("enforces the server-side feature flag", async () => {
    mocks.assertEnabled.mockImplementationOnce(() => {
      throw new ProviderProductReviewUiAccessError("disabled", "disabled");
    });
    const result = await republishProviderProductFrameAction(
      productId,
      PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE,
      form(),
    );
    expect(result).toEqual({ status: "error", message: "Republication fournisseur désactivée." });
    expect(mocks.republish).not.toHaveBeenCalled();
  });

  it("parses confirmations and server references without accepting specs", async () => {
    await republishProviderProductFrameAction(
      productId,
      PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE,
      form(),
    );
    expect(mocks.republish).toHaveBeenCalledWith({
      repository: { name: "repository" },
      input: expect.objectContaining({
        providerProductId: productId,
        expectedStructuredSourceRevision: 2,
        expectedFrameConfigurationResolutionRevision: 1,
        publicName: "GEPRC Mark5 O4 Pro Wide X",
        publicSlug: "geprc-mark5-o4-pro-wide-x",
        confirmSpecifications: true,
        confirmIdentity: true,
        confirmRepublication: true,
      }),
    });
    const submittedInput = mocks.republish.mock.calls[0]?.[0].input;
    expect(submittedInput).not.toHaveProperty("specifications");
  });

  it("preserves unchecked confirmations as false for domain rejection", async () => {
    await republishProviderProductFrameAction(
      productId,
      PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE,
      form(false),
    );
    expect(mocks.republish.mock.calls[0]?.[0].input).toMatchObject({
      confirmSpecifications: false,
      confirmIdentity: false,
      confirmRepublication: false,
    });
  });

  it("revalidates Review, catalog, Builder and old/new component routes", async () => {
    const result = await republishProviderProductFrameAction(
      productId,
      PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE,
      form(),
    );
    expect(result.status).toBe("published");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/review/${productId}`);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/builder/select/frame");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/builder/components/frame/geprc-mark5-o4-pro-wide-x",
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/builder/components/frame/old-slug",
    );
  });
});

describe("frame republication use-server export contract", () => {
  it("exports only the async Server Action from the use-server module", () => {
    const actionSource = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-frame-republication-action.ts",
      "utf8",
    );
    const runtimeExports = [...actionSource.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class)\s+([A-Za-z0-9_]+)/g)]
      .map((match) => match[0]);

    expect(actionSource.trimStart().startsWith('"use server";')).toBe(true);
    expect(runtimeExports).toEqual([
      "export async function republishProviderProductFrameAction",
    ]);
    expect(actionSource).not.toContain(
      "export const PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE",
    );
    expect(actionSource).not.toMatch(/export\s+type\b/);
  });

  it("keeps serializable state in a module without a use-server boundary", () => {
    const stateSource = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-frame-republication-action-state.ts",
      "utf8",
    );
    expect(stateSource).not.toContain('"use server"');
    expect(stateSource).not.toContain("server-only");
    expect(stateSource).toContain("export type ProviderProductFrameRepublicationActionState");
    expect(stateSource).toContain(
      "export const PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE",
    );
  });
});
