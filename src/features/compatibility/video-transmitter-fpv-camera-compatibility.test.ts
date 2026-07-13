import { describe, expect, it } from "vitest";
import type { FpvCameraSpecifications } from "@/features/catalog/fpv-camera-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES,
  checkVideoTransmitterFpvCameraCompatibility,
} from "./video-transmitter-fpv-camera-compatibility";

const createVideoTransmitterSpecifications = (
  overrides: Partial<VideoTransmitterSpecifications> = {},
): VideoTransmitterSpecifications => ({
  transmitter_type: "Standalone VTX",
  video_system: "Analog",
  frequency_band: "5.8 GHz",
  channel_count: 8,
  min_battery_cells: 2,
  max_battery_cells: 6,
  max_output_power_mw: 600,
  fc_connection: "UART",
  uart_count_required: 1,
  antenna_connector: "U.FL",
  pit_mode_supported: true,
  microphone_supported: true,
  vtx_weight_grams: 7.5,
  ...overrides,
});

const createFpvCameraSpecifications = (
  overrides: Partial<FpvCameraSpecifications> = {},
): FpvCameraSpecifications => ({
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
  ...overrides,
});

describe("checkVideoTransmitterFpvCameraCompatibility", () => {
  it("accepte un VTX Analog et une caméra Analog", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Analog" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte un VTX Digital et une caméra Digital", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Digital" }),
      createFpvCameraSpecifications({ video_system: "Digital" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("refuse un VTX Analog et une caméra Digital", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Digital" }),
    );

    expect(result.compatible).toBe(false);
  });

  it("refuse un VTX Digital et une caméra Analog", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Digital" }),
      createFpvCameraSpecifications({ video_system: "Analog" }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible correct", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Analog" }),
    );

    expect(result.code).toBe(
      VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemMatches,
    );
  });

  it("retourne le code incompatible correct", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Digital" }),
    );

    expect(result.code).toBe(
      VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemDiffers,
    );
  });

  it("retourne le système vidéo du VTX", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Digital" }),
      createFpvCameraSpecifications({ video_system: "Digital" }),
    );

    expect(result.videoTransmitterVideoSystem).toBe("Digital");
  });

  it("retourne le système vidéo de la caméra", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Digital" }),
      createFpvCameraSpecifications({ video_system: "Digital" }),
    );

    expect(result.fpvCameraVideoSystem).toBe("Digital");
  });

  it("inclut les deux systèmes dans le message compatible", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Analog" }),
    );

    expect(result.message).toContain("VTX");
    expect(result.message).toContain("caméra FPV");
    expect(result.message).toContain("Analog");
  });

  it("inclut les deux systèmes dans le message incompatible", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Digital" }),
    );

    expect(result.message).toContain("Analog");
    expect(result.message).toContain("Digital");
  });

  it("accepte deux systèmes fictifs strictement identiques", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "DemoLink" }),
      createFpvCameraSpecifications({ video_system: "DemoLink" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("refuse une différence de casse", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "analog" }),
    );

    expect(result.compatible).toBe(false);
  });

  it("ignore la fréquence du VTX", () => {
    const fpvCamera = createFpvCameraSpecifications({
      video_system: "Analog",
    });
    const baseResult = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({
        video_system: "Analog",
        frequency_band: "5.8 GHz",
      }),
      fpvCamera,
    );
    const changedResult = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({
        video_system: "Analog",
        frequency_band: "1.3 GHz",
      }),
      fpvCamera,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore la puissance du VTX", () => {
    const fpvCamera = createFpvCameraSpecifications({
      video_system: "Analog",
    });
    const baseResult = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({
        video_system: "Analog",
        max_output_power_mw: 200,
      }),
      fpvCamera,
    );
    const changedResult = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({
        video_system: "Analog",
        max_output_power_mw: 1600,
      }),
      fpvCamera,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore la résolution de la caméra", () => {
    const videoTransmitter = createVideoTransmitterSpecifications({
      video_system: "Digital",
    });
    const baseResult = checkVideoTransmitterFpvCameraCompatibility(
      videoTransmitter,
      createFpvCameraSpecifications({
        video_system: "Digital",
        video_resolution: "1280x720",
      }),
    );
    const changedResult = checkVideoTransmitterFpvCameraCompatibility(
      videoTransmitter,
      createFpvCameraSpecifications({
        video_system: "Digital",
        video_resolution: "1920x1080",
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le ratio d'image et le nombre d'images par seconde", () => {
    const videoTransmitter = createVideoTransmitterSpecifications({
      video_system: "Digital",
    });
    const baseResult = checkVideoTransmitterFpvCameraCompatibility(
      videoTransmitter,
      createFpvCameraSpecifications({
        video_system: "Digital",
        aspect_ratio: "16:9",
        frame_rate_fps: 60,
      }),
    );
    const changedResult = checkVideoTransmitterFpvCameraCompatibility(
      videoTransmitter,
      createFpvCameraSpecifications({
        video_system: "Digital",
        aspect_ratio: "4:3",
        frame_rate_fps: 120,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie ni le VTX ni la caméra", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const fpvCamera = createFpvCameraSpecifications();
    const initialVideoTransmitter = structuredClone(videoTransmitter);
    const initialFpvCamera = structuredClone(fpvCamera);

    checkVideoTransmitterFpvCameraCompatibility(
      videoTransmitter,
      fpvCamera,
    );

    expect(videoTransmitter).toEqual(initialVideoTransmitter);
    expect(fpvCamera).toEqual(initialFpvCamera);
  });

  it("associe strictement compatible aux codes attendus", () => {
    const compatibleResult = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Analog" }),
    );
    const incompatibleResult = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "Digital" }),
    );

    expect(compatibleResult).toMatchObject({
      compatible: true,
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemMatches,
    });
    expect(incompatibleResult).toMatchObject({
      compatible: false,
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemDiffers,
    });
  });
});
