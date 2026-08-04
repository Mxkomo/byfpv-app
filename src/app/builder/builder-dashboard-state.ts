import { formatComponentPrice } from "../../features/builder/format-component-price";
import {
  formatBuilderWeightSummary,
  getBuilderResult,
  type BuilderResultStatus,
} from "../../features/builder/builder-result";
import {
  type BuilderComponentCategoryConfig,
} from "./builder-selection-categories";
import {
  isBuilderElectronicsGroupComplete,
  type BuilderSelectionIds,
} from "./builder-battery-selection";
import {
  getMissingPrerequisiteMessage,
  getSelectedBuilderComponents,
  getSelectedComponentForRoute,
  type BuilderCatalogComponent,
} from "./builder-selection-adapters";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import {
  BUILDER_SELECTION_SLOT_SLUGS,
  BUILDER_SELECTION_SLOTS,
  type BuilderProductRouteSlug,
  type BuilderSelectionSlotConfig,
} from "../../features/builder/builder-component-routes";

export type BuilderSelectionProgress = {
  selectedCount: number;
  totalCount: number;
  label: string;
};

export type BuilderDashboardSlotState = {
  category: Pick<BuilderComponentCategoryConfig, "title" | "position"> & {
    slug: BuilderProductRouteSlug;
    path: string;
  };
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
  statusLabel:
    | "Configuration incomplète"
    | "Compatible"
    | "Compatibilité partielle — données manquantes"
    | "Incompatible";
  missingComponentCount: number;
  priceLabel: string;
  weightLabel: string;
  href: "/builder/result";
};

const INDEPENDENT_SELECTION_ID_KEYS = [
  "frameId",
  "propellerId",
  "motorId",
  "batteryId",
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
  const selectedCount = INDEPENDENT_SELECTION_ID_KEYS.filter(
    (key) => selection[key] !== "",
  ).length + (isBuilderElectronicsGroupComplete(selection) ? 1 : 0);
  const totalCount = INDEPENDENT_SELECTION_ID_KEYS.length + 1;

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

function resolveStackDashboardSlot({
  slot,
  selection,
  catalogs,
}: {
  slot: BuilderSelectionSlotConfig;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): BuilderDashboardSlotState {
  const selectedStack = catalogs.fcEscStacks.find(
    (stack) => stack.id === selection.fcEscStackId,
  );
  const hasStandaloneElectronics =
    selection.escId !== "" || selection.flightControllerId !== "";

  return {
    category: slot,
    value: selectedStack
      ? `${selectedStack.brand} — ${selectedStack.model}`
      : "Aucune sélection",
    priceLabel: selectedStack
      ? formatComponentPrice(selectedStack.priceCents)
      : "Prix inconnu",
    status: selectedStack
      ? "Sélectionné"
      : hasStandaloneElectronics
        ? "Désactivé"
        : "À sélectionner",
    actionLabel: selectedStack ? "Modifier" : "Choisir",
    href: hasStandaloneElectronics ? null : slot.path,
    isDisabled: hasStandaloneElectronics,
    message: selectedStack
      ? "La stack fournit l'ESC et le contrôleur de vol."
      : hasStandaloneElectronics
        ? "Un ESC ou un contrôleur de vol séparé est déjà sélectionné."
        : null,
    selectedComponent: undefined,
  };
}

function resolveUnitDashboardSlot({
  slot,
  selection,
  selected,
}: {
  slot: BuilderSelectionSlotConfig;
  selection: BuilderSelectionIds;
  selected: ReturnType<typeof getSelectedBuilderComponents>;
}): BuilderDashboardSlotState {
  if (slot.slug === "fc-esc-stack") {
    throw new Error("La stack FC + ESC utilise son resolver dédié.");
  }

  const category: BuilderDashboardSlotState["category"] = slot;
  const selectedComponent = getSelectedComponentForRoute(slot.slug, selected);
  const missingPrerequisiteMessage = getMissingPrerequisiteMessage(
    slot.slug,
    selected,
  );
  const isDisabled = Boolean(missingPrerequisiteMessage);
  const unitSlot: BuilderDashboardSlotState = {
    category,
    value: formatComponentValue(selectedComponent),
    priceLabel: selectedComponent
      ? formatComponentPrice(selectedComponent.priceCents)
      : "Prix inconnu",
    status: selectedComponent ? "Sélectionné" : "À sélectionner",
    actionLabel: selectedComponent ? "Modifier" : "Choisir",
    href: isDisabled ? null : slot.path,
    isDisabled,
    message: missingPrerequisiteMessage,
    selectedComponent,
  };

  return selection.fcEscStackId !== "" &&
    (slot.slug === "esc" || slot.slug === "flight-controller")
    ? {
        ...unitSlot,
        status: "Désactivé",
        href: null,
        isDisabled: true,
        message:
          "Une stack FC + ESC est sélectionnée. Retirez-la pour choisir ces composants séparément.",
      }
    : unitSlot;
}

export function getBuilderDashboardSlotStates({
  selection,
  catalogs,
}: {
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): BuilderDashboardSlotState[] {
  const selected = getSelectedBuilderComponents(selection, catalogs);
  return BUILDER_SELECTION_SLOT_SLUGS.map((slug) => {
    const slot = BUILDER_SELECTION_SLOTS.find((candidate) => candidate.slug === slug);
    if (!slot) {
      throw new Error(`Slot Builder introuvable: ${slug}`);
    }

    return slot.slug === "fc-esc-stack"
      ? resolveStackDashboardSlot({ slot, selection, catalogs })
      : resolveUnitDashboardSlot({ slot, selection, selected });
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
          : result.status === "missing-data"
            ? "Compatibilité partielle — données manquantes"
            : "Incompatible",
    missingComponentCount: result.missingComponents.length,
    priceLabel: formatComponentPrice(result.price.totalCents),
    weightLabel: formatBuilderWeightSummary(result.weight),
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
