import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import {
  BUILDER_SELECTION_STEPS,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
} from "./builder-battery-selection";
import {
  NO_COMPATIBLE_ESC_MESSAGE,
  SELECT_BATTERY_BEFORE_ESC_MESSAGE,
  getEscStepState,
  getEscSummaryValues,
  updateSelectionAfterBatteryChange,
} from "./builder-esc-selection";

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

const createEsc = ({
  id,
  minBatteryCells,
  maxBatteryCells,
}: {
  id: string;
  minBatteryCells: number;
  maxBatteryCells: number;
}): CatalogEsc => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo ESC ${minBatteryCells}-${maxBatteryCells}S`,
  slug: `byfpv-demo-esc-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    min_battery_cells: minBatteryCells,
    max_battery_cells: maxBatteryCells,
    mount_pattern_mm: "20x20",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 14,
  },
});

const aboveBatteryRangeEsc = createEsc({
  id: "5-8s",
  minBatteryCells: 5,
  maxBatteryCells: 8,
});
const compatibleEsc = createEsc({
  id: "3-6s",
  minBatteryCells: 3,
  maxBatteryCells: 6,
});
const belowBatteryRangeEsc = createEsc({
  id: "2-3s",
  minBatteryCells: 2,
  maxBatteryCells: 3,
});
const withdrawnStackEsc: CatalogEsc = {
  ...compatibleEsc,
  id: "bundle:11111111-1111-4111-8111-111111111111:esc",
  bundleMembership: {
    bundleId: "11111111-1111-4111-8111-111111111111",
    bundleSlug: "withdrawn-stack",
    bundleBrand: "ByFPV Test Lab",
    bundleModel: "Stack retirée",
    role: "esc",
    counterpartId:
      "bundle:11111111-1111-4111-8111-111111111111:flight-controller",
    totalWeightGrams: 25,
    priceCents: 9_490,
    market: "FR",
    currency: "EUR",
    catalogStatus: "withdrawn",
  },
};

describe("builder ESC integration", () => {
  it("transmet les ESC à l'état de l'étape ESC", () => {
    const state = getEscStepState({
      selectedBattery: createBattery(),
      escs: [compatibleEsc],
      selectedEscId: "",
    });

    expect(state.escOptions.map((option) => option.esc)).toEqual([
      compatibleEsc,
    ]);
  });

  it("exclut une stack retirée des nouvelles options ESC", () => {
    const state = getEscStepState({
      selectedBattery: createBattery(),
      escs: [compatibleEsc, withdrawnStackEsc],
      selectedEscId: withdrawnStackEsc.id,
    });

    expect(state.escOptions.map((option) => option.esc.id)).toEqual([
      compatibleEsc.id,
    ]);
    expect(state.selectedEsc).toBeUndefined();
  });

  it("place l'étape ESC après Batterie", () => {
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
    expect(BUILDER_SELECTION_STEPS.indexOf("ESC")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Batterie") + 1,
    );
  });

  it("ne permet pas de choisir un ESC sans batterie", () => {
    const state = getEscStepState({
      selectedBattery: undefined,
      escs: [compatibleEsc],
      selectedEscId: compatibleEsc.id,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.escOptions).toEqual([]);
    expect(state.compatibleEscs).toEqual([]);
    expect(state.selectedEsc).toBeUndefined();
  });

  it("demande de sélectionner d'abord une batterie", () => {
    const state = getEscStepState({
      selectedBattery: undefined,
      escs: [compatibleEsc],
      selectedEscId: "",
    });

    expect(state.message).toBe(SELECT_BATTERY_BEFORE_ESC_MESSAGE);
  });

  it("conserve tous les ESC et identifie les compatibles avec la batterie", () => {
    const state = getEscStepState({
      selectedBattery: createBattery({ cell_count: 4 }),
      escs: [aboveBatteryRangeEsc, compatibleEsc, belowBatteryRangeEsc],
      selectedEscId: "",
    });

    expect(state.escOptions.map((option) => option.esc)).toEqual([
      aboveBatteryRangeEsc,
      compatibleEsc,
      belowBatteryRangeEsc,
    ]);
    expect(state.compatibleEscs).toEqual([compatibleEsc]);
  });

  it("désactive un ESC dont la plage est au-dessus de la batterie", () => {
    const state = getEscStepState({
      selectedBattery: createBattery({ cell_count: 4 }),
      escs: [aboveBatteryRangeEsc, compatibleEsc],
      selectedEscId: "",
    });

    const option = state.escOptions.find(
      ({ esc }) => esc.id === aboveBatteryRangeEsc.id,
    );

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("active un ESC dont la plage contient la batterie", () => {
    const state = getEscStepState({
      selectedBattery: createBattery({ cell_count: 4 }),
      escs: [compatibleEsc],
      selectedEscId: "",
    });

    expect(state.escOptions[0]?.esc).toBe(compatibleEsc);
    expect(state.escOptions[0]?.isCompatible).toBe(true);
    expect(state.escOptions[0]?.isDisabled).toBe(false);
  });

  it("désactive un ESC dont la plage est en dessous de la batterie", () => {
    const state = getEscStepState({
      selectedBattery: createBattery({ cell_count: 4 }),
      escs: [compatibleEsc, belowBatteryRangeEsc],
      selectedEscId: "",
    });

    const option = state.escOptions.find(
      ({ esc }) => esc.id === belowBatteryRangeEsc.id,
    );

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("permet de sélectionner un ESC compatible", () => {
    const state = getEscStepState({
      selectedBattery: createBattery(),
      escs: [compatibleEsc],
      selectedEscId: compatibleEsc.id,
    });

    expect(state.selectedEsc).toBe(compatibleEsc);
  });

  it("expose l'ESC sélectionné pour le récapitulatif", () => {
    expect(getEscSummaryValues(compatibleEsc)).toEqual({
      model: "ByFPV Demo ESC 3-6S",
      type: "4-in-1",
      current: "45 A continu / 55 A burst",
      batteryRange: "3S-6S",
      mountPattern: "20x20 mm",
    });
  });

  it("réinitialise l'ESC quand la batterie change", () => {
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

  it("réinitialise batterie et ESC quand le moteur change", () => {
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

  it("réinitialise aussi l'ESC quand une modification amont réinitialise le moteur", () => {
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

  it("affiche un état vide lorsqu'aucun ESC n'est compatible", () => {
    const state = getEscStepState({
      selectedBattery: createBattery({ cell_count: 4 }),
      escs: [aboveBatteryRangeEsc, belowBatteryRangeEsc],
      selectedEscId: "",
    });

    expect(state.escOptions.map((option) => option.esc)).toEqual([
      aboveBatteryRangeEsc,
      belowBatteryRangeEsc,
    ]);
    expect(state.compatibleEscs).toEqual([]);
    expect(state.message).toBe(NO_COMPATIBLE_ESC_MESSAGE);
  });

  it("ne modifie pas les objets batterie et ESC", () => {
    const battery = createBattery();
    const escs = [aboveBatteryRangeEsc, compatibleEsc, belowBatteryRangeEsc];
    const initialBattery = structuredClone(battery);
    const initialEscs = structuredClone(escs);

    getEscStepState({
      selectedBattery: battery,
      escs,
      selectedEscId: compatibleEsc.id,
    });

    expect(battery).toEqual(initialBattery);
    expect(escs).toEqual(initialEscs);
  });
});
