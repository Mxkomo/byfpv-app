import type { CatalogBattery } from "../../../features/catalog/battery-catalog";
import type { CatalogEsc } from "../../../features/catalog/esc-catalog";
import {
  checkBatteryEscCompatibility,
  type BatteryEscCompatibilityResult,
} from "../../../features/compatibility/battery-esc-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";

export const SELECT_BATTERY_BEFORE_ESC_MESSAGE =
  "Sélectionne d’abord une batterie pour afficher les ESC compatibles.";

export const NO_COMPATIBLE_ESC_MESSAGE =
  "Aucun ESC compatible avec cette batterie";

type EscStepState = {
  isDisabled: boolean;
  message: string | null;
  escOptions: EscBuilderOption[];
  compatibleEscs: CatalogEsc[];
  selectedEsc: CatalogEsc | undefined;
};

export type EscBuilderOption = {
  esc: CatalogEsc;
  compatibility: BatteryEscCompatibilityResult;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
};

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

export function getCompatibleEscsForBattery(
  battery: CatalogBattery | undefined,
  escs: CatalogEsc[],
): CatalogEsc[] {
  return getEscBuilderOptions(battery, escs)
    .filter((option) => option.isCompatible)
    .map((option) => option.esc);
}

export function getEscBuilderOptions(
  battery: CatalogBattery | undefined,
  escs: CatalogEsc[],
): EscBuilderOption[] {
  if (!battery) {
    return [];
  }

  return escs
    .filter(
      (esc) => esc.bundleMembership?.catalogStatus !== "withdrawn",
    )
    .map((esc) => {
    const compatibility = checkBatteryEscCompatibility(
      battery.specifications,
      esc.specifications,
    );
    const compatibilityStatus = classifyCompatibilityResult(compatibility);
    const isCompatible = compatibilityStatus !== "incompatible";

    return {
      esc,
      compatibility,
      compatibilityStatus,
      isCompatible,
      isDisabled: !isCompatible,
    };
    });
}

export function getEscStepState({
  selectedBattery,
  escs,
  selectedEscId,
}: {
  selectedBattery: CatalogBattery | undefined;
  escs: CatalogEsc[];
  selectedEscId: string;
}): EscStepState {
  if (!selectedBattery) {
    return {
      isDisabled: true,
      message: SELECT_BATTERY_BEFORE_ESC_MESSAGE,
      escOptions: [],
      compatibleEscs: [],
      selectedEsc: undefined,
    };
  }

  const escOptions = getEscBuilderOptions(selectedBattery, escs);
  const compatibleEscs = escOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.esc);

  return {
    isDisabled: false,
    message:
      compatibleEscs.length === 0 ? NO_COMPATIBLE_ESC_MESSAGE : null,
    escOptions,
    compatibleEscs,
    selectedEsc: escOptions.find(
      (option) => option.isCompatible && option.esc.id === selectedEscId,
    )?.esc,
  };
}

export function updateSelectionAfterBatteryChange(
  selection: BuilderSelectionIds,
  batteryId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    batteryId,
    fcEscStackId: "",
    escId: "",
    flightControllerId: "",
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    buzzerId: "",
    fpvCameraId: "",
    videoAntennaId: "",
  };
}

export function getEscSummaryValues(esc: CatalogEsc) {
  return {
    model: esc.model,
    type: esc.specifications.esc_type,
    current:
      esc.specifications.burst_current_amps === null
        ? `${esc.specifications.continuous_current_amps} A continu`
        : `${esc.specifications.continuous_current_amps} A continu / ` +
          `${esc.specifications.burst_current_amps} A burst`,
    batteryRange: formatCellRange(
      esc.specifications.min_battery_cells,
      esc.specifications.max_battery_cells,
    ),
    mountPattern: `${esc.specifications.mount_pattern_mm} mm`,
  };
}
