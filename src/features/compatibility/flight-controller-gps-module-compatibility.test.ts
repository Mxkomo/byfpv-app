import { describe, expect, it } from "vitest";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { GpsModuleSpecifications } from "@/features/catalog/gps-module-specifications";
import {
  FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES,
  checkFlightControllerGpsModuleCompatibility,
} from "./flight-controller-gps-module-compatibility";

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

const createGpsModuleSpecifications = (
  overrides: Partial<GpsModuleSpecifications> = {},
): GpsModuleSpecifications => ({
  module_type: "GPS",
  fc_connection: "UART",
  uart_count_required: 2,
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

describe("checkFlightControllerGpsModuleCompatibility", () => {
  it("accepte davantage d'UART que requis", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte un nombre d'UART exactement égal au besoin GPS", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 2 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("refuse un nombre d'UART insuffisant", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code direct compatible correct", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForGpsModule,
    );
  });

  it("retourne le code direct incompatible correct", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForGpsModule,
    );
  });

  it("retourne les nombres disponible, requis et restant", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.flightControllerUartCount).toBe(5);
    expect(result.gpsModuleUartCountRequired).toBe(2);
    expect(result.remainingUartCount).toBe(3);
  });

  it("retourne un restant nul pour une égalité exacte", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 2 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.remainingUartCount).toBe(0);
  });

  it("retourne un restant positif pour un surplus d'UART", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 6 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.remainingUartCount).toBe(4);
  });

  it("retourne un restant négatif pour une insuffisance", () => {
    const result = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(result.remainingUartCount).toBe(-1);
  });

  it("ignore les champs descriptifs GPS", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerGpsModuleCompatibility(
      flightController,
      createGpsModuleSpecifications({
        uart_count_required: 2,
        fc_connection: "UART",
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
      }),
    );
    const changedResult = checkFlightControllerGpsModuleCompatibility(
      flightController,
      createGpsModuleSpecifications({
        uart_count_required: 2,
        fc_connection: "Serial",
        supported_constellations: "GPS+GLONASS+Galileo+BeiDou",
        update_rate_hz: 20,
        position_accuracy_meters: 1,
        cold_start_time_seconds: 20,
        hot_start_time_seconds: 1,
        min_input_voltage_volts: 3.3,
        max_input_voltage_volts: 5.5,
        compass_supported: true,
        antenna_type: "Amplified ceramic patch",
        gps_weight_grams: 11,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
    expect(changedResult.remainingUartCount).toBe(
      baseResult.remainingUartCount,
    );
  });

  it("ne modifie pas le contrôleur de vol ni le GPS", () => {
    const flightController = createFlightControllerSpecifications();
    const gpsModule = createGpsModuleSpecifications();
    const initialFlightController = structuredClone(flightController);
    const initialGpsModule = structuredClone(gpsModule);

    checkFlightControllerGpsModuleCompatibility(
      flightController,
      gpsModule,
    );

    expect(flightController).toEqual(initialFlightController);
    expect(gpsModule).toEqual(initialGpsModule);
  });

  it("associe strictement code, compatible, hasEnoughUarts et messages", () => {
    const compatibleResult = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 2 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );
    const incompatibleResult = checkFlightControllerGpsModuleCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createGpsModuleSpecifications({ uart_count_required: 2 }),
    );

    expect(compatibleResult).toMatchObject({
      compatible: true,
      hasEnoughUarts: true,
      code: FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForGpsModule,
      incompatibilityMessages: [],
    });
    expect(incompatibleResult).toMatchObject({
      compatible: false,
      hasEnoughUarts: false,
      code: FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForGpsModule,
    });
    expect(incompatibleResult.incompatibilityMessages).toHaveLength(1);
    expect(incompatibleResult.incompatibilityMessages[0]).toContain("1 UART");
    expect(incompatibleResult.incompatibilityMessages[0]).toContain("2 UART");
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand l'UART du FC est null", () => {
      const result = checkFlightControllerGpsModuleCompatibility(
        { ...createFlightControllerSpecifications(), uart_count: null },
        createGpsModuleSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "flightController", field: "uart_count" },
        ]);
      }
    });
  });
});
