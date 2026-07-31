import { beforeEach, describe, expect, it, vi } from "vitest";

const actionMocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  getRuntime: vi.fn(),
  saveManualSource: vi.fn(),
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
}));

vi.mock("../provider-product-variants/provider-product-variant-review-resolution", () => ({
  ProviderProductVariantReviewResolutionError:
    class ProviderProductVariantReviewResolutionError extends Error {
      constructor(
        readonly code: string,
        message: string,
      ) {
        super(message);
      }
    },
  saveProviderProductMotorManualStructuredSpecSource:
    actionMocks.saveManualSource,
}));

import { saveProviderProductMotorStructuredSpecSourceAction } from "./provider-product-motor-structured-spec-source-action";

function validFormData() {
  const formData = new FormData();
  formData.set("providerProductId", "provider-motor-1");
  formData.set("stator_width_mm", "22");
  formData.set("stator_height_mm", "7");
  formData.set("kv", "1750");
  formData.set("mount_pattern_mm", "16x16");
  formData.set("propeller_mount_type", "M5");
  formData.set("shaft_diameter_mm", "5");
  formData.set("motor_weight_grams", "31.2");
  formData.set("min_battery_cells", "4");
  formData.set("max_battery_cells", "6");
  return formData;
}

beforeEach(() => {
  actionMocks.revalidatePath.mockReset();
  actionMocks.getRuntime.mockReset();
  actionMocks.saveManualSource.mockReset();
  actionMocks.getRuntime.mockReturnValue({
    variantReviewResolutionRepository: { kind: "variant-repository" },
  });
});

describe("motor structured spec source action", () => {
  it("validates and saves a motor source", async () => {
    actionMocks.saveManualSource.mockResolvedValue({
      extractionId: "extraction-motor-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });

    const result =
      await saveProviderProductMotorStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: true,
      extractionId: "extraction-motor-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    expect(actionMocks.saveManualSource).toHaveBeenCalledWith({
      repository: { kind: "variant-repository" },
      providerProductId: "provider-motor-1",
      draft: {
          stator_width_mm: 22,
          stator_height_mm: 7,
          kv: 1750,
          mount_pattern_mm: "16x16",
          propeller_mount_type: "M5",
          shaft_diameter_mm: 5,
          motor_weight_grams: 31.2,
          min_battery_cells: 4,
          max_battery_cells: 6,
      },
    });
    expect(actionMocks.revalidatePath.mock.calls).toEqual([
      ["/review/provider-motor-1"],
      ["/review/provider-motor-1/publication"],
    ]);
  });

  it("accepte une source partielle et conserve le snapshot courant", async () => {
    actionMocks.saveManualSource.mockResolvedValue({
      extractionId: "extraction-motor-2",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    const formData = new FormData();
    formData.set("providerProductId", "provider-motor-1");
    formData.set("kv", "1750");

    const result =
      await saveProviderProductMotorStructuredSpecSourceAction(formData);

    expect(result).toMatchObject({ ok: true, changed: true });
    expect(actionMocks.saveManualSource).toHaveBeenCalledWith({
      repository: { kind: "variant-repository" },
      providerProductId: "provider-motor-1",
      draft: { kv: 1750 },
    });
  });

  it("rejects an invalid battery range before repository access", async () => {
    const formData = validFormData();
    formData.set("min_battery_cells", "6");
    formData.set("max_battery_cells", "4");

    const result =
      await saveProviderProductMotorStructuredSpecSourceAction(formData);

    expect(result).toMatchObject({
      ok: false,
      code: "invalid-input",
    });
    expect(actionMocks.saveManualSource).not.toHaveBeenCalled();
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuse les valeurs techniques hors domaine envoyées par le navigateur", async () => {
    const formData = validFormData();
    formData.set("shaft_diameter_mm", "0");
    formData.set("motor_weight_grams", "-1");

    const result =
      await saveProviderProductMotorStructuredSpecSourceAction(formData);

    expect(result).toMatchObject({ ok: false, code: "invalid-input" });
    expect(actionMocks.saveManualSource).not.toHaveBeenCalled();
  });

  it("retourne une erreur explicite quand l’édition contredit la variante résolue", async () => {
    const ErrorType = (
      await import("../provider-product-variants/provider-product-variant-review-resolution")
    ).ProviderProductVariantReviewResolutionError;
    actionMocks.saveManualSource.mockRejectedValue(
      new ErrorType(
        "structured-source-conflict",
        "Les spécifications saisies contredisent la variante fournisseur résolue.",
      ),
    );
    const formData = validFormData();
    formData.set("kv", "2750");

    const result =
      await saveProviderProductMotorStructuredSpecSourceAction(formData);

    expect(result).toEqual({
      ok: false,
      code: "invalid-input",
      message:
        "Les spécifications saisies contredisent la variante fournisseur résolue.",
      issues: [],
    });
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("returns a safe failure when persistence fails", async () => {
    actionMocks.saveManualSource.mockRejectedValue(
      new Error("database unavailable"),
    );

    const result =
      await saveProviderProductMotorStructuredSpecSourceAction(
        validFormData(),
      );

    expect(result).toEqual({
      ok: false,
      code: "save-failed",
      message:
        "Sauvegarde de la source structurée du moteur impossible pour le moment.",
      issues: [],
    });
    expect(actionMocks.revalidatePath).not.toHaveBeenCalled();
  });
});
