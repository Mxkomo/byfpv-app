import { describe, expect, it } from "vitest";
import {
  EscSpecificationsValidationError,
  mapEscRow,
  mapEscRows,
  type ComponentEscRow,
} from "./esc-catalog";

const validSpecifications = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 45,
  burst_current_amps: 55,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "20x20",
  firmware: "AM32",
  power_connector_type: "XT60",
  esc_weight_grams: 14,
};

function createEscRow(overrides: Partial<ComponentEscRow> = {}): ComponentEscRow {
  return {
    id: "esc-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo ESC 45A 3-6S 20x20",
    slug: "byfpv-demo-esc-45a-3-6s-20x20",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapEscRow", () => {
  it("transforme une ligne ESC valide", () => {
    const esc = mapEscRow(createEscRow());

    expect(esc.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const esc = mapEscRow(
      createEscRow({ image_url: "https://example.test/esc.webp" }),
    );

    expect(esc.imageUrl).toBe("https://example.test/esc.webp");
  });

  it("conserve les champs d'affichage attendus", () => {
    const esc = mapEscRow(createEscRow());

    expect(esc).toMatchObject({
      id: "esc-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo ESC 45A 3-6S 20x20",
      slug: "byfpv-demo-esc-45a-3-6s-20x20",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapEscRow(
        createEscRow({
          specifications: {
            ...validSpecifications,
            burst_current_amps: 30,
          },
        }),
      ),
    ).toThrow(EscSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapEscRow(
        createEscRow({
          specifications: {
            ...validSpecifications,
            calculated_power_watts: 1200,
          },
        }),
      ),
    ).toThrow(EscSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapEscRow(
        createEscRow({
          slug: "byfpv-demo-esc-invalid",
          specifications: {
            ...validSpecifications,
            max_battery_cells: 2,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(EscSpecificationsValidationError);
    expect((caughtError as EscSpecificationsValidationError).slug).toBe(
      "byfpv-demo-esc-invalid",
    );
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-esc-invalid",
    );
  });
});

describe("mapEscRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createEscRow({ id: "esc-a", model: "A" }),
      createEscRow({ id: "esc-b", model: "B" }),
    ];

    expect(mapEscRows(rows).map((esc) => esc.model)).toEqual(["A", "B"]);
  });

  it("accepte une liste vide", () => {
    expect(mapEscRows([])).toEqual([]);
  });
});
