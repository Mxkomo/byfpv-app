import { describe, expect, it } from "vitest";
import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";
import {
  FRAME_PROPELLER_COMPATIBILITY_CODES,
  checkFramePropellerCompatibility,
} from "./frame-propeller-compatibility";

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

const createPropellerSpecifications = (
  overrides: Partial<PropellerSpecifications> = {},
): PropellerSpecifications => ({
  diameter_inches: 5,
  pitch_inches: 3.8,
  blade_count: 3,
  shaft_hole_mm: 5,
  hub_thickness_mm: 6.8,
  material: "polycarbonate",
  mount_type: "standard-shaft",
  propeller_weight_grams: 4.8,
  ...overrides,
});

describe("checkFramePropellerCompatibility", () => {
  it("indique qu'une hélice plus petite que la limite est compatible", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 4 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une hélice exactement égale à la limite est compatible", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 5 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une hélice plus grande que la limite est incompatible", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 6 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte une valeur décimale inférieure à la limite", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 3.5 }),
      createPropellerSpecifications({ diameter_inches: 3.49 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte avec avertissement une valeur décimale légèrement supérieure à la limite", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 3.5 }),
      createPropellerSpecifications({ diameter_inches: 3.51 }),
    );

    expect(result.compatible).toBe(true);
    expect(result.verdict).toBe("warning");
  });

  describe("marge de tolérance de +0.3 pouce", () => {
    it("reste compatible sans avertissement exactement à la limite officielle", () => {
      const result = checkFramePropellerCompatibility(
        createFrameSpecifications({ max_prop_size_inches: 5 }),
        createPropellerSpecifications({ diameter_inches: 5 }),
      );

      expect(result.compatible).toBe(true);
      expect(result.verdict).toBe("compatible");
      expect(result.code).toBe(FRAME_PROPELLER_COMPATIBILITY_CODES.fitsFrame);
    });

    it("accepte avec avertissement une hélice 5.1\" sur une frame 5\" (dans la marge)", () => {
      const result = checkFramePropellerCompatibility(
        createFrameSpecifications({ max_prop_size_inches: 5 }),
        createPropellerSpecifications({ diameter_inches: 5.1 }),
      );

      expect(result.compatible).toBe(true);
      expect(result.verdict).toBe("warning");
      expect(result.code).toBe(
        FRAME_PROPELLER_COMPATIBILITY_CODES.exceedsFrameLimitWithinTolerance,
      );
      if (result.verdict !== "warning") throw new Error("unreachable");
      expect(result.warningMessages[0]).toContain("5 pouces");
      expect(result.warningMessages[0]).toContain("montage moteur");
    });

    it("accepte avec avertissement une hélice pile à la limite haute de la marge (+0.3 pouce)", () => {
      const result = checkFramePropellerCompatibility(
        createFrameSpecifications({ max_prop_size_inches: 5 }),
        createPropellerSpecifications({ diameter_inches: 5.3 }),
      );

      expect(result.compatible).toBe(true);
      expect(result.verdict).toBe("warning");
    });

    it("refuse strictement une hélice juste au-dessus de la marge (+0.31 pouce)", () => {
      const result = checkFramePropellerCompatibility(
        createFrameSpecifications({ max_prop_size_inches: 5 }),
        createPropellerSpecifications({ diameter_inches: 5.31 }),
      );

      expect(result.compatible).toBe(false);
      expect(result.verdict).toBe("incompatible");
    });

    it("refuse strictement une hélice 5.5\" sur une frame 5\" (nettement hors marge)", () => {
      const result = checkFramePropellerCompatibility(
        createFrameSpecifications({ max_prop_size_inches: 5 }),
        createPropellerSpecifications({ diameter_inches: 5.5 }),
      );

      expect(result.compatible).toBe(false);
      expect(result.verdict).toBe("incompatible");
      expect(result.code).toBe(
        FRAME_PROPELLER_COMPATIBILITY_CODES.exceedsFrameLimit,
      );
    });

    it("refuse toujours une hélice 6\" sur une frame 5\" (largement hors marge)", () => {
      const result = checkFramePropellerCompatibility(
        createFrameSpecifications({ max_prop_size_inches: 5 }),
        createPropellerSpecifications({ diameter_inches: 6 }),
      );

      expect(result.compatible).toBe(false);
      expect(result.verdict).toBe("incompatible");
    });
  });

  it("retourne le code compatible attendu", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 5 }),
    );

    expect(result.code).toBe(
      FRAME_PROPELLER_COMPATIBILITY_CODES.fitsFrame,
    );
  });

  it("retourne le code incompatible attendu", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 6 }),
    );

    expect(result.code).toBe(
      FRAME_PROPELLER_COMPATIBILITY_CODES.exceedsFrameLimit,
    );
  });

  it("retourne les deux dimensions évaluées", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 4 }),
    );

    expect(result.frameMaxPropSizeInches).toBe(5);
    expect(result.propellerDiameterInches).toBe(4);
  });

  it("inclut les valeurs et les unités dans le message compatible", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 4 }),
    );

    expect(result.message).toContain("4 pouces");
    expect(result.message).toContain("5 pouces");
  });

  it("inclut les valeurs et les unités dans le message incompatible", () => {
    const result = checkFramePropellerCompatibility(
      createFrameSpecifications({ max_prop_size_inches: 5 }),
      createPropellerSpecifications({ diameter_inches: 6 }),
    );

    expect(result.message).toContain("6 pouces");
    expect(result.message).toContain("5 pouces");
  });

  it("ne modifie pas les spécifications de la frame", () => {
    const frame = createFrameSpecifications();
    const initialFrame = structuredClone(frame);

    checkFramePropellerCompatibility(frame, createPropellerSpecifications());

    expect(frame).toEqual(initialFrame);
  });

  it("ne modifie pas les spécifications de l'hélice", () => {
    const propeller = createPropellerSpecifications();
    const initialPropeller = structuredClone(propeller);

    checkFramePropellerCompatibility(createFrameSpecifications(), propeller);

    expect(propeller).toEqual(initialPropeller);
  });

  it("ignore pitch_inches et blade_count lorsque diameter_inches ne change pas", () => {
    const frame = createFrameSpecifications({ max_prop_size_inches: 5 });
    const baseResult = checkFramePropellerCompatibility(
      frame,
      createPropellerSpecifications({
        diameter_inches: 5,
        pitch_inches: 3.8,
        blade_count: 3,
      }),
    );
    const changedResult = checkFramePropellerCompatibility(
      frame,
      createPropellerSpecifications({
        diameter_inches: 5,
        pitch_inches: 4.6,
        blade_count: 2,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore les autres champs de frame lorsque max_prop_size_inches ne change pas", () => {
    const propeller = createPropellerSpecifications({ diameter_inches: 5 });
    const baseResult = checkFramePropellerCompatibility(
      createFrameSpecifications({
        max_prop_size_inches: 5,
        frame_format: "freestyle-x",
        digital_vtx_mount_patterns_mm: null,
        frame_weight_grams: 118,
      }),
      propeller,
    );
    const changedResult = checkFramePropellerCompatibility(
      createFrameSpecifications({
        max_prop_size_inches: 5,
        frame_format: "long-range-deadcat",
        digital_vtx_mount_patterns_mm: null,
        frame_weight_grams: 148,
      }),
      propeller,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });
});
