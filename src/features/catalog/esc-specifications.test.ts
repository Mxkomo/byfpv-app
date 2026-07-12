import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  EscSpecificationsSchema,
  parseEscSpecifications,
  safeParseEscSpecifications,
  type EscSpecifications,
} from "./esc-specifications";

const demoEscSpecifications = [
  {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 20,
    burst_current_amps: 25,
    min_battery_cells: 2,
    max_battery_cells: 4,
    mount_pattern_mm: "16x16",
    firmware: "AM32",
    power_connector_type: "XT30",
    esc_weight_grams: 8,
  },
  {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 35,
    burst_current_amps: 45,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 12,
  },
  {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 14,
  },
  {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 50,
    burst_current_amps: 60,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 17,
  },
  {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 60,
    burst_current_amps: 70,
    min_battery_cells: 4,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 20,
  },
  {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 65,
    burst_current_amps: 80,
    min_battery_cells: 4,
    max_battery_cells: 8,
    mount_pattern_mm: "30.5x30.5",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 22,
  },
] satisfies EscSpecifications[];

const validEscSpecifications = demoEscSpecifications[0];

describe("EscSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(EscSpecificationsSchema.safeParse(validEscSpecifications).success).toBe(
      true,
    );
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutFirmware = {
      esc_type: validEscSpecifications.esc_type,
      motor_output_count: validEscSpecifications.motor_output_count,
      continuous_current_amps:
        validEscSpecifications.continuous_current_amps,
      burst_current_amps: validEscSpecifications.burst_current_amps,
      min_battery_cells: validEscSpecifications.min_battery_cells,
      max_battery_cells: validEscSpecifications.max_battery_cells,
      mount_pattern_mm: validEscSpecifications.mount_pattern_mm,
      power_connector_type: validEscSpecifications.power_connector_type,
      esc_weight_grams: validEscSpecifications.esc_weight_grams,
    };

    expect(safeParseEscSpecifications(withoutFirmware).success).toBe(false);
  });

  it("refuse esc_type vide après trim", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      esc_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse motor_output_count égal à zéro", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      motor_output_count: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse motor_output_count décimal", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      motor_output_count: 4.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse continuous_current_amps égal à zéro", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      continuous_current_amps: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse burst_current_amps négatif", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      burst_current_amps: -25,
    });

    expect(result.success).toBe(false);
  });

  it("refuse burst_current_amps inférieur à continuous_current_amps", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      continuous_current_amps: 30,
      burst_current_amps: 25,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["burst_current_amps"]);
    }
  });

  it("accepte burst_current_amps égal à continuous_current_amps", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      continuous_current_amps: 25,
      burst_current_amps: 25,
    });

    expect(result.success).toBe(true);
  });

  it("refuse min_battery_cells égal à zéro", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      min_battery_cells: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_battery_cells décimal", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      min_battery_cells: 2.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse max_battery_cells inférieur au minimum", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      min_battery_cells: 5,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["max_battery_cells"]);
    }
  });

  it("accepte max_battery_cells égal au minimum", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      min_battery_cells: 4,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(true);
  });

  it("refuse mount_pattern_mm vide", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      mount_pattern_mm: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse firmware vide", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      firmware: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse power_connector_type vide", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      power_connector_type: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse esc_weight_grams égal à zéro", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      esc_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseEscSpecifications({
      ...validEscSpecifications,
      calculated_compatibility: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseEscSpecifications retourne les données typées", () => {
    const parsed = parseEscSpecifications(validEscSpecifications);

    expect(parsed.esc_type).toBe("4-in-1");
    expect(parsed.motor_output_count).toBe(4);
  });

  it("parseEscSpecifications lève une ZodError", () => {
    expect(() =>
      parseEscSpecifications({
        ...validEscSpecifications,
        firmware: "",
      }),
    ).toThrow(ZodError);
  });

  it("valide les six fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoEscSpecifications) {
      expect(EscSpecificationsSchema.safeParse(specifications).success).toBe(
        true,
      );
    }
  });
});
