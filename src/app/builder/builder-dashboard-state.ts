import { formatComponentPrice } from "../../features/builder/format-component-price";
import {
  getBuilderResult,
  type BuilderResultStatus,
} from "../../features/builder/builder-result";
import {
  BUILDER_COMPONENT_CATEGORIES,
  type BuilderComponentCategoryConfig,
} from "./builder-selection-categories";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  getMissingPrerequisiteMessage,
  getSelectedBuilderComponents,
  getSelectedComponentForRoute,
  type BuilderCatalogComponent,
} from "./builder-selection-adapters";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export type BuilderSelectionProgress = {
  selectedCount: number;
  totalCount: number;
  label: string;
};

export type BuilderDashboardSlotState = {
  category: BuilderComponentCategoryConfig;
  value: string;
  priceLabel: string;
  status: string;
  actionLabel: "Choisir" | "Modifier";
  href: string | null;
  isDisabled: boolean;
  message: string | null;
  selectedComponent: BuilderCatalogComponent | undefined;
};

export type BuilderDashboardResultCardState = {
  title: "Résultat";
  status: BuilderResultStatus;
  statusLabel: "Configuration incomplète" | "Compatible" | "Incompatible";
  missingComponentCount: number;
  href: "/builder/result";
};

const SELECTION_ID_KEYS = [
  "frameId",
  "propellerId",
  "motorId",
  "batteryId",
  "escId",
  "flightControllerId",
  "radioReceiverId",
  "videoTransmitterId",
  "gpsModuleId",
  "buzzerId",
  "fpvCameraId",
  "videoAntennaId",
] as const satisfies readonly (keyof BuilderSelectionIds)[];

export function getBuilderSelectionProgress(
  selection: BuilderSelectionIds,
): BuilderSelectionProgress {
  const selectedCount = SELECTION_ID_KEYS.filter(
    (key) => selection[key] !== "",
  ).length;
  const totalCount = SELECTION_ID_KEYS.length;

  return {
    selectedCount,
    totalCount,
    label: `${selectedCount} / ${totalCount} composants sélectionnés`,
  };
}

function formatComponentValue(
  component: BuilderCatalogComponent | undefined,
) {
  return component ? `${component.brand} — ${component.model}` : "Aucune sélection";
}

export function getBuilderDashboardSlotStates({
  selection,
  catalogs,
}: {
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): BuilderDashboardSlotState[] {
  const selected = getSelectedBuilderComponents(selection, catalogs);

  return BUILDER_COMPONENT_CATEGORIES.map((category) => {
    const selectedComponent = getSelectedComponentForRoute(
      category.slug,
      selected,
    );
    const missingPrerequisiteMessage = getMissingPrerequisiteMessage(
      category.slug,
      selected,
    );
    const isDisabled = Boolean(missingPrerequisiteMessage);

    return {
      category,
      value: formatComponentValue(selectedComponent),
      priceLabel: selectedComponent
        ? formatComponentPrice(selectedComponent.priceCents)
        : "Prix inconnu",
      status: selectedComponent ? "Sélectionné" : "À sélectionner",
      actionLabel: selectedComponent ? "Modifier" : "Choisir",
      href: isDisabled ? null : category.path,
      isDisabled,
      message: missingPrerequisiteMessage,
      selectedComponent,
    };
  });
}

export function getBuilderDashboardResultCardState({
  selection,
  catalogs,
}: {
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): BuilderDashboardResultCardState {
  const result = getBuilderResult(selection, catalogs);

  return {
    title: "Résultat",
    status: result.status,
    statusLabel:
      result.status === "incomplete"
        ? "Configuration incomplète"
        : result.status === "compatible"
          ? "Compatible"
          : "Incompatible",
    missingComponentCount: result.missingComponents.length,
    href: "/builder/result",
  };
}

export function resolveSelectedFrame(
  selection: BuilderSelectionIds,
  catalogs: BuilderCatalogs,
) {
  return getSelectedBuilderComponents(selection, catalogs).frame;
}

export function getFrameDashboardSlotState({
  selection,
  catalogs,
}: {
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): BuilderDashboardSlotState {
  return getBuilderDashboardSlotStates({ selection, catalogs })[0];
}
