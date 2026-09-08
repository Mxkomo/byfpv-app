import { describe, expect, it } from "vitest";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import {
  BUILDER_SELECTION_STEPS,
  updateSelectionAfterFrameChange,
} from "./builder-battery-selection";
import {
  NO_COMPATIBLE_RADIO_RECEIVER_MESSAGE,
  SELECT_FLIGHT_CONTROLLER_BEFORE_RADIO_RECEIVER_MESSAGE,
  getRadioReceiverStepState,
  getRadioReceiverSummaryValues,
  updateSelectionAfterFlightControllerChange,
} from "./builder-radio-receiver-selection";

const createFlightController = (
  overrides: Partial<CatalogFlightController["specifications"]> = {},
): CatalogFlightController => ({
  id: "fc-5-uart",
  brand: "ByFPV Demo",
  model: "ByFPV Demo FC F405 20x20 3-6S",
  slug: "byfpv-demo-fc-f405-20x20-3-6s",
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "ICM42688P",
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
  },
});

const createRadioReceiver = ({
  id,
  uartCountRequired,
}: {
  id: string;
  uartCountRequired: number;
}): CatalogRadioReceiver => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo RX ${id}`,
  slug: `byfpv-demo-rx-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink 2.4",
    frequency_band: "2.4 GHz",
    fc_connection: "UART",
    uart_count_required: uartCountRequired,
    telemetry_supported: true,
    diversity_type: "Single",
    antenna_count: 1,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    failsafe_supported: true,
    receiver_weight_grams: 1.2,
  },
});

const flightController = createFlightController({ uart_count: 2 });
const lessUartReceiver = createRadioReceiver({
  id: "one-uart",
  uartCountRequired: 1,
});
const exactUartReceiver = createRadioReceiver({
  id: "two-uart",
  uartCountRequired: 2,
});
const tooManyUartReceiver = createRadioReceiver({
  id: "three-uart",
  uartCountRequired: 3,
});
const radioReceivers = [
  tooManyUartReceiver,
  lessUartReceiver,
  exactUartReceiver,
];

function getState(selectedRadioReceiverId = "") {
  return getRadioReceiverStepState({
    selectedFlightController: flightController,
    radioReceivers,
    selectedRadioReceiverId,
  });
}

function getOption(id: string) {
  return getState().radioReceiverOptions.find(
    (option) => option.radioReceiver.id === id,
  );
}

describe("builder radio receiver integration", () => {
  it("place l'étape Récepteur radio après Contrôleur de vol", () => {
    expect(BUILDER_SELECTION_STEPS.indexOf("Récepteur radio")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Contrôleur de vol") + 1,
    );
  });

  it("ne permet pas de choisir un récepteur sans FC", () => {
    const state = getRadioReceiverStepState({
      selectedFlightController: undefined,
      radioReceivers: [lessUartReceiver],
      selectedRadioReceiverId: lessUartReceiver.id,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.radioReceiverOptions).toEqual([]);
    expect(state.compatibleRadioReceivers).toEqual([]);
    expect(state.selectedRadioReceiver).toBeUndefined();
  });

  it("affiche le message exact sans FC", () => {
    const state = getRadioReceiverStepState({
      selectedFlightController: undefined,
      radioReceivers: [lessUartReceiver],
      selectedRadioReceiverId: "",
    });

    expect(state.message).toBe(
      SELECT_FLIGHT_CONTROLLER_BEFORE_RADIO_RECEIVER_MESSAGE,
    );
  });

  it("conserve tous les récepteurs avec un FC", () => {
    expect(getState().radioReceiverOptions.map((option) => option.radioReceiver)).toEqual(
      radioReceivers,
    );
  });

  it("conserve l'ordre du catalogue", () => {
    expect(getState().radioReceiverOptions.map((option) => option.radioReceiver.id)).toEqual([
      tooManyUartReceiver.id,
      lessUartReceiver.id,
      exactUartReceiver.id,
    ]);
  });

  it("active un récepteur nécessitant moins d'UART", () => {
    const option = getOption(lessUartReceiver.id);

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.isCompatible).toBe(true);
  });

  it("active un récepteur nécessitant exactement le nombre d'UART disponible", () => {
    const option = getOption(exactUartReceiver.id);

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.isCompatible).toBe(true);
  });

  it("désactive un récepteur nécessitant trop d'UART", () => {
    const state = getRadioReceiverStepState({
      selectedFlightController: flightController,
      radioReceivers: [tooManyUartReceiver],
      selectedRadioReceiverId: "",
    });
    const option = state.radioReceiverOptions[0];

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
    expect(state.message).toBe(NO_COMPATIBLE_RADIO_RECEIVER_MESSAGE);
  });

  it("active une option récepteur compatible", () => {
    const option = getOption(exactUartReceiver.id);

    expect(option?.isCompatible).toBe(true);
    expect(option?.isDisabled).toBe(false);
  });

  it("désactive une option récepteur incompatible", () => {
    const option = getOption(tooManyUartReceiver.id);

    expect(option?.isCompatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("expose le message de compatibilité", () => {
    const option = getOption(tooManyUartReceiver.id);

    expect(option?.compatibility.message).toContain("2 UART");
    expect(option?.compatibility.message).toContain("3 UART");
  });

  it("permet de sélectionner un récepteur compatible", () => {
    expect(getState(exactUartReceiver.id).selectedRadioReceiver).toBe(
      exactUartReceiver,
    );
  });

  it("ignore un ID de récepteur incompatible", () => {
    expect(getState(tooManyUartReceiver.id).selectedRadioReceiver).toBeUndefined();
  });

  it("ignore un ID de récepteur absent", () => {
    expect(getState("missing-radio-receiver").selectedRadioReceiver).toBeUndefined();
  });

  it("expose les valeurs attendues pour le récapitulatif", () => {
    expect(getRadioReceiverSummaryValues(lessUartReceiver)).toEqual({
      model: "ByFPV Demo RX one-uart",
      protocol: "ByLink 2.4",
      frequency: "2.4 GHz",
      fcConnection: "UART",
      uartRequired: "1",
      diversity: "Single",
      antennaCount: "1",
      voltageRange: "4.5-5.5 V",
    });
  });

  it("réinitialise le récepteur quand le FC change", () => {
    const nextSelection = updateSelectionAfterFlightControllerChange(
      {
        frameId: "frame-1",
        propellerId: "propeller-1",
        motorId: "motor-1",
        batteryId: "battery-4s",
    fcEscStackId: "",
        escId: "esc-1",
        flightControllerId: "fc-1",
        radioReceiverId: "rx-1",
        videoTransmitterId: "vtx-1",
        gpsModuleId: "gps-1",
        buzzerId: "buzzer-1",
        fpvCameraId: "camera-1",
        videoAntennaId: "antenna-1",
        digitalVtxSystemId: "",
      },
      "fc-2",
    );

    expect(nextSelection.flightControllerId).toBe("fc-2");
    expect(nextSelection.buzzerId).toBe("buzzer-1");
    expect(nextSelection.radioReceiverId).toBe("");
    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("réinitialise le récepteur avec les autres éléments en aval", () => {
    const nextSelection = updateSelectionAfterFrameChange(
      {
        frameId: "frame-1",
        propellerId: "propeller-1",
        motorId: "motor-1",
        batteryId: "battery-4s",
    fcEscStackId: "",
        escId: "esc-1",
        flightControllerId: "fc-1",
        radioReceiverId: "rx-1",
        videoTransmitterId: "vtx-1",
        gpsModuleId: "gps-1",
        buzzerId: "buzzer-1",
        fpvCameraId: "camera-1",
        videoAntennaId: "antenna-1",
        digitalVtxSystemId: "",
      },
      "frame-2",
    );

    expect(nextSelection.frameId).toBe("frame-2");
    expect(nextSelection.motorId).toBe("");
    expect(nextSelection.batteryId).toBe("");
    expect(nextSelection.buzzerId).toBe("");
    expect(nextSelection.escId).toBe("");
    expect(nextSelection.flightControllerId).toBe("");
    expect(nextSelection.radioReceiverId).toBe("");
    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("ne modifie pas le FC, les récepteurs et leur ordre", () => {
    const initialFlightController = structuredClone(flightController);
    const initialRadioReceivers = structuredClone(radioReceivers);

    const state = getState(exactUartReceiver.id);

    expect(state.radioReceiverOptions.map((option) => option.radioReceiver)).toEqual(
      radioReceivers,
    );
    expect(flightController).toEqual(initialFlightController);
    expect(radioReceivers).toEqual(initialRadioReceivers);
  });
});
