import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  MotorSpecificationsSchema,
  parseMotorSpecifications,
  safeParseMotorSpecifications,
  type MotorSpecifications,
} from "./motor-specifications";

const demoMotorSpecifications = [
  {
    stator_width_mm: 14,
    stator_height_mm: 4,
    kv: 3800,
    mount_pattern_mm: "9x9",
    propeller_mount_type: "t-mount",
    shaft_diameter_mm: 1.5,
    motor_weight_grams: 9.2,
    min_battery_cells: 3,
    max_battery_cells: 4,
  },
  {
    stator_width_mm: 15,
    stator_height_mm: 5,
    kv: 3200,
    mount_pattern_mm: "12x12",
    propeller_mount_type: "t-mount",
    shaft_diameter_mm: 1.5,
    motor_weight_grams: 13.8,
    min_battery_cells: 3,
    max_battery_cells: 4,
  },
  {
    stator_width_mm: 18,
    stator_height_mm: 4,
    kv: 2450,
    mount_pattern_mm: "12x12",
    propeller_mount_type: "t-mount",
    shaft_diameter_mm: 1.5,
    motor_weight_grams: 16.5,
    min_battery_cells: 4,
    max_battery_cells: 6,
  },
  {
    stator_width_mm: 22,
    stator_height_mm: 5,
    kv: 2450,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 28.5,
    min_battery_cells: 4,
    max_battery_cells: 6,
  },
  {
    stator_width_mm: 22,
    stator_height_mm: 7,
    kv: 1950,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 33,
    min_battery_cells: 4,
    max_battery_cells: 6,
  },
  {
    stator_width_mm: 25,
    stator_height_mm: 7,
    kv: 1500,
    mount_pattern_mm: "19x19",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 42,
    min_battery_cells: 5,
    max_battery_cells: 6,
  },
] satisfies MotorSpecifications[];

const validMotorSpecifications = demoMotorSpecifications[0];

describe("MotorSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      MotorSpecificationsSchema.safeParse(validMotorSpecifications).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutKv = {
      stator_width_mm: validMotorSpecifications.stator_width_mm,
      stator_height_mm: validMotorSpecifications.stator_height_mm,
      mount_pattern_mm: validMotorSpecifications.mount_pattern_mm,
      propeller_mount_type: validMotorSpecifications.propeller_mount_type,
      shaft_diameter_mm: validMotorSpecifications.shaft_diameter_mm,
      motor_weight_grams: validMotorSpecifications.motor_weight_grams,
      min_battery_cells: validMotorSpecifications.min_battery_cells,
      max_battery_cells: validMotorSpecifications.max_battery_cells,
    };

    expect(safeParseMotorSpecifications(withoutKv).success).toBe(false);
  });

  it("refuse stator_width_mm égal à zéro", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      stator_width_mm: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse stator_height_mm négatif", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      stator_height_mm: -4,
    });

    expect(result.success).toBe(false);
  });

  it("refuse kv décimal", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      kv: 3800.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse kv négatif", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      kv: -3800,
    });

    expect(result.success).toBe(false);
  });

  it("refuse mount_pattern_mm vide après trim", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      mount_pattern_mm: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse propeller_mount_type vide", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      propeller_mount_type: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse shaft_diameter_mm égal à zéro", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      shaft_diameter_mm: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse motor_weight_grams négatif", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      motor_weight_grams: -9.2,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_battery_cells décimal", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      min_battery_cells: 3.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse max_battery_cells inférieur à min_battery_cells", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      min_battery_cells: 5,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(false);
  });

  it("accepte max_battery_cells égal à min_battery_cells", () => {
  const result = safeParseMotorSpecifications({
    ...validMotorSpecifications,
    min_battery_cells: 4,
    max_battery_cells: 4,
  });

    expect(result.success).toBe(true);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseMotorSpecifications({
      ...validMotorSpecifications,
      unexpected_field: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseMotorSpecifications retourne les données typées", () => {
    const parsed = parseMotorSpecifications(validMotorSpecifications);

    expect(parsed.kv).toBe(3800);
    expect(parsed.mount_pattern_mm).toBe("9x9");
  });

  it("parseMotorSpecifications lève une ZodError sur un objet invalide", () => {
    expect(() =>
      parseMotorSpecifications({
        ...validMotorSpecifications,
        max_battery_cells: 0,
      }),
    ).toThrow(ZodError);
  });

  it("valide les six fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoMotorSpecifications) {
      expect(MotorSpecificationsSchema.safeParse(specifications).success).toBe(
        true,
      );
    }
  });
});
