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

import { saveProviderProductPropellerStructuredSpecSourceAction } from "./provider-product-propeller-structured-spec-source-action";

function validFormData() {
  const formData = new FormData();
  formData.set("providerProductId", "provider-propeller-1");
  formData.set("diameter_inches", "5");
  formData.set("pitch_inches", "3.1");
  formData.set("blade_count", "3");
  formData.set("shaft_hole_mm", "5");
  formData.set("hub_thickness_mm", "6.2");
  formData.set("material", "polycarbonate");
  formData.set("mount_type", "M5");
  formData.set("propeller_weight_grams", "4.3");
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

describe("propeller structured spec source action", () => {
  it("validates and saves a propeller source", async () => {
    actionMocks.saveStructuredSource.mockResolvedValue({
      extractionId: "extraction-propeller-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });

    const result =
      await saveProviderProductPropellerStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: true,
      extractionId: "extraction-propeller-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    expect(actionMocks.saveStructuredSource).toHaveBeenCalledWith({
      repository: { kind: "repository" },
      input: {
        providerProductId: "provider-propeller-1",
        category: "propeller",
        draft: {
          diameter_inches: 5,
          pitch_inches: 3.1,
          blade_count: 3,
          shaft_hole_mm: 5,
          hub_thickness_mm: 6.2,
          material: "polycarbonate",
          mount_type: "M5",
          propeller_weight_grams: 4.3,
        },
      },
    });
    expect(actionMocks.revalidatePath.mock.calls).toEqual([
      ["/review/provider-propeller-1"],
      ["/review/provider-propeller-1/publication"],
    ]);
  });

  it("rejects a non-integer blade count before repository access", async () => {
    const formData = validFormData();
    formData.set("blade_count", "2.5");

    const result =
      await saveProviderProductPropellerStructuredSpecSourceAction(formData);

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
      await saveProviderProductPropellerStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: false,
      code: "save-failed",
      message:
        "Sauvegarde de la source structurée de l’hélice impossible pour le moment.",
      issues: [],
    });
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });
});
