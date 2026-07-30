import { describe, expect, it } from "vitest";
import { structuredSourceToExtractionSpecs } from "./provider-product-structured-spec-source-adapters";

describe("structured source extraction adapters", () => {
  it("maps all propeller fields to confirmed extraction values", () => {
    const result = structuredSourceToExtractionSpecs("propeller", {
      diameter_inches: 5.1,
      pitch_inches: 4.66,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6.2,
      material: "polycarbonate",
      mount_type: "M5",
      propeller_weight_grams: 4.3,
    });

    expect(result).toMatchObject({
      diameterIn: { value: 5.1, confidence: "high" },
      pitchIn: { value: 4.66, confidence: "high" },
      bladeCount: { value: 3, confidence: "high" },
      shaftHoleMm: { value: 5, confidence: "high" },
      hubThicknessMm: { value: 6.2, confidence: "high" },
      material: { value: "polycarbonate", confidence: "high" },
      mountType: { value: "M5", confidence: "high" },
      propellerWeightGrams: { value: 4.3, confidence: "high" },
    });
  });

  it.each([
    ["battery", { chemistry: "lipo", cell_count: 6, capacity_mah: 1300, continuous_discharge_c: 100, burst_discharge_c: 150, connector_type: "XT60", battery_weight_grams: 220 }],
    ["frame", { wheelbase_mm: 225, max_prop_size_inches: 5, motor_mount_patterns_mm: ["16x16"], stack_mount_patterns_mm: ["30.5x30.5"], camera_widths_mm: [19], frame_weight_grams: 120, frame_format: "freestyle" }],
    ["motor", { stator_width_mm: 22, stator_height_mm: 7, kv: 1950, mount_pattern_mm: "16x16", propeller_mount_type: "M5", shaft_diameter_mm: 5, motor_weight_grams: 31, min_battery_cells: 4, max_battery_cells: 6 }],
    ["esc", { esc_type: "4-in-1", motor_output_count: 4, continuous_current_amps: 50, burst_current_amps: 60, min_battery_cells: 3, max_battery_cells: 6, mount_pattern_mm: "30.5x30.5", firmware: "AM32", power_connector_type: "XT60", esc_weight_grams: 15 }],
    ["flight-controller", { controller_type: "F7", mcu: "STM32F722", gyro: "ICM42688P", uart_count: 6, motor_output_count: 8, min_battery_cells: 3, max_battery_cells: 6, mount_pattern_mm: "30.5x30.5", firmware: "Betaflight", has_osd: true, blackbox_storage_mb: 16, has_barometer: true, fc_weight_grams: 8 }],
  ] as const)("maps %s without returning the source object verbatim", (category, draft) => {
    const result = structuredSourceToExtractionSpecs(category, draft as never);
    expect(result).not.toBe(draft);
    expect(Object.keys(result).length).toBeGreaterThan(0);
  });
});
