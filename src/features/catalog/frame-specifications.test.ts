import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  FrameSpecificationsSchema,
  parseFrameSpecifications,
  safeParseFrameSpecifications,
  type FrameSpecifications,
} from "./frame-specifications";

const demoFrameSpecifications = [
  {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 118,
    frame_format: "freestyle-x",
    digital_vtx_mount_patterns_mm: null,
  },
  {
    wheelbase_mm: 185,
    max_prop_size_inches: 3.5,
    motor_mount_patterns_mm: ["12x12", "16x16"],
    stack_mount_patterns_mm: ["20x20", "25.5x25.5"],
    camera_widths_mm: [14, 19],
    frame_weight_grams: 82,
    frame_format: "compact-deadcat",
    digital_vtx_mount_patterns_mm: null,
  },
  {
    wheelbase_mm: 230,
    max_prop_size_inches: 5.1,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 124,
    frame_format: "freestyle-stretched-x",
    digital_vtx_mount_patterns_mm: null,
  },
  {
    wheelbase_mm: 210,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16"],
    stack_mount_patterns_mm: ["20x20", "25.5x25.5"],
    camera_widths_mm: [14, 19],
    frame_weight_grams: 94,
    frame_format: "lightweight-x",
    digital_vtx_mount_patterns_mm: null,
  },
  {
    wheelbase_mm: 255,
    max_prop_size_inches: 6,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 148,
    frame_format: "long-range-deadcat",
    digital_vtx_mount_patterns_mm: null,
  },
  {
    wheelbase_mm: 250,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20, 22],
    frame_weight_grams: 138,
    frame_format: "cinematic-wide-x",
    digital_vtx_mount_patterns_mm: null,
  },
] satisfies FrameSpecifications[];

const validFrameSpecifications = demoFrameSpecifications[0];

describe("FrameSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(FrameSpecificationsSchema.safeParse(validFrameSpecifications).success).toBe(
      true,
    );
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutWheelbase = {
      max_prop_size_inches: validFrameSpecifications.max_prop_size_inches,
      motor_mount_patterns_mm: validFrameSpecifications.motor_mount_patterns_mm,
      stack_mount_patterns_mm: validFrameSpecifications.stack_mount_patterns_mm,
      camera_widths_mm: validFrameSpecifications.camera_widths_mm,
      frame_weight_grams: validFrameSpecifications.frame_weight_grams,
      frame_format: validFrameSpecifications.frame_format,
      digital_vtx_mount_patterns_mm: null,
    };

    expect(safeParseFrameSpecifications(withoutWheelbase).success).toBe(false);
  });

  it("refuse une valeur numérique négative", () => {
    const result = safeParseFrameSpecifications({
      ...validFrameSpecifications,
      frame_weight_grams: -95,
    });

    expect(result.success).toBe(false);
  });

  it("refuse un tableau vide", () => {
    const result = safeParseFrameSpecifications({
      ...validFrameSpecifications,
      motor_mount_patterns_mm: [],
    });

    expect(result.success).toBe(false);
  });

  it("refuse une valeur du mauvais type dans un tableau", () => {
    const result = safeParseFrameSpecifications({
      ...validFrameSpecifications,
      camera_widths_mm: [19, "20"],
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire inattendue", () => {
    const result = safeParseFrameSpecifications({
      ...validFrameSpecifications,
      unexpected_field: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseFrameSpecifications retourne des données typées pour un objet valide", () => {
    const parsed = parseFrameSpecifications(validFrameSpecifications);

    expect(parsed.frame_format).toBe("freestyle-x");
    expect(parsed.motor_mount_patterns_mm).toContain("16x16");
  });

  it("parseFrameSpecifications lève une erreur Zod pour un objet invalide", () => {
    expect(() =>
      parseFrameSpecifications({
        ...validFrameSpecifications,
        max_prop_size_inches: 0,
      }),
    ).toThrow(ZodError);
  });

  it("valide les fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoFrameSpecifications) {
      expect(FrameSpecificationsSchema.safeParse(specifications).success).toBe(
        true,
      );
    }
  });

  it("accepte frame_weight_grams, camera_widths_mm et frame_format à null (non communiqué)", () => {
    const result = safeParseFrameSpecifications({
      ...validFrameSpecifications,
      camera_widths_mm: null,
      frame_weight_grams: null,
      frame_format: null,
      digital_vtx_mount_patterns_mm: null,
    });

    expect(result.success).toBe(true);
  });

  it("refuse toujours un tableau vide (distinct de null) pour camera_widths_mm", () => {
    const result = safeParseFrameSpecifications({
      ...validFrameSpecifications,
      camera_widths_mm: [],
    });

    expect(result.success).toBe(false);
  });

  it("refuse toujours wheelbase_mm et max_prop_size_inches à null", () => {
    expect(
      safeParseFrameSpecifications({
        ...validFrameSpecifications,
        wheelbase_mm: null,
      }).success,
    ).toBe(false);
    expect(
      safeParseFrameSpecifications({
        ...validFrameSpecifications,
        max_prop_size_inches: null,
      }).success,
    ).toBe(false);
  });
});
