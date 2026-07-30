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

import { saveProviderProductFlightControllerStructuredSpecSourceAction } from "./provider-product-flight-controller-structured-spec-source-action";

function validFormData() {
  const formData = new FormData();
  formData.set("providerProductId", "provider-fc-1");
  formData.set("controller_type", "F7");
  formData.set("mcu", "STM32F722");
  formData.set("gyro", "ICM42688P");
  formData.set("uart_count", "6");
  formData.set("motor_output_count", "8");
  formData.set("min_battery_cells", "3");
  formData.set("max_battery_cells", "6");
  formData.set("mount_pattern_mm", "30.5x30.5");
  formData.set("firmware", "Betaflight");
  formData.set("has_osd", "true");
  formData.set("blackbox_storage_mb", "16");
  formData.set("has_barometer", "false");
  formData.set("fc_weight_grams", "8.5");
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

describe("flight controller structured spec source action", () => {
  it("validates and saves a flight controller source", async () => {
    actionMocks.saveStructuredSource.mockResolvedValue({
      extractionId: "extraction-fc-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });

    const result =
      await saveProviderProductFlightControllerStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: true,
      extractionId: "extraction-fc-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    expect(actionMocks.saveStructuredSource).toHaveBeenCalledWith({
      repository: { kind: "repository" },
      input: {
        providerProductId: "provider-fc-1",
        category: "flight-controller",
        draft: {
          controller_type: "F7",
          mcu: "STM32F722",
          gyro: "ICM42688P",
          uart_count: 6,
          motor_output_count: 8,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "Betaflight",
          has_osd: true,
          blackbox_storage_mb: 16,
          has_barometer: false,
          fc_weight_grams: 8.5,
        },
      },
    });
    expect(actionMocks.revalidatePath.mock.calls).toEqual([
      ["/review/provider-fc-1"],
      ["/review/provider-fc-1/publication"],
    ]);
  });

  it("rejects invalid related values before repository access", async () => {
    const formData = validFormData();
    formData.set("min_battery_cells", "6");
    formData.set("max_battery_cells", "4");

    const result =
      await saveProviderProductFlightControllerStructuredSpecSourceAction(
        formData,
      );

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
      await saveProviderProductFlightControllerStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: false,
      code: "save-failed",
      message:
        "Sauvegarde de la source structurée du contrôleur de vol impossible pour le moment.",
      issues: [],
    });
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });
});
