import { describe, expect, it } from "vitest";
import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { FpvCameraSpecifications } from "@/features/catalog/fpv-camera-specifications";
import {
  FRAME_FPV_CAMERA_COMPATIBILITY_CODES,
  checkFrameFpvCameraCompatibility,
} from "./frame-fpv-camera-compatibility";

type FrameWithNullableCameraWidths = Omit<
  FrameSpecifications,
  "camera_widths_mm"
> & {
  camera_widths_mm: number[] | null;
};

type FpvCameraWithNullableCameraWidth = Omit<
  FpvCameraSpecifications,
  "camera_width_mm"
> & {
  camera_width_mm: number | null;
};

const createFrameSpecifications = (
  overrides: Partial<FrameWithNullableCameraWidths> = {},
): FrameWithNullableCameraWidths => ({
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16"],
  stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
  camera_widths_mm: [14, 19],
  frame_weight_grams: 118,
  frame_format: "freestyle-x",
  digital_vtx_mount_patterns_mm: null,
  ...overrides,
});

const createFpvCameraSpecifications = (
  overrides: Partial<FpvCameraWithNullableCameraWidth> = {},
): FpvCameraWithNullableCameraWidth => ({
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

describe("checkFrameFpvCameraCompatibility", () => {
  it("accepte une caméra dont la largeur figure dans la liste de la frame", () => {
    const result = checkFrameFpvCameraCompatibility(
      createFrameSpecifications({ camera_widths_mm: [14, 19] }),
      createFpvCameraSpecifications({ camera_width_mm: 19 }),
    );

    expect(result.compatible).toBe(true);
    expect(result.verdict).toBe("compatible");
    expect(result.code).toBe(FRAME_FPV_CAMERA_COMPATIBILITY_CODES.fitsFrame);
  });

  it("refuse une caméra dont la largeur ne figure pas dans la liste de la frame", () => {
    const result = checkFrameFpvCameraCompatibility(
      createFrameSpecifications({ camera_widths_mm: [14, 19] }),
      createFpvCameraSpecifications({ camera_width_mm: 21 }),
    );

    expect(result.compatible).toBe(false);
    expect(result.verdict).toBe("incompatible");
    expect(result.code).toBe(
      FRAME_FPV_CAMERA_COMPATIBILITY_CODES.notSupportedByFrame,
    );
  });

  it("liste les largeurs acceptées dans le message d'incompatibilité", () => {
    const result = checkFrameFpvCameraCompatibility(
      createFrameSpecifications({ camera_widths_mm: [14, 19] }),
      createFpvCameraSpecifications({ camera_width_mm: 21 }),
    );

    expect(result.message).toContain("14 mm");
    expect(result.message).toContain("19 mm");
    expect(result.message).toContain("21 mm");
  });

  it("ignore le format de frame et le poids", () => {
    const fpvCamera = createFpvCameraSpecifications({ camera_width_mm: 14 });
    const baseResult = checkFrameFpvCameraCompatibility(
      createFrameSpecifications({
        frame_format: "freestyle-x",
        digital_vtx_mount_patterns_mm: null,
        frame_weight_grams: 100,
      }),
      fpvCamera,
    );
    const changedResult = checkFrameFpvCameraCompatibility(
      createFrameSpecifications({
        frame_format: "cinematic",
        digital_vtx_mount_patterns_mm: null,
        frame_weight_grams: 400,
      }),
      fpvCamera,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie ni la frame ni la caméra", () => {
    const frame = createFrameSpecifications();
    const fpvCamera = createFpvCameraSpecifications();
    const initialFrame = structuredClone(frame);
    const initialFpvCamera = structuredClone(fpvCamera);

    checkFrameFpvCameraCompatibility(frame, fpvCamera);

    expect(frame).toEqual(initialFrame);
    expect(fpvCamera).toEqual(initialFpvCamera);
  });

  describe("données manquantes", () => {
    it("retourne missing-data quand camera_widths_mm de la frame est null", () => {
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications({ camera_widths_mm: null }),
        createFpvCameraSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        FRAME_FPV_CAMERA_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "frame",
        field: "camera_widths_mm",
      });
    });

    it("retourne missing-data quand camera_width_mm de la caméra est null", () => {
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications(),
        createFpvCameraSpecifications({ camera_width_mm: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "fpvCamera",
        field: "camera_width_mm",
      });
    });

    it("cumule les deux champs manquants quand les deux sont absents", () => {
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications({ camera_widths_mm: null }),
        createFpvCameraSpecifications({ camera_width_mm: null }),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toHaveLength(2);
    });

    it("pose verdict incompatible sur des largeurs différentes, jamais missing-data à tort", () => {
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications({ camera_widths_mm: [14] }),
        createFpvCameraSpecifications({ camera_width_mm: 19 }),
      );

      expect(result.verdict).toBe("incompatible");
      expect(result.verdict).not.toBe("missing-data");
    });
  });

  describe("tolérance de notation décimale (même standard, arrondi différent)", () => {
    // Même tolérance que le motif de montage moteur/stack (voir
    // normalize-mount-pattern.ts, incident Mamba MK4) : deux fabricants
    // peuvent noter la même largeur physique de plaque caméra "19" ou
    // "19.5" selon leur convention d'arrondi.
    it("accepte une caméra notée 19.5mm sur une frame acceptant 19mm (même largeur, notation différente)", () => {
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications({ camera_widths_mm: [19] }),
        createFpvCameraSpecifications({ camera_width_mm: 19.5 }),
      );

      expect(result.compatible).toBe(true);
      expect(result.verdict).toBe("compatible");
      expect(result.code).toBe(FRAME_FPV_CAMERA_COMPATIBILITY_CODES.fitsFrame);
    });

    it("accepte une frame notée 19.5mm pour une caméra notée 19mm (sens inverse)", () => {
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications({ camera_widths_mm: [19.5] }),
        createFpvCameraSpecifications({ camera_width_mm: 19 }),
      );

      expect(result.compatible).toBe(true);
      expect(result.verdict).toBe("compatible");
    });

    it("refuse toujours un vrai écart de largeur (20mm vs 22mm) — la tolérance ne doit pas masquer un mismatch réel", () => {
      // Cas réel du catalogue confirmé lors de la correction #1/#2 :
      // GEPRC Mark5 O4 Pro Wide X (camera_widths_mm: [20]) et Foxeer Razer
      // Mini V2 1200TVL (22 mm) doivent rester incompatibles.
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications({ camera_widths_mm: [20] }),
        createFpvCameraSpecifications({ camera_width_mm: 22 }),
      );

      expect(result.compatible).toBe(false);
      expect(result.verdict).toBe("incompatible");
      expect(result.code).toBe(
        FRAME_FPV_CAMERA_COMPATIBILITY_CODES.notSupportedByFrame,
      );
    });

    it("refuse un écart d'exactement 1mm qui n'est pas une simple différence d'arrondi (19mm vs 20mm)", () => {
      const result = checkFrameFpvCameraCompatibility(
        createFrameSpecifications({ camera_widths_mm: [19] }),
        createFpvCameraSpecifications({ camera_width_mm: 20 }),
      );

      expect(result.compatible).toBe(false);
      expect(result.verdict).toBe("incompatible");
    });
  });
});
