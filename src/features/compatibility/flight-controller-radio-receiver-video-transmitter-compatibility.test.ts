import { describe, expect, it } from "vitest";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  checkFlightControllerRadioReceiverCompatibility,
} from "./flight-controller-radio-receiver-compatibility";
import {
  FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES,
  checkFlightControllerRadioReceiverVideoTransmitterCompatibility,
} from "./flight-controller-radio-receiver-video-transmitter-compatibility";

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

describe("checkFlightControllerRadioReceiverVideoTransmitterCompatibility", () => {
  it("accepte un total inférieur au nombre disponible", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.compatible).toBe(true);
  });

  it("accepte un total exactement égal", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 3 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.compatible).toBe(true);
  });

  it("refuse un total supérieur", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 2 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible correct", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 3 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsRadioReceiverAndVideoTransmitterRequirements,
    );
  });

  it("retourne le code incompatible correct", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 2 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.code).toBe(
      FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForRadioReceiverAndVideoTransmitter,
    );
  });

  it("retourne les UART du FC", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.flightControllerUartCount).toBe(5);
  });

  it("retourne les UART requis par le récepteur", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.radioReceiverRequiredUartCount).toBe(1);
  });

  it("retourne les UART requis par le VTX", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.videoTransmitterRequiredUartCount).toBe(2);
  });

  it("retourne le total requis", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.totalRequiredUartCount).toBe(3);
  });

  it("inclut les besoins et le total dans le message compatible", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 5 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.message).toContain("5 UART");
    expect(result.message).toContain("récepteur en nécessite 1");
    expect(result.message).toContain("VTX 2");
    expect(result.message).toContain("3 UART requis au total");
  });

  it("inclut les besoins et le total dans le message incompatible", () => {
    const result =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 2 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(result.message).toContain("2 UART");
    expect(result.message).toContain("récepteur en nécessite 1");
    expect(result.message).toContain("VTX 2");
    expect(result.message).toContain("3 UART requis au total");
    expect(result.message).toContain("insuffisant");
  });

  it("refuse un récepteur et un VTX compatibles séparément mais incompatibles ensemble", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 2,
    });
    const radioReceiver = createRadioReceiverSpecifications({
      uart_count_required: 2,
    });
    const videoTransmitter = createVideoTransmitterSpecifications({
      uart_count_required: 2,
    });

    expect(
      checkFlightControllerRadioReceiverCompatibility(
        flightController,
        radioReceiver,
      ).compatible,
    ).toBe(true);
    // Le budget UART FC↔VTX pris isolément (sans le récepteur) suffirait
    // aussi — pas de fonction dédiée à appeler ici : cette paire 2 voies
    // (checkFlightControllerVideoTransmitterCompatibility) a été retirée,
    // entièrement remplacée par la vérification cumulée 3 voies ci-dessous,
    // seule utilisée en production (voir get-gps-module-selection.ts /
    // get-video-transmitter-selection.ts).
    expect(flightController.uart_count ?? 0).toBeGreaterThanOrEqual(
      videoTransmitter.uart_count_required ?? 0,
    );
    expect(
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        radioReceiver,
        videoTransmitter,
      ).compatible,
    ).toBe(false);
  });

  it("peut changer de résultat quand le besoin du récepteur change", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 3,
    });
    const videoTransmitter = createVideoTransmitterSpecifications({
      uart_count_required: 2,
    });
    const baseResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        videoTransmitter,
      );
    const changedResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        createRadioReceiverSpecifications({ uart_count_required: 2 }),
        videoTransmitter,
      );

    expect(baseResult.compatible).toBe(true);
    expect(changedResult.compatible).toBe(false);
  });

  it("peut changer de résultat quand le besoin du VTX change", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 3,
    });
    const radioReceiver = createRadioReceiverSpecifications({
      uart_count_required: 1,
    });
    const baseResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        radioReceiver,
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );
    const changedResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        radioReceiver,
        createVideoTransmitterSpecifications({ uart_count_required: 3 }),
      );

    expect(baseResult.compatible).toBe(true);
    expect(changedResult.compatible).toBe(false);
  });

  it("ignore le protocole radio du récepteur", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const videoTransmitter = createVideoTransmitterSpecifications({
      uart_count_required: 2,
    });
    const baseResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        createRadioReceiverSpecifications({
          uart_count_required: 1,
          radio_protocol: "ByLink 2.4",
        }),
        videoTransmitter,
      );
    const changedResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        createRadioReceiverSpecifications({
          uart_count_required: 1,
          radio_protocol: "ByLink Hybrid",
        }),
        videoTransmitter,
      );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le système vidéo du VTX", () => {
    const flightController = createFlightControllerSpecifications({
      uart_count: 5,
    });
    const radioReceiver = createRadioReceiverSpecifications({
      uart_count_required: 1,
    });
    const baseResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        radioReceiver,
        createVideoTransmitterSpecifications({
          uart_count_required: 2,
          video_system: "Analog",
        }),
      );
    const changedResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        flightController,
        radioReceiver,
        createVideoTransmitterSpecifications({
          uart_count_required: 2,
          video_system: "Digital",
        }),
      );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les trois entrées", () => {
    const flightController = createFlightControllerSpecifications();
    const radioReceiver = createRadioReceiverSpecifications();
    const videoTransmitter = createVideoTransmitterSpecifications();
    const initialFlightController = structuredClone(flightController);
    const initialRadioReceiver = structuredClone(radioReceiver);
    const initialVideoTransmitter = structuredClone(videoTransmitter);

    checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
      flightController,
      radioReceiver,
      videoTransmitter,
    );

    expect(flightController).toEqual(initialFlightController);
    expect(radioReceiver).toEqual(initialRadioReceiver);
    expect(videoTransmitter).toEqual(initialVideoTransmitter);
  });

  it("associe strictement compatible aux codes attendus", () => {
    const compatibleResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 3 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );
    const incompatibleResult =
      checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
        createFlightControllerSpecifications({ uart_count: 2 }),
        createRadioReceiverSpecifications({ uart_count_required: 1 }),
        createVideoTransmitterSpecifications({ uart_count_required: 2 }),
      );

    expect(compatibleResult).toMatchObject({
      compatible: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsRadioReceiverAndVideoTransmitterRequirements,
    });
    expect(incompatibleResult).toMatchObject({
      compatible: false,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForRadioReceiverAndVideoTransmitter,
    });
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand l'UART du FC est null", () => {
      const result =
        checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
          { ...createFlightControllerSpecifications(), uart_count: null },
          createRadioReceiverSpecifications(),
          createVideoTransmitterSpecifications(),
        );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "flightController", field: "uart_count" },
        ]);
      }
    });

    it("retourne missing-data quand l'UART requis par le VTX est null", () => {
      const result =
        checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
          createFlightControllerSpecifications(),
          createRadioReceiverSpecifications(),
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

    it("retourne missing-data quand l'UART requis par le récepteur est null", () => {
      const result =
        checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
          createFlightControllerSpecifications(),
          {
            ...createRadioReceiverSpecifications(),
            uart_count_required: null,
          },
          createVideoTransmitterSpecifications(),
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
