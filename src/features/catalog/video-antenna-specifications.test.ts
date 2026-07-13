import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  VideoAntennaSpecificationsSchema,
  parseVideoAntennaSpecifications,
  safeParseVideoAntennaSpecifications,
  type VideoAntennaSpecifications,
} from "./video-antenna-specifications";

const demoVideoAntennaSpecifications = [
  {
    antenna_type: "Omnidirectional",
    frequency_band: "5.8 GHz",
    polarization: "Linear",
    connector_type: "U.FL",
    gain_dbi: 1.5,
    impedance_ohms: 50,
    vswr: 1.5,
    max_input_power_watts: 2,
    cable_length_mm: 60,
    antenna_length_mm: 45,
    mounting_style: "Flexible whip",
    weather_resistant: false,
    antenna_weight_grams: 1.2,
  },
  {
    antenna_type: "Omnidirectional",
    frequency_band: "5.8 GHz",
    polarization: "RHCP",
    connector_type: "U.FL",
    gain_dbi: 2,
    impedance_ohms: 50,
    vswr: 1.4,
    max_input_power_watts: 2,
    cable_length_mm: 50,
    antenna_length_mm: 35,
    mounting_style: "Stubby",
    weather_resistant: false,
    antenna_weight_grams: 1.8,
  },
  {
    antenna_type: "Omnidirectional",
    frequency_band: "5.8 GHz",
    polarization: "RHCP",
    connector_type: "MMCX",
    gain_dbi: 2.5,
    impedance_ohms: 50,
    vswr: 1.3,
    max_input_power_watts: 5,
    cable_length_mm: 80,
    antenna_length_mm: 55,
    mounting_style: "Flexible whip",
    weather_resistant: true,
    antenna_weight_grams: 3.2,
  },
  {
    antenna_type: "Omnidirectional",
    frequency_band: "5.8 GHz",
    polarization: "LHCP",
    connector_type: "MMCX",
    gain_dbi: 3.5,
    impedance_ohms: 50,
    vswr: 1.25,
    max_input_power_watts: 5,
    cable_length_mm: 100,
    antenna_length_mm: 95,
    mounting_style: "Rigid stem",
    weather_resistant: true,
    antenna_weight_grams: 5.5,
  },
  {
    antenna_type: "Omnidirectional",
    frequency_band: "5.8 GHz",
    polarization: "RHCP",
    connector_type: "SMA",
    gain_dbi: 3,
    impedance_ohms: 50,
    vswr: 1.3,
    max_input_power_watts: 10,
    cable_length_mm: 120,
    antenna_length_mm: 85,
    mounting_style: "Rigid stem",
    weather_resistant: true,
    antenna_weight_grams: 8.5,
  },
  {
    antenna_type: "Omnidirectional",
    frequency_band: "1.3 GHz",
    polarization: "Linear",
    connector_type: "SMA",
    gain_dbi: 2.2,
    impedance_ohms: 50,
    vswr: 1.5,
    max_input_power_watts: 10,
    cable_length_mm: 150,
    antenna_length_mm: 180,
    mounting_style: "Flexible whip",
    weather_resistant: true,
    antenna_weight_grams: 12,
  },
] satisfies VideoAntennaSpecifications[];

const validVideoAntennaSpecifications = demoVideoAntennaSpecifications[0];

describe("VideoAntennaSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      VideoAntennaSpecificationsSchema.safeParse(
        validVideoAntennaSpecifications,
      ).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutFrequencyBand = {
      antenna_type: validVideoAntennaSpecifications.antenna_type,
      polarization: validVideoAntennaSpecifications.polarization,
      connector_type: validVideoAntennaSpecifications.connector_type,
      gain_dbi: validVideoAntennaSpecifications.gain_dbi,
      impedance_ohms: validVideoAntennaSpecifications.impedance_ohms,
      vswr: validVideoAntennaSpecifications.vswr,
      max_input_power_watts:
        validVideoAntennaSpecifications.max_input_power_watts,
      cable_length_mm: validVideoAntennaSpecifications.cable_length_mm,
      antenna_length_mm: validVideoAntennaSpecifications.antenna_length_mm,
      mounting_style: validVideoAntennaSpecifications.mounting_style,
      weather_resistant: validVideoAntennaSpecifications.weather_resistant,
      antenna_weight_grams:
        validVideoAntennaSpecifications.antenna_weight_grams,
    };

    expect(safeParseVideoAntennaSpecifications(withoutFrequencyBand).success).toBe(
      false,
    );
  });

  it("refuse antenna_type vide après trim", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      antenna_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse frequency_band vide", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      frequency_band: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse polarization vide", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      polarization: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse connector_type vide", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      connector_type: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse gain_dbi égal à zéro", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      gain_dbi: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse gain_dbi non numérique", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      gain_dbi: "1.5",
    });

    expect(result.success).toBe(false);
  });

  it("refuse impedance_ohms égal à zéro", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      impedance_ohms: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse vswr inférieur à 1", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      vswr: 0.99,
    });

    expect(result.success).toBe(false);
  });

  it("associe l'erreur VSWR au chemin vswr", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      vswr: 0.99,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["vswr"]);
    }
  });

  it("accepte vswr égal à 1", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      vswr: 1,
    });

    expect(result.success).toBe(true);
  });

  it("refuse max_input_power_watts égal à zéro", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      max_input_power_watts: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse cable_length_mm égal à zéro", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      cable_length_mm: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse antenna_length_mm égal à zéro", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      antenna_length_mm: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse mounting_style vide", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      mounting_style: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse weather_resistant non booléen", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      weather_resistant: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse antenna_weight_grams égal à zéro", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      antenna_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      calculated_compatibility: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseVideoAntennaSpecifications retourne des données typées", () => {
    const parsed = parseVideoAntennaSpecifications(
      validVideoAntennaSpecifications,
    );

    expect(parsed).toEqual(validVideoAntennaSpecifications);
  });

  it("parseVideoAntennaSpecifications lève une ZodError", () => {
    expect(() =>
      parseVideoAntennaSpecifications({
        ...validVideoAntennaSpecifications,
        vswr: 0.99,
      }),
    ).toThrow(ZodError);
  });

  it("retourne les chaînes après trim", () => {
    const parsed = parseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      antenna_type: " Omnidirectional ",
      frequency_band: " 5.8 GHz ",
      polarization: " Linear ",
      connector_type: " U.FL ",
      mounting_style: " Flexible whip ",
    });

    expect(parsed.antenna_type).toBe("Omnidirectional");
    expect(parsed.frequency_band).toBe("5.8 GHz");
    expect(parsed.polarization).toBe("Linear");
    expect(parsed.connector_type).toBe("U.FL");
    expect(parsed.mounting_style).toBe("Flexible whip");
  });

  it("safeParseVideoAntennaSpecifications retourne un échec structuré", () => {
    const result = safeParseVideoAntennaSpecifications({
      ...validVideoAntennaSpecifications,
      cable_length_mm: 0,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });

  it("accepte les six fixtures du seed avec exactement treize propriétés", () => {
    for (const specifications of demoVideoAntennaSpecifications) {
      expect(Object.keys(specifications)).toHaveLength(13);
      expect(
        VideoAntennaSpecificationsSchema.safeParse(specifications).success,
      ).toBe(true);
    }
  });
});
