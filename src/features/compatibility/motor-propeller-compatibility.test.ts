import { describe, expect, it } from "vitest";
import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";
import {
  MOTOR_PROPELLER_COMPATIBILITY_CODES,
  checkMotorPropellerCompatibility,
} from "./motor-propeller-compatibility";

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

describe("checkMotorPropellerCompatibility", () => {
  it("indique que t-mount avec t-mount est compatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "t-mount" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique que standard-shaft avec standard-shaft est compatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "standard-shaft" }),
      createPropellerSpecifications({ mount_type: "standard-shaft" }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique que t-mount avec standard-shaft est incompatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "standard-shaft" }),
    );

    expect(result.compatible).toBe(false);
  });

  it("indique que standard-shaft avec t-mount est incompatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "standard-shaft" }),
      createPropellerSpecifications({ mount_type: "t-mount" }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible attendu", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "t-mount" }),
    );

    expect(result.code).toBe(MOTOR_PROPELLER_COMPATIBILITY_CODES.fitsMotor);
  });

  it("retourne le code incompatible attendu", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "standard-shaft" }),
    );

    expect(result.code).toBe(
      MOTOR_PROPELLER_COMPATIBILITY_CODES.doesNotFitMotor,
    );
  });

  it("retourne le type de montage moteur", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "t-mount" }),
    );

    expect(result.motorPropellerMountType).toBe("t-mount");
  });

  it("retourne le type de montage hélice", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "standard-shaft" }),
      createPropellerSpecifications({ mount_type: "standard-shaft" }),
    );

    expect(result.propellerMountType).toBe("standard-shaft");
  });

  it("inclut les deux types dans le message compatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "t-mount" }),
    );

    expect(result.message).toContain("t-mount");
    expect(result.message).toContain("compatible");
  });

  it("inclut les deux types dans le message incompatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "standard-shaft" }),
    );

    expect(result.message).toContain("t-mount");
    expect(result.message).toContain("standard-shaft");
    expect(result.message).toContain("ne correspondent pas");
  });

  it("utilise une comparaison exacte entre T-MOUNT et t-mount", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "T-MOUNT" }),
      createPropellerSpecifications({ mount_type: "t-mount" }),
    );

    expect(result.compatible).toBe(false);
  });

  it("ignore le KV lorsque le type de montage moteur ne change pas", () => {
    const propeller = createPropellerSpecifications({ mount_type: "t-mount" });
    const baseResult = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount", kv: 3200 }),
      propeller,
    );
    const changedResult = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount", kv: 3800 }),
      propeller,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le poids moteur lorsque le type de montage moteur ne change pas", () => {
    const propeller = createPropellerSpecifications({ mount_type: "t-mount" });
    const baseResult = checkMotorPropellerCompatibility(
      createMotorSpecifications({
        propeller_mount_type: "t-mount",
        motor_weight_grams: 9.2,
      }),
      propeller,
    );
    const changedResult = checkMotorPropellerCompatibility(
      createMotorSpecifications({
        propeller_mount_type: "t-mount",
        motor_weight_grams: 13.8,
      }),
      propeller,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le diamètre d'hélice lorsque son type de montage ne change pas", () => {
    const motor = createMotorSpecifications({
      propeller_mount_type: "standard-shaft",
    });
    const baseResult = checkMotorPropellerCompatibility(
      motor,
      createPropellerSpecifications({
        mount_type: "standard-shaft",
        diameter_inches: 5,
      }),
    );
    const changedResult = checkMotorPropellerCompatibility(
      motor,
      createPropellerSpecifications({
        mount_type: "standard-shaft",
        diameter_inches: 6,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le pas d'hélice lorsque son type de montage ne change pas", () => {
    const motor = createMotorSpecifications({
      propeller_mount_type: "standard-shaft",
    });
    const baseResult = checkMotorPropellerCompatibility(
      motor,
      createPropellerSpecifications({
        mount_type: "standard-shaft",
        pitch_inches: 3.8,
      }),
    );
    const changedResult = checkMotorPropellerCompatibility(
      motor,
      createPropellerSpecifications({
        mount_type: "standard-shaft",
        pitch_inches: 4.6,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications du moteur", () => {
    const motor = createMotorSpecifications();
    const initialMotor = structuredClone(motor);

    checkMotorPropellerCompatibility(motor, createPropellerSpecifications());

    expect(motor).toEqual(initialMotor);
  });

  it("ne modifie pas les spécifications de l'hélice", () => {
    const propeller = createPropellerSpecifications();
    const initialPropeller = structuredClone(propeller);

    checkMotorPropellerCompatibility(createMotorSpecifications(), propeller);

    expect(propeller).toEqual(initialPropeller);
  });

  it("lie compatible true uniquement au code compatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "t-mount" }),
    );

    expect(result).toMatchObject({
      compatible: true,
      code: MOTOR_PROPELLER_COMPATIBILITY_CODES.fitsMotor,
    });
  });

  it("lie compatible false uniquement au code incompatible", () => {
    const result = checkMotorPropellerCompatibility(
      createMotorSpecifications({ propeller_mount_type: "t-mount" }),
      createPropellerSpecifications({ mount_type: "standard-shaft" }),
    );

    expect(result).toMatchObject({
      compatible: false,
      code: MOTOR_PROPELLER_COMPATIBILITY_CODES.doesNotFitMotor,
    });
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand le type de montage de l'hélice est null", () => {
      const result = checkMotorPropellerCompatibility(
        createMotorSpecifications(),
        { ...createPropellerSpecifications(), mount_type: null },
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        MOTOR_PROPELLER_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "propeller", field: "mount_type" },
        ]);
      }
    });
  });
});
