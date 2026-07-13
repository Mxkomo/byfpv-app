import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  GpsModuleSpecificationsSchema,
  parseGpsModuleSpecifications,
  safeParseGpsModuleSpecifications,
  type GpsModuleSpecifications,
} from "./gps-module-specifications";

const demoGpsModuleSpecifications = [
  {
    module_type: "GPS",
    fc_connection: "UART",
    uart_count_required: 1,
    supported_constellations: "GPS+GLONASS",
    update_rate_hz: 5,
    position_accuracy_meters: 2.5,
    cold_start_time_seconds: 30,
    hot_start_time_seconds: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    compass_supported: false,
    antenna_type: "Ceramic patch",
    gps_weight_grams: 4,
  },
  {
    module_type: "GPS",
    fc_connection: "UART",
    uart_count_required: 1,
    supported_constellations: "GPS+GLONASS+Galileo",
    update_rate_hz: 10,
    position_accuracy_meters: 2,
    cold_start_time_seconds: 28,
    hot_start_time_seconds: 1,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    compass_supported: false,
    antenna_type: "Ceramic patch",
    gps_weight_grams: 6,
  },
  {
    module_type: "GPS with compass",
    fc_connection: "UART",
    uart_count_required: 1,
    supported_constellations: "GPS+GLONASS+Galileo",
    update_rate_hz: 10,
    position_accuracy_meters: 2,
    cold_start_time_seconds: 27,
    hot_start_time_seconds: 1,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    compass_supported: true,
    antenna_type: "Ceramic patch",
    gps_weight_grams: 8,
  },
  {
    module_type: "GPS",
    fc_connection: "UART",
    uart_count_required: 1,
    supported_constellations: "GPS+GLONASS+Galileo+BeiDou",
    update_rate_hz: 10,
    position_accuracy_meters: 1.5,
    cold_start_time_seconds: 25,
    hot_start_time_seconds: 1,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    compass_supported: false,
    antenna_type: "Amplified ceramic patch",
    gps_weight_grams: 9.5,
  },
  {
    module_type: "GPS rescue module",
    fc_connection: "UART",
    uart_count_required: 2,
    supported_constellations: "GPS+GLONASS+Galileo+BeiDou",
    update_rate_hz: 20,
    position_accuracy_meters: 1,
    cold_start_time_seconds: 20,
    hot_start_time_seconds: 1,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    compass_supported: true,
    antenna_type: "Amplified ceramic patch",
    gps_weight_grams: 11,
  },
  {
    module_type: "GPS",
    fc_connection: "UART",
    uart_count_required: 1,
    supported_constellations: "GPS+BeiDou",
    update_rate_hz: 5,
    position_accuracy_meters: 3,
    cold_start_time_seconds: 35,
    hot_start_time_seconds: 3,
    min_input_voltage_volts: 3.3,
    max_input_voltage_volts: 5.5,
    compass_supported: false,
    antenna_type: "Flexible patch",
    gps_weight_grams: 2.8,
  },
] satisfies GpsModuleSpecifications[];

const validGpsModuleSpecifications = demoGpsModuleSpecifications[0];

describe("GpsModuleSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      GpsModuleSpecificationsSchema.safeParse(
        validGpsModuleSpecifications,
      ).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutModuleType = {
      fc_connection: validGpsModuleSpecifications.fc_connection,
      uart_count_required: validGpsModuleSpecifications.uart_count_required,
      supported_constellations:
        validGpsModuleSpecifications.supported_constellations,
      update_rate_hz: validGpsModuleSpecifications.update_rate_hz,
      position_accuracy_meters:
        validGpsModuleSpecifications.position_accuracy_meters,
      cold_start_time_seconds:
        validGpsModuleSpecifications.cold_start_time_seconds,
      hot_start_time_seconds:
        validGpsModuleSpecifications.hot_start_time_seconds,
      min_input_voltage_volts:
        validGpsModuleSpecifications.min_input_voltage_volts,
      max_input_voltage_volts:
        validGpsModuleSpecifications.max_input_voltage_volts,
      compass_supported: validGpsModuleSpecifications.compass_supported,
      antenna_type: validGpsModuleSpecifications.antenna_type,
      gps_weight_grams: validGpsModuleSpecifications.gps_weight_grams,
    };

    expect(safeParseGpsModuleSpecifications(withoutModuleType).success).toBe(
      false,
    );
  });

  it("refuse module_type vide après trim", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      module_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse fc_connection vide", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      fc_connection: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count_required égal à zéro", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      uart_count_required: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count_required non entier", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      uart_count_required: 1.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse supported_constellations vide", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      supported_constellations: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse update_rate_hz égal à zéro", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      update_rate_hz: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse position_accuracy_meters égal à zéro", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      position_accuracy_meters: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse cold_start_time_seconds égal à zéro", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      cold_start_time_seconds: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse hot_start_time_seconds égal à zéro", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      hot_start_time_seconds: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_input_voltage_volts égal à zéro", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      min_input_voltage_volts: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une tension maximale inférieure à la tension minimale", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      min_input_voltage_volts: 5.5,
      max_input_voltage_volts: 4.5,
    });

    expect(result.success).toBe(false);
  });

  it("associe l'erreur de plage au chemin max_input_voltage_volts", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      min_input_voltage_volts: 5.5,
      max_input_voltage_volts: 4.5,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual([
        "max_input_voltage_volts",
      ]);
    }
  });

  it("accepte une tension maximale égale à la tension minimale", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      min_input_voltage_volts: 5.5,
      max_input_voltage_volts: 5.5,
    });

    expect(result.success).toBe(true);
  });

  it("refuse compass_supported non booléen", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      compass_supported: "false",
    });

    expect(result.success).toBe(false);
  });

  it("refuse antenna_type vide", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      antenna_type: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse gps_weight_grams égal à zéro", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      gps_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      calculated_compatibility: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseGpsModuleSpecifications retourne les données typées", () => {
    const parsed = parseGpsModuleSpecifications(
      validGpsModuleSpecifications,
    );

    expect(parsed.module_type).toBe("GPS");
    expect(parsed.fc_connection).toBe("UART");
  });

  it("parseGpsModuleSpecifications lève une ZodError", () => {
    expect(() =>
      parseGpsModuleSpecifications({
        ...validGpsModuleSpecifications,
        antenna_type: "",
      }),
    ).toThrow(ZodError);
  });

  it("retourne les chaînes après trim", () => {
    const parsed = parseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      module_type: " GPS ",
      fc_connection: " UART ",
      supported_constellations: " GPS+GLONASS ",
      antenna_type: " Ceramic patch ",
    });

    expect(parsed.module_type).toBe("GPS");
    expect(parsed.fc_connection).toBe("UART");
    expect(parsed.supported_constellations).toBe("GPS+GLONASS");
    expect(parsed.antenna_type).toBe("Ceramic patch");
  });

  it("safeParseGpsModuleSpecifications retourne un échec structuré", () => {
    const result = safeParseGpsModuleSpecifications({
      ...validGpsModuleSpecifications,
      update_rate_hz: 0,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error).toBeInstanceOf(ZodError);
    }
  });

  it("valide les six fixtures alignées avec le seed SQL et treize propriétés", () => {
    for (const specifications of demoGpsModuleSpecifications) {
      expect(Object.keys(specifications)).toHaveLength(13);
      expect(
        GpsModuleSpecificationsSchema.safeParse(specifications).success,
      ).toBe(true);
    }
  });
});
