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

import { saveProviderProductBatteryStructuredSpecSourceAction } from "./provider-product-battery-structured-spec-source-action";

function validFormData() {
  const formData = new FormData();
  formData.set("providerProductId", "provider-battery-1");
  formData.set("chemistry", "LiPo");
  formData.set("cell_count", "6");
  formData.set("capacity_mah", "1300");
  formData.set("continuous_discharge_c", "100");
  formData.set("burst_discharge_c", "130");
  formData.set("connector_type", "XT60");
  formData.set("battery_weight_grams", "215.5");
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

describe("battery structured spec source action", () => {
  it("validates and saves a battery source", async () => {
    actionMocks.saveStructuredSource.mockResolvedValue({
      extractionId: "extraction-battery-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });

    const result =
      await saveProviderProductBatteryStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: true,
      extractionId: "extraction-battery-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    expect(actionMocks.saveStructuredSource).toHaveBeenCalledWith({
      repository: { kind: "repository" },
      input: {
        providerProductId: "provider-battery-1",
        category: "battery",
        draft: {
          chemistry: "LiPo",
          cell_count: 6,
          capacity_mah: 1300,
          continuous_discharge_c: 100,
          burst_discharge_c: 130,
          connector_type: "XT60",
          battery_weight_grams: 215.5,
        },
      },
    });
    expect(actionMocks.revalidatePath.mock.calls).toEqual([
      ["/review/provider-battery-1"],
      ["/review/provider-battery-1/publication"],
    ]);
  });

  it("rejects an invalid burst discharge rate before repository access", async () => {
    const formData = validFormData();
    formData.set("burst_discharge_c", "90");

    const result =
      await saveProviderProductBatteryStructuredSpecSourceAction(formData);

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
      await saveProviderProductBatteryStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: false,
      code: "save-failed",
      message:
        "Sauvegarde de la source structurée de la batterie impossible pour le moment.",
      issues: [],
    });
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });
});
