import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import {
  BUILDER_SELECTION_STEPS,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
} from "./builder-battery-selection";
import { updateSelectionAfterBatteryChange } from "./builder-esc-selection";
import {
  NO_COMPATIBLE_FLIGHT_CONTROLLER_MESSAGE,
  SELECT_BATTERY_BEFORE_FLIGHT_CONTROLLER_MESSAGE,
  SELECT_ESC_BEFORE_FLIGHT_CONTROLLER_MESSAGE,
  getFlightControllerStepState,
  getFlightControllerSummaryValues,
  updateSelectionAfterEscChange,
} from "./builder-flight-controller-selection";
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

const createEsc = (
  overrides: Partial<CatalogEsc["specifications"]> = {},
): CatalogEsc => ({
  id: "esc-20x20",
  brand: "ByFPV Demo",
  model: "ByFPV Demo ESC 45A 3-6S 20x20",
  slug: "byfpv-demo-esc-45a-3-6s-20x20",
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 14,
    ...overrides,
  },
});

const createFlightController = ({
  id,
  specifications,
}: {
  id: string;
  specifications?: Partial<CatalogFlightController["specifications"]>;
}): CatalogFlightController => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo FC ${id}`,
  slug: `byfpv-demo-fc-${id}`,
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
    ...specifications,
  },
});

const battery = createBattery();
const esc = createEsc();
const compatibleFlightController = createFlightController({
  id: "compatible",
});
const batteryCompatibleEscIncompatibleFlightController =
  createFlightController({
    id: "mount-mismatch",
    specifications: { mount_pattern_mm: "30.5x30.5" },
  });
const escCompatibleBatteryIncompatibleFlightController =
  createFlightController({
    id: "battery-mismatch",
    specifications: { min_battery_cells: 5, max_battery_cells: 6 },
  });
const withdrawnStackFlightController: CatalogFlightController = {
  ...compatibleFlightController,
  id: "bundle:11111111-1111-4111-8111-111111111111:flight-controller",
  bundleMembership: {
    bundleId: "11111111-1111-4111-8111-111111111111",
    bundleSlug: "withdrawn-stack",
    bundleBrand: "ByFPV Test Lab",
    bundleModel: "Stack retirée",
    role: "flight-controller",
    counterpartId: "bundle:11111111-1111-4111-8111-111111111111:esc",
    totalWeightGrams: 25,
    priceCents: 9_490,
    market: "FR",
    currency: "EUR",
    catalogStatus: "withdrawn",
  },
};

describe("builder flight controller integration", () => {
  it("transmet les FC à l'état de l'étape Contrôleur de vol", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(
      state.flightControllerOptions.map(
        (option) => option.flightController,
      ),
    ).toEqual([
      compatibleFlightController,
    ]);
  });

  it("exclut une stack retirée des nouvelles options FC", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [
        compatibleFlightController,
        withdrawnStackFlightController,
      ],
      selectedFlightControllerId: withdrawnStackFlightController.id,
    t: testFrenchCompatTranslator,
    });

    expect(
      state.flightControllerOptions.map(
        (option) => option.flightController.id,
      ),
    ).toEqual([compatibleFlightController.id]);
    expect(state.selectedFlightController).toBeUndefined();
  });

  it("place l'étape Contrôleur de vol après ESC", () => {
    expect(BUILDER_SELECTION_STEPS).toEqual([
      "Frame",
      "Hélice",
      "Moteur",
      "Batterie",
      "ESC",
      "Contrôleur de vol",
      "Récepteur radio",
      "Émetteur vidéo",
      "Module GPS",
      "Buzzer",
      "Caméra FPV",
      "Antenne vidéo",
    ]);
    expect(BUILDER_SELECTION_STEPS.indexOf("Contrôleur de vol")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("ESC") + 1,
    );
  });

  it("ne permet pas de choisir un FC sans batterie", () => {
    const state = getFlightControllerStepState({
      selectedBattery: undefined,
      selectedEsc: esc,
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: compatibleFlightController.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.flightControllerOptions).toEqual([]);
    expect(state.compatibleFlightControllers).toEqual([]);
    expect(state.selectedFlightController).toBeUndefined();
  });

  it("ne permet pas de choisir un FC sans ESC", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: undefined,
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: compatibleFlightController.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.flightControllerOptions).toEqual([]);
    expect(state.compatibleFlightControllers).toEqual([]);
    expect(state.selectedFlightController).toBeUndefined();
  });

  it("affiche le message sans batterie attendu", () => {
    const state = getFlightControllerStepState({
      selectedBattery: undefined,
      selectedEsc: esc,
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(
      SELECT_BATTERY_BEFORE_FLIGHT_CONTROLLER_MESSAGE,
    );
  });

  it("affiche le message sans ESC attendu", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: undefined,
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(SELECT_ESC_BEFORE_FLIGHT_CONTROLLER_MESSAGE);
  });

  it("conserve tous les FC et identifie les compatibles avec la batterie et l'ESC", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [
        batteryCompatibleEscIncompatibleFlightController,
        compatibleFlightController,
        escCompatibleBatteryIncompatibleFlightController,
      ],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(
      state.flightControllerOptions.map(
        (option) => option.flightController,
      ),
    ).toEqual([
      batteryCompatibleEscIncompatibleFlightController,
      compatibleFlightController,
      escCompatibleBatteryIncompatibleFlightController,
    ]);
    expect(state.compatibleFlightControllers).toEqual([
      compatibleFlightController,
    ]);
  });

  it("désactive un FC compatible batterie mais incompatible ESC", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [
        batteryCompatibleEscIncompatibleFlightController,
        compatibleFlightController,
      ],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    const option = state.flightControllerOptions.find(
      ({ flightController }) =>
        flightController.id ===
        batteryCompatibleEscIncompatibleFlightController.id,
    );

    expect(option?.batteryCompatibility.compatible).toBe(true);
    expect(option?.escCompatibility.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("désactive un FC compatible ESC mais incompatible batterie", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [
        escCompatibleBatteryIncompatibleFlightController,
        compatibleFlightController,
      ],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    const option = state.flightControllerOptions.find(
      ({ flightController }) =>
        flightController.id ===
        escCompatibleBatteryIncompatibleFlightController.id,
    );

    expect(option?.batteryCompatibility.compatible).toBe(false);
    expect(option?.escCompatibility.compatible).toBe(true);
    expect(option?.isDisabled).toBe(true);
  });

  it("active un FC compatible avec les deux contraintes", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.flightControllerOptions[0]?.flightController).toBe(
      compatibleFlightController,
    );
    expect(state.flightControllerOptions[0]?.isCompatible).toBe(true);
    expect(state.flightControllerOptions[0]?.isDisabled).toBe(false);
  });

  it("permet de sélectionner un FC compatible", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: compatibleFlightController.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.selectedFlightController).toBe(compatibleFlightController);
  });

  it("expose le FC sélectionné pour le récapitulatif", () => {
    expect(
      getFlightControllerSummaryValues(compatibleFlightController),
    ).toEqual({
      model: "ByFPV Demo FC compatible",
      mcu: "F405",
      gyro: "ICM42688P",
      uartCount: "5",
      motorOutputs: "4",
      batteryRange: "3S-6S",
      mountPattern: "20x20 mm",
      firmware: "Betaflight",
    });
  });

  it("conserve le FC autonome quand l'ESC change", () => {
    const nextSelection = updateSelectionAfterEscChange(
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
      "esc-2",
    );

    expect(nextSelection.escId).toBe("esc-2");
    expect(nextSelection.buzzerId).toBe("buzzer-1");
    expect(nextSelection.flightControllerId).toBe("fc-1");
    expect(nextSelection.radioReceiverId).toBe("");
    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("réinitialise ESC et FC quand la batterie change", () => {
    const nextSelection = updateSelectionAfterBatteryChange(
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
      "battery-6s",
    );

    expect(nextSelection.batteryId).toBe("battery-6s");
    expect(nextSelection.buzzerId).toBe("");
    expect(nextSelection.escId).toBe("");
    expect(nextSelection.flightControllerId).toBe("");
    expect(nextSelection.radioReceiverId).toBe("");
    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("réinitialise batterie, ESC et FC quand le moteur change", () => {
    const nextSelection = updateSelectionAfterMotorChange(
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
      "motor-2",
    );

    expect(nextSelection.motorId).toBe("motor-2");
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

  it("réinitialise tous les éléments en aval après une modification amont", () => {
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

  it("affiche un état vide lorsqu'aucun FC n'est compatible", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      flightControllers: [
        batteryCompatibleEscIncompatibleFlightController,
        escCompatibleBatteryIncompatibleFlightController,
      ],
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(
      state.flightControllerOptions.map(
        (option) => option.flightController,
      ),
    ).toEqual([
      batteryCompatibleEscIncompatibleFlightController,
      escCompatibleBatteryIncompatibleFlightController,
    ]);
    expect(state.compatibleFlightControllers).toEqual([]);
    expect(state.message).toBe(NO_COMPATIBLE_FLIGHT_CONTROLLER_MESSAGE);
  });

  it("ne modifie pas les objets batterie, ESC et FC", () => {
    const selectedBattery = createBattery();
    const selectedEsc = createEsc();
    const flightControllers = [
      batteryCompatibleEscIncompatibleFlightController,
      compatibleFlightController,
      escCompatibleBatteryIncompatibleFlightController,
    ];
    const initialBattery = structuredClone(selectedBattery);
    const initialEsc = structuredClone(selectedEsc);
    const initialFlightControllers = structuredClone(flightControllers);

    getFlightControllerStepState({
      selectedBattery,
      selectedEsc,
      flightControllers,
      selectedFlightControllerId: compatibleFlightController.id,
    t: testFrenchCompatTranslator,
    });

    expect(selectedBattery).toEqual(initialBattery);
    expect(selectedEsc).toEqual(initialEsc);
    expect(flightControllers).toEqual(initialFlightControllers);
  });
});

describe("frame ↔ FC à l'étape Contrôleur de vol", () => {
  // Same mount rule as the result page's frame-flight-controller check.
  const frameWith = (patterns: [string, ...string[]]) => ({
    specifications: {
      wheelbase_mm: 225,
      max_prop_size_inches: 5,
      motor_mount_patterns_mm: ["16x16"] as [string, ...string[]],
      stack_mount_patterns_mm: patterns,
      camera_widths_mm: null,
      frame_weight_grams: null,
      frame_format: null,
      digital_vtx_mount_patterns_mm: null,
    },
  });

  it("désactive un FC dont la frame ne prend pas le montage, avec le message du résultat", () => {
    const state = getFlightControllerStepState({
      selectedBattery: battery,
      selectedEsc: esc,
      selectedFrame: frameWith(["30.5x30.5"]),
      flightControllers: [compatibleFlightController],
      selectedFlightControllerId: compatibleFlightController.id,
      t: testFrenchCompatTranslator,
    });
    const [option] = state.flightControllerOptions;

    expect(option?.frameCompatibility?.verdict).toBe("incompatible");
    expect(option?.isDisabled).toBe(true);
    expect(option?.incompatibilityMessages.join(" ")).toContain("n’accepte pas le montage");
    expect(state.selectedFlightController).toBeUndefined();
  });

  it("laisse le FC compatible quand la frame prend son montage, et sans frame", () => {
    for (const selectedFrame of [frameWith(["20x20", "30.5x30.5"]), undefined]) {
      const state = getFlightControllerStepState({
        selectedBattery: battery,
        selectedEsc: esc,
        selectedFrame,
        flightControllers: [compatibleFlightController],
        selectedFlightControllerId: "",
        t: testFrenchCompatTranslator,
      });
      expect(state.flightControllerOptions[0]?.isCompatible).toBe(true);
    }
  });
});
