import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  PropellerSpecificationsSchema,
  parsePropellerSpecifications,
  safeParsePropellerSpecifications,
  type PropellerSpecifications,
} from "./propeller-specifications";

const demoPropellerSpecifications = [
  {
    diameter_inches: 3,
    pitch_inches: 2.8,
    blade_count: 3,
    shaft_hole_mm: 1.5,
    hub_thickness_mm: 5,
    material: "polycarbonate",
    mount_type: "t-mount",
  },
  {
    diameter_inches: 3.5,
    pitch_inches: 2.9,
    blade_count: 3,
    shaft_hole_mm: 1.5,
    hub_thickness_mm: 5.2,
    material: "polycarbonate",
    mount_type: "t-mount",
  },
  {
    diameter_inches: 4,
    pitch_inches: 3.2,
    blade_count: 3,
    shaft_hole_mm: 1.5,
    hub_thickness_mm: 5.4,
    material: "polycarbonate",
    mount_type: "t-mount",
  },
  {
    diameter_inches: 5,
    pitch_inches: 3.8,
    blade_count: 3,
    shaft_hole_mm: 5,
    hub_thickness_mm: 6.8,
    material: "polycarbonate",
    mount_type: "standard-shaft",
  },
  {
    diameter_inches: 5,
    pitch_inches: 4.6,
    blade_count: 3,
    shaft_hole_mm: 5,
    hub_thickness_mm: 7,
    material: "polycarbonate",
    mount_type: "standard-shaft",
  },
  {
    diameter_inches: 6,
    pitch_inches: 3.5,
    blade_count: 2,
    shaft_hole_mm: 5,
    hub_thickness_mm: 7.4,
    material: "polycarbonate",
    mount_type: "standard-shaft",
  },
] satisfies PropellerSpecifications[];

const validPropellerSpecifications = demoPropellerSpecifications[0];

describe("PropellerSpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      PropellerSpecificationsSchema.safeParse(validPropellerSpecifications)
        .success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutDiameter = {
      pitch_inches: validPropellerSpecifications.pitch_inches,
      blade_count: validPropellerSpecifications.blade_count,
      shaft_hole_mm: validPropellerSpecifications.shaft_hole_mm,
      hub_thickness_mm: validPropellerSpecifications.hub_thickness_mm,
      material: validPropellerSpecifications.material,
      mount_type: validPropellerSpecifications.mount_type,
    };

    expect(safeParsePropellerSpecifications(withoutDiameter).success).toBe(
      false,
    );
  });

  it("refuse diameter_inches égal à zéro", () => {
    const result = safeParsePropellerSpecifications({
      ...validPropellerSpecifications,
      diameter_inches: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse pitch_inches négatif", () => {
    const result = safeParsePropellerSpecifications({
      ...validPropellerSpecifications,
      pitch_inches: -2.8,
    });

    expect(result.success).toBe(false);
  });

  it("refuse blade_count décimal", () => {
    const result = safeParsePropellerSpecifications({
      ...validPropellerSpecifications,
      blade_count: 2.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse blade_count négatif", () => {
    const result = safeParsePropellerSpecifications({
      ...validPropellerSpecifications,
      blade_count: -3,
    });

    expect(result.success).toBe(false);
  });

  it("refuse material vide après trim", () => {
    const result = safeParsePropellerSpecifications({
      ...validPropellerSpecifications,
      material: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse mount_type vide", () => {
    const result = safeParsePropellerSpecifications({
      ...validPropellerSpecifications,
      mount_type: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParsePropellerSpecifications({
      ...validPropellerSpecifications,
      unexpected_field: true,
    });

    expect(result.success).toBe(false);
  });

  it("parsePropellerSpecifications retourne des données typées", () => {
    const parsed = parsePropellerSpecifications(validPropellerSpecifications);

    expect(parsed.diameter_inches).toBe(3);
    expect(parsed.mount_type).toBe("t-mount");
  });

  it("parsePropellerSpecifications lève une ZodError sur un objet invalide", () => {
    expect(() =>
      parsePropellerSpecifications({
        ...validPropellerSpecifications,
        shaft_hole_mm: 0,
      }),
    ).toThrow(ZodError);
  });

  it("valide les six fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoPropellerSpecifications) {
      expect(
        PropellerSpecificationsSchema.safeParse(specifications).success,
      ).toBe(true);
    }
  });
});
