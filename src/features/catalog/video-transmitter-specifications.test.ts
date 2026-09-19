import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  VideoTransmitterSpecificationsSchema,
  parseVideoTransmitterSpecifications,
  safeParseVideoTransmitterSpecifications,
  type VideoTransmitterSpecifications,
} from "./video-transmitter-specifications";

const demoVideoTransmitterSpecifications = [
  {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 2,
    max_battery_cells: 4,
    power_source: "direct-battery",
    max_output_power_mw: 200,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: false,
    vtx_weight_grams: 4.5,
  },
  {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 2,
    max_battery_cells: 6,
    power_source: "direct-battery",
    max_output_power_mw: 600,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: true,
    vtx_weight_grams: 7.5,
  },
  {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 10,
    min_battery_cells: 3,
    max_battery_cells: 6,
    power_source: "direct-battery",
    max_output_power_mw: 1000,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "MMCX",
    pit_mode_supported: true,
    microphone_supported: true,
    vtx_weight_grams: 11,
  },
  {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 10,
    min_battery_cells: 4,
    max_battery_cells: 8,
    power_source: "direct-battery",
    max_output_power_mw: 1600,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "MMCX",
    pit_mode_supported: true,
    microphone_supported: true,
    vtx_weight_grams: 17,
  },
  {
    transmitter_type: "Standalone VTX",
    video_system: "Digital",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 3,
    max_battery_cells: 6,
    power_source: "direct-battery",
    max_output_power_mw: 700,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: false,
    vtx_weight_grams: 14,
  },
  {
    transmitter_type: "Standalone VTX",
    video_system: "Digital",
    frequency_band: "5.8 GHz",
    channel_count: 10,
    min_battery_cells: 4,
    max_battery_cells: 8,
    power_source: "direct-battery",
    max_output_power_mw: 1200,
    fc_connection: "UART",
    uart_count_required: 2,
    antenna_connector: "MMCX",
    pit_mode_supported: true,
    microphone_supported: false,
    vtx_weight_grams: 22,
  },
] satisfies VideoTransmitterSpecifications[];

const validVideoTransmitterSpecifications =
  demoVideoTransmitterSpecifications[0];

describe("VideoTransmitterSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      VideoTransmitterSpecificationsSchema.safeParse(
        validVideoTransmitterSpecifications,
      ).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutVideoSystem = {
      transmitter_type:
        validVideoTransmitterSpecifications.transmitter_type,
      frequency_band: validVideoTransmitterSpecifications.frequency_band,
      channel_count: validVideoTransmitterSpecifications.channel_count,
      min_battery_cells:
        validVideoTransmitterSpecifications.min_battery_cells,
      max_battery_cells:
        validVideoTransmitterSpecifications.max_battery_cells,
      power_source: validVideoTransmitterSpecifications.power_source,
      max_output_power_mw:
        validVideoTransmitterSpecifications.max_output_power_mw,
      fc_connection: validVideoTransmitterSpecifications.fc_connection,
      uart_count_required:
        validVideoTransmitterSpecifications.uart_count_required,
      antenna_connector:
        validVideoTransmitterSpecifications.antenna_connector,
      pit_mode_supported:
        validVideoTransmitterSpecifications.pit_mode_supported,
      microphone_supported:
        validVideoTransmitterSpecifications.microphone_supported,
      vtx_weight_grams:
        validVideoTransmitterSpecifications.vtx_weight_grams,
    };

    expect(
      safeParseVideoTransmitterSpecifications(withoutVideoSystem).success,
    ).toBe(false);
  });

  it("refuse transmitter_type vide après trim", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      transmitter_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse video_system vide", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      video_system: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse frequency_band vide", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      frequency_band: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse channel_count égal à zéro", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      channel_count: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse channel_count décimal", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      channel_count: 8.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_battery_cells égal à zéro", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      min_battery_cells: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse max_battery_cells inférieur au minimum", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      min_battery_cells: 4,
      max_battery_cells: 3,
    });

    expect(result.success).toBe(false);
  });

  it("associe l'erreur de plage à max_battery_cells", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      min_battery_cells: 4,
      max_battery_cells: 3,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["max_battery_cells"]);
    }
  });

  it("accepte power_source à null", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      power_source: null,
    });

    expect(result.success).toBe(true);
  });

  it("accepte power_source regulated-fixed", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      power_source: "regulated-fixed",
    });

    expect(result.success).toBe(true);
  });

  it("refuse une valeur power_source hors énumération", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      power_source: "solar",
    });

    expect(result.success).toBe(false);
  });

  it("accepte max_battery_cells égal au minimum", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      min_battery_cells: 4,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(true);
  });

  it("refuse max_output_power_mw égal à zéro", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      max_output_power_mw: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse fc_connection vide", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      fc_connection: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count_required égal à zéro", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      uart_count_required: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse uart_count_required décimal", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      uart_count_required: 1.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse antenna_connector vide", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      antenna_connector: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse pit_mode_supported non booléen", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      pit_mode_supported: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse microphone_supported non booléen", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      microphone_supported: "false",
    });

    expect(result.success).toBe(false);
  });

  it("refuse vtx_weight_grams égal à zéro", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      vtx_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      calculated_compatibility: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseVideoTransmitterSpecifications retourne des données typées", () => {
    const parsed = parseVideoTransmitterSpecifications(
      validVideoTransmitterSpecifications,
    );

    expect(parsed.transmitter_type).toBe("Standalone VTX");
    expect(parsed.video_system).toBe("Analog");
  });

  it("parseVideoTransmitterSpecifications lève une ZodError", () => {
    expect(() =>
      parseVideoTransmitterSpecifications({
        ...validVideoTransmitterSpecifications,
        fc_connection: "",
      }),
    ).toThrow(ZodError);
  });

  it("retourne les chaînes après trim", () => {
    const parsed = parseVideoTransmitterSpecifications({
      ...validVideoTransmitterSpecifications,
      transmitter_type: " Standalone VTX ",
      video_system: " Analog ",
      frequency_band: " 5.8 GHz ",
      fc_connection: " UART ",
      antenna_connector: " U.FL ",
    });

    expect(parsed.transmitter_type).toBe("Standalone VTX");
    expect(parsed.video_system).toBe("Analog");
    expect(parsed.frequency_band).toBe("5.8 GHz");
    expect(parsed.fc_connection).toBe("UART");
    expect(parsed.antenna_connector).toBe("U.FL");
  });

  it("valide les six fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoVideoTransmitterSpecifications) {
      expect(
        VideoTransmitterSpecificationsSchema.safeParse(specifications)
          .success,
      ).toBe(true);
    }
  });
});
