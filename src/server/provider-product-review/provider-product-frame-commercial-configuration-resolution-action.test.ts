import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  saveResolution: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("./provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: () => ({
    frameCommercialConfigurationResolutionRepository: {
      saveResolution: mocks.saveResolution,
    },
  }),
}));

import {
  FrameCommercialConfigurationResolutionError,
} from "../frame-commercial-configuration-resolution";
import { saveFrameCommercialConfigurationResolutionAction } from "./provider-product-frame-commercial-configuration-resolution-action";

const PRODUCT_ID = "10000000-0000-4000-8000-000000000001";

function form(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  formData.set("providerProductId", PRODUCT_ID);
  formData.set("selectedConfiguration", "wide-x");
  formData.set("expectedSourceSnapshotId", "snapshot-1");
  formData.set("expectedResolutionRevision", "");
  formData.set("confirmFrameCommercialConfiguration", "true");
  for (const [name, value] of Object.entries(overrides)) formData.set(name, value);
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveResolution.mockResolvedValue({
    changed: true,
    resolution: { revision: 1, selectedConfiguration: "wide-x" },
  });
});

describe("Frame commercial configuration resolution action", () => {
  it("requires explicit confirmation before repository access", async () => {
    const result = await saveFrameCommercialConfigurationResolutionAction(
      form({ confirmFrameCommercialConfiguration: "" }),
    );
    expect(result).toMatchObject({ ok: false, code: "confirmation-required" });
    expect(mocks.saveResolution).not.toHaveBeenCalled();
  });

  it("limits selection to supported detected-domain values", async () => {
    const result = await saveFrameCommercialConfigurationResolutionAction(
      form({ selectedConfiguration: "deadcat" }),
    );
    expect(result).toMatchObject({ ok: false, code: "invalid-input" });
    expect(mocks.saveResolution).not.toHaveBeenCalled();
  });

  it("saves and revalidates Review after success", async () => {
    const result = await saveFrameCommercialConfigurationResolutionAction(form());
    expect(result).toMatchObject({
      ok: true,
      changed: true,
      revision: 1,
      selectedConfiguration: "wide-x",
    });
    expect(mocks.saveResolution).toHaveBeenCalledWith(
      expect.objectContaining({
        providerProductId: PRODUCT_ID,
        selectedConfiguration: "wide-x",
        expectedSourceSnapshotId: "snapshot-1",
        expectedResolutionRevision: null,
      }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/review/${PRODUCT_ID}`);
  });

  it.each(["stale-snapshot", "stale-resolution"] as const)(
    "returns the safe %s error",
    async (code) => {
      mocks.saveResolution.mockRejectedValue(
        new FrameCommercialConfigurationResolutionError(code, "État obsolète"),
      );
      await expect(saveFrameCommercialConfigurationResolutionAction(form()))
        .resolves.toMatchObject({ ok: false, code });
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    },
  );
});
