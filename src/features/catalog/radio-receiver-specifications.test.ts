import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  RadioReceiverSpecificationsSchema,
  parseRadioReceiverSpecifications,
  safeParseRadioReceiverSpecifications,
  type RadioReceiverSpecifications,
} from "./radio-receiver-specifications";

const demoRadioReceiverSpecifications = [
  {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink 2.4",
    frequency_band: "2.4 GHz",
    fc_connection: "UART",
    uart_count_required: 1,
    telemetry_supported: true,
    diversity_type: "Single",
    antenna_count: 1,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    failsafe_supported: true,
    receiver_weight_grams: 1.2,
  },
  {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink 2.4",
    frequency_band: "2.4 GHz",
    fc_connection: "UART",
    uart_count_required: 1,
    telemetry_supported: true,
    diversity_type: "True diversity",
    antenna_count: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    failsafe_supported: true,
    receiver_weight_grams: 2,
  },
  {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink LR",
    frequency_band: "868 MHz",
    fc_connection: "UART",
    uart_count_required: 1,
    telemetry_supported: true,
    diversity_type: "Single",
    antenna_count: 1,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 8.4,
    failsafe_supported: true,
    receiver_weight_grams: 2.6,
  },
  {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink LR",
    frequency_band: "915 MHz",
    fc_connection: "UART",
    uart_count_required: 1,
    telemetry_supported: true,
    diversity_type: "True diversity",
    antenna_count: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 8.4,
    failsafe_supported: true,
    receiver_weight_grams: 3.4,
  },
  {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink Twin",
    frequency_band: "2.4 GHz",
    fc_connection: "UART",
    uart_count_required: 2,
    telemetry_supported: true,
    diversity_type: "Dual receiver",
    antenna_count: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 8.4,
    failsafe_supported: true,
    receiver_weight_grams: 3.8,
  },
  {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink Hybrid",
    frequency_band: "2.4 GHz / 915 MHz",
    fc_connection: "UART",
    uart_count_required: 2,
    telemetry_supported: true,
    diversity_type: "Dual-band diversity",
    antenna_count: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 12,
    failsafe_supported: true,
    receiver_weight_grams: 4.8,
  },
] satisfies RadioReceiverSpecifications[];

const validRadioReceiverSpecifications =
  demoRadioReceiverSpecifications[0];

describe("RadioReceiverSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      RadioReceiverSpecificationsSchema.safeParse(
        validRadioReceiverSpecifications,
      ).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutRadioProtocol = {
      receiver_type: validRadioReceiverSpecifications.receiver_type,
      frequency_band: validRadioReceiverSpecifications.frequency_band,
      fc_connection: validRadioReceiverSpecifications.fc_connection,
      uart_count_required:
        validRadioReceiverSpecifications.uart_count_required,
      telemetry_supported:
        validRadioReceiverSpecifications.telemetry_supported,
      diversity_type: validRadioReceiverSpecifications.diversity_type,
      antenna_count: validRadioReceiverSpecifications.antenna_count,
      min_input_voltage_volts:
        validRadioReceiverSpecifications.min_input_voltage_volts,
      max_input_voltage_volts:
        validRadioReceiverSpecifications.max_input_voltage_volts,
      failsafe_supported:
        validRadioReceiverSpecifications.failsafe_supported,
      receiver_weight_grams:
        validRadioReceiverSpecifications.receiver_weight_grams,
    };

    expect(
      safeParseRadioReceiverSpecifications(withoutRadioProtocol).success,
    ).toBe(false);
  });

  it("refuse receiver_type vide après trim", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      receiver_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse radio_protocol vide", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      radio_protocol: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse frequency_band vide", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      frequency_band: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse fc_connection vide", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      fc_connection: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count_required égal à zéro", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      uart_count_required: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count_required décimal", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      uart_count_required: 1.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse telemetry_supported non booléen", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      telemetry_supported: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse diversity_type vide", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      diversity_type: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse antenna_count égal à zéro", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      antenna_count: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse antenna_count décimal", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      antenna_count: 1.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_input_voltage_volts égal à zéro", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      min_input_voltage_volts: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse max_input_voltage_volts inférieur au minimum", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      min_input_voltage_volts: 5.5,
      max_input_voltage_volts: 4.5,
    });

    expect(result.success).toBe(false);
  });

  it("associe l'erreur de plage à max_input_voltage_volts", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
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

  it("accepte max_input_voltage_volts égal au minimum", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      min_input_voltage_volts: 5,
      max_input_voltage_volts: 5,
    });

    expect(result.success).toBe(true);
  });

  it("refuse failsafe_supported non booléen", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      failsafe_supported: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse receiver_weight_grams égal à zéro", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      receiver_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      calculated_compatibility: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseRadioReceiverSpecifications retourne des données typées", () => {
    const parsed = parseRadioReceiverSpecifications(
      validRadioReceiverSpecifications,
    );

    expect(parsed.receiver_type).toBe("Serial receiver");
    expect(parsed.radio_protocol).toBe("ByLink 2.4");
  });

  it("parseRadioReceiverSpecifications lève une ZodError", () => {
    expect(() =>
      parseRadioReceiverSpecifications({
        ...validRadioReceiverSpecifications,
        fc_connection: "",
      }),
    ).toThrow(ZodError);
  });

  it("safeParseRadioReceiverSpecifications accepte un objet valide", () => {
    expect(
      safeParseRadioReceiverSpecifications(
        validRadioReceiverSpecifications,
      ).success,
    ).toBe(true);
  });

  it("retourne les chaînes après trim", () => {
    const parsed = parseRadioReceiverSpecifications({
      ...validRadioReceiverSpecifications,
      receiver_type: " Serial receiver ",
      radio_protocol: " ByLink 2.4 ",
      frequency_band: " 2.4 GHz ",
      fc_connection: " UART ",
      diversity_type: " Single ",
    });

    expect(parsed.receiver_type).toBe("Serial receiver");
    expect(parsed.radio_protocol).toBe("ByLink 2.4");
    expect(parsed.frequency_band).toBe("2.4 GHz");
    expect(parsed.fc_connection).toBe("UART");
    expect(parsed.diversity_type).toBe("Single");
  });

  it("valide les six fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoRadioReceiverSpecifications) {
      expect(
        RadioReceiverSpecificationsSchema.safeParse(specifications).success,
      ).toBe(true);
    }
  });
});
