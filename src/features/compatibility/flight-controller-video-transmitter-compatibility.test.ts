import { describe, expect, it } from "vitest";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES,
  checkFlightControllerVideoTransmitterCompatibility,
} from "./flight-controller-video-transmitter-compatibility";

const createFlightControllerSpecifications = (
  overrides: Partial<FlightControllerSpecifications> = {},
): FlightControllerSpecifications => ({
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "MPU6000",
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
  ...overrides,
});

const createVideoTransmitterSpecifications = (
  overrides: Partial<VideoTransmitterSpecifications> = {},
): VideoTransmitterSpecifications => ({
  transmitter_type: "Standalone VTX",
  video_system: "Analog",
  frequency_band: "5.8 GHz",
  channel_count: 8,
  min_battery_cells: 3,
  max_battery_cells: 6,
  max_output_power_mw: 600,
  fc_connection: "UART",
  uart_count_required: 2,
  antenna_connector: "U.FL",
  pit_mode_supported: true,
  microphone_supported: true,
  vtx_weight_grams: 7.5,
  ...overrides,
});

describe("checkFlightControllerVideoTransmitterCompatibility", () => {
  it("indique qu'un FC avec moins d'UART que requis est incompatible", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte un nombre exactement égal", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 2 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte un FC avec davantage d'UART", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("retourne le code compatible correct", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRequirement,
    );
  });

  it("retourne le code incompatible correct", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForVideoTransmitter,
    );
  });

  it("retourne les UART du FC", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 7 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.flightControllerUartCount).toBe(7);
  });

  it("retourne les UART requis par le VTX", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 7 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.videoTransmitterRequiredUartCount).toBe(2);
  });

  it("inclut les deux nombres dans le message compatible", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.message).toContain("5 UART");
    expect(result.message).toContain("2 UART");
  });

  it("inclut les deux nombres dans le message incompatible", () => {
    const result = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );

    expect(result.message).toContain("1 UART");
    expect(result.message).toContain("2 UART");
  });

  it("ignore fc_connection", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({
        uart_count_required: 2,
        fc_connection: "UART",
      }),
    );
    const changedResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({
        uart_count_required: 2,
        fc_connection: "Serial",
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore video_system", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
    );
    const changedResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({ video_system: "Digital" }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore frequency_band", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
    );
    const changedResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({ frequency_band: "1.3 GHz" }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore la puissance de sortie", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({ max_output_power_mw: 200 }),
    );
    const changedResult = checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications({ max_output_power_mw: 1600 }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le MCU du FC", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const baseResult = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 5, mcu: "F405" }),
      videoTransmitter,
    );
    const changedResult = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 5, mcu: "H743" }),
      videoTransmitter,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le gyroscope du FC", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const baseResult = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({
        uart_count: 5,
        gyro: "MPU6000",
      }),
      videoTransmitter,
    );
    const changedResult = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({
        uart_count: 5,
        gyro: "ICM42688P",
      }),
      videoTransmitter,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas le FC", () => {
    const flightController = createFlightControllerSpecifications();
    const initialFlightController = structuredClone(flightController);

    checkFlightControllerVideoTransmitterCompatibility(
      flightController,
      createVideoTransmitterSpecifications(),
    );

    expect(flightController).toEqual(initialFlightController);
  });

  it("ne modifie pas le VTX", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const initialVideoTransmitter = structuredClone(videoTransmitter);

    checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications(),
      videoTransmitter,
    );

    expect(videoTransmitter).toEqual(initialVideoTransmitter);
  });

  it("associe strictement compatible aux codes attendus", () => {
    const compatibleResult = checkFlightControllerVideoTransmitterCompatibility(
      createFlightControllerSpecifications({ uart_count: 2 }),
      createVideoTransmitterSpecifications({ uart_count_required: 2 }),
    );
    const incompatibleResult =
      checkFlightControllerVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(compatibleResult).toMatchObject({
      compatible: true,
      code: FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRequirement,
    });
    expect(incompatibleResult).toMatchObject({
      compatible: false,
      code: FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForVideoTransmitter,
    });
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand l'UART du FC est null", () => {
      const result = checkFlightControllerVideoTransmitterCompatibility(
        { ...createFlightControllerSpecifications(), uart_count: null },
        createVideoTransmitterSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "flightController", field: "uart_count" },
        ]);
      }
    });

    it("retourne missing-data quand l'UART requis par le VTX est null", () => {
      const result = checkFlightControllerVideoTransmitterCompatibility(
        createFlightControllerSpecifications(),
        {
          ...createVideoTransmitterSpecifications(),
          uart_count_required: null,
        },
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "videoTransmitter", field: "uart_count_required" },
        ]);
      }
    });

    it("liste les deux champs quand les deux côtés sont null", () => {
      const result = checkFlightControllerVideoTransmitterCompatibility(
        { ...createFlightControllerSpecifications(), uart_count: null },
        {
          ...createVideoTransmitterSpecifications(),
          uart_count_required: null,
        },
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "flightController", field: "uart_count" },
          { component: "videoTransmitter", field: "uart_count_required" },
        ]);
      }
    });
  });
});
