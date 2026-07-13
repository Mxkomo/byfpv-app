import { describe, expect, it } from "vitest";
import {
  BuzzerSpecificationsValidationError,
  mapBuzzerRow,
  mapBuzzerRows,
  type ComponentBuzzerRow,
} from "./buzzer-catalog";

const validSpecifications = {
  buzzer_type: "Autonomous lost model buzzer",
  power_source: "Main battery with backup cell",
  min_battery_cells: 2,
  max_battery_cells: 4,
  control_interface: "Flight controller buzzer pad",
  self_powered: true,
  backup_battery_capacity_mah: 20,
  backup_runtime_minutes: 20,
  sound_level_db: 85,
  lost_model_alarm_supported: true,
  low_voltage_alarm_supported: true,
  mounting_style: "Adhesive pad",
  buzzer_weight_grams: 2.5,
};

function createBuzzerRow(
  overrides: Partial<ComponentBuzzerRow> = {},
): ComponentBuzzerRow {
  return {
    id: "buzzer-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo Buzzer Nano Backup 2-4S",
    slug: "byfpv-demo-buzzer-nano-backup-2-4s",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapBuzzerRow", () => {
  it("transforme une ligne buzzer valide", () => {
    const buzzer = mapBuzzerRow(createBuzzerRow());

    expect(buzzer.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const buzzer = mapBuzzerRow(
      createBuzzerRow({
        image_url: "https://example.test/buzzer.webp",
      }),
    );

    expect(buzzer.imageUrl).toBe("https://example.test/buzzer.webp");
  });

  it("conserve les champs d'affichage attendus", () => {
    const buzzer = mapBuzzerRow(createBuzzerRow());

    expect(buzzer).toMatchObject({
      id: "buzzer-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo Buzzer Nano Backup 2-4S",
      slug: "byfpv-demo-buzzer-nano-backup-2-4s",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapBuzzerRow(
        createBuzzerRow({
          specifications: {
            ...validSpecifications,
            max_battery_cells: 1,
          },
        }),
      ),
    ).toThrow(BuzzerSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapBuzzerRow(
        createBuzzerRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "battery-buzzer",
          },
        }),
      ),
    ).toThrow(BuzzerSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapBuzzerRow(
        createBuzzerRow({
          slug: "byfpv-demo-buzzer-invalid",
          specifications: {
            ...validSpecifications,
            min_battery_cells: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(BuzzerSpecificationsValidationError);
    expect((caughtError as BuzzerSpecificationsValidationError).slug).toBe(
      "byfpv-demo-buzzer-invalid",
    );
  });
});

describe("mapBuzzerRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createBuzzerRow({ id: "buzzer-a", model: "A" }),
      createBuzzerRow({ id: "buzzer-b", model: "B" }),
    ];

    expect(mapBuzzerRows(rows).map((buzzer) => buzzer.model)).toEqual([
      "A",
      "B",
    ]);
  });

  it("accepte une liste vide", () => {
    expect(mapBuzzerRows([])).toEqual([]);
  });
});
