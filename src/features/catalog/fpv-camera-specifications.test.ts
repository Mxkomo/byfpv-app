import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  FpvCameraSpecificationsSchema,
  parseFpvCameraSpecifications,
  safeParseFpvCameraSpecifications,
  type FpvCameraSpecifications,
} from "./fpv-camera-specifications";

const demoFpvCameraSpecifications = [
  {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "CMOS",
    aspect_ratio: "4:3",
    video_resolution: "1200 TVL",
    frame_rate_fps: 60,
    field_of_view_degrees: 160,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 36,
    camera_format: "Nano",
    camera_width_mm: 14,
    low_light_supported: true,
    camera_weight_grams: 3.5,
  },
  {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "CMOS",
    aspect_ratio: "4:3 / 16:9",
    video_resolution: "1500 TVL",
    frame_rate_fps: 60,
    field_of_view_degrees: 145,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 36,
    camera_format: "Micro",
    camera_width_mm: 19,
    low_light_supported: true,
    camera_weight_grams: 6.2,
  },
  {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "Starlight CMOS",
    aspect_ratio: "4:3",
    video_resolution: "1000 TVL",
    frame_rate_fps: 50,
    field_of_view_degrees: 150,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 36,
    camera_format: "Micro",
    camera_width_mm: 19,
    low_light_supported: true,
    camera_weight_grams: 7.1,
  },
  {
    camera_type: "FPV camera",
    video_system: "Digital",
    sensor_type: "CMOS",
    aspect_ratio: "16:9",
    video_resolution: "1280x720",
    frame_rate_fps: 60,
    field_of_view_degrees: 155,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 20,
    camera_format: "Nano",
    camera_width_mm: 14,
    low_light_supported: false,
    camera_weight_grams: 8.5,
  },
  {
    camera_type: "FPV camera",
    video_system: "Digital",
    sensor_type: "CMOS",
    aspect_ratio: "16:9",
    video_resolution: "1920x1080",
    frame_rate_fps: 60,
    field_of_view_degrees: 150,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 25,
    camera_format: "Micro",
    camera_width_mm: 19,
    low_light_supported: true,
    camera_weight_grams: 12,
  },
  {
    camera_type: "FPV camera",
    video_system: "Digital",
    sensor_type: "CMOS",
    aspect_ratio: "16:9",
    video_resolution: "1920x1080",
    frame_rate_fps: 120,
    field_of_view_degrees: 140,
    min_input_voltage_volts: 7,
    max_input_voltage_volts: 26,
    camera_format: "Full size",
    camera_width_mm: 22,
    low_light_supported: true,
    camera_weight_grams: 18,
  },
] satisfies FpvCameraSpecifications[];

const validFpvCameraSpecifications = demoFpvCameraSpecifications[0];

describe("FpvCameraSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      FpvCameraSpecificationsSchema.safeParse(validFpvCameraSpecifications)
        .success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutVideoSystem = {
      camera_type: validFpvCameraSpecifications.camera_type,
      sensor_type: validFpvCameraSpecifications.sensor_type,
      aspect_ratio: validFpvCameraSpecifications.aspect_ratio,
      video_resolution: validFpvCameraSpecifications.video_resolution,
      frame_rate_fps: validFpvCameraSpecifications.frame_rate_fps,
      field_of_view_degrees:
        validFpvCameraSpecifications.field_of_view_degrees,
      min_input_voltage_volts:
        validFpvCameraSpecifications.min_input_voltage_volts,
      max_input_voltage_volts:
        validFpvCameraSpecifications.max_input_voltage_volts,
      camera_format: validFpvCameraSpecifications.camera_format,
      camera_width_mm: validFpvCameraSpecifications.camera_width_mm,
      low_light_supported: validFpvCameraSpecifications.low_light_supported,
      camera_weight_grams:
        validFpvCameraSpecifications.camera_weight_grams,
    };

    expect(safeParseFpvCameraSpecifications(withoutVideoSystem).success).toBe(
      false,
    );
  });

  it("refuse camera_type vide après trim", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      camera_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse video_system vide", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      video_system: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse sensor_type vide", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      sensor_type: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse aspect_ratio vide", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      aspect_ratio: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse video_resolution vide", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      video_resolution: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse frame_rate_fps égal à zéro", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      frame_rate_fps: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse frame_rate_fps décimal", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      frame_rate_fps: 59.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse field_of_view_degrees égal à zéro", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      field_of_view_degrees: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_input_voltage_volts égal à zéro", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      min_input_voltage_volts: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse tension maximale inférieure à la minimale", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      min_input_voltage_volts: 12,
      max_input_voltage_volts: 5,
    });

    expect(result.success).toBe(false);
  });

  it("associe l'erreur de plage à max_input_voltage_volts", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      min_input_voltage_volts: 12,
      max_input_voltage_volts: 5,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual([
        "max_input_voltage_volts",
      ]);
    }
  });

  it("accepte tension maximale égale à la minimale", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      min_input_voltage_volts: 5,
      max_input_voltage_volts: 5,
    });

    expect(result.success).toBe(true);
  });

  it("refuse camera_format vide", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      camera_format: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse camera_width_mm égal à zéro", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      camera_width_mm: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse low_light_supported non booléen", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      low_light_supported: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse camera_weight_grams égal à zéro", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      camera_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      nominal_voltage_volts: 5,
    });

    expect(result.success).toBe(false);
  });

  it("parseFpvCameraSpecifications retourne les données typées", () => {
    const parsed = parseFpvCameraSpecifications(
      validFpvCameraSpecifications,
    );

    expect(parsed).toEqual(validFpvCameraSpecifications);
  });

  it("parseFpvCameraSpecifications lève une ZodError", () => {
    expect(() =>
      parseFpvCameraSpecifications({
        ...validFpvCameraSpecifications,
        camera_weight_grams: 0,
      }),
    ).toThrow(ZodError);
  });

  it("retourne les chaînes après trim", () => {
    const parsed = parseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      camera_type: " FPV camera ",
      video_system: " Analog ",
      sensor_type: " CMOS ",
      aspect_ratio: " 4:3 ",
      video_resolution: " 1200 TVL ",
      camera_format: " Nano ",
    });

    expect(parsed.camera_type).toBe("FPV camera");
    expect(parsed.video_system).toBe("Analog");
    expect(parsed.sensor_type).toBe("CMOS");
    expect(parsed.aspect_ratio).toBe("4:3");
    expect(parsed.video_resolution).toBe("1200 TVL");
    expect(parsed.camera_format).toBe("Nano");
  });

  it("safeParseFpvCameraSpecifications retourne un échec structuré", () => {
    const result = safeParseFpvCameraSpecifications({
      ...validFpvCameraSpecifications,
      frame_rate_fps: 0,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });

  it("accepte les six fixtures correspondant au seed", () => {
    expect(
      demoFpvCameraSpecifications.every(
        (specifications) =>
          safeParseFpvCameraSpecifications(specifications).success,
      ),
    ).toBe(true);
  });
});
