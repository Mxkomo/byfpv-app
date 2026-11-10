import { describe, expect, it } from "vitest";
import type { FpvCameraSpecifications } from "@/features/catalog/fpv-camera-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES,
  checkVideoTransmitterFpvCameraCompatibility,
} from "./video-transmitter-fpv-camera-compatibility";

type VideoTransmitterWithNullableVideoSystem = Omit<
  VideoTransmitterSpecifications,
  "video_system"
> & {
  video_system: string | null;
};

type FpvCameraWithNullableVideoSystem = Omit<
  FpvCameraSpecifications,
  "video_system"
> & {
  video_system: string | null;
};

const createVideoTransmitterSpecifications = (
  overrides: Partial<VideoTransmitterWithNullableVideoSystem> = {},
): VideoTransmitterWithNullableVideoSystem => ({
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
  ...overrides,
});

const createFpvCameraSpecifications = (
  overrides: Partial<FpvCameraWithNullableVideoSystem> = {},
): FpvCameraWithNullableVideoSystem => ({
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

  it("ignore une différence de casse", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
      createFpvCameraSpecifications({ video_system: "analog" }),
    );

    expect(result.compatible).toBe(true);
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

  describe("PAL/NTSC sont des formats de diffusion analogique, pas des systèmes vidéo distincts", () => {
    it("accepte un VTX Analog et une caméra PAL", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "Analog" }),
        createFpvCameraSpecifications({ video_system: "PAL" }),
      );

      expect(result.compatible).toBe(true);
      expect(result.verdict).toBe("compatible");
    });

    it("accepte un VTX PAL et une caméra Analog", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "PAL" }),
        createFpvCameraSpecifications({ video_system: "Analog" }),
      );

      expect(result.compatible).toBe(true);
    });

    it("accepte un VTX PAL et une caméra NTSC", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "PAL" }),
        createFpvCameraSpecifications({ video_system: "NTSC" }),
      );

      expect(result.compatible).toBe(true);
    });

    it("accepte un VTX NTSC/PAL et une caméra PAL", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "NTSC/PAL" }),
        createFpvCameraSpecifications({ video_system: "PAL" }),
      );

      expect(result.compatible).toBe(true);
    });

    it("mentionne les deux libellés d'origine dans le message compatible quand ils diffèrent", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "PAL" }),
        createFpvCameraSpecifications({ video_system: "Analog" }),
      );

      expect(result.message).toContain("PAL");
      expect(result.message).toContain("Analog");
    });

    it("refuse toujours un VTX PAL et une caméra Digital", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "PAL" }),
        createFpvCameraSpecifications({ video_system: "Digital" }),
      );

      expect(result.compatible).toBe(false);
      expect(result.verdict).toBe("incompatible");
    });

    it("refuse un système explicitement numérique même s'il mentionne NTSC/PAL en négation", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "NTSC/PAL" }),
        createFpvCameraSpecifications({
          video_system: "Numérique HD (DJI Digital System, non NTSC/PAL)",
        }),
      );

      expect(result.compatible).toBe(false);
      expect(result.verdict).toBe("incompatible");
    });

    it("conserve les libellés d'origine (pas la famille canonique) dans le contexte du résultat", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "PAL" }),
        createFpvCameraSpecifications({ video_system: "NTSC" }),
      );

      expect(result.videoTransmitterVideoSystem).toBe("PAL");
      expect(result.fpvCameraVideoSystem).toBe("NTSC");
    });
  });

  describe("données manquantes", () => {
    it("retourne missing-data quand le système vidéo du VTX est null", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: null }),
        createFpvCameraSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "videoTransmitter",
        field: "video_system",
      });
    });

    it("retourne missing-data quand le système vidéo de la caméra est null", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications(),
        createFpvCameraSpecifications({ video_system: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "fpvCamera",
        field: "video_system",
      });
    });

    it("cumule les deux champs manquants quand les deux sont absents", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: null }),
        createFpvCameraSpecifications({ video_system: null }),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toHaveLength(2);
    });

    it("pose verdict compatible sur le cas compatible", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "Analog" }),
        createFpvCameraSpecifications({ video_system: "Analog" }),
      );

      expect(result.verdict).toBe("compatible");
    });

    it("pose verdict incompatible sur des systèmes différents, jamais missing-data à tort", () => {
      const result = checkVideoTransmitterFpvCameraCompatibility(
        createVideoTransmitterSpecifications({ video_system: "Analog" }),
        createFpvCameraSpecifications({ video_system: "Digital" }),
      );

      expect(result.verdict).toBe("incompatible");
      expect(result.verdict).not.toBe("missing-data");
    });
  });
});

describe("écosystème vidéo (analog, dji, walksnail, hdzero)", () => {
  const digitalVtx = (video_ecosystem: VideoTransmitterSpecifications["video_ecosystem"]) =>
    createVideoTransmitterSpecifications({ video_system: "Digital", video_ecosystem });
  const digitalCamera = (video_ecosystem: FpvCameraSpecifications["video_ecosystem"]) =>
    createFpvCameraSpecifications({ video_system: "Digital", video_ecosystem });

  it("refuse une caméra DJI sur un VTX Walksnail, même si les deux sont « Digital »", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(digitalVtx("walksnail"), digitalCamera("dji"));

    expect(result).toMatchObject({
      verdict: "incompatible",
      compatible: false,
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoEcosystemDiffers,
      videoTransmitterVideoEcosystem: "walksnail",
      fpvCameraVideoEcosystem: "dji",
    });
    expect(result.message).toBe(
      "Le VTX est du système Walksnail, la caméra FPV du système DJI : les deux ne communiquent pas entre eux.",
    );
  });

  it.each([
    ["dji", "hdzero"],
    ["hdzero", "walksnail"],
    ["walksnail", "dji"],
  ] as const)("refuse un VTX %s avec une caméra %s", (vtx, camera) => {
    expect(checkVideoTransmitterFpvCameraCompatibility(digitalVtx(vtx), digitalCamera(camera)).verdict).toBe(
      "incompatible",
    );
  });

  it("accepte deux fiches du même écosystème", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(digitalVtx("hdzero"), digitalCamera("hdzero"));

    expect(result).toMatchObject({
      verdict: "compatible",
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoEcosystemMatches,
    });
  });

  it("l'écosystème tranche quand les libellés video_system diffèrent (« Digital » / « Walksnail Avatar »)", () => {
    const vtx = createVideoTransmitterSpecifications({ video_system: "Walksnail Avatar", video_ecosystem: "walksnail" });

    expect(checkVideoTransmitterFpvCameraCompatibility(vtx, digitalCamera("walksnail")).verdict).toBe("compatible");
    expect(
      checkVideoTransmitterFpvCameraCompatibility(vtx, createFpvCameraSpecifications({ video_system: "Digital" })).code,
    ).toBe(VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemDiffers);
  });

  it.each([
    ["le VTX", null, "dji"],
    ["la caméra", "walksnail", null],
    ["les deux", null, null],
    ["le VTX (champ absent)", undefined, "dji"],
  ] as const)("se tait quand %s n'a pas d'écosystème : seul video_system compte", (_, vtx, camera) => {
    const result = checkVideoTransmitterFpvCameraCompatibility(digitalVtx(vtx), digitalCamera(camera));

    expect(result).toMatchObject({
      verdict: "compatible",
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemMatches,
    });
    expect(result).not.toHaveProperty("videoTransmitterVideoEcosystem");
  });

  it("un écosystème manquant n'efface pas l'incompatibilité analogique / numérique", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: "PAL", video_ecosystem: null }),
      digitalCamera("dji"),
    );

    expect(result.code).toBe(VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemDiffers);
  });

  it("une donnée video_system manquante reste « missing-data », écosystèmes ou non", () => {
    const result = checkVideoTransmitterFpvCameraCompatibility(
      createVideoTransmitterSpecifications({ video_system: null, video_ecosystem: "dji" }),
      digitalCamera("walksnail"),
    );

    expect(result.verdict).toBe("missing-data");
  });
});
