import {
  isBuilderElectronicsGroupComplete,
  type BuilderSelectionIds,
} from "../../app/[locale]/builder/builder-battery-selection";
import type { CatalogBattery } from "../catalog/battery-catalog";
import type { CatalogBuzzer } from "../catalog/buzzer-catalog";
import type { CatalogDigitalVtxSystem } from "../catalog/digital-vtx-system-catalog";
import type { CatalogEsc } from "../catalog/esc-catalog";
import type { CatalogFlightController } from "../catalog/flight-controller-catalog";
import type { CatalogFrame } from "../catalog/frame-catalog";
import type { CatalogFpvCamera } from "../catalog/fpv-camera-catalog";
import type { CatalogGpsModule } from "../catalog/gps-module-catalog";
import type { CatalogMotor } from "../catalog/motor-catalog";
import type { CatalogPropeller } from "../catalog/propeller-catalog";
import type { CatalogRadioReceiver } from "../catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "../catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "../catalog/video-transmitter-catalog";
import type { CatalogFcEscStack } from "../catalog/get-fc-esc-stacks";
import { checkBatteryEscCompatibility } from "../compatibility/battery-esc-compatibility";
import { checkBatteryFcEscStackCompatibility } from "../compatibility/battery-fc-esc-stack-compatibility";
import { checkBatteryConnectorCompatibility } from "../compatibility/battery-connector-compatibility";
import { checkFrameBoardMountCompatibility } from "../compatibility/frame-board-mount-compatibility";
import { checkFrameDuctPropellerCompatibility } from "../compatibility/frame-duct-propeller-compatibility";
import { checkMotorShaftPropellerCompatibility } from "../compatibility/motor-shaft-propeller-compatibility";
import { createIntegratedVideoTransmitter, isSlugCoveredByAio } from "./builder-integrated-coverage";
import { checkBatteryFlightControllerCompatibility } from "../compatibility/battery-flight-controller-compatibility";
import { checkBatteryVideoTransmitterCompatibility } from "../compatibility/battery-video-transmitter-compatibility";
import { checkEscFlightControllerCompatibility } from "../compatibility/esc-flight-controller-compatibility";
import { checkFlightControllerRadioReceiverCompatibility } from "../compatibility/flight-controller-radio-receiver-compatibility";
import { checkFlightControllerRadioReceiverVideoTransmitterCompatibility } from "../compatibility/flight-controller-radio-receiver-video-transmitter-compatibility";
import { checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility } from "../compatibility/flight-controller-radio-receiver-video-transmitter-gps-module-compatibility";
import { checkFrameDigitalVtxSystemCompatibility } from "../compatibility/frame-digital-vtx-system-compatibility";
import { checkFrameFpvCameraCompatibility } from "../compatibility/frame-fpv-camera-compatibility";
import { checkFrameMotorCompatibility } from "../compatibility/frame-motor-compatibility";
import { checkFramePropellerCompatibility } from "../compatibility/frame-propeller-compatibility";
import { checkMotorBatteryCompatibility } from "../compatibility/motor-battery-compatibility";
import { checkMotorPropellerCompatibility } from "../compatibility/motor-propeller-compatibility";
import { checkVideoTransmitterFpvCameraCompatibility } from "../compatibility/video-transmitter-fpv-camera-compatibility";
import { checkVideoTransmitterVideoAntennaCompatibility } from "../compatibility/video-transmitter-video-antenna-compatibility";
import { withUnsourcedAsMissing } from "../catalog/specification-provenance";
import {
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "../../app/[locale]/builder/builder-compatibility-status";
import {
  resolveCompatibilityDisplayMessages,
  type CompatTranslator,
} from "../compatibility/resolve-compatibility-message";
import {
  getBuilderPublicMarketOfferPurchase,
  getExactBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "./builder-public-market-offer";
import { BUILDER_RESULT_QUANTITIES } from "./builder-quantities";

export type BuilderResultCatalogs = {
  frames: CatalogFrame[];
  propellers: CatalogPropeller[];
  motors: CatalogMotor[];
  batteries: CatalogBattery[];
  escs: CatalogEsc[];
  flightControllers: CatalogFlightController[];
  radioReceivers: CatalogRadioReceiver[];
  videoTransmitters: CatalogVideoTransmitter[];
  gpsModules: CatalogGpsModule[];
  buzzers: CatalogBuzzer[];
  fpvCameras: CatalogFpvCamera[];
  videoAntennas: CatalogVideoAntenna[];
  fcEscStacks: CatalogFcEscStack[];
  digitalVtxSystems: CatalogDigitalVtxSystem[];
};

export type BuilderResultStatus =
  | "incomplete"
  | "compatible"
  | "missing-data"
  | "incompatible";

export type BuilderResultComponentSlug =
  | "frame"
  | "propeller"
  | "motor"
  | "battery"
  | "fc-esc-stack"
  | "esc"
  | "flight-controller"
  | "radio-receiver"
  | "video-transmitter"
  | "gps-module"
  | "buzzer"
  | "fpv-camera"
  | "video-antenna"
  | "digital-vtx-system";

/** "unverified-pack": the best offer sells a lot whose content is unknown
 * (propellers, motors) — its price is shown, but no cost for the build can be
 * derived from it, so the line stays out of the total like "unavailable". */
export type BuilderResultLinePriceSource =
  | "exact"
  | "listing"
  | "unverified-pack"
  | "unavailable";

/** A line priced from a lot: how many lots of how many parts the build buys
 * (packCount/packUnitCount), or the lot's price alone when its content is
 * unknown. Absent for single parts and catalog prices. */
export type BuilderResultLinePurchase =
  | Readonly<{ kind: "packs"; packUnitCount: number; packCount: number }>
  | Readonly<{ kind: "unverified-pack"; lotPriceCents: number }>;

/** Lines left out of the total: no price at all, or a lot of unknown content. */
export function isBuilderResultLineExcludedFromTotal(
  line: Pick<BuilderResultComponentLine, "priceSource">,
) {
  return (
    line.priceSource === "unavailable" || line.priceSource === "unverified-pack"
  );
}

export type BuilderResultComponentLine = {
  slug: BuilderResultComponentSlug;
  componentSlug: string;
  category: string;
  brand: string;
  model: string;
  quantity: number;
  unitPriceCents: number | null;
  subtotalPriceCents: number | null;
  priceSource: BuilderResultLinePriceSource;
  purchase?: BuilderResultLinePurchase;
  unitWeightGrams: number | null;
  subtotalWeightGrams: number | null;
};

export type BuilderResultCompatibilityCheck = {
  id: string;
  label: string;
  compatible: boolean;
  compatibilityStatus: CompatibilityStatus;
  reasons: string[];
};

export type BuilderResultResolvedComponents = {
  frame: CatalogFrame | undefined;
  propeller: CatalogPropeller | undefined;
  motor: CatalogMotor | undefined;
  battery: CatalogBattery | undefined;
  esc: CatalogEsc | undefined;
  flightController: CatalogFlightController | undefined;
  radioReceiver: CatalogRadioReceiver | undefined;
  videoTransmitter: CatalogVideoTransmitter | undefined;
  gpsModule: CatalogGpsModule | undefined;
  buzzer: CatalogBuzzer | undefined;
  fpvCamera: CatalogFpvCamera | undefined;
  videoAntenna: CatalogVideoAntenna | undefined;
  fcEscStack: CatalogFcEscStack | null;
  digitalVtxSystem: CatalogDigitalVtxSystem | undefined;
};

type CompleteBuilderResultResolvedComponents = {
  frame: CatalogFrame;
  propeller: CatalogPropeller;
  motor: CatalogMotor;
  battery: CatalogBattery;
  esc: CatalogEsc;
  flightController: CatalogFlightController;
  // videoTransmitter/videoAntenna (and fpvCamera when the system integrates
  // it) are typed non-optional but may be `undefined` at runtime when a
  // digitalVtxSystem is selected instead (see isReplacedByDigitalVtxSystem;
  // radioReceiver is always required) — same accepted pattern as
  // esc/flightController when a fcEscStack is used. Any check that reads
  // them must guard on `components.digitalVtxSystem` first, exactly like
  // getEffectiveFlightControllerAndEscSpecifications does for esc/FC.
  radioReceiver: CatalogRadioReceiver;
  videoTransmitter: CatalogVideoTransmitter;
  // Optionnels : un build peut être complet sans GPS ni buzzer, voir
  // `required: false` sur ces entrées dans RESULT_COMPONENT_ORDER.
  gpsModule: CatalogGpsModule | undefined;
  buzzer: CatalogBuzzer | undefined;
  fpvCamera: CatalogFpvCamera;
  videoAntenna: CatalogVideoAntenna;
  fcEscStack: CatalogFcEscStack | null;
  digitalVtxSystem: CatalogDigitalVtxSystem | undefined;
};

export type BuilderResultPriceSummary = {
  /** Somme des lignes au prix connu (exact + annonce) × quantité, hors
   * composants sans offre. Non null dès qu'au moins une ligne a un prix —
   * contrairement au poids, une offre manquante n'annule pas tout le
   * total, elle est juste exclue et listée dans unavailableCategories. */
  totalCents: number | null;
  exactSubtotalCents: number;
  listingSubtotalCents: number;
  /** = exactSubtotalCents + listingSubtotalCents, conservé pour compat. */
  knownSubtotalCents: number;
  /** true seulement si toutes les lignes tarifées le sont au prix exact
   * (aucune source "listing") — jamais vrai tant qu'aucune offre
   * variant-level n'existe (voir Priorité 4, bloquée structurellement). */
  isExact: boolean;
  unavailableCategories: string[];
};

export type BuilderResultWeightSummary = {
  totalGrams: number | null;
  knownSubtotalGrams: number;
  unknownWeightCategories: string[];
};

export type BuilderResult = {
  status: BuilderResultStatus;
  /** Libellés français ("une frame"…), conservés pour compatibilité ; les
   * pages traduites utilisent missingComponentSlugs. */
  missingComponents: string[];
  missingComponentSlugs: BuilderResultComponentSlug[];
  resolvedComponents: BuilderResultResolvedComponents;
  lines: BuilderResultComponentLine[];
  compatibilityChecks: BuilderResultCompatibilityCheck[];
  price: BuilderResultPriceSummary;
  weight: BuilderResultWeightSummary;
};

export { BUILDER_RESULT_QUANTITIES };

const RESULT_COMPONENT_ORDER = [
  {
    slug: "frame",
    title: "Frame",
    missingLabel: "une frame",
    selectionKey: "frameId",
    catalogKey: "frames",
    componentKey: "frame",
    required: true,
  },
  {
    slug: "propeller",
    title: "Hélice",
    missingLabel: "une hélice",
    selectionKey: "propellerId",
    catalogKey: "propellers",
    componentKey: "propeller",
    required: true,
  },
  {
    slug: "motor",
    title: "Moteur",
    missingLabel: "un moteur",
    selectionKey: "motorId",
    catalogKey: "motors",
    componentKey: "motor",
    required: true,
  },
  {
    slug: "battery",
    title: "Batterie",
    missingLabel: "une batterie compatible",
    selectionKey: "batteryId",
    catalogKey: "batteries",
    componentKey: "battery",
    required: true,
  },
  {
    slug: "esc",
    title: "ESC",
    missingLabel: "un ESC compatible",
    selectionKey: "escId",
    catalogKey: "escs",
    componentKey: "esc",
    required: true,
  },
  {
    slug: "flight-controller",
    title: "Contrôleur de vol",
    missingLabel: "un contrôleur de vol compatible",
    selectionKey: "flightControllerId",
    catalogKey: "flightControllers",
    componentKey: "flightController",
    required: true,
  },
  {
    slug: "radio-receiver",
    title: "Récepteur radio",
    missingLabel: "un récepteur radio compatible",
    selectionKey: "radioReceiverId",
    catalogKey: "radioReceivers",
    componentKey: "radioReceiver",
    required: true,
  },
  {
    slug: "video-transmitter",
    title: "Émetteur vidéo",
    missingLabel: "un émetteur vidéo compatible",
    selectionKey: "videoTransmitterId",
    catalogKey: "videoTransmitters",
    componentKey: "videoTransmitter",
    required: true,
  },
  {
    slug: "gps-module",
    title: "Module GPS",
    missingLabel: "un module GPS compatible",
    selectionKey: "gpsModuleId",
    catalogKey: "gpsModules",
    componentKey: "gpsModule",
    required: false,
  },
  {
    slug: "buzzer",
    title: "Buzzer",
    missingLabel: "un buzzer compatible",
    selectionKey: "buzzerId",
    catalogKey: "buzzers",
    componentKey: "buzzer",
    required: false,
  },
  {
    slug: "fpv-camera",
    title: "Caméra FPV",
    missingLabel: "une caméra FPV compatible",
    selectionKey: "fpvCameraId",
    catalogKey: "fpvCameras",
    componentKey: "fpvCamera",
    required: true,
  },
  {
    slug: "video-antenna",
    title: "Antenne vidéo",
    missingLabel: "une antenne vidéo compatible",
    selectionKey: "videoAntennaId",
    catalogKey: "videoAntennas",
    componentKey: "videoAntenna",
    required: true,
  },
  {
    slug: "digital-vtx-system",
    title: "Système vidéo numérique",
    missingLabel: "un système vidéo numérique",
    selectionKey: "digitalVtxSystemId",
    catalogKey: "digitalVtxSystems",
    componentKey: "digitalVtxSystem",
    // Optionnel comme GPS/buzzer : un build classique n'a jamais besoin de
    // le sélectionner. Quand il l'est, il remplace émetteur vidéo +
    // antenne + récepteur radio plutôt que de s'y ajouter — voir
    // isBuilderVideoGroupComplete et les exclusions dédiées dans
    // getMissingComponents/getResultLines/hasAllComponents/
    // getCompatibilityChecks ci-dessous.
    required: false,
  },
] as const;

type ResultComponentConfig = (typeof RESULT_COMPONENT_ORDER)[number];

const OPTIONAL_RESULT_COMPONENT_SLUGS = new Set<string>(
  RESULT_COMPONENT_ORDER.filter((config) => config.required === false).map(
    (config) => config.slug,
  ),
);

/** Un drone FPV peut voler sans GPS ni buzzer — ces catégories ne bloquent
 * jamais la complétude d'un build (voir `required: false` ci-dessus). Sert
 * à adapter l'affichage ("Optionnel" plutôt que "Requis") côté dashboard. */
export function isBuilderCategoryOptional(slug: string): boolean {
  return OPTIONAL_RESULT_COMPONENT_SLUGS.has(slug);
}

type CatalogComponent =
  | CatalogFrame
  | CatalogPropeller
  | CatalogMotor
  | CatalogBattery
  | CatalogEsc
  | CatalogFlightController
  | CatalogRadioReceiver
  | CatalogVideoTransmitter
  | CatalogGpsModule
  | CatalogBuzzer
  | CatalogFpvCamera
  | CatalogVideoAntenna
  | CatalogDigitalVtxSystem;

function findById<T extends { id: string }>(items: T[], id: string) {
  return id === "" ? undefined : items.find((item) => item.id === id);
}

function getResolvedComponents(
  selection: BuilderSelectionIds,
  catalogs: BuilderResultCatalogs,
): BuilderResultResolvedComponents {
  return {
    frame: findById(catalogs.frames, selection.frameId),
    propeller: findById(catalogs.propellers, selection.propellerId),
    motor: findById(catalogs.motors, selection.motorId),
    battery: findById(catalogs.batteries, selection.batteryId),
    fcEscStack:
      findById(catalogs.fcEscStacks, selection.fcEscStackId) || null,
    esc: findById(catalogs.escs, selection.escId),
    flightController: findById(
      catalogs.flightControllers,
      selection.flightControllerId,
    ),
    radioReceiver: findById(catalogs.radioReceivers, selection.radioReceiverId),
    videoTransmitter: findById(
      catalogs.videoTransmitters,
      selection.videoTransmitterId,
    ),
    gpsModule: findById(catalogs.gpsModules, selection.gpsModuleId),
    buzzer: findById(catalogs.buzzers, selection.buzzerId),
    fpvCamera: findById(catalogs.fpvCameras, selection.fpvCameraId),
    videoAntenna: findById(catalogs.videoAntennas, selection.videoAntennaId),
    digitalVtxSystem: findById(
      catalogs.digitalVtxSystems,
      selection.digitalVtxSystemId,
    ),
  };
}

function getComponentFromResolved(
  config: ResultComponentConfig,
  resolvedComponents: BuilderResultResolvedComponents,
) {
  return resolvedComponents[config.componentKey];
}

/** Un digitalVtxSystem remplace l'émetteur vidéo et l'antenne autonomes (il
 * les intègre), et la caméra FPV quand il l'intègre aussi
 * (includes_camera = true, ex. DJI O4 Air Unit Pro : « module caméra
 * inclus »). Jamais le récepteur radio : un système vidéo ne pilote pas le
 * drone, le récepteur reste requis dans les deux cas. */
function isFpvCameraIntegrated(
  resolvedComponents: Pick<BuilderResultResolvedComponents, "digitalVtxSystem">,
) {
  return resolvedComponents.digitalVtxSystem?.specifications.includes_camera === true;
}

function isReplacedByDigitalVtxSystem(
  slug: string,
  resolvedComponents: Pick<BuilderResultResolvedComponents, "digitalVtxSystem">,
) {
  if (!resolvedComponents.digitalVtxSystem) return false;
  return (
    slug === "video-transmitter" ||
    slug === "video-antenna" ||
    (slug === "fpv-camera" && isFpvCameraIntegrated(resolvedComponents))
  );
}

/** Un emplacement qu'un autre composant sélectionné prend en charge :
 * le système vidéo numérique (ci-dessus), une carte AIO de whoop qui
 * intègre récepteur / VTX / antenne soudée (builder-integrated-coverage.ts),
 * ou un combo caméra + VTX analogique pour la caméra. */
function isReplacedSlot(
  slug: string,
  resolvedComponents: Pick<
    BuilderResultResolvedComponents,
    "digitalVtxSystem" | "fcEscStack" | "videoTransmitter"
  >,
) {
  if (isReplacedByDigitalVtxSystem(slug, resolvedComponents)) return true;
  if (isSlugCoveredByAio(slug, resolvedComponents.fcEscStack)) return true;
  return (
    slug === "fpv-camera" &&
    !resolvedComponents.digitalVtxSystem &&
    resolvedComponents.videoTransmitter?.specifications.includes_camera === true
  );
}

/** Le groupe vidéo est complet quand récepteur, émetteur et antenne sont
 * chacun sélectionnés OU pris en charge par un autre composant
 * (digitalVtxSystem pour émetteur + antenne, carte AIO pour ce qu'elle
 * intègre) — jamais les deux à la fois requis. Le récepteur n'est remplacé
 * que par une AIO, jamais par un système vidéo. */
function isBuilderVideoGroupComplete(
  resolvedComponents: BuilderResultResolvedComponents,
) {
  const covered = (slug: string, component: unknown) =>
    Boolean(component) || isReplacedSlot(slug, resolvedComponents);
  return (
    covered("radio-receiver", resolvedComponents.radioReceiver) &&
    covered("video-transmitter", resolvedComponents.videoTransmitter) &&
    covered("video-antenna", resolvedComponents.videoAntenna)
  );
}

const VIDEO_GROUP_SLUGS = new Set<string>([
  "video-transmitter",
  "video-antenna",
  "radio-receiver",
]);

function getMissingComponentConfigs(
  resolvedComponents: BuilderResultResolvedComponents,
) {
  const missingComponents: ResultComponentConfig[] = [];

  for (const config of RESULT_COMPONENT_ORDER) {
    if (config.required === false) continue;
    if (
      resolvedComponents.fcEscStack &&
      (config.slug === "esc" || config.slug === "flight-controller")
    ) continue;
    if (isReplacedSlot(config.slug, resolvedComponents)) continue;
    if (!getComponentFromResolved(config, resolvedComponents)) {
      missingComponents.push(config);
    }
  }

  return missingComponents;
}

function getUnitWeightGrams(
  slug: BuilderResultComponentSlug,
  component: CatalogComponent,
) {
  switch (slug) {
    case "frame":
      return (component as CatalogFrame).specifications.frame_weight_grams;
    case "propeller":
      return (component as CatalogPropeller).specifications
        .propeller_weight_grams;
    case "motor":
      return (component as CatalogMotor).specifications.motor_weight_grams;
    case "battery":
      return (component as CatalogBattery).specifications.battery_weight_grams;
    case "esc":
      return (component as CatalogEsc).specifications.esc_weight_grams;
    case "flight-controller":
      return (component as CatalogFlightController).specifications
        .fc_weight_grams;
    case "radio-receiver":
      return (component as CatalogRadioReceiver).specifications
        .receiver_weight_grams;
    case "video-transmitter":
      return (component as CatalogVideoTransmitter).specifications
        .vtx_weight_grams;
    case "gps-module":
      return (component as CatalogGpsModule).specifications.gps_weight_grams;
    case "buzzer":
      return (component as CatalogBuzzer).specifications.buzzer_weight_grams;
    case "fpv-camera":
      return (component as CatalogFpvCamera).specifications.camera_weight_grams;
    case "video-antenna":
      return (component as CatalogVideoAntenna).specifications
        .antenna_weight_grams;
    case "digital-vtx-system":
      return (component as CatalogDigitalVtxSystem).specifications
        .weight_grams;
    case "fc-esc-stack":
      return 0;
  }
}

function catalogPriceSource(
  priceCents: number | null,
): BuilderResultLinePriceSource {
  return priceCents === null ? "unavailable" : "listing";
}

function getResultLines(
  resolvedComponents: BuilderResultResolvedComponents,
): BuilderResultComponentLine[] {
  const escMembership = resolvedComponents.esc?.bundleMembership;
  const flightControllerMembership =
    resolvedComponents.flightController?.bundleMembership;
  const bundleMembership =
    escMembership?.role === "esc" &&
    flightControllerMembership?.role === "flight-controller" &&
    escMembership.bundleId === flightControllerMembership.bundleId &&
    escMembership.counterpartId === resolvedComponents.flightController?.id &&
    flightControllerMembership.counterpartId === resolvedComponents.esc?.id
      ? escMembership
      : null;

  const nativeStackLines: BuilderResultComponentLine[] = resolvedComponents.fcEscStack
    ? [{
        slug: "fc-esc-stack",
        componentSlug: resolvedComponents.fcEscStack.slug,
        category: "Stack FC + ESC",
        brand: resolvedComponents.fcEscStack.brand,
        model: resolvedComponents.fcEscStack.model,
        quantity: 1,
        unitPriceCents: resolvedComponents.fcEscStack.priceCents,
        subtotalPriceCents: resolvedComponents.fcEscStack.priceCents,
        priceSource: catalogPriceSource(resolvedComponents.fcEscStack.priceCents),
        unitWeightGrams: resolvedComponents.fcEscStack.totalWeightGrams,
        subtotalWeightGrams: resolvedComponents.fcEscStack.totalWeightGrams,
      }]
    : [];

  return [...nativeStackLines, ...RESULT_COMPONENT_ORDER.flatMap(
    (config): BuilderResultComponentLine[] => {
    const component = getComponentFromResolved(config, resolvedComponents);

    if (!component || (resolvedComponents.fcEscStack && (config.slug === "esc" || config.slug === "flight-controller"))) {
      return [];
    }

    if (isReplacedSlot(config.slug, resolvedComponents)) {
      return [];
    }

    if (bundleMembership && config.slug === "flight-controller") {
      return [];
    }

    if (bundleMembership && config.slug === "esc") {
      return [
        {
          slug: "esc",
          componentSlug: bundleMembership.bundleSlug,
          category: "Stack FC + ESC",
          brand: bundleMembership.bundleBrand,
          model: bundleMembership.bundleModel,
          quantity: 1,
          unitPriceCents: bundleMembership.priceCents,
          subtotalPriceCents: bundleMembership.priceCents,
          priceSource: catalogPriceSource(bundleMembership.priceCents),
          unitWeightGrams: bundleMembership.totalWeightGrams,
          subtotalWeightGrams: bundleMembership.totalWeightGrams,
        },
      ];
    }

    const quantity = BUILDER_RESULT_QUANTITIES[config.slug];
    const unitWeightGrams = getUnitWeightGrams(config.slug, component);
    const unitPriceCents =
      "bundleMembership" in component && component.bundleMembership
        ? null
        : component.priceCents;

    return [
      {
        slug: config.slug,
        componentSlug: component.slug,
        category: config.title,
        brand: component.brand,
        model: component.model,
        quantity,
        unitPriceCents,
        subtotalPriceCents:
          unitPriceCents === null ? null : unitPriceCents * quantity,
        priceSource: catalogPriceSource(unitPriceCents),
        unitWeightGrams,
        subtotalWeightGrams:
          unitWeightGrams === null ? null : unitWeightGrams * quantity,
      },
    ];
    },
  )];
}

function getPriceSummary(
  lines: BuilderResultComponentLine[],
): BuilderResultPriceSummary {
  const unavailableCategories = lines
    .filter(isBuilderResultLineExcludedFromTotal)
    .map((line) => line.category);
  const exactSubtotalCents = lines
    .filter((line) => line.priceSource === "exact")
    .reduce((total, line) => total + (line.subtotalPriceCents ?? 0), 0);
  const listingSubtotalCents = lines
    .filter((line) => line.priceSource === "listing")
    .reduce((total, line) => total + (line.subtotalPriceCents ?? 0), 0);
  const knownSubtotalCents = exactSubtotalCents + listingSubtotalCents;
  const pricedLineCount = lines.length - unavailableCategories.length;

  return {
    totalCents: pricedLineCount > 0 ? knownSubtotalCents : null,
    exactSubtotalCents,
    listingSubtotalCents,
    knownSubtotalCents,
    isExact: pricedLineCount > 0 && listingSubtotalCents === 0,
    unavailableCategories,
  };
}

/**
 * Merges live market offers into the result's price lines. A variant-scope
 * (or any non-listing) offer is treated as exact — it prices one specific
 * SKU. A listing-scope offer only prices "the listing" (which may bundle
 * several variants at different prices), so it's applied too but tagged
 * "listing" rather than "exact": informative, never presented as a
 * guaranteed per-unit price. Components with no live offer at all keep
 * whatever the catalog fallback (or lack thereof) already computed.
 */
export function applyBuilderPublicMarketOfferPrices({
  result,
  offers,
}: {
  result: BuilderResult;
  offers: readonly (BuilderPublicMarketOffer | null)[];
}): BuilderResult {
  const lines = result.lines.map((line, index): BuilderResultComponentLine => {
    const offer = offers[index];
    const exactOfferPrice = getExactBuilderPublicMarketOfferPriceCents(offer);
    const listingOfferPrice =
      offer?.scope === "listing" ? offer.priceCents : null;
    const offerPrice = exactOfferPrice ?? listingOfferPrice;

    if (offer && offerPrice !== null) {
      const priceSource = exactOfferPrice !== null ? "exact" : "listing";
      // The line's quantity is what the build needs; the offer says how
      // many parts its price buys (a propeller listing sells lots, never
      // one propeller: price × 4 counted the lot four times).
      const purchase = getBuilderPublicMarketOfferPurchase({
        priceCents: offerPrice,
        packUnitCount: offer.packUnitCount,
        requiredUnitCount: line.quantity,
      });

      if (purchase?.kind === "unverified-pack") {
        return {
          ...line,
          unitPriceCents: null,
          subtotalPriceCents: null,
          priceSource: "unverified-pack",
          purchase,
        };
      }

      if (purchase?.kind === "packs") {
        return {
          ...line,
          unitPriceCents: offerPrice,
          subtotalPriceCents: purchase.costCents,
          priceSource,
          purchase: {
            kind: "packs",
            packUnitCount: purchase.packUnitCount,
            packCount: purchase.packCount,
          },
        };
      }

      return {
        ...line,
        unitPriceCents: offerPrice,
        subtotalPriceCents: offerPrice * line.quantity,
        priceSource,
      };
    }

    return line;
  });

  return {
    ...result,
    lines,
    price: getPriceSummary(lines),
  };
}

function getWeightSummary(
  lines: BuilderResultComponentLine[],
): BuilderResultWeightSummary {
  const unknownWeightCategories = lines
    .filter((line) => line.unitWeightGrams === null)
    .map((line) => line.category);
  const knownSubtotalGrams = lines.reduce(
    (total, line) => total + (line.subtotalWeightGrams ?? 0),
    0,
  );

  return {
    totalGrams:
      unknownWeightCategories.length === 0 ? knownSubtotalGrams : null,
    knownSubtotalGrams,
    unknownWeightCategories,
  };
}

function buildCheck(
  id: string,
  label: string,
  result: { code: string; compatible: boolean; message: string; verdict?: string; incompatibilityMessages?: readonly unknown[] },
  t: CompatTranslator,
): BuilderResultCompatibilityCheck {
  const compatibilityStatus = classifyCompatibilityResult(result);

  return {
    id,
    label,
    compatible: result.compatible,
    compatibilityStatus,
    reasons: resolveCompatibilityDisplayMessages(t, result, compatibilityStatus),
  };
}

/** A rule that only speaks when both of its values are known (the tinywhoop
 * rules: board mount, shaft, duct, battery connector) returns null
 * otherwise — no check at all rather than a "missing data" verdict, so a
 * catalog item without the new fields keeps the verdict it had. */
function buildOptionalCheck(
  id: string,
  label: string,
  result: Parameters<typeof buildCheck>[2] | null,
  t: CompatTranslator,
): BuilderResultCompatibilityCheck[] {
  return result ? [buildCheck(id, label, result, t)] : [];
}

/**
 * Un stack FC+ESC fournit ses propres snapshots de specs FC/ESC
 * (`fcEscStack.flightControllerSpecifications`/`escSpecifications`), à la
 * place des entrées catalogue autonomes `components.flightController`/`esc`
 * — qui, dans ce cas, ne sont pas résolues (voir `hasAllComponents`, qui
 * exclut délibérément "esc" et "flight-controller" de la vérification de
 * complétude quand une stack est sélectionnée). Toute vérification portant
 * sur le FC ou l'ESC doit donc lire ces specs "effectives" plutôt que
 * `components.flightController`/`components.esc` directement, qui peuvent
 * être `undefined` à l'exécution malgré leur typage non-optionnel sur
 * `CompleteBuilderResultResolvedComponents`.
 */
function getEffectiveFlightControllerAndEscSpecifications(
  components: CompleteBuilderResultResolvedComponents,
) {
  if (components.fcEscStack) {
    return {
      flightController: components.fcEscStack.flightControllerSpecifications,
      esc: components.fcEscStack.escSpecifications,
    };
  }

  return {
    flightController: components.flightController.specifications,
    esc: components.esc.specifications,
  };
}

/**
 * Récepteur, émetteur vidéo, antenne et caméra. Chacun peut être un
 * composant autonome ou pris en charge par un autre (isReplacedSlot) :
 * - un digitalVtxSystem remplace émetteur + antenne (et la caméra s'il
 *   l'intègre). Système propriétaire fermé : sa seule vérification est le
 *   montage avec la frame, pas de règle fréquence/connecteur/UART ;
 * - une carte AIO intègre le récepteur et/ou l'émetteur (et l'antenne si
 *   elle est soudée). Leurs vérifications d'UART et d'alimentation ne
 *   s'appliquent pas (câblés sur la carte) ; la caméra et une antenne
 *   séparée restent vérifiées contre l'émetteur intégré ;
 * - un combo caméra + VTX remplace la caméra.
 * Le récepteur, toujours requis, est vérifié avec le contrôleur de vol
 * quand il est autonome.
 */
function getVideoGroupChecks(
  components: CompleteBuilderResultResolvedComponents,
  flightControllerSpecs: ReturnType<
    typeof getEffectiveFlightControllerAndEscSpecifications
  >["flightController"],
  t: CompatTranslator,
): BuilderResultCompatibilityCheck[] {
  const receiverIntegrated = isSlugCoveredByAio("radio-receiver", components.fcEscStack);
  const transmitterIntegrated = isSlugCoveredByAio("video-transmitter", components.fcEscStack);
  const receiverChecks = receiverIntegrated
    ? []
    : [
        buildCheck(
          "flight-controller-radio-receiver",
          "Contrôleur de vol - Récepteur radio",
          checkFlightControllerRadioReceiverCompatibility(
            flightControllerSpecs,
            components.radioReceiver.specifications,
          ),
          t,
        ),
      ];

  if (components.digitalVtxSystem) {
    return [
      buildCheck(
        "frame-digital-vtx-system",
        "Frame - Système vidéo numérique",
        checkFrameDigitalVtxSystemCompatibility(
          components.frame.specifications,
          components.digitalVtxSystem.specifications,
        ),
        t,
      ),
      ...receiverChecks,
    ];
  }

  // The AIO's integrated VTX, as a catalog VTX whose unknown fields are null.
  const transmitterSpecs = transmitterIntegrated
    ? createIntegratedVideoTransmitter(components.fcEscStack!)!.specifications
    : components.videoTransmitter.specifications;

  return [
    ...receiverChecks,
    ...(transmitterIntegrated
      ? []
      : [
          buildCheck(
            "battery-video-transmitter",
            "Batterie - Émetteur vidéo",
            checkBatteryVideoTransmitterCompatibility(
              components.battery.specifications,
              components.videoTransmitter.specifications,
            ),
            t,
          ),
        ]),
    // UART budget: only when the receiver and the VTX are both wired to the
    // FC's UARTs, never with an AIO that has either on board.
    ...(receiverIntegrated || transmitterIntegrated
      ? []
      : [
          buildCheck(
            "flight-controller-radio-receiver-video-transmitter",
            "Contrôleur de vol - Récepteur radio - Émetteur vidéo",
            checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
              flightControllerSpecs,
              components.radioReceiver.specifications,
              components.videoTransmitter.specifications,
            ),
            t,
          ),
          // GPS est optionnel : si absent du build, on ne construit
          // simplement pas ce check plutôt que de bloquer ou d'inventer un
          // résultat "non applicable".
          ...(components.gpsModule
            ? [
                buildCheck(
                  "flight-controller-radio-receiver-video-transmitter-gps-module",
                  "Contrôleur de vol - Récepteur radio - Émetteur vidéo - Module GPS",
                  checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
                    flightControllerSpecs,
                    components.radioReceiver.specifications,
                    components.videoTransmitter.specifications,
                    components.gpsModule.specifications,
                  ),
                  t,
                ),
              ]
            : []),
        ]),
    ...(isReplacedSlot("fpv-camera", components)
      ? []
      : [
          buildCheck(
            "video-transmitter-fpv-camera",
            "Émetteur vidéo - Caméra FPV",
            checkVideoTransmitterFpvCameraCompatibility(
              transmitterSpecs,
              components.fpvCamera.specifications,
            ),
            t,
          ),
        ]),
    ...(isReplacedSlot("video-antenna", components)
      ? []
      : [
          buildCheck(
            "video-transmitter-video-antenna",
            "Émetteur vidéo - Antenne vidéo",
            checkVideoTransmitterVideoAntennaCompatibility(
              transmitterSpecs,
              // An unsourced value is missing data for the engine.
              withUnsourcedAsMissing(
                components.videoAntenna.specifications,
                components.videoAntenna.specificationProvenance,
              ) as Parameters<typeof checkVideoTransmitterVideoAntennaCompatibility>[1],
            ),
            t,
          ),
        ]),
  ];
}

// Retourne TOUTES les vérifications de compatibilité applicables à la
// sélection actuelle. Que le FC et l'ESC proviennent d'une stack ou de
// composants autonomes ne change que la source de leurs specs (voir
// getEffectiveFlightControllerAndEscSpecifications) — les paires
// frame/moteur/hélice/batterie/récepteur/VTX/caméra/antenne sont
// indépendantes de ce choix et doivent toujours être vérifiées.
function getCompatibilityChecks(
  components: CompleteBuilderResultResolvedComponents,
  t: CompatTranslator,
): BuilderResultCompatibilityCheck[] {
  const { flightController: flightControllerSpecs, esc: escSpecs } =
    getEffectiveFlightControllerAndEscSpecifications(components);

  return [
    buildCheck(
      "frame-propeller",
      "Frame - Hélice",
      checkFramePropellerCompatibility(
        components.frame.specifications,
        components.propeller.specifications,
      ),
      t,
    ),
    buildCheck(
      "frame-motor",
      "Frame - Moteur",
      checkFrameMotorCompatibility(
        components.frame.specifications,
        components.motor.specifications,
      ),
      t,
    ),
    buildCheck(
      "motor-propeller",
      "Moteur - Hélice",
      checkMotorPropellerCompatibility(
        components.motor.specifications,
        components.propeller.specifications,
      ),
      t,
    ),
    ...buildOptionalCheck(
      "frame-duct-propeller",
      "Frame - Hélice (conduits)",
      checkFrameDuctPropellerCompatibility(
        components.frame.specifications,
        components.propeller.specifications,
      ),
      t,
    ),
    ...buildOptionalCheck(
      "motor-shaft-propeller",
      "Moteur - Hélice (arbre)",
      checkMotorShaftPropellerCompatibility(
        components.motor.specifications,
        components.propeller.specifications,
      ),
      t,
    ),
    ...(components.fcEscStack
      ? buildOptionalCheck(
          "frame-fc-esc-stack",
          "Frame - Stack FC + ESC",
          checkFrameBoardMountCompatibility(
            components.frame.specifications,
            components.fcEscStack.mountPatternMm,
          ),
          t,
        )
      : buildOptionalCheck(
          "frame-flight-controller",
          "Frame - Contrôleur de vol",
          checkFrameBoardMountCompatibility(
            components.frame.specifications,
            flightControllerSpecs.mount_pattern_mm,
          ),
          t,
        )),
    ...buildOptionalCheck(
      components.fcEscStack ? "battery-connector-fc-esc-stack" : "battery-connector",
      "Batterie - Prise",
      checkBatteryConnectorCompatibility(
        components.battery.specifications.connector_type,
        [
          { connector: escSpecs.power_connector_type, mounting: escSpecs.power_connector_mounting },
          {
            connector: flightControllerSpecs.battery_connector,
            mounting: flightControllerSpecs.battery_connector_mounting,
          },
        ],
      ),
      t,
    ),
    buildCheck(
      "motor-battery",
      "Moteur - Batterie",
      checkMotorBatteryCompatibility(
        components.motor.specifications,
        components.battery.specifications,
      ),
      t,
    ),
    // Pas de caméra séparée quand le système numérique l'intègre.
    ...(isReplacedSlot("fpv-camera", components)
      ? []
      : [
          buildCheck(
            "frame-fpv-camera",
            "Frame - Caméra FPV",
            checkFrameFpvCameraCompatibility(
              components.frame.specifications,
              components.fpvCamera.specifications,
            ),
            t,
          ),
        ]),
    // Batterie × FC × ESC : un seul verdict combiné (message dédié "stack")
    // quand le FC+ESC vient d'une stack, deux verdicts séparés sinon — dans
    // les deux cas, la même information (plage FC, plage ESC) est vérifiée
    // et affichée, jamais sautée.
    ...(components.fcEscStack
      ? [
          buildCheck(
            "battery-fc-esc-stack",
            "Batterie - Stack FC + ESC",
            checkBatteryFcEscStackCompatibility(
              components.battery.specifications,
              flightControllerSpecs,
              escSpecs,
            ),
            t,
          ),
        ]
      : [
          buildCheck(
            "battery-esc",
            "Batterie - ESC",
            checkBatteryEscCompatibility(
              components.battery.specifications,
              escSpecs,
            ),
            t,
          ),
          buildCheck(
            "battery-flight-controller",
            "Batterie - Contrôleur de vol",
            checkBatteryFlightControllerCompatibility(
              components.battery.specifications,
              flightControllerSpecs,
            ),
            t,
          ),
        ]),
    buildCheck(
      "esc-flight-controller",
      "ESC - Contrôleur de vol",
      checkEscFlightControllerCompatibility(escSpecs, flightControllerSpecs),
      t,
    ),
    ...getVideoGroupChecks(components, flightControllerSpecs, t),
    // Pas de vérification batterie↔buzzer : tous les buzzers réels du
    // catalogue sont alimentés par le rail 5V régulé du contrôleur de vol
    // (ou une batterie interne dédiée), jamais directement par le nombre
    // de cellules de la batterie principale — voir l'audit du 2026-09-18
    // (battery-buzzer-compatibility.ts, supprimé). Le buzzer n'apparaît
    // donc plus dans cette liste de vérifications, comme tout autre
    // composant sans règle de compatibilité applicable.
  ];
}

function hasAllComponents(
  selection: BuilderSelectionIds,
  components: BuilderResultResolvedComponents,
): components is CompleteBuilderResultResolvedComponents {
  if (!isBuilderElectronicsGroupComplete(selection)) {
    return false;
  }

  if (!isBuilderVideoGroupComplete(components)) {
    return false;
  }

  return RESULT_COMPONENT_ORDER
    .filter(
      (config) =>
        config.required !== false &&
        config.slug !== "esc" &&
        config.slug !== "flight-controller" &&
        !VIDEO_GROUP_SLUGS.has(config.slug) &&
        !isReplacedSlot(config.slug, components),
    )
    .every((config) => Boolean(getComponentFromResolved(config, components)));
}

export type BuilderWeightLabels = Readonly<{
  unknown: string;
  partial: (knownWeight: string) => string;
}>;

// Libellés par défaut (français) ; les pages traduites passent les leurs
// (messages SpecValue.weightUnknown / weightPartial).
const FRENCH_WEIGHT_LABELS: BuilderWeightLabels = {
  unknown: "Poids inconnu",
  partial: (knownWeight) =>
    `Poids partiel — certains composants non renseignés (${knownWeight} connus)`,
};

export function formatBuilderWeight(
  weightGrams: number | null,
  labels: BuilderWeightLabels = FRENCH_WEIGHT_LABELS,
) {
  if (weightGrams === null) {
    return labels.unknown;
  }

  if (weightGrams >= 1000) {
    return `${(weightGrams / 1000).toFixed(2)} kg`;
  }

  return `${Number.isInteger(weightGrams) ? weightGrams : weightGrams.toFixed(1)} g`;
}

/**
 * A null totalGrams always means the same underlying cause (at least one
 * selected component has no known weight), but "Poids inconnu" reads as
 * "we know nothing" even when most of the build's weight is known —
 * silently misleading for a partial build. Distinguishes that case from
 * genuinely knowing nothing at all (knownSubtotalGrams === 0).
 */
export function formatBuilderWeightSummary(
  weight: BuilderResultWeightSummary,
  labels: BuilderWeightLabels = FRENCH_WEIGHT_LABELS,
): string {
  if (weight.totalGrams !== null) {
    return formatBuilderWeight(weight.totalGrams, labels);
  }

  if (weight.knownSubtotalGrams > 0) {
    return labels.partial(formatBuilderWeight(weight.knownSubtotalGrams, labels));
  }

  return labels.unknown;
}

export function getBuilderResult(
  selection: BuilderSelectionIds,
  catalogs: BuilderResultCatalogs,
  t: CompatTranslator,
): BuilderResult {
  const resolvedComponents = getResolvedComponents(selection, catalogs);
  const missingComponentConfigs = getMissingComponentConfigs(resolvedComponents);
  const missingComponents = missingComponentConfigs.map((config) => config.missingLabel);
  const missingComponentSlugs = missingComponentConfigs.map((config) => config.slug);
  const lines = getResultLines(resolvedComponents);
  const price = getPriceSummary(lines);
  const weight = getWeightSummary(lines);

  if (!hasAllComponents(selection, resolvedComponents)) {
    return {
      status: "incomplete",
      missingComponents,
      missingComponentSlugs,
      resolvedComponents,
      lines,
      compatibilityChecks: [],
      price,
      weight,
    };
  }

  const compatibilityChecks = getCompatibilityChecks(resolvedComponents, t);
  const overallStatus =
    compatibilityChecks.length === 0
      ? "compatible"
      : compatibilityChecks.some(
            (check) => check.compatibilityStatus === "incompatible",
          )
        ? "incompatible"
        : compatibilityChecks.some(
              (check) => check.compatibilityStatus === "missing-data",
            )
          ? "missing-data"
          : "compatible";

  return {
    status: overallStatus,
    missingComponents: [],
    missingComponentSlugs: [],
    resolvedComponents,
    lines,
    compatibilityChecks,
    price,
    weight,
  };
}
