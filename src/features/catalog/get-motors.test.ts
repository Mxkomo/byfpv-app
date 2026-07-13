import { describe, expect, it } from "vitest";
import {
  mapMotorRow,
  mapMotorRows,
  MotorSpecificationsValidationError,
  type ComponentMotorRow,
} from "./motor-catalog";

const validSpecifications = {
  stator_width_mm: 22,
  stator_height_mm: 7,
  kv: 1950,
  mount_pattern_mm: "16x16",
  propeller_mount_type: "standard-shaft",
  shaft_diameter_mm: 5,
  motor_weight_grams: 33,
  min_battery_cells: 4,
  max_battery_cells: 6,
};

function createMotorRow(
  overrides: Partial<ComponentMotorRow> = {},
): ComponentMotorRow {
  return {
    id: "motor-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo Motor 2207 1950KV",
    slug: "byfpv-demo-motor-2207-1950kv",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapMotorRow", () => {
  it("transforme une ligne Supabase valide", () => {
    const motor = mapMotorRow(createMotorRow());

    expect(motor.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const motor = mapMotorRow(
      createMotorRow({ image_url: "https://example.test/motor.webp" }),
    );

    expect(motor.imageUrl).toBe("https://example.test/motor.webp");
  });

  it("conserve les champs d'affichage attendus", () => {
    const motor = mapMotorRow(createMotorRow());

    expect(motor).toMatchObject({
      id: "motor-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo Motor 2207 1950KV",
      slug: "byfpv-demo-motor-2207-1950kv",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapMotorRow(
        createMotorRow({
          specifications: {
            ...validSpecifications,
            max_battery_cells: 3,
          },
        }),
      ),
    ).toThrow(MotorSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapMotorRow(
        createMotorRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "standard-shaft",
          },
        }),
      ),
    ).toThrow(MotorSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapMotorRow(
        createMotorRow({
          slug: "byfpv-demo-motor-invalid",
          specifications: {
            ...validSpecifications,
            kv: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(MotorSpecificationsValidationError);
    expect((caughtError as MotorSpecificationsValidationError).slug).toBe(
      "byfpv-demo-motor-invalid",
    );
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-motor-invalid",
    );
  });
});

describe("mapMotorRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createMotorRow({ id: "motor-a", model: "A" }),
      createMotorRow({ id: "motor-b", model: "B" }),
    ];

    expect(mapMotorRows(rows).map((motor) => motor.model)).toEqual(["A", "B"]);
  });

  it("accepte une liste vide", () => {
    expect(mapMotorRows([])).toEqual([]);
  });
});
