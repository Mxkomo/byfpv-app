import { describe, expect, it } from "vitest";
import {
  VideoTransmitterSpecificationsValidationError,
  mapVideoTransmitterRow,
  mapVideoTransmitterRows,
  type ComponentVideoTransmitterRow,
} from "./video-transmitter-catalog";

const validSpecifications = {
  transmitter_type: "Standalone VTX",
  video_system: "Analog",
  frequency_band: "5.8 GHz",
  channel_count: 8,
  min_battery_cells: 2,
  max_battery_cells: 4,
  power_source: "direct-battery",
  max_output_power_mw: 200,
  fc_connection: "UART",
  uart_count_required: 1,
  antenna_connector: "U.FL",
  pit_mode_supported: true,
  microphone_supported: false,
  vtx_weight_grams: 4.5,
};

function createVideoTransmitterRow(
  overrides: Partial<ComponentVideoTransmitterRow> = {},
): ComponentVideoTransmitterRow {
  return {
    id: "video-transmitter-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo VTX Nano Analog 200",
    slug: "byfpv-demo-vtx-nano-analog-200",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapVideoTransmitterRow", () => {
  it("transforme une ligne emetteur video valide", () => {
    const videoTransmitter = mapVideoTransmitterRow(
      createVideoTransmitterRow(),
    );

    expect(videoTransmitter.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const videoTransmitter = mapVideoTransmitterRow(
      createVideoTransmitterRow({
        image_url: "https://example.test/video-transmitter.webp",
      }),
    );

    expect(videoTransmitter.imageUrl).toBe(
      "https://example.test/video-transmitter.webp",
    );
  });

  it("conserve les champs d'affichage attendus", () => {
    const videoTransmitter = mapVideoTransmitterRow(
      createVideoTransmitterRow(),
    );

    expect(videoTransmitter).toMatchObject({
      id: "video-transmitter-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo VTX Nano Analog 200",
      slug: "byfpv-demo-vtx-nano-analog-200",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapVideoTransmitterRow(
        createVideoTransmitterRow({
          specifications: {
            ...validSpecifications,
            max_battery_cells: 1,
          },
        }),
      ),
    ).toThrow(VideoTransmitterSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapVideoTransmitterRow(
        createVideoTransmitterRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "uart",
          },
        }),
      ),
    ).toThrow(VideoTransmitterSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapVideoTransmitterRow(
        createVideoTransmitterRow({
          slug: "byfpv-demo-vtx-invalid",
          specifications: {
            ...validSpecifications,
            channel_count: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(
      VideoTransmitterSpecificationsValidationError,
    );
    expect(
      (caughtError as VideoTransmitterSpecificationsValidationError).slug,
    ).toBe("byfpv-demo-vtx-invalid");
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-vtx-invalid",
    );
  });
});

describe("mapVideoTransmitterRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createVideoTransmitterRow({ id: "video-transmitter-a", model: "A" }),
      createVideoTransmitterRow({ id: "video-transmitter-b", model: "B" }),
    ];

    expect(
      mapVideoTransmitterRows(rows).map(
        (videoTransmitter) => videoTransmitter.model,
      ),
    ).toEqual(["A", "B"]);
  });

  it("accepte une liste vide", () => {
    expect(mapVideoTransmitterRows([])).toEqual([]);
  });
});
