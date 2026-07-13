import { describe, expect, it } from "vitest";
import {
  VideoAntennaSpecificationsValidationError,
  mapVideoAntennaRow,
  mapVideoAntennaRows,
  type ComponentVideoAntennaRow,
} from "./video-antenna-catalog";

const validSpecifications = {
  antenna_type: "Omnidirectional",
  frequency_band: "5.8 GHz",
  polarization: "RHCP",
  connector_type: "MMCX",
  gain_dbi: 2.5,
  impedance_ohms: 50,
  vswr: 1.3,
  max_input_power_watts: 5,
  cable_length_mm: 80,
  antenna_length_mm: 55,
  mounting_style: "Flexible whip",
  weather_resistant: true,
  antenna_weight_grams: 3.2,
};

function createVideoAntennaRow(
  overrides: Partial<ComponentVideoAntennaRow> = {},
): ComponentVideoAntennaRow {
  return {
    id: "video-antenna-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo Antenna Micro RHCP 5.8 MMCX",
    slug: "byfpv-demo-antenna-micro-rhcp-5-8-mmcx",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapVideoAntennaRow", () => {
  it("transforme une ligne antenne video valide", () => {
    const videoAntenna = mapVideoAntennaRow(createVideoAntennaRow());

    expect(videoAntenna.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const videoAntenna = mapVideoAntennaRow(
      createVideoAntennaRow({
        image_url: "https://example.test/video-antenna.webp",
      }),
    );

    expect(videoAntenna.imageUrl).toBe(
      "https://example.test/video-antenna.webp",
    );
  });

  it("conserve les champs d'affichage attendus", () => {
    const videoAntenna = mapVideoAntennaRow(createVideoAntennaRow());

    expect(videoAntenna).toMatchObject({
      id: "video-antenna-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo Antenna Micro RHCP 5.8 MMCX",
      slug: "byfpv-demo-antenna-micro-rhcp-5-8-mmcx",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapVideoAntennaRow(
        createVideoAntennaRow({
          specifications: {
            ...validSpecifications,
            vswr: 0.9,
          },
        }),
      ),
    ).toThrow(VideoAntennaSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapVideoAntennaRow(
        createVideoAntennaRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "vtx-antenna",
          },
        }),
      ),
    ).toThrow(VideoAntennaSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapVideoAntennaRow(
        createVideoAntennaRow({
          slug: "byfpv-demo-antenna-invalid",
          specifications: {
            ...validSpecifications,
            gain_dbi: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(
      VideoAntennaSpecificationsValidationError,
    );
    expect(
      (caughtError as VideoAntennaSpecificationsValidationError).slug,
    ).toBe("byfpv-demo-antenna-invalid");
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-antenna-invalid",
    );
  });
});

describe("mapVideoAntennaRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createVideoAntennaRow({ id: "video-antenna-a", model: "A" }),
      createVideoAntennaRow({ id: "video-antenna-b", model: "B" }),
    ];

    expect(
      mapVideoAntennaRows(rows).map((videoAntenna) => videoAntenna.model),
    ).toEqual(["A", "B"]);
  });

  it("accepte une liste vide", () => {
    expect(mapVideoAntennaRows([])).toEqual([]);
  });
});
