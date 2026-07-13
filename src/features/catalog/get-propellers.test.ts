import { describe, expect, it } from "vitest";
import {
  mapPropellerRow,
  mapPropellerRows,
  PropellerSpecificationsValidationError,
  type ComponentPropellerRow,
} from "./propeller-catalog";

const validSpecifications = {
  diameter_inches: 5,
  pitch_inches: 4.3,
  blade_count: 3,
  shaft_hole_mm: 5,
  hub_thickness_mm: 6.2,
  material: "polycarbonate",
  mount_type: "standard-shaft",
  propeller_weight_grams: 4.8,
};

function createPropellerRow(
  overrides: Partial<ComponentPropellerRow> = {},
): ComponentPropellerRow {
  return {
    id: "propeller-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo Propeller 5 Inch Balanced",
    slug: "byfpv-demo-propeller-5-inch-balanced",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapPropellerRow", () => {
  it("transforme une ligne Supabase valide", () => {
    const propeller = mapPropellerRow(createPropellerRow());

    expect(propeller.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const propeller = mapPropellerRow(
      createPropellerRow({ image_url: "https://example.test/propeller.webp" }),
    );

    expect(propeller.imageUrl).toBe("https://example.test/propeller.webp");
  });

  it("conserve les champs d'affichage attendus", () => {
    const propeller = mapPropellerRow(createPropellerRow());

    expect(propeller).toMatchObject({
      id: "propeller-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo Propeller 5 Inch Balanced",
      slug: "byfpv-demo-propeller-5-inch-balanced",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapPropellerRow(
        createPropellerRow({
          specifications: {
            ...validSpecifications,
            diameter_inches: -5,
          },
        }),
      ),
    ).toThrow(PropellerSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapPropellerRow(
        createPropellerRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "5-inch-frame",
          },
        }),
      ),
    ).toThrow(PropellerSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapPropellerRow(
        createPropellerRow({
          slug: "byfpv-demo-propeller-invalid",
          specifications: {
            ...validSpecifications,
            pitch_inches: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(PropellerSpecificationsValidationError);
    expect((caughtError as PropellerSpecificationsValidationError).slug).toBe(
      "byfpv-demo-propeller-invalid",
    );
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-propeller-invalid",
    );
  });
});

describe("mapPropellerRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createPropellerRow({ id: "propeller-a", model: "A" }),
      createPropellerRow({ id: "propeller-b", model: "B" }),
    ];

    expect(mapPropellerRows(rows).map((propeller) => propeller.model)).toEqual([
      "A",
      "B",
    ]);
  });

  it("accepte une liste vide", () => {
    expect(mapPropellerRows([])).toEqual([]);
  });
});
