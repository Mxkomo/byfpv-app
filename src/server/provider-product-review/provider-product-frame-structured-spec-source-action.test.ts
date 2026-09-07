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
  formData.set("sourceSnapshotId", "snapshot-frame-1");
  formData.set("automaticExtractionId", "automatic-frame-1");
  formData.set("structuredSourceRevision", "");
  formData.set("confirmSpecifications", "true");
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
    repository: {
      getReviewProduct: vi.fn().mockResolvedValue({
        id: "provider-frame-1",
        title: "Mark4 frame 5 inch wheelbase 225 mm",
        classification: {
          category: "frame",
          confidence: "high",
          score: 90,
          version: "rules-v3",
        },
        automaticSpecExtraction: {
          id: "automatic-frame-1",
          category: "frame",
          extractorVersion: "spec-rules-v3",
          specs: {},
          extractedAt: new Date("2026-08-01T00:00:00Z"),
        },
        sourceSnapshotId: "snapshot-frame-1",
      }),
    },
    structuredSpecSourceRepository: {
      kind: "repository",
      getSource: vi.fn().mockResolvedValue(null),
    },
    frameCommercialConfigurationResolutionRepository: {
      getCurrentResolution: vi.fn().mockResolvedValue(null),
    },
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
      repository: expect.objectContaining({ kind: "repository" }),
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
          digital_vtx_mount_patterns_mm: null,
        },
        createdBy: "review-manual-spec-edit",
        sourceSnapshotId: "snapshot-frame-1",
        expectedSourceContext: {
          sourceSnapshotId: "snapshot-frame-1",
          automaticExtractionId: "automatic-frame-1",
          structuredSourceRevision: null,
        },
        frameConfigurationResolutionEventId: null,
      },
    });
    expect(actionMocks.revalidatePath.mock.calls).toEqual([
      ["/review/provider-frame-1"],
      ["/review/provider-frame-1/publication"],
    ]);
  });

  it("normalizes and deduplicates array fields", async () => {
    actionMocks.saveStructuredSource.mockResolvedValue({
      extractionId: "extraction-frame-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    const formData = validFormData();
    formData.set("motor_mount_patterns_mm", "16 × 16,16x16, 19*19");
    formData.set("camera_widths_mm", "20,19,20");

    await saveProviderProductFrameStructuredSpecSourceAction(formData);

    expect(actionMocks.saveStructuredSource).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          draft: expect.objectContaining({
            motor_mount_patterns_mm: ["16x16", "19x19"],
            camera_widths_mm: [19, 20],
          }),
        }),
      }),
    );
  });

  it("refuses an obsolete snapshot before creating a revision", async () => {
    const formData = validFormData();
    formData.set("sourceSnapshotId", "obsolete-snapshot");

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(formData);

    expect(result).toMatchObject({ ok: false, code: "stale-source" });
    expect(actionMocks.saveStructuredSource).not.toHaveBeenCalled();
  });

  it("refuses an obsolete automatic extraction before creating a revision", async () => {
    const formData = validFormData();
    formData.set("automaticExtractionId", "obsolete-extraction");

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(formData);

    expect(result).toMatchObject({ ok: false, code: "stale-source" });
    expect(actionMocks.saveStructuredSource).not.toHaveBeenCalled();
  });

  it("refuses an obsolete structured source revision", async () => {
    const runtime = actionMocks.getRuntime();
    runtime.structuredSpecSourceRepository.getSource.mockResolvedValue({
      category: "frame",
      revision: 2,
    });
    const formData = validFormData();
    formData.set("structuredSourceRevision", "1");

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(formData);

    expect(result).toMatchObject({ ok: false, code: "stale-source" });
    expect(actionMocks.saveStructuredSource).not.toHaveBeenCalled();
  });

  it("refuses a technically ambiguous listing", async () => {
    const runtime = actionMocks.getRuntime();
    runtime.repository.getReviewProduct.mockResolvedValue({
      ...(await runtime.repository.getReviewProduct()),
      title: "Frame true-X deadcat 5 inch wheelbase 225 mm",
    });

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(validFormData());

    expect(result).toMatchObject({ ok: false, code: "ambiguous-variant" });
    expect(actionMocks.saveStructuredSource).not.toHaveBeenCalled();
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses a complete direct submission for DC plus Wide X", async () => {
    const runtime = actionMocks.getRuntime();
    runtime.repository.getReviewProduct.mockResolvedValue({
      ...(await runtime.repository.getReviewProduct()),
      title:
        "Kit de cadre GEPRC Mark5 O4 Air Unit Pro DC Wide X Arm 5 pouces",
    });

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(validFormData());

    expect(result).toMatchObject({ ok: false, code: "ambiguous-variant" });
    expect(actionMocks.saveStructuredSource).not.toHaveBeenCalled();
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("accepts DC plus Wide X only with a fresh commercial resolution and persists its event", async () => {
    const runtime = actionMocks.getRuntime();
    runtime.repository.getReviewProduct.mockResolvedValue({
      ...(await runtime.repository.getReviewProduct()),
      title:
        "Kit de cadre GEPRC Mark5 O4 Air Unit Pro DC Wide X Arm 5 pouces",
    });
    const resolution = {
      providerProductId: "provider-frame-1",
      selectedConfiguration: "wide-x",
      detectedConfigurations: ["dc", "wide-x"],
      sourceSnapshotId: "snapshot-frame-1",
      analyzerVersion: "frame-commercial-config-v1",
      revision: 1,
      createdBy: "review-manual-frame-configuration",
      createdAt: new Date("2026-08-02T00:00:00Z"),
      updatedAt: new Date("2026-08-02T00:00:00Z"),
      currentEvent: {
        id: "frame-configuration-event-1",
        providerProductId: "provider-frame-1",
        selectedConfiguration: "wide-x",
        detectedConfigurations: ["dc", "wide-x"],
        sourceSnapshotId: "snapshot-frame-1",
        analyzerVersion: "frame-commercial-config-v1",
        revision: 1,
        createdBy: "review-manual-frame-configuration",
        createdAt: new Date("2026-08-02T00:00:00Z"),
      },
    };
    runtime.frameCommercialConfigurationResolutionRepository.getCurrentResolution
      .mockResolvedValue(resolution);
    actionMocks.saveStructuredSource.mockResolvedValue({
      extractionId: "extraction-frame-2",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });

    const result =
      await saveProviderProductFrameStructuredSpecSourceAction(validFormData());

    expect(result).toMatchObject({ ok: true, changed: true });
    expect(actionMocks.saveStructuredSource).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          frameConfigurationResolutionEventId:
            "frame-configuration-event-1",
        }),
      }),
    );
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

  it.each([
    ["invalid-input", "invalid-input"],
    ["stale-source", "stale-source"],
  ] as const)(
    "preserves the typed repository classification %s",
    async (repositoryCode, actionCode) => {
      const { ProviderProductStructuredSpecSourceError } = await import(
        "../provider-product-structured-spec-source"
      );
      actionMocks.saveStructuredSource.mockRejectedValue(
        new ProviderProductStructuredSpecSourceError(
          repositoryCode,
          repositoryCode === "stale-source"
            ? "La source a changé."
            : "Les données techniques sont invalides.",
        ),
      );

      const result =
        await saveProviderProductFrameStructuredSpecSourceAction(
          validFormData(),
        );

      expect(result).toMatchObject({ ok: false, code: actionCode });
      expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
    },
  );
});
