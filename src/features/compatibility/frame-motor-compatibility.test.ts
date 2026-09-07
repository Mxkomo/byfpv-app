import { describe, expect, it } from "vitest";
import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import {
  FRAME_MOTOR_COMPATIBILITY_CODES,
  checkFrameMotorCompatibility,
} from "./frame-motor-compatibility";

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
  digital_vtx_mount_patterns_mm: null,
  ...overrides,
});

const createMotorSpecifications = (
  overrides: Partial<MotorSpecifications> = {},
): MotorSpecifications => ({
  stator_width_mm: 22,
  stator_height_mm: 7,
  kv: 1950,
  mount_pattern_mm: "16x16",
  propeller_mount_type: "standard-shaft",
  shaft_diameter_mm: 5,
  motor_weight_grams: 33,
  min_battery_cells: 4,
  max_battery_cells: 6,
  ...overrides,
});

describe("checkFrameMotorCompatibility", () => {
  it("indique qu'un motif moteur présent dans la liste est compatible", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16", "19x19"] }),
      createMotorSpecifications({ mount_pattern_mm: "16x16" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte un motif moteur égal au premier élément", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16", "19x19"] }),
      createMotorSpecifications({ mount_pattern_mm: "16x16" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte un motif moteur égal au dernier élément", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16", "19x19"] }),
      createMotorSpecifications({ mount_pattern_mm: "19x19" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("refuse un motif moteur absent", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16", "19x19"] }),
      createMotorSpecifications({ mount_pattern_mm: "12x12" }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte une frame avec un seul motif correspondant", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["12x12"] }),
      createMotorSpecifications({ mount_pattern_mm: "12x12" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("retourne le code compatible attendu", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications(),
      createMotorSpecifications({ mount_pattern_mm: "16x16" }),
    );

    expect(result.code).toBe(FRAME_MOTOR_COMPATIBILITY_CODES.fitsFrame);
  });

  it("retourne le code incompatible attendu", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications(),
      createMotorSpecifications({ mount_pattern_mm: "12x12" }),
    );

    expect(result.code).toBe(
      FRAME_MOTOR_COMPATIBILITY_CODES.notSupportedByFrame,
    );
  });

  it("retourne le motif moteur évalué", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications(),
      createMotorSpecifications({ mount_pattern_mm: "19x19" }),
    );

    expect(result.motorMountPatternMm).toBe("19x19");
  });

  it("retourne la liste des motifs frame évalués", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16", "19x19"] }),
      createMotorSpecifications(),
    );

    expect(result.frameMotorMountPatternsMm).toEqual(["16x16", "19x19"]);
  });

  it("inclut le motif moteur et mm dans le message compatible", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications(),
      createMotorSpecifications({ mount_pattern_mm: "16x16" }),
    );

    expect(result.message).toContain("16x16 mm");
    expect(result.message).toContain("accepté");
  });

  it("inclut le motif moteur et les motifs acceptés dans le message incompatible", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16", "19x19"] }),
      createMotorSpecifications({ mount_pattern_mm: "12x12" }),
    );

    expect(result.message).toContain("12x12 mm");
    expect(result.message).toContain("16x16 mm");
    expect(result.message).toContain("19x19 mm");
  });

  it("ne dépend pas de l'ordre des motifs de frame", () => {
    const motor = createMotorSpecifications({ mount_pattern_mm: "19x19" });
    const baseResult = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16", "19x19"] }),
      motor,
    );
    const reorderedResult = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["19x19", "16x16"] }),
      motor,
    );

    expect(reorderedResult.compatible).toBe(baseResult.compatible);
    expect(reorderedResult.code).toBe(baseResult.code);
  });

  it("ignore le KV lorsque le motif moteur ne change pas", () => {
    const frame = createFrameSpecifications();
    const baseResult = checkFrameMotorCompatibility(
      frame,
      createMotorSpecifications({ mount_pattern_mm: "16x16", kv: 1950 }),
    );
    const changedResult = checkFrameMotorCompatibility(
      frame,
      createMotorSpecifications({ mount_pattern_mm: "16x16", kv: 2450 }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore un autre champ moteur lorsque le motif ne change pas", () => {
    const frame = createFrameSpecifications();
    const baseResult = checkFrameMotorCompatibility(
      frame,
      createMotorSpecifications({
        mount_pattern_mm: "16x16",
        motor_weight_grams: 33,
      }),
    );
    const changedResult = checkFrameMotorCompatibility(
      frame,
      createMotorSpecifications({
        mount_pattern_mm: "16x16",
        motor_weight_grams: 42,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore un autre champ frame lorsque la liste de motifs ne change pas", () => {
    const motor = createMotorSpecifications({ mount_pattern_mm: "16x16" });
    const baseResult = checkFrameMotorCompatibility(
      createFrameSpecifications({
        motor_mount_patterns_mm: ["16x16", "19x19"],
        frame_format: "freestyle-x",
        digital_vtx_mount_patterns_mm: null,
      }),
      motor,
    );
    const changedResult = checkFrameMotorCompatibility(
      createFrameSpecifications({
        motor_mount_patterns_mm: ["16x16", "19x19"],
        frame_format: "long-range-deadcat",
        digital_vtx_mount_patterns_mm: null,
      }),
      motor,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications de la frame", () => {
    const frame = createFrameSpecifications();
    const initialFrame = structuredClone(frame);

    checkFrameMotorCompatibility(frame, createMotorSpecifications());

    expect(frame).toEqual(initialFrame);
  });

  it("ne modifie pas les spécifications du moteur", () => {
    const motor = createMotorSpecifications();
    const initialMotor = structuredClone(motor);

    checkFrameMotorCompatibility(createFrameSpecifications(), motor);

    expect(motor).toEqual(initialMotor);
  });

  it('ignore une différence de casse entre "16X16" et "16x16"', () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16x16"] }),
      createMotorSpecifications({ mount_pattern_mm: "16X16" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte 16x16 et 16.5x16.5 comme le même montage (notations équivalentes)", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16.5x16.5"] }),
      createMotorSpecifications({ mount_pattern_mm: "16x16" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte 19x19 et 19.5x19.5 comme le même montage", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["19x19"] }),
      createMotorSpecifications({ mount_pattern_mm: "19.5x19.5" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("continue de refuser deux motifs réellement différents malgré la normalisation", () => {
    const result = checkFrameMotorCompatibility(
      createFrameSpecifications({ motor_mount_patterns_mm: ["16.5x16.5"] }),
      createMotorSpecifications({ mount_pattern_mm: "19x19" }),
    );

    expect(result.compatible).toBe(false);
  });
});
