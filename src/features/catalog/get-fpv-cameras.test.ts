import { describe, expect, it } from "vitest";
import {
  FpvCameraSpecificationsValidationError,
  mapFpvCameraRow,
  mapFpvCameraRows,
  type ComponentFpvCameraRow,
} from "./fpv-camera-catalog";

const validSpecifications = {
  camera_type: "FPV camera",
  video_system: "Analog",
  sensor_type: "CMOS",
  aspect_ratio: "4:3",
  video_resolution: "1200 TVL",
  frame_rate_fps: 60,
  field_of_view_degrees: 160,
  min_input_voltage_volts: 5,
  max_input_voltage_volts: 36,
  camera_format: "Nano",
  camera_width_mm: 14,
  low_light_supported: true,
  camera_weight_grams: 3.5,
};

function createFpvCameraRow(
  overrides: Partial<ComponentFpvCameraRow> = {},
): ComponentFpvCameraRow {
  return {
    id: "fpv-camera-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo Camera Nano Analog 1200",
    slug: "byfpv-demo-camera-nano-analog-1200",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapFpvCameraRow", () => {
  it("transforme une ligne camera FPV valide", () => {
    const fpvCamera = mapFpvCameraRow(createFpvCameraRow());

    expect(fpvCamera.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const fpvCamera = mapFpvCameraRow(
      createFpvCameraRow({
        image_url: "https://example.test/fpv-camera.webp",
      }),
    );

    expect(fpvCamera.imageUrl).toBe(
      "https://example.test/fpv-camera.webp",
    );
  });

  it("conserve les champs d'affichage attendus", () => {
    const fpvCamera = mapFpvCameraRow(createFpvCameraRow());

    expect(fpvCamera).toMatchObject({
      id: "fpv-camera-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo Camera Nano Analog 1200",
      slug: "byfpv-demo-camera-nano-analog-1200",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapFpvCameraRow(
        createFpvCameraRow({
          specifications: {
            ...validSpecifications,
            max_input_voltage_volts: 4,
          },
        }),
      ),
    ).toThrow(FpvCameraSpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapFpvCameraRow(
        createFpvCameraRow({
          specifications: {
            ...validSpecifications,
            compatibility_hint: "video-system",
          },
        }),
      ),
    ).toThrow(FpvCameraSpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapFpvCameraRow(
        createFpvCameraRow({
          slug: "byfpv-demo-camera-invalid",
          specifications: {
            ...validSpecifications,
            frame_rate_fps: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(
      FpvCameraSpecificationsValidationError,
    );
    expect((caughtError as FpvCameraSpecificationsValidationError).slug).toBe(
      "byfpv-demo-camera-invalid",
    );
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-camera-invalid",
    );
  });
});

describe("mapFpvCameraRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createFpvCameraRow({ id: "fpv-camera-a", model: "A" }),
      createFpvCameraRow({ id: "fpv-camera-b", model: "B" }),
    ];

    expect(mapFpvCameraRows(rows).map((fpvCamera) => fpvCamera.model)).toEqual(
      ["A", "B"],
    );
  });

  it("accepte une liste vide", () => {
    expect(mapFpvCameraRows([])).toEqual([]);
  });
});
