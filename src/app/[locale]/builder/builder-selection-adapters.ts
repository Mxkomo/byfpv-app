import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
import type { CatalogDigitalVtxSystem } from "@/features/catalog/digital-vtx-system-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogFpvCamera } from "@/features/catalog/fpv-camera-catalog";
import type { CatalogGpsModule } from "@/features/catalog/gps-module-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import {
  getBuilderComponentRoute,
  PUBLIC_COMPONENT_ROUTE_SLUGS,
  type BuilderComponentRouteConfig,
  type BuilderComponentRouteSlug,
} from "../../../features/builder/builder-component-routes";

/** Component categories with a selection slot in the builder flow.
 * digital-vtx-system coexists with video-transmitter/video-antenna/
 * radio-receiver: selecting one disables the other three (see
 * resolveDigitalVtxSystemDashboardSlot / the digital-vtx-system override in
 * resolveUnitDashboardSlot, in builder-dashboard-state.ts), but it has no
 * automatic compatibility check of its own beyond the frame mount check. */
export type SelectableComponentRouteSlug = BuilderComponentRouteSlug;

export const SELECTABLE_COMPONENT_ROUTE_SLUGS: SelectableComponentRouteSlug[] =
  [...PUBLIC_COMPONENT_ROUTE_SLUGS];
import { checkFrameDigitalVtxSystemCompatibility } from "../../../features/compatibility/frame-digital-vtx-system-compatibility";
import { checkFrameMotorCompatibility } from "../../../features/compatibility/frame-motor-compatibility";
import { checkFramePropellerCompatibility } from "../../../features/compatibility/frame-propeller-compatibility";
import { checkMotorPropellerCompatibility } from "../../../features/compatibility/motor-propeller-compatibility";
import {
  createIntegratedVideoTransmitter,
  getAioCoveredSlugs,
  isSlugHiddenForFrameClass,
} from "../../../features/builder/builder-integrated-coverage";
import { checkFrameDuctPropellerCompatibility } from "../../../features/compatibility/frame-duct-propeller-compatibility";
import { checkMotorShaftPropellerCompatibility } from "../../../features/compatibility/motor-shaft-propeller-compatibility";
import {
  resolveCompatibilityMessage,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";
import {
  aggregateCompatibilityStatuses,
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import {
  getBatteryStepState,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
  updateSelectionAfterPropellerChange,
  type BuilderSelectionIds,
} from "./builder-battery-selection";
import {
  getBuzzerStepState,
  updateSelectionAfterBuzzerChange,
} from "./builder-buzzer-selection";
import {
  getEscStepState,
  updateSelectionAfterBatteryChange,
} from "./builder-esc-selection";
import {
  getFlightControllerStepState,
  updateSelectionAfterEscChange,
} from "./builder-flight-controller-selection";
import {
  getFpvCameraStepState,
  updateSelectionAfterFpvCameraChange,
} from "./builder-fpv-camera-selection";
import {
  getGpsModuleStepState,
  updateSelectionAfterGpsModuleChange,
} from "./builder-gps-module-selection";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";
import type { BuilderResultComponentLine } from "../../../features/builder/builder-result";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import {
  getRadioReceiverStepState,
  updateSelectionAfterFlightControllerChange,
} from "./builder-radio-receiver-selection";
import {
  getVideoAntennaStepState,
  updateSelectionAfterVideoAntennaChange,
} from "./builder-video-antenna-selection";
import {
  getVideoTransmitterStepState,
  updateSelectionAfterRadioReceiverChange,
  updateSelectionAfterVideoTransmitterChange,
} from "./builder-video-transmitter-selection";

export type BuilderCatalogComponent =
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

export type SelectedBuilderComponents = {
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
  digitalVtxSystem: CatalogDigitalVtxSystem | undefined;
  electronics: BuilderElectronicsContext | undefined;
  /** The VTX the camera and antenna steps check against: the standalone one,
   * or the whoop AIO's integrated VTX (createIntegratedVideoTransmitter). */
  videoTransmitterForDependencies: CatalogVideoTransmitter | undefined;
};

export type BuilderElectronicsContext = Readonly<{
  source: "native-stack" | "standalone";
  sourceId: string;
  escSpecifications: CatalogEsc["specifications"];
  flightControllerSpecifications: CatalogFlightController["specifications"];
  /** Steps a whoop AIO covers (receiver, VTX, soldered antenna); empty for
   * a two-board stack. */
  aioCoveredSlugs?: ReadonlySet<string>;
}>;

export type SelectionPageOption = {
  component: BuilderCatalogComponent;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
  isSelected: boolean;
  compatibilityMessages: string[];
  incompatibilityMessages: string[];
  primaryDetails: { labelKey: string; value: string }[];
  secondaryDetails: { labelKey: string; value: string }[];
};

export type SelectionPageState = {
  route: BuilderComponentRouteConfig;
  isDisabled: boolean;
  message: string | null;
  /** Set when every option is incompatible with an already-selected
   * prerequisite component (e.g. no video antenna fits the chosen VTX) —
   * lets the page offer a direct way back to that prerequisite's own
   * selection page instead of forcing the user to navigate there manually.
   * Only populated for categories with a single, unambiguous prerequisite
   * (see NO_COMPATIBLE_OPTIONS_PREREQUISITE); other categories (e.g.
   * flight-controller, which depends on both battery and ESC) keep this
   * null even when every option is incompatible. */
  changePrerequisiteRedirect: {
    prerequisiteKey: BuilderChangePrerequisiteKey;
    path: string;
  } | null;
  options: SelectionPageOption[];
  /** Set when the page is disabled because an earlier step is missing (no
   * VTX yet for the antenna page…): the list is then shown without any
   * compatibility verdict, with a link to that step's own selection page —
   * never as "incompatible" by default. */
  missingPrerequisite?: {
    target: BuilderMissingPrerequisiteTarget;
    path: string;
  };
};

export type BuilderChangePrerequisiteKey =
  | "motor"
  | "battery"
  | "flightController"
  | "videoTransmitter";

type NoCompatibleOptionsMessageKey =
  | "battery"
  | "esc"
  | "radioReceiver"
  | "buzzer"
  | "fpvCamera"
  | "videoAntenna";

type NoCompatibleOptionsPrerequisite = {
  prerequisiteSlug: BuilderComponentRouteSlug;
  prerequisiteKey: BuilderChangePrerequisiteKey;
  messageKey: NoCompatibleOptionsMessageKey;
};

/** Maps a category to the single prerequisite category responsible for it
 * having zero compatible options, when unambiguous. Categories with more
 * than one prerequisite (flight-controller: battery + ESC;
 * video-transmitter/gps-module: several upstream fields) are deliberately
 * omitted — a single "change X" button would be misleading for them. */
const NO_COMPATIBLE_OPTIONS_PREREQUISITE: Partial<
  Record<BuilderComponentRouteSlug, NoCompatibleOptionsPrerequisite>
> = {
  battery: {
    prerequisiteSlug: "motor",
    prerequisiteKey: "motor",
    messageKey: "battery",
  },
  esc: {
    prerequisiteSlug: "battery",
    prerequisiteKey: "battery",
    messageKey: "esc",
  },
  "radio-receiver": {
    prerequisiteSlug: "flight-controller",
    prerequisiteKey: "flightController",
    messageKey: "radioReceiver",
  },
  buzzer: {
    prerequisiteSlug: "battery",
    prerequisiteKey: "battery",
    messageKey: "buzzer",
  },
  "fpv-camera": {
    prerequisiteSlug: "video-transmitter",
    prerequisiteKey: "videoTransmitter",
    messageKey: "fpvCamera",
  },
  "video-antenna": {
    prerequisiteSlug: "video-transmitter",
    prerequisiteKey: "videoTransmitter",
    messageKey: "videoAntenna",
  },
};

/** Fallback wording used only if the prerequisite component is somehow
 * unavailable when every option turns out incompatible (should not happen
 * in practice, since a prerequisite must be selected to reach this state). */
const NO_COMPATIBLE_OPTIONS_FALLBACK_KEY: Partial<
  Record<BuilderComponentRouteSlug, string>
> = {
  battery: "batteryFallback",
  esc: "escFallback",
  "radio-receiver": "radioReceiverFallback",
  buzzer: "buzzerFallback",
  "fpv-camera": "fpvCameraFallback",
  "video-antenna": "videoAntennaFallback",
};

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${minCellCount}–${maxCellCount}S`;
}

function formatNullableCellRange(
  minCellCount: number | null,
  maxCellCount: number | null,
  t: CompatTranslator,
) {
  return minCellCount === null || maxCellCount === null
    ? t("SpecValue.notSpecified")
    : formatCellRange(minCellCount, maxCellCount);
}

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}–${maxVolts} V`;
}

function formatBoolean(value: boolean, t: CompatTranslator) {
  return t(value ? "SpecValue.yes" : "SpecValue.no");
}

function formatDischargeRate(value: number | null, t: CompatTranslator) {
  return value === null ? t("SpecValue.notSpecified") : `${value}C`;
}

function componentMatchesSearch(
  component: BuilderCatalogComponent,
  searchQuery: string,
) {
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase("fr-FR");

  if (normalizedQuery === "") {
    return true;
  }

  return (
    component.brand.toLocaleLowerCase("fr-FR").includes(normalizedQuery) ||
    component.model.toLocaleLowerCase("fr-FR").includes(normalizedQuery)
  );
}

export function filterSelectionOptionsBySearch(
  options: SelectionPageOption[],
  searchQuery: string,
): SelectionPageOption[] {
  return options.filter((option) =>
    componentMatchesSearch(option.component, searchQuery),
  );
}

function compatibleMessages(messages: string[], t: CompatTranslator) {
  return messages.length > 0
    ? messages
    : [t("Builder.selectionPage.compatibilityStatus.compatible")];
}

function optionForComponent({
  component,
  compatibilityStatus,
  isSelected,
  compatibilityMessages,
  incompatibilityMessages,
  primaryDetails,
  secondaryDetails,
  t,
}: {
  component: BuilderCatalogComponent;
  compatibilityStatus: CompatibilityStatus;
  isSelected: boolean;
  compatibilityMessages: string[];
  incompatibilityMessages: string[];
  primaryDetails: { labelKey: string; value: string }[];
  secondaryDetails: { labelKey: string; value: string }[];
  t: CompatTranslator;
}): SelectionPageOption {
  const isCompatible = compatibilityStatus !== "incompatible";

  return {
    component,
    compatibilityStatus,
    isCompatible,
    isDisabled: !isCompatible,
    isSelected,
    compatibilityMessages: compatibleMessages(compatibilityMessages, t),
    incompatibilityMessages,
    primaryDetails,
    secondaryDetails,
  };
}

function getDisabledPrerequisiteOptions({
  slug,
  catalogs,
  message,
  t,
}: {
  slug: SelectableComponentRouteSlug;
  catalogs: BuilderCatalogs;
  message: string;
  t: CompatTranslator;
}): SelectionPageOption[] {
  return getCatalogComponentForRoute(slug, catalogs).map((component) =>
    optionForComponent({
      component,
      compatibilityStatus: "incompatible",
      isSelected: false,
      compatibilityMessages: [],
      incompatibilityMessages: [message],
      primaryDetails: getFallbackPrimaryDetails(slug, component, t),
      secondaryDetails: [],
      t,
    }),
  );
}

export function getFallbackPrimaryDetails(
  slug: SelectableComponentRouteSlug,
  component: BuilderCatalogComponent,
  t: CompatTranslator,
) {
  switch (slug) {
    case "frame": {
      const frame = component as CatalogFrame;

      return [
        { labelKey: "size", value: `${frame.specifications.wheelbase_mm} mm` },
        {
          labelKey: "maxPropeller",
          value: t("SpecValue.inches", { value: frame.specifications.max_prop_size_inches }),
        },
        {
          labelKey: "format",
          value: frame.specifications.frame_format ?? t("SpecValue.notSpecified"),
        },
      ];
    }
    case "propeller": {
      const propeller = component as CatalogPropeller;

      return [
        {
          labelKey: "diameter",
          value: t("SpecValue.inches", { value: propeller.specifications.diameter_inches }),
        },
        {
          labelKey: "pitch",
          value:
            propeller.specifications.pitch_inches === null
              ? t("SpecValue.notSpecified")
              : t("SpecValue.inches", { value: propeller.specifications.pitch_inches }),
        },
        { labelKey: "bladeCount", value: String(propeller.specifications.blade_count) },
      ];
    }
    case "motor": {
      const motor = component as CatalogMotor;

      return [
        {
          labelKey: "stator",
          value:
            `${motor.specifications.stator_width_mm}x` +
            `${motor.specifications.stator_height_mm} mm`,
        },
        { labelKey: "kv", value: `${motor.specifications.kv} KV` },
        { labelKey: "mount", value: `${motor.specifications.mount_pattern_mm} mm` },
      ];
    }
    case "battery": {
      const battery = component as CatalogBattery;

      return [
        { labelKey: "cellCount", value: `${battery.specifications.cell_count}S` },
        { labelKey: "capacity", value: `${battery.specifications.capacity_mah} mAh` },
        { labelKey: "connector", value: battery.specifications.connector_type },
      ];
    }
    case "esc": {
      const specifications = component.specifications;
      if (!("esc_type" in specifications)) return [];

      return [
        { labelKey: "type", value: specifications.esc_type },
        { labelKey: "current", value: `${specifications.continuous_current_amps} A` },
        {
          labelKey: "batteryRange",
          value: formatCellRange(
            specifications.min_battery_cells,
            specifications.max_battery_cells,
          ),
        },
      ];
    }
    case "flight-controller": {
      const specifications = component.specifications;
      if (!("controller_type" in specifications)) return [];

      return [
        { labelKey: "mcu", value: specifications.mcu },
        {
          labelKey: "uart",
          value:
            specifications.uart_count === null
              ? t("SpecValue.notSpecified")
              : String(specifications.uart_count),
        },
        {
          labelKey: "mount",
          value: `${specifications.mount_pattern_mm} mm`,
        },
      ];
    }
    case "radio-receiver": {
      const radioReceiver = component as CatalogRadioReceiver;

      return [
        { labelKey: "protocol", value: radioReceiver.specifications.radio_protocol },
        { labelKey: "frequency", value: radioReceiver.specifications.frequency_band },
        { labelKey: "fcConnection", value: radioReceiver.specifications.fc_connection },
      ];
    }
    case "video-transmitter": {
      const videoTransmitter = component as CatalogVideoTransmitter;

      return [
        { labelKey: "videoSystem", value: videoTransmitter.specifications.video_system },
        { labelKey: "frequency", value: videoTransmitter.specifications.frequency_band },
        {
          labelKey: "power",
          value: `${videoTransmitter.specifications.max_output_power_mw} mW`,
        },
      ];
    }
    case "gps-module": {
      const gpsModule = component as CatalogGpsModule;

      return [
        { labelKey: "type", value: gpsModule.specifications.module_type },
        { labelKey: "fcConnection", value: gpsModule.specifications.fc_connection },
        {
          labelKey: "uartRequired",
          value: `${gpsModule.specifications.uart_count_required} UART`,
        },
      ];
    }
    case "buzzer": {
      const buzzer = component as CatalogBuzzer;

      return [
        { labelKey: "type", value: buzzer.specifications.buzzer_type },
        {
          labelKey: "cellRange",
          value: formatNullableCellRange(
            buzzer.specifications.min_battery_cells,
            buzzer.specifications.max_battery_cells,
            t,
          ),
        },
        {
          labelKey: "soundLevel",
          value:
            buzzer.specifications.sound_level_db === null
              ? t("SpecValue.notSpecified")
              : `${buzzer.specifications.sound_level_db} dB`,
        },
      ];
    }
    case "fpv-camera": {
      const fpvCamera = component as CatalogFpvCamera;

      return [
        { labelKey: "videoSystem", value: fpvCamera.specifications.video_system },
        {
          labelKey: "sensor",
          value: fpvCamera.specifications.sensor_type ?? t("SpecValue.notSpecified"),
        },
        { labelKey: "resolution", value: fpvCamera.specifications.video_resolution },
      ];
    }
    case "video-antenna": {
      const videoAntenna = component as CatalogVideoAntenna;

      return [
        { labelKey: "frequency", value: videoAntenna.specifications.frequency_band },
        { labelKey: "connector", value: videoAntenna.specifications.connector_type },
        { labelKey: "polarization", value: videoAntenna.specifications.polarization ?? t("SpecValue.notSpecified") },
      ];
    }
    case "digital-vtx-system": {
      const digitalVtxSystem = component as CatalogDigitalVtxSystem;

      return [
        {
          labelKey: "systemGeneration",
          value: digitalVtxSystem.specifications.system_generation,
        },
        {
          labelKey: "maxResolution",
          value: digitalVtxSystem.specifications.max_resolution,
        },
        {
          labelKey: "includesAntenna",
          value: formatBoolean(digitalVtxSystem.specifications.includes_antenna, t),
        },
      ];
    }
  }
}

export function getPropellerSelectionOptions({
  selectedFrame,
  propellers,
  selectedPropellerId,
  t,
}: {
  selectedFrame: CatalogFrame | undefined;
  propellers: CatalogPropeller[];
  selectedPropellerId: string;
  t: CompatTranslator;
}): SelectionPageOption[] {
  if (!selectedFrame) {
    return [];
  }

  return propellers.map((propeller) => {
    const compatibility = checkFramePropellerCompatibility(
      selectedFrame.specifications,
      propeller.specifications,
    );
    // Ducted (whoop) frames only: null for every frame without ducts.
    const ductCompatibility = checkFrameDuctPropellerCompatibility(
      selectedFrame.specifications,
      propeller.specifications,
    );
    const compatibilityStatus = aggregateCompatibilityStatuses([
      classifyCompatibilityResult(compatibility),
      ...(ductCompatibility ? [classifyCompatibilityResult(ductCompatibility)] : []),
    ]);
    const isCompatible = compatibilityStatus !== "incompatible";
    const resolvedMessage = resolveCompatibilityMessage(t, compatibility);
    const resolvedDuctMessage = ductCompatibility
      ? resolveCompatibilityMessage(t, ductCompatibility)
      : null;

    return optionForComponent({
      component: propeller,
      compatibilityStatus,
      isSelected: isCompatible && propeller.id === selectedPropellerId,
      compatibilityMessages: [resolvedMessage, ...(resolvedDuctMessage ? [resolvedDuctMessage] : [])],
      incompatibilityMessages: [
        classifyCompatibilityResult(compatibility) === "compatible" ? null : resolvedMessage,
        ductCompatibility && !ductCompatibility.compatible ? resolvedDuctMessage : null,
      ].filter((message): message is string => Boolean(message)),
      t,
      primaryDetails: [
        {
          labelKey: "diameter",
          value: t("SpecValue.inches", { value: propeller.specifications.diameter_inches }),
        },
        {
          labelKey: "pitch",
          value:
            propeller.specifications.pitch_inches === null
              ? t("SpecValue.notSpecified")
              : t("SpecValue.inches", { value: propeller.specifications.pitch_inches }),
        },
        {
          labelKey: "bladeCount",
          value: String(propeller.specifications.blade_count),
        },
      ],
      secondaryDetails: [
        {
          labelKey: "mount",
          value: propeller.specifications.mount_type ?? t("SpecValue.notSpecified"),
        },
        {
          labelKey: "shaftHole",
          value:
            propeller.specifications.shaft_hole_mm === null
              ? t("SpecValue.notSpecified")
              : `${propeller.specifications.shaft_hole_mm} mm`,
        },
        {
          labelKey: "material",
          value: propeller.specifications.material,
        },
      ],
    });
  });
}

export function getMotorSelectionOptions({
  selectedFrame,
  selectedPropeller,
  motors,
  selectedMotorId,
  t,
}: {
  selectedFrame: CatalogFrame | undefined;
  selectedPropeller: CatalogPropeller | undefined;
  motors: CatalogMotor[];
  selectedMotorId: string;
  t: CompatTranslator;
}): SelectionPageOption[] {
  if (!selectedFrame || !selectedPropeller) {
    return [];
  }

  return motors.map((motor) => {
    const frameCompatibility = checkFrameMotorCompatibility(
      selectedFrame.specifications,
      motor.specifications,
    );
    const propellerCompatibility = checkMotorPropellerCompatibility(
      motor.specifications,
      selectedPropeller.specifications,
    );
    // Null when the propeller's hole size is unknown.
    const shaftCompatibility = checkMotorShaftPropellerCompatibility(
      motor.specifications,
      selectedPropeller.specifications,
    );
    const compatibilityStatus = aggregateCompatibilityStatuses([
      classifyCompatibilityResult(frameCompatibility),
      classifyCompatibilityResult(propellerCompatibility),
      ...(shaftCompatibility ? [classifyCompatibilityResult(shaftCompatibility)] : []),
    ]);
    const isCompatible = compatibilityStatus !== "incompatible";
    const resolvedFrameMessage = resolveCompatibilityMessage(t, frameCompatibility);
    const resolvedPropellerMessage = resolveCompatibilityMessage(
      t,
      propellerCompatibility,
    );
    const resolvedShaftMessage = shaftCompatibility
      ? resolveCompatibilityMessage(t, shaftCompatibility)
      : null;
    const incompatibilityMessages = [
      frameCompatibility.compatible ? null : resolvedFrameMessage,
      propellerCompatibility.compatible ? null : resolvedPropellerMessage,
      shaftCompatibility && !shaftCompatibility.compatible ? resolvedShaftMessage : null,
    ].filter((message): message is string => Boolean(message));

    return optionForComponent({
      component: motor,
      compatibilityStatus,
      isSelected: isCompatible && motor.id === selectedMotorId,
      compatibilityMessages: [
        resolvedFrameMessage,
        resolvedPropellerMessage,
        ...(resolvedShaftMessage ? [resolvedShaftMessage] : []),
      ],
      incompatibilityMessages,
      t,
      primaryDetails: [
        {
          labelKey: "stator",
          value: `${motor.specifications.stator_width_mm}x${motor.specifications.stator_height_mm} mm`,
        },
        { labelKey: "kv", value: `${motor.specifications.kv} KV` },
        { labelKey: "mount", value: `${motor.specifications.mount_pattern_mm} mm` },
      ],
      secondaryDetails: [
        {
          labelKey: "propellerMount",
          value: motor.specifications.propeller_mount_type ?? t("SpecValue.notSpecified"),
        },
        {
          labelKey: "batteryRange",
          value: formatCellRange(
            motor.specifications.min_battery_cells,
            motor.specifications.max_battery_cells,
          ),
        },
        { labelKey: "weight", value: `${motor.specifications.motor_weight_grams} g` },
      ],
    });
  });
}

function getBatteryOptions(
  selectedMotor: CatalogMotor | undefined,
  batteries: CatalogBattery[],
  selectedBatteryId: string,
  t: CompatTranslator,
) {
  return getBatteryStepState({
    selectedMotor,
    batteries,
    selectedBatteryId,
  }).batteryOptions.map((option) => {
    const resolvedMessage = resolveCompatibilityMessage(t, option.compatibility);

    return optionForComponent({
      component: option.battery,
      compatibilityStatus: option.compatibilityStatus,
      isSelected: option.isCompatible && option.battery.id === selectedBatteryId,
      compatibilityMessages: [resolvedMessage],
      incompatibilityMessages:
        option.compatibilityStatus === "compatible" ? [] : [resolvedMessage],
      t,
      primaryDetails: [
        { labelKey: "cellCount", value: `${option.battery.specifications.cell_count}S` },
        {
          labelKey: "capacity",
          value: `${option.battery.specifications.capacity_mah} mAh`,
        },
        { labelKey: "connector", value: option.battery.specifications.connector_type },
      ],
      secondaryDetails: [
        { labelKey: "chemistry", value: option.battery.specifications.chemistry },
        {
          labelKey: "discharge",
          value: t("SpecValue.dischargeRates", {
            continuous: formatDischargeRate(
              option.battery.specifications.continuous_discharge_c,
              t,
            ),
            burst: formatDischargeRate(option.battery.specifications.burst_discharge_c, t),
          }),
        },
        {
          labelKey: "weight",
          value: `${option.battery.specifications.battery_weight_grams} g`,
        },
      ],
    });
  });
}

function getEscOptions(
  selectedBattery: CatalogBattery | undefined,
  escs: CatalogEsc[],
  selectedEscId: string,
  t: CompatTranslator,
) {
  return getEscStepState({
    selectedBattery,
    escs,
    selectedEscId,
  }).escOptions.map((option) => {
    const resolvedMessage = resolveCompatibilityMessage(t, option.compatibility);

    return optionForComponent({
      component: option.esc,
      compatibilityStatus: option.compatibilityStatus,
      isSelected: option.isCompatible && option.esc.id === selectedEscId,
      compatibilityMessages: [resolvedMessage],
      incompatibilityMessages:
        option.compatibilityStatus === "compatible" ? [] : [resolvedMessage],
      t,
      primaryDetails: [
        { labelKey: "type", value: option.esc.specifications.esc_type },
        {
          labelKey: "current",
          value: `${option.esc.specifications.continuous_current_amps} A`,
        },
        {
          labelKey: "batteryRange",
          value: formatCellRange(
            option.esc.specifications.min_battery_cells,
            option.esc.specifications.max_battery_cells,
          ),
        },
      ],
      secondaryDetails: [
        { labelKey: "mount", value: `${option.esc.specifications.mount_pattern_mm} mm` },
        { labelKey: "firmware", value: option.esc.specifications.firmware },
        { labelKey: "weight", value: `${option.esc.specifications.esc_weight_grams} g` },
      ],
    });
  });
}

function getFlightControllerOptions({
  selectedBattery,
  selectedEsc,
  selectedFrame,
  flightControllers,
  selectedFlightControllerId,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedEsc: Pick<CatalogEsc, "specifications"> | undefined;
  selectedFrame: CatalogFrame | undefined;
  flightControllers: CatalogFlightController[];
  selectedFlightControllerId: string;
  t: CompatTranslator;
}) {
  return getFlightControllerStepState({
    selectedBattery,
    selectedEsc,
    selectedFrame,
    flightControllers,
    selectedFlightControllerId,
    t,
  }).flightControllerOptions.map((option) =>
    optionForComponent({
      component: option.flightController,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible &&
        option.flightController.id === selectedFlightControllerId,
      compatibilityMessages: [
        resolveCompatibilityMessage(t, option.batteryCompatibility),
        resolveCompatibilityMessage(t, option.escCompatibility),
        ...(option.frameCompatibility
          ? [resolveCompatibilityMessage(t, option.frameCompatibility)]
          : []),
      ],
      incompatibilityMessages: option.incompatibilityMessages,
      t,
      primaryDetails: [
        { labelKey: "mcu", value: option.flightController.specifications.mcu },
        {
          labelKey: "uart",
          value:
            option.flightController.specifications.uart_count === null
              ? t("SpecValue.notSpecified")
              : String(option.flightController.specifications.uart_count),
        },
        {
          labelKey: "mount",
          value: `${option.flightController.specifications.mount_pattern_mm} mm`,
        },
      ],
      secondaryDetails: [
        { labelKey: "gyro", value: option.flightController.specifications.gyro },
        {
          labelKey: "motorOutputs",
          value: String(option.flightController.specifications.motor_output_count),
        },
        {
          labelKey: "firmware",
          value: option.flightController.specifications.firmware,
        },
      ],
    }),
  );
}

function getRadioReceiverOptions(
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined,
  radioReceivers: CatalogRadioReceiver[],
  selectedRadioReceiverId: string,
  t: CompatTranslator,
) {
  return getRadioReceiverStepState({
    selectedFlightController,
    radioReceivers,
    selectedRadioReceiverId,
  }).radioReceiverOptions.map((option) => {
    const resolvedMessage = resolveCompatibilityMessage(t, option.compatibility);

    return optionForComponent({
      component: option.radioReceiver,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible && option.radioReceiver.id === selectedRadioReceiverId,
      compatibilityMessages: [resolvedMessage],
      incompatibilityMessages:
        option.compatibilityStatus === "compatible" ? [] : [resolvedMessage],
      t,
      primaryDetails: [
        { labelKey: "protocol", value: option.radioReceiver.specifications.radio_protocol },
        { labelKey: "frequency", value: option.radioReceiver.specifications.frequency_band },
        { labelKey: "fcConnection", value: option.radioReceiver.specifications.fc_connection },
      ],
      secondaryDetails: [
        {
          labelKey: "uartRequired",
          value: String(option.radioReceiver.specifications.uart_count_required),
        },
        {
          labelKey: "diversity",
          value:
            option.radioReceiver.specifications.diversity_type ??
            t("SpecValue.notSpecified"),
        },
        {
          labelKey: "voltage",
          value: formatVoltageRange(
            option.radioReceiver.specifications.min_input_voltage_volts,
            option.radioReceiver.specifications.max_input_voltage_volts,
          ),
        },
      ],
    });
  });
}

function getVideoTransmitterOptions({
  selectedBattery,
  selectedFlightController,
  selectedRadioReceiver,
  radioReceiverIntegrated = false,
  videoTransmitters,
  selectedVideoTransmitterId,
  t,
}: {
  radioReceiverIntegrated?: boolean;
  selectedBattery: CatalogBattery | undefined;
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  videoTransmitters: CatalogVideoTransmitter[];
  selectedVideoTransmitterId: string;
  t: CompatTranslator;
}) {
  return getVideoTransmitterStepState({
    selectedBattery,
    selectedFlightController,
    selectedRadioReceiver,
    radioReceiverIntegrated,
    videoTransmitters,
    selectedVideoTransmitterId,
    t,
  }).videoTransmitterOptions.map((option) =>
    optionForComponent({
      component: option.videoTransmitter,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible &&
        option.videoTransmitter.id === selectedVideoTransmitterId,
      compatibilityMessages: [
        resolveCompatibilityMessage(t, option.batteryCompatibility),
        ...(option.uartBudgetCompatibility
          ? [resolveCompatibilityMessage(t, option.uartBudgetCompatibility)]
          : []),
      ],
      incompatibilityMessages: option.incompatibilityMessages,
      t,
      primaryDetails: [
        { labelKey: "videoSystem", value: option.videoTransmitter.specifications.video_system },
        { labelKey: "frequency", value: option.videoTransmitter.specifications.frequency_band },
        {
          labelKey: "power",
          value: `${option.videoTransmitter.specifications.max_output_power_mw} mW`,
        },
      ],
      secondaryDetails: [
        {
          labelKey: "batteryRange",
          value: formatNullableCellRange(
            option.videoTransmitter.specifications.min_battery_cells,
            option.videoTransmitter.specifications.max_battery_cells,
            t,
          ),
        },
        {
          labelKey: "uartRequired",
          value:
            option.videoTransmitter.specifications.uart_count_required ===
            null
              ? t("SpecValue.notSpecified")
              : String(
                  option.videoTransmitter.specifications.uart_count_required,
                ),
        },
        {
          labelKey: "antennaConnector",
          value:
            option.videoTransmitter.specifications.antenna_connector ??
            t("SpecValue.notSpecified"),
        },
      ],
    }),
  );
}

function getGpsOptions({
  selectedFlightController,
  selectedRadioReceiver,
  selectedVideoTransmitter,
  gpsModules,
  selectedGpsModuleId,
  t,
}: {
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  gpsModules: CatalogGpsModule[];
  selectedGpsModuleId: string;
  t: CompatTranslator;
}) {
  return getGpsModuleStepState({
    selectedFlightController,
    selectedRadioReceiver,
    selectedVideoTransmitter,
    gpsModules,
    selectedGpsModuleId,
    t,
  }).gpsModuleOptions.map((option) =>
    optionForComponent({
      component: option.gpsModule,
      compatibilityStatus: option.compatibilityStatus,
      isSelected: option.isCompatible && option.gpsModule.id === selectedGpsModuleId,
      compatibilityMessages: [resolveCompatibilityMessage(t, option.compatibility)],
      incompatibilityMessages: option.incompatibilityMessages,
      t,
      primaryDetails: [
        { labelKey: "type", value: option.gpsModule.specifications.module_type },
        { labelKey: "fcConnection", value: option.gpsModule.specifications.fc_connection },
        {
          labelKey: "uartRequired",
          value: `${option.gpsModule.specifications.uart_count_required} UART`,
        },
      ],
      secondaryDetails: [
        {
          labelKey: "constellations",
          value: option.gpsModule.specifications.supported_constellations,
        },
        {
          labelKey: "frequency",
          value:
            option.gpsModule.specifications.update_rate_hz === null
              ? t("SpecValue.notSpecified")
              : `${option.gpsModule.specifications.update_rate_hz} Hz`,
        },
        {
          labelKey: "weight",
          value:
            option.gpsModule.specifications.gps_weight_grams === null
              ? t("SpecValue.notSpecified")
              : `${option.gpsModule.specifications.gps_weight_grams} g`,
        },
      ],
    }),
  );
}

function getBuzzerOptions(
  selectedBattery: CatalogBattery | undefined,
  buzzers: CatalogBuzzer[],
  selectedBuzzerId: string,
  t: CompatTranslator,
) {
  return getBuzzerStepState({
    selectedBattery,
    buzzers,
    selectedBuzzerId,
  }).buzzerOptions.map((option) =>
    optionForComponent({
      component: option.buzzer,
      compatibilityStatus: option.compatibilityStatus,
      isSelected: option.isCompatible && option.buzzer.id === selectedBuzzerId,
      compatibilityMessages: [
        t("Builder.selectionPage.compatibilityStatus.compatible"),
      ],
      incompatibilityMessages: option.incompatibilityMessages,
      t,
      primaryDetails: [
        { labelKey: "type", value: option.buzzer.specifications.buzzer_type },
        {
          labelKey: "cellRange",
          value: formatNullableCellRange(
            option.buzzer.specifications.min_battery_cells,
            option.buzzer.specifications.max_battery_cells,
            t,
          ),
        },
        {
          labelKey: "soundLevel",
          value:
            option.buzzer.specifications.sound_level_db === null
              ? t("SpecValue.notSpecified")
              : `${option.buzzer.specifications.sound_level_db} dB`,
        },
      ],
      secondaryDetails: [
        {
          labelKey: "interface",
          value:
            option.buzzer.specifications.control_interface ??
            t("SpecValue.notSpecified"),
        },
        {
          labelKey: "selfPowered",
          value: formatBoolean(option.buzzer.specifications.self_powered, t),
        },
        {
          labelKey: "weight",
          value:
            option.buzzer.specifications.buzzer_weight_grams === null
              ? t("SpecValue.notSpecified")
              : `${option.buzzer.specifications.buzzer_weight_grams} g`,
        },
      ],
    }),
  );
}

function getFpvCameraOptions(
  selectedFrame: CatalogFrame | undefined,
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined,
  fpvCameras: CatalogFpvCamera[],
  selectedFpvCameraId: string,
  t: CompatTranslator,
) {
  return getFpvCameraStepState({
    selectedVideoTransmitter,
    fpvCameras,
    selectedFpvCameraId,
    t,
    selectedFrame,
  }).fpvCameraOptions.map((option) =>
    optionForComponent({
      component: option.fpvCamera,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible && option.fpvCamera.id === selectedFpvCameraId,
      compatibilityMessages: [
        resolveCompatibilityMessage(t, option.compatibility),
        ...(option.frameCompatibility
          ? [resolveCompatibilityMessage(t, option.frameCompatibility)]
          : []),
      ],
      incompatibilityMessages: option.incompatibilityMessages,
      t,
      primaryDetails: [
        { labelKey: "videoSystem", value: option.fpvCamera.specifications.video_system },
        {
          labelKey: "sensor",
          value:
            option.fpvCamera.specifications.sensor_type ?? t("SpecValue.notSpecified"),
        },
        { labelKey: "resolution", value: option.fpvCamera.specifications.video_resolution },
      ],
      secondaryDetails: [
        {
          labelKey: "format",
          value:
            option.fpvCamera.specifications.camera_format ??
            t("SpecValue.notSpecified"),
        },
        {
          labelKey: "fov",
          value:
            option.fpvCamera.specifications.field_of_view_degrees === null
              ? t("SpecValue.notSpecified")
              : `${option.fpvCamera.specifications.field_of_view_degrees}°`,
        },
        {
          labelKey: "weight",
          value:
            option.fpvCamera.specifications.camera_weight_grams === null
              ? t("SpecValue.notSpecified")
              : `${option.fpvCamera.specifications.camera_weight_grams} g`,
        },
      ],
    }),
  );
}

function getVideoAntennaOptions(
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined,
  videoAntennas: CatalogVideoAntenna[],
  selectedVideoAntennaId: string,
  t: CompatTranslator,
) {
  return getVideoAntennaStepState({
    selectedVideoTransmitter,
    videoAntennas,
    selectedVideoAntennaId,
    t,
  }).videoAntennaOptions.map((option) =>
    optionForComponent({
      component: option.videoAntenna,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible &&
        option.videoAntenna.id === selectedVideoAntennaId,
      compatibilityMessages: [resolveCompatibilityMessage(t, option.compatibility)],
      incompatibilityMessages: option.incompatibilityMessages,
      t,
      primaryDetails: [
        { labelKey: "frequency", value: option.videoAntenna.specifications.frequency_band },
        { labelKey: "connector", value: option.videoAntenna.specifications.connector_type },
        { labelKey: "polarization", value: option.videoAntenna.specifications.polarization ?? t("SpecValue.notSpecified") },
      ],
      secondaryDetails: [
        {
          labelKey: "gain",
          value:
            option.videoAntenna.specifications.gain_dbi === null
              ? t("SpecValue.notSpecified")
              : `${option.videoAntenna.specifications.gain_dbi} dBi`,
        },
        {
          labelKey: "vswr",
          value:
            option.videoAntenna.specifications.vswr === null
              ? t("SpecValue.notSpecified")
              : String(option.videoAntenna.specifications.vswr),
        },
        {
          labelKey: "weight",
          value:
            option.videoAntenna.specifications.antenna_weight_grams === null
              ? t("SpecValue.notSpecified")
              : `${option.videoAntenna.specifications.antenna_weight_grams} g`,
        },
      ],
    }),
  );
}

/** Resolving *which* component is selected per category never surfaces
 * compatibility text, only `.component`/`.selectedX` — so `t` defaults to
 * an identity resolver when the caller (e.g. the dashboard's pure state
 * builders) has no translator of its own to thread through. */
const IDENTITY_COMPAT_TRANSLATOR: CompatTranslator = (key) => key;

export function getSelectedBuilderComponents(
  selection: BuilderSelectionIds,
  catalogs: BuilderCatalogs,
  t: CompatTranslator = IDENTITY_COMPAT_TRANSLATOR,
): SelectedBuilderComponents {
  const nativeStack = catalogs.fcEscStacks.find(
    (stack) => stack.id === selection.fcEscStackId,
  );
  const frame = catalogs.frames.find((item) => item.id === selection.frameId);
  const propeller = getPropellerSelectionOptions({
    selectedFrame: frame,
    propellers: catalogs.propellers,
    selectedPropellerId: selection.propellerId,
    t,
  }).find((option) => option.isSelected)?.component as
    | CatalogPropeller
    | undefined;
  const motor = getMotorSelectionOptions({
    selectedFrame: frame,
    selectedPropeller: propeller,
    motors: catalogs.motors,
    selectedMotorId: selection.motorId,
    t,
  }).find((option) => option.isSelected)?.component as CatalogMotor | undefined;
  const battery = getBatteryStepState({
    selectedMotor: motor,
    batteries: catalogs.batteries,
    selectedBatteryId: selection.batteryId,
  }).selectedBattery;
  const standaloneEsc = getEscStepState({
    selectedBattery: battery,
    escs: catalogs.escs,
    selectedEscId: selection.escId,
  }).selectedEsc;
  const electronics: BuilderElectronicsContext | undefined = nativeStack
    ? {
        source: "native-stack",
        sourceId: nativeStack.id,
        escSpecifications: nativeStack.escSpecifications,
        flightControllerSpecifications: nativeStack.flightControllerSpecifications,
        aioCoveredSlugs: getAioCoveredSlugs(nativeStack),
      }
    : standaloneEsc
      ? undefined
      : undefined;
  const esc = standaloneEsc;
  const standaloneFlightController = getFlightControllerStepState({
    selectedBattery: battery,
    selectedEsc: electronics
      ? { specifications: electronics.escSpecifications }
      : standaloneEsc,
    selectedFrame: frame,
    flightControllers: catalogs.flightControllers,
    selectedFlightControllerId: selection.flightControllerId,
    t,
  }).selectedFlightController;
  const flightController = standaloneFlightController;
  const flightControllerForDependencies = electronics
    ? { specifications: electronics.flightControllerSpecifications }
    : standaloneFlightController;
  const aioCovered = electronics?.aioCoveredSlugs ?? new Set<string>();
  // A step the AIO covers has no standalone component.
  const radioReceiver = aioCovered.has("radio-receiver")
    ? undefined
    : getRadioReceiverStepState({
        selectedFlightController: flightControllerForDependencies,
        radioReceivers: catalogs.radioReceivers,
        selectedRadioReceiverId: selection.radioReceiverId,
      }).selectedRadioReceiver;
  const videoTransmitter = aioCovered.has("video-transmitter")
    ? undefined
    : getVideoTransmitterStepState({
        selectedBattery: battery,
        selectedFlightController: flightControllerForDependencies,
        selectedRadioReceiver: radioReceiver,
        radioReceiverIntegrated: aioCovered.has("radio-receiver"),
        videoTransmitters: catalogs.videoTransmitters,
        selectedVideoTransmitterId: selection.videoTransmitterId,
        t,
      }).selectedVideoTransmitter;
  const videoTransmitterForDependencies =
    (nativeStack ? createIntegratedVideoTransmitter(nativeStack) : undefined) ??
    videoTransmitter;
  const gpsModule = getGpsModuleStepState({
    selectedFlightController: flightControllerForDependencies,
    selectedRadioReceiver: radioReceiver,
    selectedVideoTransmitter: videoTransmitter,
    gpsModules: catalogs.gpsModules,
    selectedGpsModuleId: selection.gpsModuleId,
    t,
  }).selectedGpsModule;
  const buzzer = getBuzzerStepState({
    selectedBattery: battery,
    buzzers: catalogs.buzzers,
    selectedBuzzerId: selection.buzzerId,
  }).selectedBuzzer;
  const fpvCamera = getFpvCameraStepState({
    selectedVideoTransmitter: videoTransmitterForDependencies,
    fpvCameras: catalogs.fpvCameras,
    selectedFpvCameraId: selection.fpvCameraId,
    t,
    selectedFrame: frame,
  }).selectedFpvCamera;
  const videoAntenna = aioCovered.has("video-antenna")
    ? undefined
    : getVideoAntennaStepState({
        selectedVideoTransmitter: videoTransmitterForDependencies,
        videoAntennas: catalogs.videoAntennas,
        selectedVideoAntennaId: selection.videoAntennaId,
        t,
      }).selectedVideoAntenna;
  const digitalVtxSystem = catalogs.digitalVtxSystems.find(
    (candidate) => candidate.id === selection.digitalVtxSystemId,
  );

  return {
    frame,
    propeller,
    motor,
    battery,
    esc,
    flightController,
    radioReceiver,
    videoTransmitter,
    gpsModule,
    buzzer,
    fpvCamera,
    videoAntenna,
    digitalVtxSystem,
    electronics,
    videoTransmitterForDependencies,
  };
}

export type BuilderMissingPrerequisiteTarget =
  | "frame"
  | "propeller"
  | "motor"
  | "battery"
  | "esc"
  | "flightController"
  | "radioReceiver"
  | "videoTransmitter";

/**
 * Returns which prerequisite is missing for a given slug, as a stable
 * identifier rather than a French sentence — used by callers that need to
 * render a localized message (see the Builder.prerequisites messages).
 */
const MISSING_PREREQUISITE_ROUTE_SLUGS: Record<
  BuilderMissingPrerequisiteTarget,
  SelectableComponentRouteSlug
> = {
  frame: "frame",
  propeller: "propeller",
  motor: "motor",
  battery: "battery",
  esc: "esc",
  flightController: "flight-controller",
  radioReceiver: "radio-receiver",
  videoTransmitter: "video-transmitter",
};

export function getMissingPrerequisiteTarget(
  slug: SelectableComponentRouteSlug,
  selected: SelectedBuilderComponents,
): BuilderMissingPrerequisiteTarget | null {
  switch (slug) {
    case "frame":
      return null;
    case "propeller":
      return selected.frame ? null : "frame";
    case "motor":
      if (!selected.frame) return "frame";
      return selected.propeller ? null : "propeller";
    case "battery":
      return selected.motor ? null : "motor";
    case "esc":
      return selected.battery ? null : "battery";
    case "flight-controller":
      if (!selected.battery) return "battery";
      return selected.esc || selected.electronics ? null : "esc";
    case "radio-receiver":
      return selected.flightController || selected.electronics
        ? null
        : "flightController";
    case "video-transmitter":
      if (!selected.battery) return "battery";
      if (!selected.flightController && !selected.electronics) {
        return "flightController";
      }
      return selected.radioReceiver ||
        selected.electronics?.aioCoveredSlugs?.has("radio-receiver")
        ? null
        : "radioReceiver";
    case "gps-module":
      if (!selected.flightController && !selected.electronics) {
        return "flightController";
      }
      if (!selected.radioReceiver) {
        return "radioReceiver";
      }
      return selected.videoTransmitter ? null : "videoTransmitter";
    case "buzzer":
      return selected.battery ? null : "battery";
    case "fpv-camera":
    case "video-antenna":
      return selected.videoTransmitterForDependencies ? null : "videoTransmitter";
    case "digital-vtx-system":
      return null;
  }
}

export function getMissingPrerequisiteMessage(
  slug: SelectableComponentRouteSlug,
  selected: SelectedBuilderComponents,
  t: CompatTranslator,
): string | null {
  const target = getMissingPrerequisiteTarget(slug, selected);
  return target
    ? t("Builder.prerequisites.selectFirst", {
        target: t(`Builder.prerequisites.targets.${target}`),
      })
    : null;
}

export function getCatalogComponentForRoute(
  slug: BuilderComponentRouteSlug,
  catalogs: BuilderCatalogs,
): BuilderCatalogComponent[] {
  switch (slug) {
    case "frame":
      return catalogs.frames;
    case "propeller":
      return catalogs.propellers;
    case "motor":
      return catalogs.motors;
    case "battery":
      return catalogs.batteries;
    case "esc":
      return catalogs.escs.filter(
        (esc) => esc.bundleMembership?.catalogStatus !== "withdrawn",
      );
    case "flight-controller":
      return catalogs.flightControllers.filter(
        (flightController) =>
          flightController.bundleMembership?.catalogStatus !== "withdrawn",
      );
    case "radio-receiver":
      return catalogs.radioReceivers;
    case "video-transmitter":
      return catalogs.videoTransmitters;
    case "gps-module":
      return catalogs.gpsModules;
    case "buzzer":
      return catalogs.buzzers;
    case "fpv-camera":
      return catalogs.fpvCameras;
    case "video-antenna":
      return catalogs.videoAntennas;
    case "digital-vtx-system":
      return catalogs.digitalVtxSystems;
  }
}

export function resolveBuilderResultLineOffer({
  line,
  catalogs,
  marketOffers,
}: {
  line: BuilderResultComponentLine;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}): BuilderPublicMarketOffer | null {
  if (line.slug === "fc-esc-stack") {
    const stack = catalogs.fcEscStacks.find(
      (candidate) => candidate.slug === line.componentSlug,
    );
    return stack
      ? (marketOffers[
          createBuilderPublicMarketOfferTargetKey("bundle", stack.id)
        ] ?? null)
      : null;
  }

  const component = getCatalogComponentForRoute(line.slug, catalogs).find(
    (candidate) => candidate.slug === line.componentSlug,
  );
  return component
    ? (marketOffers[
        createBuilderPublicMarketOfferTargetKey("component", component.id)
      ] ?? null)
    : null;
}

export function getSelectedComponentForRoute(
  slug: BuilderComponentRouteSlug,
  selected: SelectedBuilderComponents,
): BuilderCatalogComponent | undefined {
  switch (slug) {
    case "frame":
      return selected.frame;
    case "propeller":
      return selected.propeller;
    case "motor":
      return selected.motor;
    case "battery":
      return selected.battery;
    case "esc":
      return selected.esc;
    case "flight-controller":
      return selected.flightController;
    case "radio-receiver":
      return selected.radioReceiver;
    case "video-transmitter":
      return selected.videoTransmitter;
    case "gps-module":
      return selected.gpsModule;
    case "buzzer":
      return selected.buzzer;
    case "fpv-camera":
      return selected.fpvCamera;
    case "video-antenna":
      return selected.videoAntenna;
    case "digital-vtx-system":
      return selected.digitalVtxSystem;
  }
}

export function getSelectionPageState({
  slug,
  selection,
  catalogs,
  t,
}: {
  slug: SelectableComponentRouteSlug;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  t: CompatTranslator;
}): SelectionPageState {
  const route = getBuilderComponentRoute(slug);

  if (!route) {
    throw new Error(`Route builder inconnue: ${slug}`);
  }

  const selected = getSelectedBuilderComponents(selection, catalogs, t);
  const selectedEscForRules = selected.electronics
    ? { specifications: selected.electronics.escSpecifications }
    : selected.esc;
  const selectedFlightControllerForRules = selected.electronics
    ? { specifications: selected.electronics.flightControllerSpecifications }
    : selected.flightController;
  const missingPrerequisiteMessage = getMissingPrerequisiteMessage(
    slug,
    selected,
    t,
  );
  const disabledState = { route };

  if (
    selection.fcEscStackId &&
    (slug === "esc" || slug === "flight-controller")
  ) {
    const message = t("Builder.dashboard.messages.stackSelectedRemoveToSeparate");
    return {
      ...disabledState,
      isDisabled: true,
      message,
      changePrerequisiteRedirect: null,
      options: getDisabledPrerequisiteOptions({ slug, catalogs, message, t }),
    };
  }

  // A digital system replaces the standalone transmitter and antenna, and
  // the camera when it integrates one — never the radio receiver.
  const selectedDigitalVtxSystem = selection.digitalVtxSystemId
    ? catalogs.digitalVtxSystems.find(
        (candidate) => candidate.id === selection.digitalVtxSystemId,
      )
    : undefined;
  if (
    selectedDigitalVtxSystem?.specifications.includes_camera === true &&
    slug === "fpv-camera"
  ) {
    const message = t(
      "Builder.dashboard.messages.digitalVtxSystemProvidesCamera",
    );
    return {
      ...disabledState,
      isDisabled: true,
      message,
      changePrerequisiteRedirect: null,
      options: getDisabledPrerequisiteOptions({ slug, catalogs, message, t }),
    };
  }

  if (
    selection.digitalVtxSystemId &&
    (slug === "video-transmitter" || slug === "video-antenna")
  ) {
    const message = t(
      "Builder.dashboard.messages.digitalVtxSystemSelectedRemoveToSeparate",
    );
    return {
      ...disabledState,
      isDisabled: true,
      message,
      changePrerequisiteRedirect: null,
      options: getDisabledPrerequisiteOptions({ slug, catalogs, message, t }),
    };
  }

  // A whoop AIO covers its integrated receiver / VTX / soldered antenna; a
  // camera + VTX combo covers the camera; a tinywhoop frame hides GPS and
  // buzzer.
  const coveredMessage = selected.electronics?.aioCoveredSlugs?.has(slug)
    ? t("Builder.dashboard.messages.aioProvidesComponent")
    : slug === "digital-vtx-system" &&
        selected.electronics?.aioCoveredSlugs?.has("video-transmitter")
      ? t("Builder.dashboard.messages.aioHasVideoTransmitter")
    : slug === "fpv-camera" &&
        !selectedDigitalVtxSystem &&
        selected.videoTransmitter?.specifications.includes_camera === true
      ? t("Builder.dashboard.messages.videoTransmitterProvidesCamera")
      : isSlugHiddenForFrameClass(slug, selected.frame?.specifications.frame_class)
        ? t("Builder.dashboard.messages.notUsedOnFrameClass")
        : null;
  if (coveredMessage) {
    return {
      ...disabledState,
      isDisabled: true,
      message: coveredMessage,
      changePrerequisiteRedirect: null,
      options: getDisabledPrerequisiteOptions({ slug, catalogs, message: coveredMessage, t }),
    };
  }

  if (
    slug === "digital-vtx-system" &&
    (selection.videoTransmitterId || selection.videoAntennaId)
  ) {
    const message = t(
      "Builder.dashboard.messages.standaloneVideoComponentsSelected",
    );
    return {
      ...disabledState,
      isDisabled: true,
      message,
      changePrerequisiteRedirect: null,
      options: getDisabledPrerequisiteOptions({ slug, catalogs, message, t }),
    };
  }

  if (missingPrerequisiteMessage) {
    const target = getMissingPrerequisiteTarget(slug, selected);
    const targetRoute = target
      ? getBuilderComponentRoute(MISSING_PREREQUISITE_ROUTE_SLUGS[target])
      : undefined;
    return {
      ...disabledState,
      isDisabled: true,
      message: missingPrerequisiteMessage,
      changePrerequisiteRedirect: null,
      ...(target && targetRoute
        ? { missingPrerequisite: { target, path: targetRoute.path } }
        : {}),
      options: getDisabledPrerequisiteOptions({
        slug,
        catalogs,
        message: missingPrerequisiteMessage,
        t,
      }),
    };
  }

  const options = (() => {
    switch (slug) {
      case "frame":
        return catalogs.frames.map((frame) =>
          optionForComponent({
            component: frame,
            compatibilityStatus: "compatible",
            isSelected: frame.id === selection.frameId,
            compatibilityMessages: [
              t("Builder.selectionPage.compatibilityStatus.compatible"),
            ],
            incompatibilityMessages: [],
            t,
            primaryDetails: [
              { labelKey: "size", value: `${frame.specifications.wheelbase_mm} mm` },
              {
                labelKey: "maxPropeller",
                value: t("SpecValue.inches", { value: frame.specifications.max_prop_size_inches }),
              },
              {
                labelKey: "format",
                value: frame.specifications.frame_format ?? t("SpecValue.notSpecified"),
              },
            ],
            secondaryDetails: [
              {
                labelKey: "motorMount",
                value: frame.specifications.motor_mount_patterns_mm.join(", "),
              },
              {
                labelKey: "stackMount",
                value: frame.specifications.stack_mount_patterns_mm.join(", "),
              },
              {
                labelKey: "weight",
                value:
                  frame.specifications.frame_weight_grams === null
                    ? t("SpecValue.notSpecified")
                    : `${frame.specifications.frame_weight_grams} g`,
              },
            ],
          }),
        );
      case "propeller":
        return getPropellerSelectionOptions({
          selectedFrame: selected.frame,
          propellers: catalogs.propellers,
          selectedPropellerId: selection.propellerId,
          t,
        });
      case "motor":
        return getMotorSelectionOptions({
          selectedFrame: selected.frame,
          selectedPropeller: selected.propeller,
          motors: catalogs.motors,
          selectedMotorId: selection.motorId,
          t,
        });
      case "battery":
        return getBatteryOptions(selected.motor, catalogs.batteries, selection.batteryId, t);
      case "esc":
        return getEscOptions(selected.battery, catalogs.escs, selection.escId, t);
      case "flight-controller":
        return getFlightControllerOptions({
          selectedBattery: selected.battery,
          selectedEsc: selectedEscForRules,
          selectedFrame: selected.frame,
          flightControllers: catalogs.flightControllers,
          selectedFlightControllerId: selection.flightControllerId,
          t,
        });
      case "radio-receiver":
        return getRadioReceiverOptions(
          selectedFlightControllerForRules,
          catalogs.radioReceivers,
          selection.radioReceiverId,
          t,
        );
      case "video-transmitter":
        return getVideoTransmitterOptions({
          selectedBattery: selected.battery,
          selectedFlightController: selectedFlightControllerForRules,
          selectedRadioReceiver: selected.radioReceiver,
          radioReceiverIntegrated: Boolean(
            selected.electronics?.aioCoveredSlugs?.has("radio-receiver"),
          ),
          videoTransmitters: catalogs.videoTransmitters,
          selectedVideoTransmitterId: selection.videoTransmitterId,
          t,
        });
      case "gps-module":
        return getGpsOptions({
          selectedFlightController: selectedFlightControllerForRules,
          selectedRadioReceiver: selected.radioReceiver,
          selectedVideoTransmitter: selected.videoTransmitter,
          gpsModules: catalogs.gpsModules,
          selectedGpsModuleId: selection.gpsModuleId,
          t,
        });
      case "buzzer":
        return getBuzzerOptions(selected.battery, catalogs.buzzers, selection.buzzerId, t);
      case "fpv-camera":
        return getFpvCameraOptions(
          selected.frame,
          selected.videoTransmitterForDependencies,
          catalogs.fpvCameras,
          selection.fpvCameraId,
          t,
        );
      case "video-antenna":
        return getVideoAntennaOptions(
          selected.videoTransmitterForDependencies,
          catalogs.videoAntennas,
          selection.videoAntennaId,
          t,
        );
      case "digital-vtx-system":
        return catalogs.digitalVtxSystems.map((digitalVtxSystem) => {
          const compatibility = selected.frame
            ? checkFrameDigitalVtxSystemCompatibility(
                selected.frame.specifications,
                digitalVtxSystem.specifications,
              )
            : null;
          const compatibilityStatus = compatibility
            ? classifyCompatibilityResult(compatibility)
            : "compatible";
          const isCompatible = compatibilityStatus !== "incompatible";
          const resolvedMessage = compatibility
            ? resolveCompatibilityMessage(t, compatibility)
            : t("Builder.selectionPage.compatibilityStatus.compatible");

          return optionForComponent({
            component: digitalVtxSystem,
            compatibilityStatus,
            isSelected:
              isCompatible && digitalVtxSystem.id === selection.digitalVtxSystemId,
            compatibilityMessages: [resolvedMessage],
            incompatibilityMessages:
              compatibilityStatus === "compatible" ? [] : [resolvedMessage],
            t,
            primaryDetails: getFallbackPrimaryDetails(
              "digital-vtx-system",
              digitalVtxSystem,
              t,
            ),
            secondaryDetails: [
              {
                labelKey: "includesGoggles",
                value: formatBoolean(
                  digitalVtxSystem.specifications.includes_goggles,
                  t,
                ),
              },
              {
                labelKey: "latency",
                value:
                  digitalVtxSystem.specifications.latency_ms === null
                    ? t("SpecValue.notSpecified")
                    : `${digitalVtxSystem.specifications.latency_ms} ms`,
              },
              {
                labelKey: "weight",
                value:
                  digitalVtxSystem.specifications.weight_grams === null
                    ? t("SpecValue.notSpecified")
                    : `${digitalVtxSystem.specifications.weight_grams} g`,
              },
            ],
          });
        });
    }
  })();

  const hasNoCompatibleOptions =
    options.length > 0 &&
    options.every((option) => option.compatibilityStatus === "incompatible");

  let noCompatibleOptionsMessage: string | null = null;
  let changePrerequisiteRedirect: {
    prerequisiteKey: BuilderChangePrerequisiteKey;
    path: string;
  } | null = null;

  if (hasNoCompatibleOptions) {
    const prerequisiteInfo = NO_COMPATIBLE_OPTIONS_PREREQUISITE[slug];

    if (prerequisiteInfo) {
      const prerequisiteComponent: { brand: string; model: string } | undefined =
        selected[prerequisiteInfo.prerequisiteKey];

      const prerequisiteRoute = getBuilderComponentRoute(
        prerequisiteInfo.prerequisiteSlug,
      );

      if (prerequisiteComponent && prerequisiteRoute) {
        noCompatibleOptionsMessage = t(
          `Builder.noCompatibleOptions.${prerequisiteInfo.messageKey}`,
          {
            brand: prerequisiteComponent.brand,
            model: prerequisiteComponent.model,
          },
        );
        changePrerequisiteRedirect = {
          prerequisiteKey: prerequisiteInfo.prerequisiteKey,
          path: prerequisiteRoute.path,
        };
      }
    }

    if (noCompatibleOptionsMessage === null) {
      const fallbackKey = NO_COMPATIBLE_OPTIONS_FALLBACK_KEY[slug];
      noCompatibleOptionsMessage = fallbackKey
        ? t(`Builder.noCompatibleOptions.${fallbackKey}`)
        : null;
    }
  }

  return {
    ...disabledState,
    isDisabled: false,
    message: noCompatibleOptionsMessage,
    changePrerequisiteRedirect,
    options,
  };
}

export function applyBuilderSelectionChange(
  selection: BuilderSelectionIds,
  slug: SelectableComponentRouteSlug,
  componentId: string,
): BuilderSelectionIds {
  switch (slug) {
    case "frame":
      return updateSelectionAfterFrameChange(selection, componentId);
    case "propeller":
      return updateSelectionAfterPropellerChange(selection, componentId);
    case "motor":
      return updateSelectionAfterMotorChange(selection, componentId);
    case "battery":
      return updateSelectionAfterBatteryChange(selection, componentId);
    case "esc":
      return updateSelectionAfterEscChange(selection, componentId);
    case "flight-controller":
      return updateSelectionAfterFlightControllerChange(selection, componentId);
    case "radio-receiver":
      return updateSelectionAfterRadioReceiverChange(selection, componentId);
    case "video-transmitter":
      return updateSelectionAfterVideoTransmitterChange(selection, componentId);
    case "gps-module":
      return updateSelectionAfterGpsModuleChange(selection, componentId);
    case "buzzer":
      return updateSelectionAfterBuzzerChange(selection, componentId);
    case "fpv-camera":
      return updateSelectionAfterFpvCameraChange(selection, componentId);
    case "video-antenna":
      return updateSelectionAfterVideoAntennaChange(selection, componentId);
    case "digital-vtx-system":
      return { ...selection, digitalVtxSystemId: componentId };
  }
}
