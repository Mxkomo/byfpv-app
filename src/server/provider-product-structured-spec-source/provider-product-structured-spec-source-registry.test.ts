import { describe, expect, it } from "vitest";
import {
  getProviderProductStructuredSpecSourceDefinition,
  isProviderProductStructuredSpecSourceCategory,
  PROVIDER_PRODUCT_STRUCTURED_SPEC_SOURCE_REGISTRY,
} from "./provider-product-structured-spec-source-registry";

const expectedCategories = [
  "fc-esc-stack",
  "flight-controller",
  "esc",
  "motor",
  "frame",
  "battery",
  "propeller",
  "fpv-camera",
  "video-transmitter",
  "video-antenna",
  "radio-receiver",
  "gps-module",
  "buzzer",
  "digital-vtx-system",
] as const;

describe("provider product structured spec source registry", () => {
  it("registers every supported category with a stable source version", () => {
    expect(Object.keys(PROVIDER_PRODUCT_STRUCTURED_SPEC_SOURCE_REGISTRY)).toEqual(
      expectedCategories,
    );

    for (const category of expectedCategories) {
      const definition =
        getProviderProductStructuredSpecSourceDefinition(category);
      expect(definition.category).toBe(category);
      expect(definition.sourceVersion).toBe(`${category}-draft-v1`);
    }
  });

  it("recognizes only registered categories", () => {
    expect(isProviderProductStructuredSpecSourceCategory("motor")).toBe(true);
    expect(isProviderProductStructuredSpecSourceCategory("camera")).toBe(false);
  });

  it("keeps validation specific to each category", () => {
    const motor = getProviderProductStructuredSpecSourceDefinition("motor");

    expect(
      motor.schema.safeParse({
        stator_width_mm: 22,
        stator_height_mm: 7,
        kv: 1950,
        mount_pattern_mm: "16x16",
        propeller_mount_type: "M5",
        shaft_diameter_mm: 5,
        motor_weight_grams: 31,
        min_battery_cells: 4,
        max_battery_cells: 6,
      }).success,
    ).toBe(true);

    expect(motor.schema.safeParse({ kv: 1950 }).success).toBe(true);
    expect(motor.schema.safeParse({}).success).toBe(false);
    expect(
      motor.schema.safeParse({ kv: 1950, invented_field: "forbidden" }).success,
    ).toBe(false);
  });
});
