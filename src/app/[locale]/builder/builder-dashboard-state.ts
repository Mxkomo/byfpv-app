import {
  formatBuilderWeightSummary,
  applyBuilderPublicMarketOfferPrices,
  getBuilderResult,
  isBuilderCategoryOptional,
  type BuilderResultStatus,
} from "../../../features/builder/builder-result";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";
import {
  type BuilderComponentCategoryConfig,
} from "./builder-selection-categories";
import {
  isBuilderElectronicsGroupComplete,
  type BuilderSelectionIds,
} from "./builder-battery-selection";
import {
  getMissingPrerequisiteTarget,
  getSelectedBuilderComponents,
  getSelectedComponentForRoute,
  resolveBuilderResultLineOffer,
  type BuilderCatalogComponent,
  type BuilderMissingPrerequisiteTarget,
} from "./builder-selection-adapters";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import {
  getAioCoveredSlugs,
  isSlugCoveredByAio,
  isSlugHiddenForFrameClass,
} from "../../../features/builder/builder-integrated-coverage";
import type { CompatTranslator } from "../../../features/compatibility/resolve-compatibility-message";
import {
  BUILDER_SELECTION_SLOT_SLUGS,
  BUILDER_SELECTION_SLOTS,
  type BuilderProductRouteSlug,
  type BuilderSelectionSlotConfig,
} from "../../../features/builder/builder-component-routes";

export type BuilderSelectionProgress = {
  selectedCount: number;
  totalCount: number;
  label: string;
};

export type BuilderDashboardSlotStatus = "selected" | "disabled" | "toSelect";

export type BuilderDashboardSlotMessage =
  | { kind: "missingPrerequisite"; target: BuilderMissingPrerequisiteTarget }
  | { kind: "stackProvidesElectronics" }
  | { kind: "standaloneElectronicsSelected" }
  | { kind: "stackSelectedRemoveToSeparate" }
  | { kind: "digitalVtxSystemProvidesVideo" }
  | { kind: "digitalVtxSystemProvidesCamera" }
  | { kind: "standaloneVideoComponentsSelected" }
  | { kind: "digitalVtxSystemSelectedRemoveToSeparate" }
  | { kind: "aioProvidesComponent" }
  | { kind: "videoTransmitterProvidesCamera" };

export type BuilderDashboardSlotState = {
  category: Pick<BuilderComponentCategoryConfig, "title" | "position"> & {
    slug: BuilderProductRouteSlug;
    path: string;
  };
  value: string | null;
  /** null when nothing is selected or the price is unknown; formatted for
   * the page locale by the view. */
  priceCents: number | null;
  status: BuilderDashboardSlotStatus;
  actionLabel: "choose" | "modify";
  href: string | null;
  isDisabled: boolean;
  message: BuilderDashboardSlotMessage | null;
  selectedComponent: BuilderCatalogComponent | undefined;
  /** GPS et buzzer sont optionnels sur un build FPV — false pour ces deux
   * catégories, true partout ailleurs (voir isBuilderCategoryOptional). */
  required: boolean;
};

export type BuilderDashboardResultCardState = {
  status: BuilderResultStatus;
  missingComponentCount: number;
  /** null when the total is unknown (the view shows SpecValue.unknownPrice);
   * formatted for the page locale by the view. */
  priceCents: number | null;
  weightLabel: string;
  href: "/builder/result";
};

// GPS et buzzer sont optionnels sur un build FPV : ils ne comptent pas
// dans le dénominateur de progression (voir RESULT_COMPONENT_ORDER,
// required: false, dans builder-result.ts).
const INDEPENDENT_SELECTION_ID_KEYS = [
  "frameId",
  "propellerId",
  "motorId",
  "batteryId",
  "radioReceiverId",
  "videoTransmitterId",
  "fpvCameraId",
  "videoAntennaId",
] as const satisfies readonly (keyof BuilderSelectionIds)[];

const SLUG_BY_SELECTION_KEY: Partial<Record<keyof BuilderSelectionIds, string>> = {
  radioReceiverId: "radio-receiver",
  videoTransmitterId: "video-transmitter",
  videoAntennaId: "video-antenna",
};

/** With the catalogs, a step covered by the selected whoop AIO (or the
 * camera by a camera + VTX combo) counts as done. */
export function getBuilderSelectionProgress(
  selection: BuilderSelectionIds,
  catalogs?: Pick<BuilderCatalogs, "fcEscStacks" | "videoTransmitters">,
): BuilderSelectionProgress {
  const aioCovered = getAioCoveredSlugs(
    catalogs?.fcEscStacks.find((stack) => stack.id === selection.fcEscStackId),
  );
  const cameraCovered =
    catalogs?.videoTransmitters.find((vtx) => vtx.id === selection.videoTransmitterId)
      ?.specifications.includes_camera === true;
  const isCovered = (key: keyof BuilderSelectionIds) => {
    const slug = SLUG_BY_SELECTION_KEY[key];
    return (
      (slug !== undefined && aioCovered.has(slug as never)) ||
      (key === "fpvCameraId" && cameraCovered)
    );
  };
  const selectedCount = INDEPENDENT_SELECTION_ID_KEYS.filter(
    (key) => selection[key] !== "" || isCovered(key),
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
  return component ? `${component.brand} — ${component.model}` : null;
}

function resolveDashboardPriceCents({
  offer,
  fallbackPriceCents,
}: {
  offer: BuilderPublicMarketOffer | null;
  fallbackPriceCents: number | null;
}) {
  return getBestKnownBuilderPublicMarketOfferPriceCents(offer) ?? fallbackPriceCents;
}

function resolveStackDashboardSlot({
  slot,
  selection,
  catalogs,
  marketOffers,
}: {
  slot: BuilderSelectionSlotConfig;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}): BuilderDashboardSlotState {
  const selectedStack = catalogs.fcEscStacks.find(
    (stack) => stack.id === selection.fcEscStackId,
  );
  const hasStandaloneElectronics =
    selection.escId !== "" || selection.flightControllerId !== "";
  const stackOffer = selectedStack
    ? (marketOffers[
        createBuilderPublicMarketOfferTargetKey("bundle", selectedStack.id)
      ] ?? null)
    : null;

  return {
    category: slot,
    value: selectedStack
      ? `${selectedStack.brand} — ${selectedStack.model}`
      : null,
    priceCents: selectedStack
      ? resolveDashboardPriceCents({
          offer: stackOffer,
          fallbackPriceCents: selectedStack.priceCents,
        })
      : null,
    status: selectedStack
      ? "selected"
      : hasStandaloneElectronics
        ? "disabled"
        : "toSelect",
    actionLabel: selectedStack ? "modify" : "choose",
    href: hasStandaloneElectronics ? null : slot.path,
    isDisabled: hasStandaloneElectronics,
    message: selectedStack
      ? { kind: "stackProvidesElectronics" }
      : hasStandaloneElectronics
        ? { kind: "standaloneElectronicsSelected" }
        : null,
    selectedComponent: undefined,
    required: !isBuilderCategoryOptional(slot.slug),
  };
}

function resolveDigitalVtxSystemDashboardSlot({
  slot,
  selection,
  catalogs,
  marketOffers,
}: {
  slot: BuilderSelectionSlotConfig;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}): BuilderDashboardSlotState {
  const selectedDigitalVtxSystem = catalogs.digitalVtxSystems.find(
    (candidate) => candidate.id === selection.digitalVtxSystemId,
  );
  // The radio receiver stays required with a digital system: only the
  // standalone transmitter and antenna are replaced by it.
  const hasStandaloneVideoComponents =
    selection.videoTransmitterId !== "" || selection.videoAntennaId !== "";
  const componentOffer = selectedDigitalVtxSystem
    ? (marketOffers[
        createBuilderPublicMarketOfferTargetKey(
          "component",
          selectedDigitalVtxSystem.id,
        )
      ] ?? null)
    : null;

  return {
    category: slot,
    value: selectedDigitalVtxSystem
      ? `${selectedDigitalVtxSystem.brand} — ${selectedDigitalVtxSystem.model}`
      : null,
    priceCents: selectedDigitalVtxSystem
      ? resolveDashboardPriceCents({
          offer: componentOffer,
          fallbackPriceCents: selectedDigitalVtxSystem.priceCents,
        })
      : null,
    status: selectedDigitalVtxSystem
      ? "selected"
      : hasStandaloneVideoComponents
        ? "disabled"
        : "toSelect",
    actionLabel: selectedDigitalVtxSystem ? "modify" : "choose",
    href: hasStandaloneVideoComponents ? null : slot.path,
    isDisabled: hasStandaloneVideoComponents,
    message: selectedDigitalVtxSystem
      ? { kind: "digitalVtxSystemProvidesVideo" }
      : hasStandaloneVideoComponents
        ? { kind: "standaloneVideoComponentsSelected" }
        : null,
    selectedComponent: undefined,
    required: !isBuilderCategoryOptional(slot.slug),
  };
}

function resolveUnitDashboardSlot({
  slot,
  selection,
  selected,
  catalogs,
  marketOffers,
}: {
  slot: BuilderSelectionSlotConfig;
  selection: BuilderSelectionIds;
  selected: ReturnType<typeof getSelectedBuilderComponents>;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}): BuilderDashboardSlotState {
  if (slot.slug === "fc-esc-stack") {
    throw new Error("La stack FC + ESC utilise son resolver dédié.");
  }

  if (slot.slug === "digital-vtx-system") {
    throw new Error("Le système vidéo numérique utilise son resolver dédié.");
  }

  const category: BuilderDashboardSlotState["category"] = slot;
  const selectedComponent = getSelectedComponentForRoute(slot.slug, selected);
  const componentOffer = selectedComponent
    ? (marketOffers[
        createBuilderPublicMarketOfferTargetKey(
          "component",
          selectedComponent.id,
        )
      ] ?? null)
    : null;
  const missingPrerequisiteTarget = getMissingPrerequisiteTarget(
    slot.slug,
    selected,
  );
  const isDisabled = Boolean(missingPrerequisiteTarget);
  const unitSlot: BuilderDashboardSlotState = {
    category,
    value: formatComponentValue(selectedComponent),
    priceCents: selectedComponent
      ? resolveDashboardPriceCents({
          offer: componentOffer,
          fallbackPriceCents: selectedComponent.priceCents,
        })
      : null,
    status: selectedComponent ? "selected" : "toSelect",
    actionLabel: selectedComponent ? "modify" : "choose",
    href: isDisabled ? null : slot.path,
    isDisabled,
    message: missingPrerequisiteTarget
      ? { kind: "missingPrerequisite", target: missingPrerequisiteTarget }
      : null,
    selectedComponent,
    required: !isBuilderCategoryOptional(slot.slug),
  };

  if (
    selection.fcEscStackId !== "" &&
    (slot.slug === "esc" || slot.slug === "flight-controller")
  ) {
    return {
      ...unitSlot,
      status: "disabled",
      href: null,
      isDisabled: true,
      message: { kind: "stackSelectedRemoveToSeparate" },
    };
  }

  const selectedDigitalVtxSystem =
    selection.digitalVtxSystemId !== ""
      ? catalogs.digitalVtxSystems.find(
          (candidate) => candidate.id === selection.digitalVtxSystemId,
        )
      : undefined;
  if (
    selectedDigitalVtxSystem?.specifications.includes_camera === true &&
    slot.slug === "fpv-camera"
  ) {
    return {
      ...unitSlot,
      status: "disabled",
      href: null,
      isDisabled: true,
      message: { kind: "digitalVtxSystemProvidesCamera" },
      required: false,
    };
  }

  const selectedStack = catalogs.fcEscStacks.find(
    (stack) => stack.id === selection.fcEscStackId,
  );
  if (isSlugCoveredByAio(slot.slug, selectedStack)) {
    return {
      ...unitSlot,
      status: "disabled",
      href: null,
      isDisabled: true,
      message: { kind: "aioProvidesComponent" },
      required: false,
    };
  }

  if (
    slot.slug === "fpv-camera" &&
    !selectedDigitalVtxSystem &&
    selected.videoTransmitter?.specifications.includes_camera === true
  ) {
    return {
      ...unitSlot,
      status: "disabled",
      href: null,
      isDisabled: true,
      message: { kind: "videoTransmitterProvidesCamera" },
      required: false,
    };
  }

  if (
    selection.digitalVtxSystemId !== "" &&
    (slot.slug === "video-transmitter" || slot.slug === "video-antenna")
  ) {
    return {
      ...unitSlot,
      status: "disabled",
      href: null,
      isDisabled: true,
      message: { kind: "digitalVtxSystemSelectedRemoveToSeparate" },
    };
  }

  return unitSlot;
}

export function getBuilderDashboardSlotStates({
  selection,
  catalogs,
  marketOffers = {},
}: {
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}): BuilderDashboardSlotState[] {
  const selected = getSelectedBuilderComponents(selection, catalogs);
  // Optional chaining on specifications too: some callers pass partial frames.
  const frameClass = selected.frame?.specifications?.frame_class;
  const selectedStack = catalogs.fcEscStacks.find(
    (stack) => stack.id === selection.fcEscStackId,
  );
  return BUILDER_SELECTION_SLOT_SLUGS
    // A tinywhoop frame hides the steps it never uses (GPS, buzzer); an AIO
    // with an integrated VTX hides the digital video system (it already
    // carries the video link). An AIO without a VTX keeps it: that's how a
    // receiver-only HD AIO gets its video.
    .filter(
      (slug) =>
        !isSlugHiddenForFrameClass(slug, frameClass) &&
        !(slug === "digital-vtx-system" && isSlugCoveredByAio("video-transmitter", selectedStack)),
    )
    .map((slug) => {
    const slot = BUILDER_SELECTION_SLOTS.find((candidate) => candidate.slug === slug);
    if (!slot) {
      throw new Error(`Slot Builder introuvable: ${slug}`);
    }

    if (slot.slug === "fc-esc-stack") {
      return resolveStackDashboardSlot({ slot, selection, catalogs, marketOffers });
    }

    if (slot.slug === "digital-vtx-system") {
      return resolveDigitalVtxSystemDashboardSlot({
        slot,
        selection,
        catalogs,
        marketOffers,
      });
    }

    return resolveUnitDashboardSlot({
      slot,
      selection,
      selected,
      catalogs,
      marketOffers,
    });
  })
    // Hidden steps leave no gap: positions run 1, 2, 3… over what's shown.
    .map((state, index) => ({
      ...state,
      category: { ...state.category, position: index + 1 },
    }));
}

export function getBuilderDashboardResultCardState({
  selection,
  catalogs,
  marketOffers = {},
  t,
}: {
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
  t: CompatTranslator;
}): BuilderDashboardResultCardState {
  const baseResult = getBuilderResult(selection, catalogs, t);
  const result = applyBuilderPublicMarketOfferPrices({
    result: baseResult,
    offers: baseResult.lines.map((line) =>
      resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
    ),
  });

  return {
    status: result.status,
    missingComponentCount: result.missingComponents.length,
    priceCents: result.price.totalCents,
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
