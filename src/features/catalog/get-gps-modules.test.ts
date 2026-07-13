import { describe, expect, it } from "vitest";
import {
  GpsModuleSpecificationsValidationError,
  mapGpsModuleRow,
  mapGpsModuleRows,
  type ComponentGpsModuleRow,
} from "./gps-module-catalog";

const validSpecifications = {
  module_type: "GPS",
  fc_connection: "UART",
  uart_count_required: 1,
  supported_constellations: "GPS+GLONASS",
  update_rate_hz: 5,
  position_accuracy_meters: 2.5,
  cold_start_time_seconds: 30,
  hot_start_time_seconds: 2,
  min_input_voltage_volts: 4.5,
  max_input_voltage_volts: 5.5,
  compass_supported: false,
  antenna_type: "Ceramic patch",
  gps_weight_grams: 4,
};

function createGpsModuleRow(
  overrides: Partial<ComponentGpsModuleRow> = {},
): ComponentGpsModuleRow {
  return {
    id: "gps-module-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo GPS Nano 5 Hz",
    slug: "byfpv-demo-gps-nano-5hz",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapGpsModuleRow", () => {
  it("transforme une ligne GPS valide", () => {
    const gpsModule = mapGpsModuleRow(createGpsModuleRow());

    expect(gpsModule.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const gpsModule = mapGpsModuleRow(
      createGpsModuleRow({
        image_url: "https://example.test/gps-module.webp",
      }),
    );

    expect(gpsModule.imageUrl).toBe(
      "https://example.test/gps-module.webp",
    );
  });

  it("conserve les champs d'affichage attendus", () => {
    const gpsModule = mapGpsModuleRow(createGpsModuleRow());

    expect(gpsModule).toMatchObject({
      id: "gps-module-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo GPS Nano 5 Hz",
      slug: "byfpv-demo-gps-nano-5hz",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapGpsModuleRow(
        createGpsModuleRow({
          specifications: {
            ...validSpecifications,
            max_input_voltage_volts: 4,
          },
        }),
      ),
    ).toThrow(GpsModuleSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapGpsModuleRow(
        createGpsModuleRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "fc-gps",
          },
        }),
      ),
    ).toThrow(GpsModuleSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapGpsModuleRow(
        createGpsModuleRow({
          slug: "byfpv-demo-gps-invalid",
          specifications: {
            ...validSpecifications,
            uart_count_required: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(GpsModuleSpecificationsValidationError);
    expect((caughtError as GpsModuleSpecificationsValidationError).slug).toBe(
      "byfpv-demo-gps-invalid",
    );
  });
});

describe("mapGpsModuleRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createGpsModuleRow({ id: "gps-module-a", model: "A" }),
      createGpsModuleRow({ id: "gps-module-b", model: "B" }),
    ];

    expect(mapGpsModuleRows(rows).map((gpsModule) => gpsModule.model)).toEqual(
      ["A", "B"],
    );
  });

  it("accepte une liste vide", () => {
    expect(mapGpsModuleRows([])).toEqual([]);
  });
});
