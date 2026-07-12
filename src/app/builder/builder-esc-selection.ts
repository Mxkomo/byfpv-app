import type { CatalogBattery } from "../../features/catalog/battery-catalog";
import type { CatalogEsc } from "../../features/catalog/esc-catalog";
import { checkBatteryEscCompatibility } from "../../features/compatibility/battery-esc-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";

export const SELECT_BATTERY_BEFORE_ESC_MESSAGE =
  "Sélectionne d’abord une batterie pour afficher les ESC compatibles.";

export const NO_COMPATIBLE_ESC_MESSAGE =
  "Aucun ESC compatible avec cette batterie";

type EscStepState = {
  isDisabled: boolean;
  message: string | null;
  compatibleEscs: CatalogEsc[];
  selectedEsc: CatalogEsc | undefined;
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
  if (!battery) {
    return [];
  }

  return escs.filter((esc) =>
    checkBatteryEscCompatibility(
      battery.specifications,
      esc.specifications,
    ).compatible,
  );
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
      compatibleEscs: [],
      selectedEsc: undefined,
    };
  }

  const compatibleEscs = getCompatibleEscsForBattery(selectedBattery, escs);

  return {
    isDisabled: false,
    message:
      compatibleEscs.length === 0 ? NO_COMPATIBLE_ESC_MESSAGE : null,
    compatibleEscs,
    selectedEsc: compatibleEscs.find((esc) => esc.id === selectedEscId),
  };
}

export function updateSelectionAfterBatteryChange(
  selection: BuilderSelectionIds,
  batteryId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    batteryId,
    escId: "",
    flightControllerId: "",
  };
}

export function getEscSummaryValues(esc: CatalogEsc) {
  return {
    model: esc.model,
    type: esc.specifications.esc_type,
    current:
      `${esc.specifications.continuous_current_amps} A continu / ` +
      `${esc.specifications.burst_current_amps} A burst`,
    batteryRange: formatCellRange(
      esc.specifications.min_battery_cells,
      esc.specifications.max_battery_cells,
    ),
    mountPattern: `${esc.specifications.mount_pattern_mm} mm`,
  };
}
