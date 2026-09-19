import { describe, expect, it } from "vitest";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { GpsModuleSpecifications } from "@/features/catalog/gps-module-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES,
  checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility,
} from "./flight-controller-radio-receiver-video-transmitter-gps-module-compatibility";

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

const createRadioReceiverSpecifications = (
  overrides: Partial<RadioReceiverSpecifications> = {},
): RadioReceiverSpecifications => ({
  receiver_type: "Serial receiver",
  radio_protocol: "ByLink 2.4",
  frequency_band: "2.4 GHz",
  fc_connection: "UART",
  uart_count_required: 1,
  telemetry_supported: true,
  diversity_type: "Single",
  antenna_count: 1,
  min_input_voltage_volts: 4.5,
  max_input_voltage_volts: 5.5,
  failsafe_supported: true,
  receiver_weight_grams: 1.2,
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
  power_source: "direct-battery",
  max_output_power_mw: 600,
  fc_connection: "UART",
  uart_count_required: 2,
  antenna_connector: "U.FL",
  pit_mode_supported: true,
  microphone_supported: true,
  vtx_weight_grams: 7.5,
  ...overrides,
});

const createGpsModuleSpecifications = (
  overrides: Partial<GpsModuleSpecifications> = {},
): GpsModuleSpecifications => ({
  module_type: "GPS",
  fc_connection: "UART",
  uart_count_required: 1,
  supported_constellations: "GPS+GLONASS",
  update_rate_hz: 10,
  position_accuracy_meters: 2,
  cold_start_time_seconds: 28,
  hot_start_time_seconds: 1,
  min_input_voltage_volts: 4.5,
  max_input_voltage_volts: 5.5,
  compass_supported: false,
  antenna_type: "Ceramic patch",
  gps_weight_grams: 6,
  ...overrides,
});

describe("checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility", () => {
  it("accepte davantage d'UART que la somme requise", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.compatible).toBe(true);
  });

  it("accepte un nombre d'UART exactement égal à la somme", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 4 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.compatible).toBe(true);
  });

  it("refuse un nombre d'UART inférieur à la somme", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 3 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.compatible).toBe(false);
  });

  it("calcule exactement la somme récepteur plus VTX plus GPS", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 10 }),
        createRadioReceiverSpecifications({ uart_count_required: 2 }),
        createVideoTransmitterSpecifications({ uart_count_required: 3 }),
        createGpsModuleSpecifications({ uart_count_required: 4 }),
      );

    expect(result.totalPeripheralUartCountRequired).toBe(9);
  });

  it("retourne le code agrégé compatible correct", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForRadioReceiverVideoTransmitterAndGpsModule,
    );
  });

  it("retourne le code agrégé incompatible correct", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 3 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForRadioReceiverVideoTransmitterAndGpsModule,
    );
  });

  it("retourne les quatre besoins individuels et le total", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 10 }),
        createRadioReceiverSpecifications({ uart_count_required: 2 }),
        createVideoTransmitterSpecifications({ uart_count_required: 3 }),
        createGpsModuleSpecifications({ uart_count_required: 4 }),
      );

    expect(result.flightControllerUartCount).toBe(10);
    expect(result.radioReceiverUartCountRequired).toBe(2);
    expect(result.videoTransmitterUartCountRequired).toBe(3);
    expect(result.gpsModuleUartCountRequired).toBe(4);
    expect(result.totalPeripheralUartCountRequired).toBe(9);
  });

  it("retourne un restant nul pour une égalité exacte", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 4 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.remainingUartCount).toBe(0);
  });

  it("retourne un restant positif pour un surplus", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 6 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.remainingUartCount).toBe(2);
  });

  it("retourne un restant négatif pour une insuffisance", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 3 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
        createGpsModuleSpecifications({ uart_count_required: 1 }),
      );

    expect(result.remainingUartCount).toBe(-1);
  });

  it("ignore les champs descriptifs du récepteur, du VTX et du GPS", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 6,
    });
    const baseResult =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        flightController,
        createRadioReceiverSpecifications({
          uart_count_required: 1,
          radio_protocol: "ByLink 2.4",
          frequency_band: "2.4 GHz",
          telemetry_supported: true,
        }),
        createVideoTransmitterSpecifications({
          uart_count_required: 2,
          video_system: "Analog",
          frequency_band: "5.8 GHz",
          max_output_power_mw: 600,
          fc_connection: "UART",
        }),
        createGpsModuleSpecifications({
          uart_count_required: 1,
          fc_connection: "UART",
          supported_constellations: "GPS+GLONASS",
          compass_supported: false,
          antenna_type: "Ceramic patch",
        }),
      );
    const changedResult =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        flightController,
        createRadioReceiverSpecifications({
          uart_count_required: 1,
          radio_protocol: "ByLink Hybrid",
          frequency_band: "2.4 GHz / 915 MHz",
          telemetry_supported: false,
        }),
        createVideoTransmitterSpecifications({
          uart_count_required: 2,
          video_system: "Digital",
          frequency_band: "1.3 GHz",
          max_output_power_mw: 1600,
          fc_connection: "Serial",
        }),
        createGpsModuleSpecifications({
          uart_count_required: 1,
          fc_connection: "Serial",
          supported_constellations: "GPS+GLONASS+Galileo+BeiDou",
          compass_supported: true,
          antenna_type: "Amplified ceramic patch",
        }),
      );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
    expect(changedResult.totalPeripheralUartCountRequired).toBe(
      baseResult.totalPeripheralUartCountRequired,
    );
  });

  it("ne mute rien et associe strictement code, compatible, hasEnoughUarts et messages", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 4,
    });
    const radioReceiver = createRadioReceiverSpecifications({
      uart_count_required: 1,
    });
    const videoTransmitter = createVideoTransmitterSpecifications({
      uart_count_required: 2,
    });
    const gpsModule = createGpsModuleSpecifications({
      uart_count_required: 1,
    });
    const initialFlightController = structuredClone(flightController);
    const initialRadioReceiver = structuredClone(radioReceiver);
    const initialVideoTransmitter = structuredClone(videoTransmitter);
    const initialGpsModule = structuredClone(gpsModule);

    const compatibleResult =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        flightController,
        radioReceiver,
        videoTransmitter,
        gpsModule,
      );
    const incompatibleResult =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        createFlightControllerSpecifications({ uart_count: 3 }),
        radioReceiver,
        videoTransmitter,
        gpsModule,
      );

    expect(flightController).toEqual(initialFlightController);
    expect(radioReceiver).toEqual(initialRadioReceiver);
    expect(videoTransmitter).toEqual(initialVideoTransmitter);
    expect(gpsModule).toEqual(initialGpsModule);
    expect(compatibleResult).toMatchObject({
      compatible: true,
      hasEnoughUarts: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForRadioReceiverVideoTransmitterAndGpsModule,
      incompatibilityMessages: [],
    });
    expect(incompatibleResult).toMatchObject({
      compatible: false,
      hasEnoughUarts: false,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForRadioReceiverVideoTransmitterAndGpsModule,
    });
    expect(incompatibleResult.incompatibilityMessages).toHaveLength(1);
    expect(incompatibleResult.incompatibilityMessages[0]).toContain("3 UART");
    expect(incompatibleResult.incompatibilityMessages[0]).toContain(
      "1 UART",
    );
    expect(incompatibleResult.incompatibilityMessages[0]).toContain(
      "2 UART",
    );
    expect(incompatibleResult.incompatibilityMessages[0]).toContain(
      "4 UART",
    );
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand l'UART du FC est null", () => {
      const result =
        checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
          { ...createFlightControllerSpecifications(), uart_count: null },
          createRadioReceiverSpecifications(),
          createVideoTransmitterSpecifications(),
          createGpsModuleSpecifications(),
        );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "flightController", field: "uart_count" },
        ]);
      }
    });

    it("retourne missing-data quand l'UART requis par le VTX est null", () => {
      const result =
        checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
          createFlightControllerSpecifications(),
          createRadioReceiverSpecifications(),
          {
            ...createVideoTransmitterSpecifications(),
            uart_count_required: null,
          },
          createGpsModuleSpecifications(),
        );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "videoTransmitter", field: "uart_count_required" },
        ]);
      }
    });

    it("retourne missing-data quand l'UART requis par le récepteur est null", () => {
      const result =
        checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
          createFlightControllerSpecifications(),
          {
            ...createRadioReceiverSpecifications(),
            uart_count_required: null,
          },
          createVideoTransmitterSpecifications(),
          createGpsModuleSpecifications(),
        );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "radioReceiver", field: "uart_count_required" },
        ]);
      }
    });
  });
});
