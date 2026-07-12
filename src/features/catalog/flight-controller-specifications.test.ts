import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  FlightControllerSpecificationsSchema,
  parseFlightControllerSpecifications,
  safeParseFlightControllerSpecifications,
  type FlightControllerSpecifications,
} from "./flight-controller-specifications";

const demoFlightControllerSpecifications = [
  {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "MPU6000",
    uart_count: 3,
    motor_output_count: 4,
    min_battery_cells: 2,
    max_battery_cells: 4,
    mount_pattern_mm: "16x16",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 8,
    has_barometer: false,
    fc_weight_grams: 4.5,
  },
  {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 6.5,
  },
  {
    controller_type: "Standalone FC",
    mcu: "F722",
    gyro: "BMI270",
    uart_count: 6,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 32,
    has_barometer: true,
    fc_weight_grams: 8,
  },
  {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "MPU6000",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: true,
    fc_weight_grams: 10,
  },
  {
    controller_type: "Standalone FC",
    mcu: "F722",
    gyro: "ICM42688P",
    uart_count: 7,
    motor_output_count: 8,
    min_battery_cells: 4,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 32,
    has_barometer: true,
    fc_weight_grams: 11.5,
  },
  {
    controller_type: "Standalone FC",
    mcu: "H743",
    gyro: "ICM42688P",
    uart_count: 8,
    motor_output_count: 8,
    min_battery_cells: 4,
    max_battery_cells: 8,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 128,
    has_barometer: true,
    fc_weight_grams: 14,
  },
] satisfies FlightControllerSpecifications[];

const validFlightControllerSpecifications =
  demoFlightControllerSpecifications[0];

describe("FlightControllerSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      FlightControllerSpecificationsSchema.safeParse(
        validFlightControllerSpecifications,
      ).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutMcu = {
      controller_type: validFlightControllerSpecifications.controller_type,
      gyro: validFlightControllerSpecifications.gyro,
      uart_count: validFlightControllerSpecifications.uart_count,
      motor_output_count:
        validFlightControllerSpecifications.motor_output_count,
      min_battery_cells: validFlightControllerSpecifications.min_battery_cells,
      max_battery_cells: validFlightControllerSpecifications.max_battery_cells,
      mount_pattern_mm: validFlightControllerSpecifications.mount_pattern_mm,
      firmware: validFlightControllerSpecifications.firmware,
      has_osd: validFlightControllerSpecifications.has_osd,
      blackbox_storage_mb:
        validFlightControllerSpecifications.blackbox_storage_mb,
      has_barometer: validFlightControllerSpecifications.has_barometer,
      fc_weight_grams: validFlightControllerSpecifications.fc_weight_grams,
    };

    expect(safeParseFlightControllerSpecifications(withoutMcu).success).toBe(
      false,
    );
  });

  it("refuse controller_type vide après trim", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      controller_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse mcu vide", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      mcu: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse gyro vide", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      gyro: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count égal à zéro", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      uart_count: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count décimal", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      uart_count: 3.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse motor_output_count égal à zéro", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      motor_output_count: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse motor_output_count décimal", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      motor_output_count: 4.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_battery_cells égal à zéro", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      min_battery_cells: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_battery_cells décimal", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      min_battery_cells: 2.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse max_battery_cells inférieur au minimum", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      min_battery_cells: 5,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["max_battery_cells"]);
    }
  });

  it("accepte max_battery_cells égal au minimum", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      min_battery_cells: 4,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(true);
  });

  it("refuse mount_pattern_mm vide", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      mount_pattern_mm: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse firmware vide", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      firmware: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse has_osd non booléen", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      has_osd: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse blackbox_storage_mb égal à zéro", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      blackbox_storage_mb: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse blackbox_storage_mb décimal", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      blackbox_storage_mb: 8.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse has_barometer non booléen", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      has_barometer: "false",
    });

    expect(result.success).toBe(false);
  });

  it("refuse fc_weight_grams égal à zéro", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      fc_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseFlightControllerSpecifications({
      ...validFlightControllerSpecifications,
      calculated_compatibility: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseFlightControllerSpecifications retourne les données typées", () => {
    const parsed = parseFlightControllerSpecifications(
      validFlightControllerSpecifications,
    );

    expect(parsed.controller_type).toBe("Standalone FC");
    expect(parsed.mcu).toBe("F405");
  });

  it("parseFlightControllerSpecifications lève une ZodError", () => {
    expect(() =>
      parseFlightControllerSpecifications({
        ...validFlightControllerSpecifications,
        firmware: "",
      }),
    ).toThrow(ZodError);
  });

  it("valide les six fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoFlightControllerSpecifications) {
      expect(
        FlightControllerSpecificationsSchema.safeParse(specifications).success,
      ).toBe(true);
    }
  });
});
