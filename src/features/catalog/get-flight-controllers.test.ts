import { describe, expect, it } from "vitest";
import {
  FlightControllerSpecificationsValidationError,
  mapFlightControllerRow,
  mapFlightControllerRows,
  type ComponentFlightControllerRow,
} from "./flight-controller-catalog";

const validSpecifications = {
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "ICM42688P",
  uart_count: 5,
  motor_output_count: 4,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "20x20",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: false,
  fc_weight_grams: 6.5,
};

function createFlightControllerRow(
  overrides: Partial<ComponentFlightControllerRow> = {},
): ComponentFlightControllerRow {
  return {
    id: "fc-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo FC F405 20x20 3-6S",
    slug: "byfpv-demo-fc-f405-20x20-3-6s",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapFlightControllerRow", () => {
  it("transforme une ligne FC valide", () => {
    const flightController = mapFlightControllerRow(
      createFlightControllerRow(),
    );

    expect(flightController.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const flightController = mapFlightControllerRow(
      createFlightControllerRow({
        image_url: "https://example.test/flight-controller.webp",
      }),
    );

    expect(flightController.imageUrl).toBe(
      "https://example.test/flight-controller.webp",
    );
  });

  it("conserve les champs d'affichage attendus", () => {
    const flightController = mapFlightControllerRow(
      createFlightControllerRow(),
    );

    expect(flightController).toMatchObject({
      id: "fc-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo FC F405 20x20 3-6S",
      slug: "byfpv-demo-fc-f405-20x20-3-6s",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapFlightControllerRow(
        createFlightControllerRow({
          specifications: {
            ...validSpecifications,
            max_battery_cells: 2,
          },
        }),
      ),
    ).toThrow(FlightControllerSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapFlightControllerRow(
        createFlightControllerRow({
          specifications: {
            ...validSpecifications,
            calculated_voltage: "22.2 V",
          },
        }),
      ),
    ).toThrow(FlightControllerSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapFlightControllerRow(
        createFlightControllerRow({
          slug: "byfpv-demo-fc-invalid",
          specifications: {
            ...validSpecifications,
            uart_count: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(
      FlightControllerSpecificationsValidationError,
    );
    expect(
      (caughtError as FlightControllerSpecificationsValidationError).slug,
    ).toBe("byfpv-demo-fc-invalid");
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-fc-invalid",
    );
  });
});

describe("mapFlightControllerRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createFlightControllerRow({ id: "fc-a", model: "A" }),
      createFlightControllerRow({ id: "fc-b", model: "B" }),
    ];

    expect(
      mapFlightControllerRows(rows).map(
        (flightController) => flightController.model,
      ),
    ).toEqual(["A", "B"]);
  });

  it("accepte une liste vide", () => {
    expect(mapFlightControllerRows([])).toEqual([]);
  });
});
