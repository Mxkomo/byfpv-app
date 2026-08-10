import { describe, expect, it } from "vitest";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import {
  FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES,
  checkFlightControllerRadioReceiverCompatibility,
} from "./flight-controller-radio-receiver-compatibility";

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
  uart_count_required: 2,
  telemetry_supported: true,
  diversity_type: "True diversity",
  antenna_count: 2,
  min_input_voltage_volts: 4.5,
  max_input_voltage_volts: 8.4,
  failsafe_supported: true,
  receiver_weight_grams: 3.4,
  ...overrides,
});

describe("checkFlightControllerRadioReceiverCompatibility", () => {
  it("indique qu'un FC avec moins d'UART que requis est incompatible", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte un nombre d'UART exactement égal", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 2 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte un FC avec davantage d'UART", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("retourne le code compatible correct", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.fitsRadioReceiverRequirement,
    );
  });

  it("retourne le code incompatible correct", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.insufficientForRadioReceiver,
    );
  });

  it("retourne le nombre d'UART FC", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 7 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.flightControllerUartCount).toBe(7);
  });

  it("retourne le nombre d'UART requis", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 7 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.radioReceiverRequiredUartCount).toBe(2);
  });

  it("inclut les deux nombres dans le message compatible", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 5 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.message).toContain("5 UART");
    expect(result.message).toContain("2 UART");
  });

  it("inclut les deux nombres dans le message incompatible", () => {
    const result = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(result.message).toContain("1 UART");
    expect(result.message).toContain("2 UART");
  });

  it("ignore radio_protocol", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        radio_protocol: "ByLink 2.4",
      }),
    );
    const changedResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        radio_protocol: "ByLink Hybrid",
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore frequency_band", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        frequency_band: "2.4 GHz",
      }),
    );
    const changedResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        frequency_band: "2.4 GHz / 915 MHz",
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore fc_connection", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        fc_connection: "UART",
      }),
    );
    const changedResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        fc_connection: "Serial",
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore telemetry_supported", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const baseResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        telemetry_supported: true,
      }),
    );
    const changedResult = checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications({
        uart_count_required: 2,
        telemetry_supported: false,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le MCU du FC", () => {
    const radioReceiver = createRadioReceiverSpecifications({
      uart_count_required: 2,
    });
    const baseResult = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 5, mcu: "F405" }),
      radioReceiver,
    );
    const changedResult = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 5, mcu: "H743" }),
      radioReceiver,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le gyroscope du FC", () => {
    const radioReceiver = createRadioReceiverSpecifications({
      uart_count_required: 2,
    });
    const baseResult = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({
        uart_count: 5,
        gyro: "MPU6000",
      }),
      radioReceiver,
    );
    const changedResult = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({
        uart_count: 5,
        gyro: "ICM42688P",
      }),
      radioReceiver,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications du contrôleur de vol", () => {
    const flightController = createFlightControllerSpecifications();
    const initialFlightController = structuredClone(flightController);

    checkFlightControllerRadioReceiverCompatibility(
      flightController,
      createRadioReceiverSpecifications(),
    );

    expect(flightController).toEqual(initialFlightController);
  });

  it("ne modifie pas les spécifications du récepteur", () => {
    const radioReceiver = createRadioReceiverSpecifications();
    const initialRadioReceiver = structuredClone(radioReceiver);

    checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications(),
      radioReceiver,
    );

    expect(radioReceiver).toEqual(initialRadioReceiver);
  });

  it("associe strictement compatible aux codes attendus", () => {
    const compatibleResult = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 2 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );
    const incompatibleResult = checkFlightControllerRadioReceiverCompatibility(
      createFlightControllerSpecifications({ uart_count: 1 }),
      createRadioReceiverSpecifications({ uart_count_required: 2 }),
    );

    expect(compatibleResult).toMatchObject({
      compatible: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.fitsRadioReceiverRequirement,
    });
    expect(incompatibleResult).toMatchObject({
      compatible: false,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.insufficientForRadioReceiver,
    });
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand l'UART du FC est null", () => {
      const result = checkFlightControllerRadioReceiverCompatibility(
        { ...createFlightControllerSpecifications(), uart_count: null },
        createRadioReceiverSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "flightController", field: "uart_count" },
        ]);
      }
    });

    it("retourne missing-data quand l'UART requis par le récepteur est null", () => {
      const result = checkFlightControllerRadioReceiverCompatibility(
        createFlightControllerSpecifications(),
        { ...createRadioReceiverSpecifications(), uart_count_required: null },
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "radioReceiver", field: "uart_count_required" },
        ]);
      }
    });
  });
});
