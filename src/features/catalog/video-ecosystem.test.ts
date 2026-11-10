import { describe, expect, it } from "vitest";
import { IntegratedVideoTransmitterSpecificationsSchema } from "./aio-integrated-specifications";
import { DigitalVtxSystemSpecificationsSchema } from "./digital-vtx-system-specifications";
import { FpvCameraSpecificationsSchema } from "./fpv-camera-specifications";
import { isAnalogVideoSystem, videoEcosystemMatchesVideoSystem } from "./video-ecosystem";
import { VideoTransmitterSpecificationsSchema } from "./video-transmitter-specifications";

const camera = {
  camera_type: null,
  video_system: "PAL",
  sensor_type: null,
  aspect_ratio: "4:3",
  video_resolution: "1200TVL",
  frame_rate_fps: null,
  field_of_view_degrees: null,
  min_input_voltage_volts: 5,
  max_input_voltage_volts: 25,
  camera_format: null,
  camera_width_mm: 19,
  low_light_supported: null,
  camera_weight_grams: null,
};

const vtx = {
  transmitter_type: "Standalone VTX",
  video_system: "Digital",
  frequency_band: "5.8 GHz",
  channel_count: null,
  min_battery_cells: 1,
  max_battery_cells: 3,
  power_source: null,
  max_output_power_mw: 350,
  fc_connection: null,
  uart_count_required: null,
  antenna_connector: "U.FL",
  pit_mode_supported: null,
  microphone_supported: null,
  vtx_weight_grams: null,
};

describe("isAnalogVideoSystem", () => {
  it.each(["Analog", "PAL", "NTSC/PAL", "PAL/NTSC", "analogique"])("%s est analogique", (value) => {
    expect(isAnalogVideoSystem(value)).toBe(true);
  });

  it.each(["Digital", "Walksnail Avatar", "DJI", "HDZero", "Numérique HD (DJI Digital System, non NTSC/PAL)"])(
    "%s est numérique",
    (value) => {
      expect(isAnalogVideoSystem(value)).toBe(false);
    },
  );
});

describe("cohérence video_ecosystem ⇔ video_system", () => {
  it("analog ⇔ Analog, dji / walksnail / hdzero ⇔ Digital, null toujours accepté", () => {
    expect(videoEcosystemMatchesVideoSystem("analog", "NTSC/PAL")).toBe(true);
    expect(videoEcosystemMatchesVideoSystem("analog", "Digital")).toBe(false);
    expect(videoEcosystemMatchesVideoSystem("walksnail", "Walksnail Avatar")).toBe(true);
    expect(videoEcosystemMatchesVideoSystem("dji", "PAL")).toBe(false);
    expect(videoEcosystemMatchesVideoSystem(null, "PAL")).toBe(true);
    expect(videoEcosystemMatchesVideoSystem(undefined, "Digital")).toBe(true);
  });

  it("caméra : accepte une valeur cohérente ou absente, refuse une valeur incohérente ou inconnue", () => {
    expect(FpvCameraSpecificationsSchema.safeParse(camera).success).toBe(true);
    expect(FpvCameraSpecificationsSchema.safeParse({ ...camera, video_ecosystem: "analog" }).success).toBe(true);
    expect(FpvCameraSpecificationsSchema.safeParse({ ...camera, video_ecosystem: null }).success).toBe(true);
    const inconsistent = FpvCameraSpecificationsSchema.safeParse({ ...camera, video_ecosystem: "dji" });
    expect(inconsistent.success).toBe(false);
    expect(inconsistent.error?.issues[0]?.path).toEqual(["video_ecosystem"]);
    expect(FpvCameraSpecificationsSchema.safeParse({ ...camera, video_ecosystem: "vista" }).success).toBe(false);
  });

  it("VTX : même contrôle", () => {
    expect(VideoTransmitterSpecificationsSchema.safeParse({ ...vtx, video_ecosystem: "walksnail" }).success).toBe(true);
    expect(VideoTransmitterSpecificationsSchema.safeParse({ ...vtx, video_ecosystem: "analog" }).success).toBe(false);
  });

  it("VTX intégré d'une AIO : même contrôle", () => {
    const integrated = {
      video_system: "Analog",
      frequency_band: "5.8 GHz",
      max_output_power_mw: 400,
      antenna_connector: null,
      includes_antenna: true,
    };
    expect(IntegratedVideoTransmitterSpecificationsSchema.safeParse(integrated).success).toBe(true);
    expect(IntegratedVideoTransmitterSpecificationsSchema.safeParse({ ...integrated, video_ecosystem: "analog" }).success).toBe(true);
    expect(IntegratedVideoTransmitterSpecificationsSchema.safeParse({ ...integrated, video_ecosystem: "hdzero" }).success).toBe(false);
  });

  it("kit numérique : jamais analog", () => {
    const kit = {
      system_brand: "DJI",
      system_generation: "O4",
      includes_air_unit: true,
      includes_goggles: false,
      includes_antenna: true,
      max_resolution: "1080p",
      latency_ms: null,
      weight_grams: null,
      compatible_goggles: null,
    };
    expect(DigitalVtxSystemSpecificationsSchema.safeParse({ ...kit, video_ecosystem: "dji" }).success).toBe(true);
    expect(DigitalVtxSystemSpecificationsSchema.safeParse(kit).success).toBe(true);
    expect(DigitalVtxSystemSpecificationsSchema.safeParse({ ...kit, video_ecosystem: "analog" }).success).toBe(false);
  });
});
