import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  getRuntime: vi.fn(),
  saveStructuredSource: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: actionMocks.revalidatePath,
}));

vi.mock("./provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: actionMocks.getRuntime,
}));

vi.mock("../provider-product-structured-spec-source", () => ({
  ProviderProductStructuredSpecSourceError:
    class ProviderProductStructuredSpecSourceError extends Error {
      readonly code: string;
      readonly issues: readonly Readonly<{
        field: string;
        code: string;
        message: string;
      }>[];

      constructor(
        code: string,
        message: string,
        issues: readonly Readonly<{
          field: string;
          code: string;
          message: string;
        }>[] = [],
      ) {
        super(message);
        this.code = code;
        this.issues = issues;
      }
    },
  saveProviderProductStructuredSpecSource: actionMocks.saveStructuredSource,
}));

import { saveProviderProductFrameStructuredSpecSourceAction } from "./provider-product-frame-structured-spec-source-action";

function validFormData() {
  const formData = new FormData();
  formData.set("providerProductId", "provider-frame-1");
  formData.set("wheelbase_mm", "225");
  formData.set("max_prop_size_inches", "5");
  formData.set("motor_mount_patterns_mm", "16x16, 19x19");
  formData.set("stack_mount_patterns_mm", "20x20; 30.5x30.5");
  formData.set("camera_widths_mm", "19, 20");
  formData.set("frame_weight_grams", "118.5");
  formData.set("frame_format", "deadcat");
  return formData;
}

beforeEach(() => {
  actionMocks.revalidatePath.mockReset();
  actionMocks.getRuntime.mockReset();
  actionMocks.saveStructuredSource.mockReset();
  actionMocks.getRuntime.mockReturnValue({
    structuredSpecSourceRepository: { kind: "repository" },
  });
});

describe("frame structured spec source action", () => {
  it("validates and saves a frame source", async () => {
    actionMocks.saveStructuredSource.mockResolvedValue({
      extractionId: "extraction-frame-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: true,
      extractionId: "extraction-frame-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    expect(actionMocks.saveStructuredSource).toHaveBeenCalledWith({
      repository: { kind: "repository" },
      input: {
        providerProductId: "provider-frame-1",
        category: "frame",
        draft: {
          wheelbase_mm: 225,
          max_prop_size_inches: 5,
          motor_mount_patterns_mm: ["16x16", "19x19"],
          stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
          camera_widths_mm: [19, 20],
          frame_weight_grams: 118.5,
          frame_format: "deadcat",
        },
      },
    });
    expect(actionMocks.revalidatePath.mock.calls).toEqual([
      ["/review/provider-frame-1"],
      ["/review/provider-frame-1/publication"],
    ]);
  });

  it("rejects an empty repeated field before repository access", async () => {
    const formData = validFormData();
    formData.set("motor_mount_patterns_mm", "");

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(formData);

    expect(result).toMatchObject({
      ok: false,
      code: "invalid-input",
    });
    expect(actionMocks.saveStructuredSource).not.toHaveBeenCalled();
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("returns a safe failure when persistence fails", async () => {
    actionMocks.saveStructuredSource.mockRejectedValue(
      new Error("database unavailable"),
    );

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: false,
      code: "save-failed",
      message:
        "Sauvegarde de la source structurée de la frame impossible pour le moment.",
      issues: [],
    });
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });
});
