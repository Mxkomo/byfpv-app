import { describe, expect, it } from "vitest";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type { ProviderProductReviewProduct } from "./provider-product-review-types";
import {
  PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_SOURCE_VERSION,
  resolveProviderProductFcEscStackPublicationDraft,
} from "./provider-product-fc-esc-stack-publication-draft";

const extractedAt = new Date("2026-07-23T18:00:00.000Z");

const flightControllerSpecifications: FlightControllerSpecifications = {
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
  has_barometer: true,
  fc_weight_grams: 8,
};

const escSpecifications: EscSpecifications = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 50,
  burst_current_amps: 60,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "AM32",
  power_connector_type: "XT60",
  esc_weight_grams: 15,
};

function product(
  specs: unknown,
  category = "fc-esc-stack",
): Pick<ProviderProductReviewProduct, "id" | "specExtraction"> {
  return {
    id: "provider-product-1",
    specExtraction: {
      id: "extraction-1",
      category,
      extractorVersion: "spec-rules-v3",
      specs,
      extractedAt,
    },
  };
}

function validSpecs() {
  return {
    draftSourceVersion: PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_SOURCE_VERSION,
    bundleType: "fc-esc-stack",
    integrationMode: "two-board-stack",
    brand: "SpeedyBee",
    model: "F7 V3 Stack",
    slug: "speedybee-f7-v3-stack",
    description: "Stack complète FC et ESC",
    imageUrl: "https://example.invalid/stack.jpg",
    mountPatternMm: "30.5x30.5",
    fcEscConnection: "board-to-board",
    stackHeightMm: 14,
    totalWeightGrams: 23,
    items: {
      flightController: flightControllerSpecifications,
      esc: escSpecifications,
    },
  };
}

describe("provider product FC ESC stack canonical draft source", () => {
  it("resolves a complete canonical stack extraction", () => {
    const result = resolveProviderProductFcEscStackPublicationDraft(
      product(validSpecs()),
    );

    expect(result).toMatchObject({
      kind: "available",
      extractionId: "extraction-1",
      extractorVersion: "spec-rules-v3",
      draftSourceVersion: PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_SOURCE_VERSION,
      draft: {
        providerProductId: "provider-product-1",
        bundleType: "fc-esc-stack",
        slug: "speedybee-f7-v3-stack",
        items: [
          { role: "flight-controller" },
          { role: "esc" },
        ],
      },
    });
  });

  it("rejects a forged provider product id inside strict extraction specs", () => {
    const result = resolveProviderProductFcEscStackPublicationDraft(
      product({ ...validSpecs(), providerProductId: "forged-product" }),
    );

    expect(result).toMatchObject({
      kind: "unavailable",
      reason: "invalid-stack-spec-extraction",
      issues: [{ field: "specs", code: "unrecognized_keys" }],
    });
    expect(JSON.stringify(result)).not.toContain("forged-product");
  });

  it("does not infer a stack without a spec extraction", () => {
    expect(
      resolveProviderProductFcEscStackPublicationDraft({
        id: "provider-product-1",
        specExtraction: null,
      }),
    ).toEqual({
      kind: "unavailable",
      reason: "missing-spec-extraction",
      issues: [],
    });
  });

  it("does not reinterpret a unit component extraction as a stack", () => {
    expect(
      resolveProviderProductFcEscStackPublicationDraft(
        product(validSpecs(), "flight-controller"),
      ),
    ).toEqual({
      kind: "unavailable",
      reason: "non-stack-spec-extraction",
      issues: [],
    });
  });

  it("rejects an unsupported draft source version", () => {
    const result = resolveProviderProductFcEscStackPublicationDraft(
      product({ ...validSpecs(), draftSourceVersion: "legacy-v0" }),
    );

    expect(result).toMatchObject({
      kind: "unavailable",
      reason: "invalid-stack-spec-extraction",
      issues: [{ field: "draftSourceVersion" }],
    });
  });

  it("rejects incomplete member specifications without exposing raw values", () => {
    const specs = validSpecs();
    const result = resolveProviderProductFcEscStackPublicationDraft(
      product({
        ...specs,
        items: {
          ...specs.items,
          esc: { esc_type: "4-in-1" },
        },
      }),
    );

    expect(result).toMatchObject({
      kind: "unavailable",
      reason: "invalid-stack-spec-extraction",
    });
    expect(JSON.stringify(result)).not.toContain("SpeedyBee");
    expect(JSON.stringify(result)).not.toContain("4-in-1");
  });

  it("normalizes text fields but never derives them from the product title", () => {
    const result = resolveProviderProductFcEscStackPublicationDraft(
      product({
        ...validSpecs(),
        brand: "  SpeedyBee  ",
        model: "  F7 V3 Stack  ",
        description: "   ",
      }),
    );

    expect(result.kind).toBe("available");
    if (result.kind === "available") {
      expect(result.draft.brand).toBe("SpeedyBee");
      expect(result.draft.model).toBe("F7 V3 Stack");
      expect(result.draft.description).toBeNull();
    }
  });

  it("returns a detached and frozen draft", () => {
    const specs = validSpecs();
    const result = resolveProviderProductFcEscStackPublicationDraft(
      product(specs),
    );

    expect(result.kind).toBe("available");
    if (result.kind === "available") {
      expect(Object.isFrozen(result)).toBe(true);
      expect(Object.isFrozen(result.draft)).toBe(true);
      expect(Object.isFrozen(result.draft.items)).toBe(true);
      expect(Object.isFrozen(result.draft.items[0]?.specifications)).toBe(true);

      specs.brand = "Mutated";
      expect(result.draft.brand).toBe("SpeedyBee");
    }
  });
});
