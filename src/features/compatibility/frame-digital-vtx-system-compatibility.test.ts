import { describe, expect, it } from "vitest";
import type { DigitalVtxSystemSpecifications } from "@/features/catalog/digital-vtx-system-specifications";
import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import { resolveCompatibilityMessage } from "./resolve-compatibility-message";
import { testEnglishCompatTranslator, testFrenchCompatTranslator } from "./test-compat-translator";
import {
  FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES,
  checkFrameDigitalVtxSystemCompatibility,
} from "./frame-digital-vtx-system-compatibility";

const createFrameSpecifications = (
  overrides: Partial<FrameSpecifications> = {},
): FrameSpecifications => ({
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16", "19x19"],
  stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
  camera_widths_mm: [19, 20],
  frame_weight_grams: 118,
  frame_format: "freestyle-x",
  digital_vtx_mount_patterns_mm: ["20x20"],
  ...overrides,
});

const createDigitalVtxSystemSpecifications = (
  overrides: Partial<DigitalVtxSystemSpecifications> = {},
): DigitalVtxSystemSpecifications => ({
  system_brand: "DJI",
  system_generation: "O4",
  includes_air_unit: true,
  includes_goggles: false,
  includes_antenna: true,
  max_resolution: "1080p",
  latency_ms: 20,
  weight_grams: 5.6,
  mount_patterns_mm: ["20x20"],
  compatible_goggles: "DJI Goggles 3",
  ...overrides,
});

describe("checkFrameDigitalVtxSystemCompatibility", () => {
  it("indique qu'un motif présent dans la liste est compatible", () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["20x20"] }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: ["20x20"] }),
    );

    expect(result.compatible).toBe(true);
    expect(result.verdict).toBe("compatible");
    expect(result.code).toBe(
      FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.fitsFrame,
    );
  });

  it("refuse un motif absent de la liste", () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["20x20"] }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: ["30x30"] }),
    );

    expect(result.compatible).toBe(false);
    expect(result.verdict).toBe("incompatible");
    expect(result.code).toBe(
      FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.notSupportedByFrame,
    );
  });

  it('ignore une différence de casse entre "20X20" et "20x20"', () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["20x20"] }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: ["20X20"] }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte 20x20 et 20.5x20.5 comme le même montage (notations équivalentes)", () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["20.5x20.5"] }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: ["20x20"] }),
    );

    expect(result.compatible).toBe(true);
  });

  it("continue de refuser deux motifs réellement différents malgré la normalisation", () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["20.5x20.5"] }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: ["30x30"] }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne un verdict missing-data quand le système n'a pas de motif documenté", () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["20x20"] }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: null }),
    );

    expect(result.compatible).toBe(false);
    expect(result.verdict).toBe("missing-data");
    expect(result.code).toBe(
      FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.missingData,
    );
    if (result.verdict === "missing-data") {
      expect(result.missingFields).toEqual([
        { component: "digitalVtxSystem", field: "mount_patterns_mm" },
      ]);
    }
  });

  it("retourne un verdict missing-data quand la frame n'a pas de motif documenté pour ce type de montage", () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: null }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: ["20x20"] }),
    );

    expect(result.compatible).toBe(false);
    expect(result.verdict).toBe("missing-data");
    if (result.verdict === "missing-data") {
      expect(result.missingFields).toEqual([
        { component: "frame", field: "digital_vtx_mount_patterns_mm" },
      ]);
    }
  });

  it("retourne un verdict missing-data quand les deux motifs sont absents", () => {
    const result = checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications({ digital_vtx_mount_patterns_mm: null }),
      createDigitalVtxSystemSpecifications({ mount_patterns_mm: null }),
    );

    expect(result.compatible).toBe(false);
    expect(result.verdict).toBe("missing-data");
    if (result.verdict === "missing-data") {
      expect(result.missingFields).toHaveLength(2);
    }
  });

  it("ignore un autre champ système lorsque le motif ne change pas", () => {
    const frame = createFrameSpecifications({
      digital_vtx_mount_patterns_mm: ["20x20"],
    });
    const baseResult = checkFrameDigitalVtxSystemCompatibility(
      frame,
      createDigitalVtxSystemSpecifications({
        mount_patterns_mm: ["20x20"],
        system_brand: "DJI",
      }),
    );
    const changedResult = checkFrameDigitalVtxSystemCompatibility(
      frame,
      createDigitalVtxSystemSpecifications({
        mount_patterns_mm: ["20x20"],
        system_brand: "Walksnail",
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications de la frame", () => {
    const frame = createFrameSpecifications();
    const initialFrame = structuredClone(frame);

    checkFrameDigitalVtxSystemCompatibility(
      frame,
      createDigitalVtxSystemSpecifications(),
    );

    expect(frame).toEqual(initialFrame);
  });

  it("ne modifie pas les spécifications du système", () => {
    const system = createDigitalVtxSystemSpecifications();
    const initialSystem = structuredClone(system);

    checkFrameDigitalVtxSystemCompatibility(
      createFrameSpecifications(),
      system,
    );

    expect(system).toEqual(initialSystem);
  });

  describe("plusieurs entraxes côté système (O4 Air Unit Pro : 20x20 et 25.5x25.5)", () => {
    const o4 = createDigitalVtxSystemSpecifications({
      mount_patterns_mm: ["20x20", "25.5x25.5"],
    });

    it("est compatible dès qu'un entraxe correspond, quel que soit son rang", () => {
      const onlySecond = checkFrameDigitalVtxSystemCompatibility(
        createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["25.5x25.5"] }),
        o4,
      );
      const onlyFirst = checkFrameDigitalVtxSystemCompatibility(
        createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["30.5x30.5", "20x20"] }),
        o4,
      );

      expect(onlySecond.verdict).toBe("compatible");
      expect(onlySecond.matchingMountPatternMm).toBe("25.5x25.5");
      expect(onlyFirst.verdict).toBe("compatible");
      expect(onlyFirst.matchingMountPatternMm).toBe("20x20");
    });

    it("reste incompatible quand aucun entraxe ne correspond, et les liste tous", () => {
      const result = checkFrameDigitalVtxSystemCompatibility(
        createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["30.5x30.5"] }),
        o4,
      );

      expect(result.verdict).toBe("incompatible");
      expect(resolveCompatibilityMessage(testFrenchCompatTranslator, result)).toBe(
        "Aucun motif du système (20x20 mm, 25.5x25.5 mm) n’est accepté par la frame. Motifs acceptés : 30.5x30.5 mm.",
      );
      expect(resolveCompatibilityMessage(testEnglishCompatTranslator, result)).toBe(
        "None of the system's patterns (20x20 mm, 25.5x25.5 mm) is accepted by the frame. Accepted patterns: 30.5x30.5 mm.",
      );
    });

    it("nomme l'entraxe qui correspond (FR/EN)", () => {
      const result = checkFrameDigitalVtxSystemCompatibility(
        createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["25.5x25.5"] }),
        o4,
      );

      expect(resolveCompatibilityMessage(testFrenchCompatTranslator, result)).toBe(
        "Le motif 25.5x25.5 mm du système est accepté par la frame.",
      );
      expect(resolveCompatibilityMessage(testEnglishCompatTranslator, result)).toBe(
        "The system's 25.5x25.5 mm pattern is accepted by the frame.",
      );
    });
  });

  it("lit encore l'ancien champ à un seul entraxe (ligne pas encore migrée)", () => {
    const legacy = createDigitalVtxSystemSpecifications({
      mount_patterns_mm: undefined,
      mount_pattern_mm: "20x20",
    });

    expect(
      checkFrameDigitalVtxSystemCompatibility(
        createFrameSpecifications({ digital_vtx_mount_patterns_mm: ["20x20"] }),
        legacy,
      ).verdict,
    ).toBe("compatible");
  });
});

