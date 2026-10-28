import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import {
  BUILDER_SELECTION_STEPS,
  updateSelectionAfterFrameChange,
} from "./builder-battery-selection";
import {
  NO_COMPATIBLE_VIDEO_TRANSMITTER_MESSAGE,
  SELECT_DEPENDENCIES_BEFORE_VIDEO_TRANSMITTER_MESSAGE,
  getVideoTransmitterStepState,
  getVideoTransmitterSummaryValues,
  updateSelectionAfterRadioReceiverChange,
} from "./builder-video-transmitter-selection";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const createBattery = (
  overrides: Partial<CatalogBattery["specifications"]> = {},
): CatalogBattery => ({
  id: "battery-4s",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Battery 4S 1500mAh",
  slug: "byfpv-demo-battery-4s-1500mah",
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    chemistry: "LiPo",
    cell_count: 4,
    capacity_mah: 1500,
    continuous_discharge_c: 100,
    burst_discharge_c: 200,
    connector_type: "XT60",
    battery_weight_grams: 185,
    ...overrides,
  },
});

const createFlightController = (
  overrides: Partial<CatalogFlightController["specifications"]> = {},
): CatalogFlightController => ({
  id: `fc-${overrides.uart_count ?? 3}-uart`,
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
    uart_count: 3,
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

const createRadioReceiver = (
  overrides: Partial<CatalogRadioReceiver["specifications"]> = {},
): CatalogRadioReceiver => ({
  id: `rx-${overrides.uart_count_required ?? 1}-uart`,
  brand: "ByFPV Demo",
  model: "ByFPV Demo RX Micro 2.4 Single",
  slug: "byfpv-demo-rx-micro-2-4-single",
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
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
  },
});

const createVideoTransmitter = ({
  id,
  minBatteryCells = 3,
  maxBatteryCells = 6,
  uartCountRequired = 1,
}: {
  id: string;
  minBatteryCells?: number;
  maxBatteryCells?: number;
  uartCountRequired?: number;
}): CatalogVideoTransmitter => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo VTX ${id}`,
  slug: `byfpv-demo-vtx-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: minBatteryCells,
    max_battery_cells: maxBatteryCells,
    power_source: "direct-battery" as const,
    max_output_power_mw: 600,
    fc_connection: "UART",
    uart_count_required: uartCountRequired,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: false,
    vtx_weight_grams: 7.5,
  },
});

const battery = createBattery();
const flightController = createFlightController({ uart_count: 3 });
const radioReceiver = createRadioReceiver({ uart_count_required: 1 });
const compatibleVideoTransmitter = createVideoTransmitter({
  id: "compatible",
  uartCountRequired: 1,
});
const batteryIncompatibleVideoTransmitter = createVideoTransmitter({
  id: "battery-mismatch",
  minBatteryCells: 5,
  maxBatteryCells: 8,
  uartCountRequired: 1,
});
const uartIncompatibleVideoTransmitter = createVideoTransmitter({
  id: "uart-mismatch",
  minBatteryCells: 3,
  maxBatteryCells: 6,
  uartCountRequired: 3,
});
const bothIncompatibleVideoTransmitter = createVideoTransmitter({
  id: "both-mismatch",
  minBatteryCells: 5,
  maxBatteryCells: 8,
  uartCountRequired: 3,
});
const videoTransmitters = [
  batteryIncompatibleVideoTransmitter,
  compatibleVideoTransmitter,
  uartIncompatibleVideoTransmitter,
  bothIncompatibleVideoTransmitter,
];

function getState(selectedVideoTransmitterId = "") {
  return getVideoTransmitterStepState({
    selectedBattery: battery,
    selectedFlightController: flightController,
    selectedRadioReceiver: radioReceiver,
    videoTransmitters,
    selectedVideoTransmitterId,
    t: testFrenchCompatTranslator,
  });
}

function getOption(id: string) {
  return getState().videoTransmitterOptions.find(
    (option) => option.videoTransmitter.id === id,
  );
}

describe("builder video transmitter integration", () => {
  it("place l'étape Émetteur vidéo après Récepteur radio", () => {
    expect(BUILDER_SELECTION_STEPS.indexOf("Émetteur vidéo")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Récepteur radio") + 1,
    );
  });

  it("ne permet pas de choisir un VTX sans batterie", () => {
    const state = getVideoTransmitterStepState({
      selectedBattery: undefined,
      selectedFlightController: flightController,
      selectedRadioReceiver: radioReceiver,
      videoTransmitters: [compatibleVideoTransmitter],
      selectedVideoTransmitterId: compatibleVideoTransmitter.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.videoTransmitterOptions).toEqual([]);
    expect(state.selectedVideoTransmitter).toBeUndefined();
  });

  it("ne permet pas de choisir un VTX sans FC", () => {
    const state = getVideoTransmitterStepState({
      selectedBattery: battery,
      selectedFlightController: undefined,
      selectedRadioReceiver: radioReceiver,
      videoTransmitters: [compatibleVideoTransmitter],
      selectedVideoTransmitterId: compatibleVideoTransmitter.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.videoTransmitterOptions).toEqual([]);
    expect(state.selectedVideoTransmitter).toBeUndefined();
  });

  it("ne permet pas de choisir un VTX sans récepteur radio", () => {
    const state = getVideoTransmitterStepState({
      selectedBattery: battery,
      selectedFlightController: flightController,
      selectedRadioReceiver: undefined,
      videoTransmitters: [compatibleVideoTransmitter],
      selectedVideoTransmitterId: compatibleVideoTransmitter.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.videoTransmitterOptions).toEqual([]);
    expect(state.selectedVideoTransmitter).toBeUndefined();
  });

  it("affiche le message exact lorsque les dépendances manquent", () => {
    const state = getVideoTransmitterStepState({
      selectedBattery: undefined,
      selectedFlightController: undefined,
      selectedRadioReceiver: undefined,
      videoTransmitters: [compatibleVideoTransmitter],
      selectedVideoTransmitterId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(
      SELECT_DEPENDENCIES_BEFORE_VIDEO_TRANSMITTER_MESSAGE,
    );
  });

  it("conserve tous les VTX avec les dépendances", () => {
    expect(getState().videoTransmitterOptions.map((option) => option.videoTransmitter)).toEqual(
      videoTransmitters,
    );
  });

  it("conserve l'ordre du catalogue VTX", () => {
    expect(getState().videoTransmitterOptions.map((option) => option.videoTransmitter.id)).toEqual([
      batteryIncompatibleVideoTransmitter.id,
      compatibleVideoTransmitter.id,
      uartIncompatibleVideoTransmitter.id,
      bothIncompatibleVideoTransmitter.id,
    ]);
  });

  it("expose un résultat batterie compatible pour un VTX dans la plage", () => {
    const option = getOption(compatibleVideoTransmitter.id);

    expect(option?.batteryCompatibility.compatible).toBe(true);
  });

  it("expose un résultat batterie incompatible pour un VTX hors plage", () => {
    const option = getOption(batteryIncompatibleVideoTransmitter.id);

    expect(option?.batteryCompatibility.compatible).toBe(false);
  });

  it("expose un budget UART inférieur à la capacité du FC comme compatible", () => {
    const state = getVideoTransmitterStepState({
      selectedBattery: battery,
      selectedFlightController: createFlightController({ uart_count: 4 }),
      selectedRadioReceiver: createRadioReceiver({ uart_count_required: 1 }),
      videoTransmitters: [
        createVideoTransmitter({ id: "uart-under", uartCountRequired: 1 }),
      ],
      selectedVideoTransmitterId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.videoTransmitterOptions[0]?.uartBudgetCompatibility!.compatible).toBe(
      true,
    );
    expect(
      state.videoTransmitterOptions[0]?.uartBudgetCompatibility!.totalRequiredUartCount,
    ).toBe(2);
  });

  it("expose un budget UART exactement égal comme compatible", () => {
    const state = getVideoTransmitterStepState({
      selectedBattery: battery,
      selectedFlightController: createFlightController({ uart_count: 3 }),
      selectedRadioReceiver: createRadioReceiver({ uart_count_required: 1 }),
      videoTransmitters: [
        createVideoTransmitter({ id: "uart-exact", uartCountRequired: 2 }),
      ],
      selectedVideoTransmitterId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.videoTransmitterOptions[0]?.uartBudgetCompatibility!.compatible).toBe(
      true,
    );
    expect(
      state.videoTransmitterOptions[0]?.uartBudgetCompatibility!.totalRequiredUartCount,
    ).toBe(3);
  });

  it("expose un budget UART supérieur comme incompatible", () => {
    const state = getVideoTransmitterStepState({
      selectedBattery: battery,
      selectedFlightController: createFlightController({ uart_count: 2 }),
      selectedRadioReceiver: createRadioReceiver({ uart_count_required: 1 }),
      videoTransmitters: [
        createVideoTransmitter({ id: "uart-over", uartCountRequired: 2 }),
      ],
      selectedVideoTransmitterId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.videoTransmitterOptions[0]?.uartBudgetCompatibility!.compatible).toBe(
      false,
    );
    expect(
      state.videoTransmitterOptions[0]?.uartBudgetCompatibility!.totalRequiredUartCount,
    ).toBe(3);
  });

  it("active une option VTX compatible", () => {
    const option = getOption(compatibleVideoTransmitter.id);

    expect(option?.isCompatible).toBe(true);
    expect(option?.isDisabled).toBe(false);
  });

  it("désactive une incompatibilité batterie", () => {
    const option = getOption(batteryIncompatibleVideoTransmitter.id);

    expect(option?.batteryCompatibility.compatible).toBe(false);
    expect(option?.uartBudgetCompatibility!.compatible).toBe(true);
    expect(option?.isDisabled).toBe(true);
  });

  it("désactive une incompatibilité UART", () => {
    const option = getOption(uartIncompatibleVideoTransmitter.id);

    expect(option?.batteryCompatibility.compatible).toBe(true);
    expect(option?.uartBudgetCompatibility!.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("expose deux raisons pour une double incompatibilité", () => {
    const option = getOption(bothIncompatibleVideoTransmitter.id);

    expect(option?.batteryCompatibility.compatible).toBe(false);
    expect(option?.uartBudgetCompatibility!.compatible).toBe(false);
    expect(option?.incompatibilityMessages).toHaveLength(2);
  });

  it("affiche l'état sans VTX compatible tout en conservant les options", () => {
    const incompatibleVideoTransmitters = [
      batteryIncompatibleVideoTransmitter,
      uartIncompatibleVideoTransmitter,
    ];
    const state = getVideoTransmitterStepState({
      selectedBattery: battery,
      selectedFlightController: flightController,
      selectedRadioReceiver: radioReceiver,
      videoTransmitters: incompatibleVideoTransmitters,
      selectedVideoTransmitterId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(NO_COMPATIBLE_VIDEO_TRANSMITTER_MESSAGE);
    expect(state.videoTransmitterOptions.map((option) => option.videoTransmitter)).toEqual(
      incompatibleVideoTransmitters,
    );
  });

  it("permet de sélectionner un VTX compatible", () => {
    expect(getState(compatibleVideoTransmitter.id).selectedVideoTransmitter).toBe(
      compatibleVideoTransmitter,
    );
  });

  it("ignore un ID VTX incompatible", () => {
    expect(getState(uartIncompatibleVideoTransmitter.id).selectedVideoTransmitter).toBeUndefined();
  });

  it("ignore un ID VTX absent", () => {
    expect(getState("missing-vtx").selectedVideoTransmitter).toBeUndefined();
  });

  it("expose les valeurs attendues pour le récapitulatif", () => {
    expect(getVideoTransmitterSummaryValues(compatibleVideoTransmitter)).toEqual({
      model: "ByFPV Demo VTX compatible",
      videoSystem: "Analog",
      frequency: "5.8 GHz",
      channels: "8",
      batteryRange: "3S-6S",
      maxPower: "600 mW",
      fcConnection: "UART",
      uartRequired: "1",
      antennaConnector: "U.FL",
    });
  });

  it("conserve les cascades et l'immutabilité", () => {
    const initialBattery = structuredClone(battery);
    const initialFlightController = structuredClone(flightController);
    const initialRadioReceiver = structuredClone(radioReceiver);
    const initialVideoTransmitters = structuredClone(videoTransmitters);

    const afterRadioReceiverChange = updateSelectionAfterRadioReceiverChange(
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
      "rx-2",
    );
    const afterUpstreamChange = updateSelectionAfterFrameChange(
      afterRadioReceiverChange,
      "frame-2",
    );
    const state = getState(compatibleVideoTransmitter.id);

    expect(afterRadioReceiverChange.radioReceiverId).toBe("rx-2");
    expect(afterRadioReceiverChange.buzzerId).toBe("buzzer-1");
    expect(afterRadioReceiverChange.videoTransmitterId).toBe("");
    expect(afterRadioReceiverChange.gpsModuleId).toBe("");
    expect(afterRadioReceiverChange.fpvCameraId).toBe("");
    expect(afterRadioReceiverChange.videoAntennaId).toBe("");
    expect(afterUpstreamChange.videoTransmitterId).toBe("");
    expect(afterUpstreamChange.buzzerId).toBe("");
    expect(afterUpstreamChange.gpsModuleId).toBe("");
    expect(afterUpstreamChange.fpvCameraId).toBe("");
    expect(afterUpstreamChange.videoAntennaId).toBe("");
    expect(state.videoTransmitterOptions.map((option) => option.videoTransmitter)).toEqual(
      videoTransmitters,
    );
    expect(battery).toEqual(initialBattery);
    expect(flightController).toEqual(initialFlightController);
    expect(radioReceiver).toEqual(initialRadioReceiver);
    expect(videoTransmitters).toEqual(initialVideoTransmitters);
  });
});
