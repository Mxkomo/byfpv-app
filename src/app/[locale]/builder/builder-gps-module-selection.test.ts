import { describe, expect, it } from "vitest";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogGpsModule } from "@/features/catalog/gps-module-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import {
  BUILDER_SELECTION_STEPS,
  getBuilderConfigurationCompleteness,
  updateSelectionAfterFrameChange,
} from "./builder-battery-selection";
import { updateSelectionAfterFpvCameraChange } from "./builder-fpv-camera-selection";
import {
  getGpsModuleStepState,
  getGpsModuleSummaryValues,
  getUartBudgetCompatibilityResult,
  NO_COMPATIBLE_GPS_MODULE_MESSAGE,
  SELECT_REQUIRED_COMPONENTS_BEFORE_GPS_MODULE_MESSAGE,
  updateSelectionAfterGpsModuleChange,
} from "./builder-gps-module-selection";
import { updateSelectionAfterFlightControllerChange } from "./builder-radio-receiver-selection";
import {
  updateSelectionAfterRadioReceiverChange,
  updateSelectionAfterVideoTransmitterChange,
} from "./builder-video-transmitter-selection";
import { updateSelectionAfterVideoAntennaChange } from "./builder-video-antenna-selection";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const createFlightController = (uartCount: number): CatalogFlightController => ({
  id: `fc-${uartCount}-uart`,
  brand: "ByFPV Demo",
  model: `ByFPV Demo FC ${uartCount} UART`,
  slug: `byfpv-demo-fc-${uartCount}-uart`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "ICM42688P",
    uart_count: uartCount,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 6.5,
  },
});

const createRadioReceiver = (
  uartCountRequired = 1,
): CatalogRadioReceiver => ({
  id: `rx-${uartCountRequired}-uart`,
  brand: "ByFPV Demo",
  model: `ByFPV Demo RX ${uartCountRequired} UART`,
  slug: `byfpv-demo-rx-${uartCountRequired}-uart`,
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

const createVideoTransmitter = (
  uartCountRequired = 1,
): CatalogVideoTransmitter => ({
  id: `vtx-${uartCountRequired}-uart`,
  brand: "ByFPV Demo",
  model: `ByFPV Demo VTX ${uartCountRequired} UART`,
  slug: `byfpv-demo-vtx-${uartCountRequired}-uart`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 2,
    max_battery_cells: 6,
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

const createGpsModule = ({
  id,
  uartCountRequired,
}: {
  id: string;
  uartCountRequired: number;
}): CatalogGpsModule => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo GPS ${id}`,
  slug: `byfpv-demo-gps-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    module_type: "GPS",
    fc_connection: "UART",
    uart_count_required: uartCountRequired,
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
  },
});

const flightController = createFlightController(5);
const exactFlightController = createFlightController(3);
const lowUartFlightController = createFlightController(2);
const radioReceiver = createRadioReceiver(1);
const videoTransmitter = createVideoTransmitter(1);
const compatibleGpsModule = createGpsModule({
  id: "compatible",
  uartCountRequired: 1,
});
const exactGpsModule = createGpsModule({
  id: "exact",
  uartCountRequired: 1,
});
const incompatibleGpsModule = createGpsModule({
  id: "incompatible",
  uartCountRequired: 4,
});
const gpsModules = [
  incompatibleGpsModule,
  compatibleGpsModule,
  exactGpsModule,
];

function getState(options: {
  selectedFlightController?: CatalogFlightController | undefined;
  selectedRadioReceiver?: CatalogRadioReceiver | undefined;
  selectedVideoTransmitter?: CatalogVideoTransmitter | undefined;
  selectedGpsModuleId?: string;
  modules?: CatalogGpsModule[];
} = {}) {
  const {
    selectedFlightController = flightController,
    selectedRadioReceiver = radioReceiver,
    selectedVideoTransmitter = videoTransmitter,
    selectedGpsModuleId = "",
    modules = gpsModules,
  } = options;

  return getGpsModuleStepState({
    selectedFlightController:
      "selectedFlightController" in options
        ? options.selectedFlightController
        : selectedFlightController,
    selectedRadioReceiver:
      "selectedRadioReceiver" in options
        ? options.selectedRadioReceiver
        : selectedRadioReceiver,
    selectedVideoTransmitter:
      "selectedVideoTransmitter" in options
        ? options.selectedVideoTransmitter
        : selectedVideoTransmitter,
    gpsModules: modules,
    selectedGpsModuleId,
    t: testFrenchCompatTranslator,
  });
}

function getOption(id: string) {
  return getState().gpsModuleOptions.find(
    (option) => option.gpsModule.id === id,
  );
}

const completeSelection = {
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
};

describe("builder GPS module integration", () => {
  it("place l'étape GPS après VTX et avant Caméra FPV", () => {
    expect(BUILDER_SELECTION_STEPS.indexOf("Module GPS")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Émetteur vidéo") + 1,
    );
    expect(BUILDER_SELECTION_STEPS.indexOf("Buzzer")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Module GPS") + 1,
    );
    expect(BUILDER_SELECTION_STEPS.indexOf("Caméra FPV")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Buzzer") + 1,
    );
  });

  it("désactive l'étape sans FC, récepteur ou VTX", () => {
    const states = [
      getState({ selectedFlightController: undefined }),
      getState({ selectedRadioReceiver: undefined }),
      getState({ selectedVideoTransmitter: undefined }),
    ];

    expect(
      states.every(
        (state) =>
          state.isDisabled &&
          state.gpsModuleOptions.length === 0 &&
          state.selectedGpsModule === undefined,
      ),
    ).toBe(true);
  });

  it("affiche le message de dépendance exact", () => {
    expect(
      getState({ selectedVideoTransmitter: undefined }).message,
    ).toBe(SELECT_REQUIRED_COMPONENTS_BEFORE_GPS_MODULE_MESSAGE);
  });

  it("conserve tous les GPS lorsque les dépendances existent", () => {
    expect(getState().gpsModuleOptions.map((option) => option.gpsModule)).toEqual(
      gpsModules,
    );
  });

  it("conserve l'ordre du catalogue GPS", () => {
    expect(getState().gpsModuleOptions.map((option) => option.gpsModule.id)).toEqual([
      incompatibleGpsModule.id,
      compatibleGpsModule.id,
      exactGpsModule.id,
    ]);
  });

  it("un surplus UART agrégé produit une option compatible", () => {
    const option = getOption(compatibleGpsModule.id);

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.compatibility.remainingUartCount).toBe(2);
  });

  it("une égalité exacte du budget UART produit une option compatible", () => {
    const state = getState({
      selectedFlightController: exactFlightController,
      modules: [exactGpsModule],
    });

    expect(state.gpsModuleOptions[0]?.compatibility.compatible).toBe(true);
    expect(state.gpsModuleOptions[0]?.compatibility.remainingUartCount).toBe(0);
  });

  it("un déficit UART agrégé produit une option incompatible", () => {
    const state = getState({
      selectedFlightController: lowUartFlightController,
      modules: [compatibleGpsModule],
    });

    expect(state.gpsModuleOptions[0]?.compatibility.compatible).toBe(false);
    expect(state.gpsModuleOptions[0]?.compatibility.remainingUartCount).toBe(-1);
  });

  it("active une option GPS compatible", () => {
    expect(getOption(compatibleGpsModule.id)?.isDisabled).toBe(false);
  });

  it("désactive une option GPS incompatible", () => {
    expect(getOption(incompatibleGpsModule.id)?.isDisabled).toBe(true);
  });

  it("expose la raison d'incompatibilité structurée attendue", () => {
    const option = getState({
      selectedFlightController: lowUartFlightController,
      modules: [compatibleGpsModule],
    }).gpsModuleOptions[0];

    expect(option?.compatibility.incompatibilityMessages).toHaveLength(1);
    expect(option?.incompatibilityMessages).toHaveLength(1);
    expect(option?.compatibility.flightControllerUartCount).toBe(2);
    expect(option?.compatibility.radioReceiverUartCountRequired).toBe(1);
    expect(option?.compatibility.videoTransmitterUartCountRequired).toBe(1);
    expect(option?.compatibility.gpsModuleUartCountRequired).toBe(1);
    expect(option?.compatibility.totalPeripheralUartCountRequired).toBe(3);
  });

  it("affiche l'état sans GPS compatible sans masquer les options", () => {
    const state = getState({
      selectedFlightController: lowUartFlightController,
      modules: [compatibleGpsModule, incompatibleGpsModule],
    });

    expect(state.message).toBe(NO_COMPATIBLE_GPS_MODULE_MESSAGE);
    expect(state.gpsModuleOptions.map((option) => option.gpsModule)).toEqual([
      compatibleGpsModule,
      incompatibleGpsModule,
    ]);
  });

  it("permet de sélectionner un GPS compatible", () => {
    expect(
      getState({ selectedGpsModuleId: compatibleGpsModule.id }).selectedGpsModule,
    ).toBe(compatibleGpsModule);
  });

  it("ignore un ID GPS incompatible", () => {
    expect(
      getState({ selectedGpsModuleId: incompatibleGpsModule.id })
        .selectedGpsModule,
    ).toBeUndefined();
  });

  it("ignore un ID GPS absent", () => {
    expect(
      getState({ selectedGpsModuleId: "missing-gps" }).selectedGpsModule,
    ).toBeUndefined();
  });

  it("expose tous les formats GPS attendus pour le récapitulatif", () => {
    expect(getGpsModuleSummaryValues(compatibleGpsModule)).toEqual({
      model: "ByFPV Demo GPS compatible",
      type: "GPS",
      fcConnection: "UART",
      uartRequired: "1 UART",
      constellations: "GPS+GLONASS",
      updateRate: "5 Hz",
      accuracy: "2.5 m",
      coldStart: "30 s",
      hotStart: "2 s",
      voltageRange: "4.5–5.5 V",
      compass: "Non",
      antenna: "Ceramic patch",
      weight: "4 g",
    });
  });

  it("réinitialise GPS, caméra et antenne quand le VTX change", () => {
    const nextSelection = updateSelectionAfterVideoTransmitterChange(
      completeSelection,
      "vtx-2",
    );

    expect(nextSelection.videoTransmitterId).toBe("vtx-2");
    expect(nextSelection.buzzerId).toBe("buzzer-1");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("réinitialise le GPS quand le récepteur ou un composant amont change", () => {
    const afterRadioReceiverChange = updateSelectionAfterRadioReceiverChange(
      completeSelection,
      "rx-2",
    );
    const afterUpstreamChange = updateSelectionAfterFrameChange(
      completeSelection,
      "frame-2",
    );

    expect(afterRadioReceiverChange.gpsModuleId).toBe("");
    expect(afterRadioReceiverChange.buzzerId).toBe("buzzer-1");
    expect(afterRadioReceiverChange.videoTransmitterId).toBe("");
    expect(afterUpstreamChange.gpsModuleId).toBe("");
    expect(afterUpstreamChange.buzzerId).toBe("");
    expect(afterUpstreamChange.motorId).toBe("");
  });

  it("réinitialise GPS et composants aval quand le FC change", () => {
    const nextSelection = updateSelectionAfterFlightControllerChange(
      completeSelection,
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

  it("changer le GPS conserve caméra et antenne", () => {
    const nextSelection = updateSelectionAfterGpsModuleChange(
      completeSelection,
      "gps-2",
    );

    expect(nextSelection.gpsModuleId).toBe("gps-2");
    expect(nextSelection.buzzerId).toBe("buzzer-1");
    expect(nextSelection.fpvCameraId).toBe("camera-1");
    expect(nextSelection.videoAntennaId).toBe("antenna-1");
  });

  it("changer la caméra ou l'antenne conserve le GPS et l'autre composant sœur", () => {
    const afterCameraChange = updateSelectionAfterFpvCameraChange(
      completeSelection,
      "camera-2",
    );
    const afterAntennaChange = updateSelectionAfterVideoAntennaChange(
      completeSelection,
      "antenna-2",
    );

    expect(afterCameraChange.gpsModuleId).toBe("gps-1");
    expect(afterCameraChange.buzzerId).toBe("buzzer-1");
    expect(afterCameraChange.videoAntennaId).toBe("antenna-1");
    expect(afterAntennaChange.gpsModuleId).toBe("gps-1");
    expect(afterAntennaChange.buzzerId).toBe("buzzer-1");
    expect(afterAntennaChange.fpvCameraId).toBe("camera-1");
  });

  it("le module GPS est optionnel : son absence n'affecte jamais la complétude", () => {
    const selectedComponentsBeforeGps = {
      fcEscStackId: "",
      selectedFrame: { id: "frame-1" },
      selectedPropeller: { id: "propeller-1" },
      selectedMotor: { id: "motor-1" },
      selectedBattery: { id: "battery-1" },
      selectedEsc: { id: "esc-1" },
      selectedFlightController: flightController,
      selectedRadioReceiver: radioReceiver,
      selectedVideoTransmitter: videoTransmitter,
      selectedBuzzer: { id: "buzzer-1" },
      selectedFpvCamera: { id: "camera-1" },
      selectedVideoAntenna: { id: "antenna-1" },
    };
    const configurationWithoutGps = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeGps,
      selectedGpsModule: undefined,
    });
    const completeConfiguration = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeGps,
      selectedGpsModule: compatibleGpsModule,
    });

    expect(configurationWithoutGps.isComplete).toBe(true);
    expect(configurationWithoutGps.missingCompatibleComponents).toEqual([]);
    expect(completeConfiguration.isComplete).toBe(true);
    expect(completeConfiguration.missingCompatibleComponents).not.toContain(
      "un module GPS compatible",
    );
  });

  it("remplace le résultat UART à trois composants par celui à quatre composants avec GPS", () => {
    const withoutGps = getUartBudgetCompatibilityResult({
      selectedFlightController: flightController,
      selectedRadioReceiver: radioReceiver,
      selectedVideoTransmitter: videoTransmitter,
      selectedGpsModule: undefined,
    });
    const withGps = getUartBudgetCompatibilityResult({
      selectedFlightController: flightController,
      selectedRadioReceiver: radioReceiver,
      selectedVideoTransmitter: videoTransmitter,
      selectedGpsModule: compatibleGpsModule,
    });

    expect(withoutGps?.name).toBe(
      "Contrôleur de vol - Récepteur radio - Émetteur vidéo",
    );
    expect(withoutGps?.result).toHaveProperty("totalRequiredUartCount");
    expect(withGps?.name).toBe(
      "Contrôleur de vol - Récepteur radio - Émetteur vidéo - Module GPS",
    );
    expect(withGps?.result).toHaveProperty(
      "totalPeripheralUartCountRequired",
    );
  });

  it("ne modifie pas les catalogues, le FC, le récepteur, le VTX, les GPS et leur ordre", () => {
    const initialFlightController = structuredClone(flightController);
    const initialRadioReceiver = structuredClone(radioReceiver);
    const initialVideoTransmitter = structuredClone(videoTransmitter);
    const initialGpsModules = structuredClone(gpsModules);

    const state = getState({ selectedGpsModuleId: compatibleGpsModule.id });

    expect(state.gpsModuleOptions.map((option) => option.gpsModule)).toEqual(
      gpsModules,
    );
    expect(flightController).toEqual(initialFlightController);
    expect(radioReceiver).toEqual(initialRadioReceiver);
    expect(videoTransmitter).toEqual(initialVideoTransmitter);
    expect(gpsModules).toEqual(initialGpsModules);
  });
});
