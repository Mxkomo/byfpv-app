import { describe, expect, it } from "vitest";
import {
  RadioReceiverSpecificationsValidationError,
  mapRadioReceiverRow,
  mapRadioReceiverRows,
  type ComponentRadioReceiverRow,
} from "./radio-receiver-catalog";

const validSpecifications = {
  receiver_type: "Serial receiver",
  radio_protocol: "ByLink 2.4",
  frequency_band: "2.4 GHz",
  fc_connection: "UART",
  uart_count_required: 1,
  telemetry_supported: true,
  diversity_type: "True diversity",
  antenna_count: 2,
  min_input_voltage_volts: 4.5,
  max_input_voltage_volts: 5.5,
  failsafe_supported: true,
  receiver_weight_grams: 2,
};

function createRadioReceiverRow(
  overrides: Partial<ComponentRadioReceiverRow> = {},
): ComponentRadioReceiverRow {
  return {
    id: "radio-receiver-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo RX Nano 2.4 Diversity",
    slug: "byfpv-demo-rx-nano-2-4-diversity",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapRadioReceiverRow", () => {
  it("transforme une ligne recepteur radio valide", () => {
    const radioReceiver = mapRadioReceiverRow(createRadioReceiverRow());

    expect(radioReceiver.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const radioReceiver = mapRadioReceiverRow(
      createRadioReceiverRow({
        image_url: "https://example.test/radio-receiver.webp",
      }),
    );

    expect(radioReceiver.imageUrl).toBe(
      "https://example.test/radio-receiver.webp",
    );
  });

  it("conserve les champs d'affichage attendus", () => {
    const radioReceiver = mapRadioReceiverRow(createRadioReceiverRow());

    expect(radioReceiver).toMatchObject({
      id: "radio-receiver-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo RX Nano 2.4 Diversity",
      slug: "byfpv-demo-rx-nano-2-4-diversity",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapRadioReceiverRow(
        createRadioReceiverRow({
          specifications: {
            ...validSpecifications,
            max_input_voltage_volts: 4,
          },
        }),
      ),
    ).toThrow(RadioReceiverSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapRadioReceiverRow(
        createRadioReceiverRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "uart",
          },
        }),
      ),
    ).toThrow(RadioReceiverSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapRadioReceiverRow(
        createRadioReceiverRow({
          slug: "byfpv-demo-rx-invalid",
          specifications: {
            ...validSpecifications,
            uart_count_required: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(
      RadioReceiverSpecificationsValidationError,
    );
    expect(
      (caughtError as RadioReceiverSpecificationsValidationError).slug,
    ).toBe("byfpv-demo-rx-invalid");
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-rx-invalid",
    );
  });
});

describe("mapRadioReceiverRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createRadioReceiverRow({ id: "radio-a", model: "A" }),
      createRadioReceiverRow({ id: "radio-b", model: "B" }),
    ];

    expect(
      mapRadioReceiverRows(rows).map(
        (radioReceiver) => radioReceiver.model,
      ),
    ).toEqual(["A", "B"]);
  });

  it("accepte une liste vide", () => {
    expect(mapRadioReceiverRows([])).toEqual([]);
  });
});
