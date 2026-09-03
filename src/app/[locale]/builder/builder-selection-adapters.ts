import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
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
  type BuilderComponentRouteConfig,
  type BuilderComponentRouteSlug,
} from "../../../features/builder/builder-component-routes";
import { checkFrameMotorCompatibility } from "../../../features/compatibility/frame-motor-compatibility";
import { checkFramePropellerCompatibility } from "../../../features/compatibility/frame-propeller-compatibility";
import { checkMotorPropellerCompatibility } from "../../../features/compatibility/motor-propeller-compatibility";
import {
  aggregateCompatibilityStatuses,
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import {
  getBatteryStepState,
  NO_COMPATIBLE_BATTERY_MESSAGE,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
  updateSelectionAfterPropellerChange,
  type BuilderSelectionIds,
} from "./builder-battery-selection";
import {
  getBuzzerStepState,
  NO_COMPATIBLE_BUZZER_MESSAGE,
  updateSelectionAfterBuzzerChange,
} from "./builder-buzzer-selection";
import {
  getEscStepState,
  NO_COMPATIBLE_ESC_MESSAGE,
  updateSelectionAfterBatteryChange,
} from "./builder-esc-selection";
import {
  getFlightControllerStepState,
  updateSelectionAfterEscChange,
} from "./builder-flight-controller-selection";
import {
  getFpvCameraStepState,
  NO_COMPATIBLE_FPV_CAMERA_MESSAGE,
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
  NO_COMPATIBLE_RADIO_RECEIVER_MESSAGE,
  updateSelectionAfterFlightControllerChange,
} from "./builder-radio-receiver-selection";
import {
  getVideoAntennaStepState,
  NO_COMPATIBLE_VIDEO_ANTENNA_MESSAGE,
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
  | CatalogVideoAntenna;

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
  electronics: BuilderElectronicsContext | undefined;
};

export type BuilderElectronicsContext = Readonly<{
  source: "native-stack" | "standalone";
  sourceId: string;
  escSpecifications: CatalogEsc["specifications"];
  flightControllerSpecifications: CatalogFlightController["specifications"];
}>;

export type SelectionPageOption = {
  component: BuilderCatalogComponent;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
  isSelected: boolean;
  compatibilityMessages: string[];
  incompatibilityMessages: string[];
  primaryDetails: { label: string; value: string }[];
  secondaryDetails: { label: string; value: string }[];
};

export type SelectionPageState = {
  route: BuilderComponentRouteConfig;
  title: string;
  description: string;
  searchPlaceholder: string;
  emptySearchMessage: string;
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
  changePrerequisiteRedirect: { label: string; path: string } | null;
  options: SelectionPageOption[];
};

type NoCompatibleOptionsPrerequisite = {
  changeLabel: string;
  prerequisiteSlug: BuilderComponentRouteSlug;
  prerequisiteKey: Exclude<keyof SelectedBuilderComponents, "electronics">;
  buildMessage: (prerequisiteComponent: { brand: string; model: string }) => string;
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
    changeLabel: "Changer de moteur",
    prerequisiteSlug: "motor",
    prerequisiteKey: "motor",
    buildMessage: (component) =>
      `Aucune batterie compatible avec ${component.brand} ${component.model}`,
  },
  esc: {
    changeLabel: "Changer de batterie",
    prerequisiteSlug: "battery",
    prerequisiteKey: "battery",
    buildMessage: (component) =>
      `Aucun ESC compatible avec ${component.brand} ${component.model}`,
  },
  "radio-receiver": {
    changeLabel: "Changer de contrôleur de vol",
    prerequisiteSlug: "flight-controller",
    prerequisiteKey: "flightController",
    buildMessage: (component) =>
      `Aucun récepteur radio compatible avec ${component.brand} ${component.model}`,
  },
  buzzer: {
    changeLabel: "Changer de batterie",
    prerequisiteSlug: "battery",
    prerequisiteKey: "battery",
    buildMessage: (component) =>
      `Aucun buzzer compatible avec ${component.brand} ${component.model}`,
  },
  "fpv-camera": {
    changeLabel: "Changer d’émetteur vidéo",
    prerequisiteSlug: "video-transmitter",
    prerequisiteKey: "videoTransmitter",
    buildMessage: (component) =>
      `Aucune caméra FPV compatible avec ${component.brand} ${component.model}`,
  },
  "video-antenna": {
    changeLabel: "Changer de VTX",
    prerequisiteSlug: "video-transmitter",
    prerequisiteKey: "videoTransmitter",
    buildMessage: (component) =>
      `Aucune antenne compatible avec ${component.brand} ${component.model}`,
  },
};

/** Fallback wording used only if the prerequisite component is somehow
 * unavailable when every option turns out incompatible (should not happen
 * in practice, since a prerequisite must be selected to reach this state). */
const NO_COMPATIBLE_OPTIONS_FALLBACK_MESSAGE: Partial<
  Record<BuilderComponentRouteSlug, string>
> = {
  battery: NO_COMPATIBLE_BATTERY_MESSAGE,
  esc: NO_COMPATIBLE_ESC_MESSAGE,
  "radio-receiver": NO_COMPATIBLE_RADIO_RECEIVER_MESSAGE,
  buzzer: NO_COMPATIBLE_BUZZER_MESSAGE,
  "fpv-camera": NO_COMPATIBLE_FPV_CAMERA_MESSAGE,
  "video-antenna": NO_COMPATIBLE_VIDEO_ANTENNA_MESSAGE,
};

const GENERIC_SEARCH_PLACEHOLDER = "Rechercher un composant";
const GENERIC_EMPTY_SEARCH_MESSAGE =
  "Aucun composant ne correspond à cette recherche";

const SELECTION_PAGE_TITLES = {
  frame: "Choisir une frame",
  propeller: "Choisir une hélice",
  motor: "Choisir un moteur",
  battery: "Choisir une batterie",
  esc: "Choisir un ESC",
  "flight-controller": "Choisir un contrôleur de vol",
  "radio-receiver": "Choisir un récepteur radio",
  "video-transmitter": "Choisir un émetteur vidéo",
  "gps-module": "Choisir un module GPS",
  buzzer: "Choisir un buzzer",
  "fpv-camera": "Choisir une caméra FPV",
  "video-antenna": "Choisir une antenne vidéo",
} as const satisfies Record<BuilderComponentRouteSlug, string>;

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${minCellCount}–${maxCellCount}S`;
}

function formatNullableCellRange(
  minCellCount: number | null,
  maxCellCount: number | null,
) {
  return minCellCount === null || maxCellCount === null
    ? "non communiqué"
    : formatCellRange(minCellCount, maxCellCount);
}

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}–${maxVolts} V`;
}

function formatBoolean(value: boolean) {
  return value ? "Oui" : "Non";
}

function formatDischargeRate(value: number | null) {
  return value === null ? "non communiqué" : `${value}C`;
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

function compatibleMessages(messages: string[]) {
  return messages.length > 0 ? messages : ["Compatible"];
}

function optionForComponent({
  component,
  compatibilityStatus,
  isSelected,
  compatibilityMessages,
  incompatibilityMessages,
  primaryDetails,
  secondaryDetails,
}: {
  component: BuilderCatalogComponent;
  compatibilityStatus: CompatibilityStatus;
  isSelected: boolean;
  compatibilityMessages: string[];
  incompatibilityMessages: string[];
  primaryDetails: { label: string; value: string }[];
  secondaryDetails: { label: string; value: string }[];
}): SelectionPageOption {
  const isCompatible = compatibilityStatus !== "incompatible";

  return {
    component,
    compatibilityStatus,
    isCompatible,
    isDisabled: !isCompatible,
    isSelected,
    compatibilityMessages: compatibleMessages(compatibilityMessages),
    incompatibilityMessages,
    primaryDetails,
    secondaryDetails,
  };
}

function getDisabledPrerequisiteOptions({
  slug,
  catalogs,
  message,
}: {
  slug: BuilderComponentRouteSlug;
  catalogs: BuilderCatalogs;
  message: string;
}): SelectionPageOption[] {
  return getCatalogComponentForRoute(slug, catalogs).map((component) =>
    optionForComponent({
      component,
      compatibilityStatus: "incompatible",
      isSelected: false,
      compatibilityMessages: [],
      incompatibilityMessages: [message],
      primaryDetails: getFallbackPrimaryDetails(slug, component),
      secondaryDetails: [],
    }),
  );
}

function getFallbackPrimaryDetails(
  slug: BuilderComponentRouteSlug,
  component: BuilderCatalogComponent,
) {
  switch (slug) {
    case "frame": {
      const frame = component as CatalogFrame;

      return [
        { label: "Taille", value: `${frame.specifications.wheelbase_mm} mm` },
        {
          label: "Hélice max",
          value: `${frame.specifications.max_prop_size_inches} pouces`,
        },
        {
          label: "Format",
          value: frame.specifications.frame_format ?? "Non communiqué",
        },
      ];
    }
    case "propeller": {
      const propeller = component as CatalogPropeller;

      return [
        {
          label: "Diamètre",
          value: `${propeller.specifications.diameter_inches} pouces`,
        },
        {
          label: "Pas",
          value:
            propeller.specifications.pitch_inches === null
              ? "Non communiqué"
              : `${propeller.specifications.pitch_inches} pouces`,
        },
        { label: "Pales", value: String(propeller.specifications.blade_count) },
      ];
    }
    case "motor": {
      const motor = component as CatalogMotor;

      return [
        {
          label: "Stator",
          value:
            `${motor.specifications.stator_width_mm}x` +
            `${motor.specifications.stator_height_mm} mm`,
        },
        { label: "KV", value: `${motor.specifications.kv} KV` },
        { label: "Montage", value: `${motor.specifications.mount_pattern_mm} mm` },
      ];
    }
    case "battery": {
      const battery = component as CatalogBattery;

      return [
        { label: "Cellules", value: `${battery.specifications.cell_count}S` },
        { label: "Capacité", value: `${battery.specifications.capacity_mah} mAh` },
        { label: "Connecteur", value: battery.specifications.connector_type },
      ];
    }
    case "esc": {
      const specifications = component.specifications;
      if (!("esc_type" in specifications)) return [];

      return [
        { label: "Type", value: specifications.esc_type },
        { label: "Courant", value: `${specifications.continuous_current_amps} A` },
        {
          label: "Plage batterie",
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
        { label: "MCU", value: specifications.mcu },
        {
          label: "UART",
          value:
            specifications.uart_count === null
              ? "Non communiqué"
              : String(specifications.uart_count),
        },
        {
          label: "Montage",
          value: `${specifications.mount_pattern_mm} mm`,
        },
      ];
    }
    case "radio-receiver": {
      const radioReceiver = component as CatalogRadioReceiver;

      return [
        { label: "Protocole", value: radioReceiver.specifications.radio_protocol },
        { label: "Fréquence", value: radioReceiver.specifications.frequency_band },
        { label: "Connexion FC", value: radioReceiver.specifications.fc_connection },
      ];
    }
    case "video-transmitter": {
      const videoTransmitter = component as CatalogVideoTransmitter;

      return [
        { label: "Système", value: videoTransmitter.specifications.video_system },
        { label: "Fréquence", value: videoTransmitter.specifications.frequency_band },
        {
          label: "Puissance",
          value: `${videoTransmitter.specifications.max_output_power_mw} mW`,
        },
      ];
    }
    case "gps-module": {
      const gpsModule = component as CatalogGpsModule;

      return [
        { label: "Type", value: gpsModule.specifications.module_type },
        { label: "Connexion FC", value: gpsModule.specifications.fc_connection },
        {
          label: "UART requis",
          value: `${gpsModule.specifications.uart_count_required} UART`,
        },
      ];
    }
    case "buzzer": {
      const buzzer = component as CatalogBuzzer;

      return [
        { label: "Type", value: buzzer.specifications.buzzer_type },
        {
          label: "Plage cellules",
          value: formatNullableCellRange(
            buzzer.specifications.min_battery_cells,
            buzzer.specifications.max_battery_cells,
          ),
        },
        { label: "Niveau sonore", value: `${buzzer.specifications.sound_level_db} dB` },
      ];
    }
    case "fpv-camera": {
      const fpvCamera = component as CatalogFpvCamera;

      return [
        { label: "Système", value: fpvCamera.specifications.video_system },
        {
          label: "Capteur",
          value: fpvCamera.specifications.sensor_type ?? "non communiqué",
        },
        { label: "Résolution", value: fpvCamera.specifications.video_resolution },
      ];
    }
    case "video-antenna": {
      const videoAntenna = component as CatalogVideoAntenna;

      return [
        { label: "Fréquence", value: videoAntenna.specifications.frequency_band },
        { label: "Connecteur", value: videoAntenna.specifications.connector_type },
        { label: "Polarisation", value: videoAntenna.specifications.polarization },
      ];
    }
  }
}

export function getPropellerSelectionOptions({
  selectedFrame,
  propellers,
  selectedPropellerId,
}: {
  selectedFrame: CatalogFrame | undefined;
  propellers: CatalogPropeller[];
  selectedPropellerId: string;
}): SelectionPageOption[] {
  if (!selectedFrame) {
    return [];
  }

  return propellers.map((propeller) => {
    const compatibility = checkFramePropellerCompatibility(
      selectedFrame.specifications,
      propeller.specifications,
    );
    const compatibilityStatus = classifyCompatibilityResult(compatibility);
    const isCompatible = compatibilityStatus !== "incompatible";

    return optionForComponent({
      component: propeller,
      compatibilityStatus,
      isSelected: isCompatible && propeller.id === selectedPropellerId,
      compatibilityMessages: [compatibility.message],
      incompatibilityMessages:
        compatibilityStatus === "compatible" ? [] : [compatibility.message],
      primaryDetails: [
        {
          label: "Diamètre",
          value: `${propeller.specifications.diameter_inches} pouces`,
        },
        {
          label: "Pas",
          value:
            propeller.specifications.pitch_inches === null
              ? "Non communiqué"
              : `${propeller.specifications.pitch_inches} pouces`,
        },
        {
          label: "Pales",
          value: String(propeller.specifications.blade_count),
        },
      ],
      secondaryDetails: [
        {
          label: "Montage",
          value: propeller.specifications.mount_type ?? "Non communiqué",
        },
        {
          label: "Trou d’axe",
          value:
            propeller.specifications.shaft_hole_mm === null
              ? "Non communiqué"
              : `${propeller.specifications.shaft_hole_mm} mm`,
        },
        {
          label: "Matériau",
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
}: {
  selectedFrame: CatalogFrame | undefined;
  selectedPropeller: CatalogPropeller | undefined;
  motors: CatalogMotor[];
  selectedMotorId: string;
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
    const compatibilityStatus = aggregateCompatibilityStatuses([
      classifyCompatibilityResult(frameCompatibility),
      classifyCompatibilityResult(propellerCompatibility),
    ]);
    const isCompatible = compatibilityStatus !== "incompatible";
    const incompatibilityMessages = [
      frameCompatibility.compatible ? null : frameCompatibility.message,
      propellerCompatibility.compatible ? null : propellerCompatibility.message,
    ].filter((message): message is string => Boolean(message));

    return optionForComponent({
      component: motor,
      compatibilityStatus,
      isSelected: isCompatible && motor.id === selectedMotorId,
      compatibilityMessages: [
        frameCompatibility.message,
        propellerCompatibility.message,
      ],
      incompatibilityMessages,
      primaryDetails: [
        {
          label: "Stator",
          value: `${motor.specifications.stator_width_mm}x${motor.specifications.stator_height_mm} mm`,
        },
        { label: "KV", value: `${motor.specifications.kv} KV` },
        { label: "Montage", value: `${motor.specifications.mount_pattern_mm} mm` },
      ],
      secondaryDetails: [
        {
          label: "Montage hélice",
          value: motor.specifications.propeller_mount_type ?? "Non communiqué",
        },
        {
          label: "Plage batterie",
          value: formatCellRange(
            motor.specifications.min_battery_cells,
            motor.specifications.max_battery_cells,
          ),
        },
        { label: "Poids", value: `${motor.specifications.motor_weight_grams} g` },
      ],
    });
  });
}

function getBatteryOptions(
  selectedMotor: CatalogMotor | undefined,
  batteries: CatalogBattery[],
  selectedBatteryId: string,
) {
  return getBatteryStepState({
    selectedMotor,
    batteries,
    selectedBatteryId,
  }).batteryOptions.map((option) =>
    optionForComponent({
      component: option.battery,
      compatibilityStatus: option.compatibilityStatus,
      isSelected: option.isCompatible && option.battery.id === selectedBatteryId,
      compatibilityMessages: [option.compatibility.message],
      incompatibilityMessages:
        option.compatibilityStatus === "compatible"
          ? []
          : [option.compatibility.message],
      primaryDetails: [
        { label: "Cellules", value: `${option.battery.specifications.cell_count}S` },
        {
          label: "Capacité",
          value: `${option.battery.specifications.capacity_mah} mAh`,
        },
        { label: "Connecteur", value: option.battery.specifications.connector_type },
      ],
      secondaryDetails: [
        { label: "Chimie", value: option.battery.specifications.chemistry },
        {
          label: "Décharge",
          value:
            `${formatDischargeRate(option.battery.specifications.continuous_discharge_c)} continu / ` +
            `${formatDischargeRate(option.battery.specifications.burst_discharge_c)} burst`,
        },
        {
          label: "Poids",
          value: `${option.battery.specifications.battery_weight_grams} g`,
        },
      ],
    }),
  );
}

function getEscOptions(
  selectedBattery: CatalogBattery | undefined,
  escs: CatalogEsc[],
  selectedEscId: string,
) {
  return getEscStepState({
    selectedBattery,
    escs,
    selectedEscId,
  }).escOptions.map((option) =>
    optionForComponent({
      component: option.esc,
      compatibilityStatus: option.compatibilityStatus,
      isSelected: option.isCompatible && option.esc.id === selectedEscId,
      compatibilityMessages: [option.compatibility.message],
      incompatibilityMessages:
        option.compatibilityStatus === "compatible"
          ? []
          : [option.compatibility.message],
      primaryDetails: [
        { label: "Type", value: option.esc.specifications.esc_type },
        {
          label: "Courant",
          value: `${option.esc.specifications.continuous_current_amps} A`,
        },
        {
          label: "Plage batterie",
          value: formatCellRange(
            option.esc.specifications.min_battery_cells,
            option.esc.specifications.max_battery_cells,
          ),
        },
      ],
      secondaryDetails: [
        { label: "Montage", value: `${option.esc.specifications.mount_pattern_mm} mm` },
        { label: "Firmware", value: option.esc.specifications.firmware },
        { label: "Poids", value: `${option.esc.specifications.esc_weight_grams} g` },
      ],
    }),
  );
}

function getFlightControllerOptions({
  selectedBattery,
  selectedEsc,
  flightControllers,
  selectedFlightControllerId,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedEsc: Pick<CatalogEsc, "specifications"> | undefined;
  flightControllers: CatalogFlightController[];
  selectedFlightControllerId: string;
}) {
  return getFlightControllerStepState({
    selectedBattery,
    selectedEsc,
    flightControllers,
    selectedFlightControllerId,
  }).flightControllerOptions.map((option) =>
    optionForComponent({
      component: option.flightController,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible &&
        option.flightController.id === selectedFlightControllerId,
      compatibilityMessages: [
        option.batteryCompatibility.message,
        option.escCompatibility.message,
      ],
      incompatibilityMessages: option.incompatibilityMessages,
      primaryDetails: [
        { label: "MCU", value: option.flightController.specifications.mcu },
        {
          label: "UART",
          value:
            option.flightController.specifications.uart_count === null
              ? "Non communiqué"
              : String(option.flightController.specifications.uart_count),
        },
        {
          label: "Montage",
          value: `${option.flightController.specifications.mount_pattern_mm} mm`,
        },
      ],
      secondaryDetails: [
        { label: "Gyro", value: option.flightController.specifications.gyro },
        {
          label: "Sorties moteur",
          value: String(option.flightController.specifications.motor_output_count),
        },
        {
          label: "Firmware",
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
) {
  return getRadioReceiverStepState({
    selectedFlightController,
    radioReceivers,
    selectedRadioReceiverId,
  }).radioReceiverOptions.map((option) =>
    optionForComponent({
      component: option.radioReceiver,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible && option.radioReceiver.id === selectedRadioReceiverId,
      compatibilityMessages: [option.compatibility.message],
      incompatibilityMessages:
        option.compatibilityStatus === "compatible"
          ? []
          : [option.compatibility.message],
      primaryDetails: [
        { label: "Protocole", value: option.radioReceiver.specifications.radio_protocol },
        { label: "Fréquence", value: option.radioReceiver.specifications.frequency_band },
        { label: "Connexion FC", value: option.radioReceiver.specifications.fc_connection },
      ],
      secondaryDetails: [
        {
          label: "UART requis",
          value: String(option.radioReceiver.specifications.uart_count_required),
        },
        {
          label: "Diversité",
          value:
            option.radioReceiver.specifications.diversity_type ??
            "non communiqué",
        },
        {
          label: "Tension",
          value: formatVoltageRange(
            option.radioReceiver.specifications.min_input_voltage_volts,
            option.radioReceiver.specifications.max_input_voltage_volts,
          ),
        },
      ],
    }),
  );
}

function getVideoTransmitterOptions({
  selectedBattery,
  selectedFlightController,
  selectedRadioReceiver,
  videoTransmitters,
  selectedVideoTransmitterId,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  videoTransmitters: CatalogVideoTransmitter[];
  selectedVideoTransmitterId: string;
}) {
  return getVideoTransmitterStepState({
    selectedBattery,
    selectedFlightController,
    selectedRadioReceiver,
    videoTransmitters,
    selectedVideoTransmitterId,
  }).videoTransmitterOptions.map((option) =>
    optionForComponent({
      component: option.videoTransmitter,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible &&
        option.videoTransmitter.id === selectedVideoTransmitterId,
      compatibilityMessages: [
        option.batteryCompatibility.message,
        option.uartBudgetCompatibility.message,
      ],
      incompatibilityMessages: option.incompatibilityMessages,
      primaryDetails: [
        { label: "Système", value: option.videoTransmitter.specifications.video_system },
        { label: "Fréquence", value: option.videoTransmitter.specifications.frequency_band },
        {
          label: "Puissance",
          value: `${option.videoTransmitter.specifications.max_output_power_mw} mW`,
        },
      ],
      secondaryDetails: [
        {
          label: "Plage batterie",
          value: formatNullableCellRange(
            option.videoTransmitter.specifications.min_battery_cells,
            option.videoTransmitter.specifications.max_battery_cells,
          ),
        },
        {
          label: "UART requis",
          value:
            option.videoTransmitter.specifications.uart_count_required ===
            null
              ? "non communiqué"
              : String(
                  option.videoTransmitter.specifications.uart_count_required,
                ),
        },
        {
          label: "Connecteur antenne",
          value:
            option.videoTransmitter.specifications.antenna_connector ??
            "non communiqué",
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
}: {
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  gpsModules: CatalogGpsModule[];
  selectedGpsModuleId: string;
}) {
  return getGpsModuleStepState({
    selectedFlightController,
    selectedRadioReceiver,
    selectedVideoTransmitter,
    gpsModules,
    selectedGpsModuleId,
  }).gpsModuleOptions.map((option) =>
    optionForComponent({
      component: option.gpsModule,
      compatibilityStatus: option.compatibilityStatus,
      isSelected: option.isCompatible && option.gpsModule.id === selectedGpsModuleId,
      compatibilityMessages: [option.compatibility.message],
      incompatibilityMessages: option.incompatibilityMessages,
      primaryDetails: [
        { label: "Type", value: option.gpsModule.specifications.module_type },
        { label: "Connexion FC", value: option.gpsModule.specifications.fc_connection },
        {
          label: "UART requis",
          value: `${option.gpsModule.specifications.uart_count_required} UART`,
        },
      ],
      secondaryDetails: [
        {
          label: "Constellations",
          value: option.gpsModule.specifications.supported_constellations,
        },
        {
          label: "Fréquence",
          value:
            option.gpsModule.specifications.update_rate_hz === null
              ? "Non communiqué"
              : `${option.gpsModule.specifications.update_rate_hz} Hz`,
        },
        {
          label: "Poids",
          value:
            option.gpsModule.specifications.gps_weight_grams === null
              ? "Non communiqué"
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
      compatibilityMessages: [option.compatibility.message],
      incompatibilityMessages: option.incompatibilityMessages,
      primaryDetails: [
        { label: "Type", value: option.buzzer.specifications.buzzer_type },
        {
          label: "Plage cellules",
          value: formatNullableCellRange(
            option.buzzer.specifications.min_battery_cells,
            option.buzzer.specifications.max_battery_cells,
          ),
        },
        {
          label: "Niveau sonore",
          value:
            option.buzzer.specifications.sound_level_db === null
              ? "Non communiqué"
              : `${option.buzzer.specifications.sound_level_db} dB`,
        },
      ],
      secondaryDetails: [
        {
          label: "Interface",
          value:
            option.buzzer.specifications.control_interface ??
            "Non communiqué",
        },
        {
          label: "Autonome",
          value: formatBoolean(option.buzzer.specifications.self_powered),
        },
        {
          label: "Poids",
          value:
            option.buzzer.specifications.buzzer_weight_grams === null
              ? "Non communiqué"
              : `${option.buzzer.specifications.buzzer_weight_grams} g`,
        },
      ],
    }),
  );
}

function getFpvCameraOptions(
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined,
  fpvCameras: CatalogFpvCamera[],
  selectedFpvCameraId: string,
) {
  return getFpvCameraStepState({
    selectedVideoTransmitter,
    fpvCameras,
    selectedFpvCameraId,
  }).fpvCameraOptions.map((option) =>
    optionForComponent({
      component: option.fpvCamera,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible && option.fpvCamera.id === selectedFpvCameraId,
      compatibilityMessages: [option.compatibility.message],
      incompatibilityMessages: option.incompatibilityMessages,
      primaryDetails: [
        { label: "Système", value: option.fpvCamera.specifications.video_system },
        {
          label: "Capteur",
          value:
            option.fpvCamera.specifications.sensor_type ?? "non communiqué",
        },
        { label: "Résolution", value: option.fpvCamera.specifications.video_resolution },
      ],
      secondaryDetails: [
        {
          label: "Format",
          value:
            option.fpvCamera.specifications.camera_format ??
            "non communiqué",
        },
        {
          label: "Champ de vision",
          value:
            option.fpvCamera.specifications.field_of_view_degrees === null
              ? "non communiqué"
              : `${option.fpvCamera.specifications.field_of_view_degrees}°`,
        },
        {
          label: "Poids",
          value:
            option.fpvCamera.specifications.camera_weight_grams === null
              ? "non communiqué"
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
) {
  return getVideoAntennaStepState({
    selectedVideoTransmitter,
    videoAntennas,
    selectedVideoAntennaId,
  }).videoAntennaOptions.map((option) =>
    optionForComponent({
      component: option.videoAntenna,
      compatibilityStatus: option.compatibilityStatus,
      isSelected:
        option.isCompatible &&
        option.videoAntenna.id === selectedVideoAntennaId,
      compatibilityMessages: [option.compatibility.message],
      incompatibilityMessages: option.incompatibilityMessages,
      primaryDetails: [
        { label: "Fréquence", value: option.videoAntenna.specifications.frequency_band },
        { label: "Connecteur", value: option.videoAntenna.specifications.connector_type },
        { label: "Polarisation", value: option.videoAntenna.specifications.polarization },
      ],
      secondaryDetails: [
        { label: "Gain", value: `${option.videoAntenna.specifications.gain_dbi} dBi` },
        {
          label: "VSWR",
          value:
            option.videoAntenna.specifications.vswr === null
              ? "non communiqué"
              : String(option.videoAntenna.specifications.vswr),
        },
        { label: "Poids", value: `${option.videoAntenna.specifications.antenna_weight_grams} g` },
      ],
    }),
  );
}

export function getSelectedBuilderComponents(
  selection: BuilderSelectionIds,
  catalogs: BuilderCatalogs,
): SelectedBuilderComponents {
  const nativeStack = catalogs.fcEscStacks.find(
    (stack) => stack.id === selection.fcEscStackId,
  );
  const frame = catalogs.frames.find((item) => item.id === selection.frameId);
  const propeller = getPropellerSelectionOptions({
    selectedFrame: frame,
    propellers: catalogs.propellers,
    selectedPropellerId: selection.propellerId,
  }).find((option) => option.isSelected)?.component as
    | CatalogPropeller
    | undefined;
  const motor = getMotorSelectionOptions({
    selectedFrame: frame,
    selectedPropeller: propeller,
    motors: catalogs.motors,
    selectedMotorId: selection.motorId,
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
    flightControllers: catalogs.flightControllers,
    selectedFlightControllerId: selection.flightControllerId,
  }).selectedFlightController;
  const flightController = standaloneFlightController;
  const flightControllerForDependencies = electronics
    ? { specifications: electronics.flightControllerSpecifications }
    : standaloneFlightController;
  const radioReceiver = getRadioReceiverStepState({
    selectedFlightController: flightControllerForDependencies,
    radioReceivers: catalogs.radioReceivers,
    selectedRadioReceiverId: selection.radioReceiverId,
  }).selectedRadioReceiver;
  const videoTransmitter = getVideoTransmitterStepState({
    selectedBattery: battery,
    selectedFlightController: flightControllerForDependencies,
    selectedRadioReceiver: radioReceiver,
    videoTransmitters: catalogs.videoTransmitters,
    selectedVideoTransmitterId: selection.videoTransmitterId,
  }).selectedVideoTransmitter;
  const gpsModule = getGpsModuleStepState({
    selectedFlightController: flightControllerForDependencies,
    selectedRadioReceiver: radioReceiver,
    selectedVideoTransmitter: videoTransmitter,
    gpsModules: catalogs.gpsModules,
    selectedGpsModuleId: selection.gpsModuleId,
  }).selectedGpsModule;
  const buzzer = getBuzzerStepState({
    selectedBattery: battery,
    buzzers: catalogs.buzzers,
    selectedBuzzerId: selection.buzzerId,
  }).selectedBuzzer;
  const fpvCamera = getFpvCameraStepState({
    selectedVideoTransmitter: videoTransmitter,
    fpvCameras: catalogs.fpvCameras,
    selectedFpvCameraId: selection.fpvCameraId,
  }).selectedFpvCamera;
  const videoAntenna = getVideoAntennaStepState({
    selectedVideoTransmitter: videoTransmitter,
    videoAntennas: catalogs.videoAntennas,
    selectedVideoAntennaId: selection.videoAntennaId,
  }).selectedVideoAntenna;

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
    electronics,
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
export function getMissingPrerequisiteTarget(
  slug: BuilderComponentRouteSlug,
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
      return selected.radioReceiver ? null : "radioReceiver";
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
      return selected.videoTransmitter ? null : "videoTransmitter";
  }
}

const MISSING_PREREQUISITE_LABELS_FR: Record<
  BuilderMissingPrerequisiteTarget,
  string
> = {
  frame: "une frame",
  propeller: "une hélice",
  motor: "un moteur",
  battery: "une batterie",
  esc: "un ESC",
  flightController: "un contrôleur de vol",
  radioReceiver: "un récepteur radio",
  videoTransmitter: "un émetteur vidéo",
};

export function getMissingPrerequisiteMessage(
  slug: BuilderComponentRouteSlug,
  selected: SelectedBuilderComponents,
): string | null {
  const target = getMissingPrerequisiteTarget(slug, selected);
  return target
    ? `Sélectionne d’abord ${MISSING_PREREQUISITE_LABELS_FR[target]}.`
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
  }
}

export function getSelectionPageState({
  slug,
  selection,
  catalogs,
}: {
  slug: BuilderComponentRouteSlug;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): SelectionPageState {
  const route = getBuilderComponentRoute(slug);

  if (!route) {
    throw new Error(`Route builder inconnue: ${slug}`);
  }

  const selected = getSelectedBuilderComponents(selection, catalogs);
  const selectedEscForRules = selected.electronics
    ? { specifications: selected.electronics.escSpecifications }
    : selected.esc;
  const selectedFlightControllerForRules = selected.electronics
    ? { specifications: selected.electronics.flightControllerSpecifications }
    : selected.flightController;
  const missingPrerequisiteMessage = getMissingPrerequisiteMessage(slug, selected);
  const disabledState = {
    route,
    title: SELECTION_PAGE_TITLES[slug],
    description:
      "Sélectionne un composant du catalogue. La sélection applique les cascades existantes.",
    searchPlaceholder:
      slug === "frame" ? "Rechercher une frame" : GENERIC_SEARCH_PLACEHOLDER,
    emptySearchMessage:
      slug === "frame"
        ? "Aucune frame ne correspond à cette recherche"
        : GENERIC_EMPTY_SEARCH_MESSAGE,
  };

  if (
    selection.fcEscStackId &&
    (slug === "esc" || slug === "flight-controller")
  ) {
    const message =
      "Une stack FC + ESC est sélectionnée. Retirez-la pour choisir ces composants séparément.";
    return {
      ...disabledState,
      isDisabled: true,
      message,
      changePrerequisiteRedirect: null,
      options: getDisabledPrerequisiteOptions({ slug, catalogs, message }),
    };
  }

  if (missingPrerequisiteMessage) {
    return {
      ...disabledState,
      isDisabled: true,
      message: missingPrerequisiteMessage,
      changePrerequisiteRedirect: null,
      options: getDisabledPrerequisiteOptions({
        slug,
        catalogs,
        message: missingPrerequisiteMessage,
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
            compatibilityMessages: ["Compatible"],
            incompatibilityMessages: [],
            primaryDetails: [
              { label: "Taille", value: `${frame.specifications.wheelbase_mm} mm` },
              {
                label: "Hélice max",
                value: `${frame.specifications.max_prop_size_inches} pouces`,
              },
              {
                label: "Format",
                value: frame.specifications.frame_format ?? "Non communiqué",
              },
            ],
            secondaryDetails: [
              {
                label: "Montage moteur",
                value: frame.specifications.motor_mount_patterns_mm.join(", "),
              },
              {
                label: "Montage stack",
                value: frame.specifications.stack_mount_patterns_mm.join(", "),
              },
              {
                label: "Poids",
                value:
                  frame.specifications.frame_weight_grams === null
                    ? "Non communiqué"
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
        });
      case "motor":
        return getMotorSelectionOptions({
          selectedFrame: selected.frame,
          selectedPropeller: selected.propeller,
          motors: catalogs.motors,
          selectedMotorId: selection.motorId,
        });
      case "battery":
        return getBatteryOptions(selected.motor, catalogs.batteries, selection.batteryId);
      case "esc":
        return getEscOptions(selected.battery, catalogs.escs, selection.escId);
      case "flight-controller":
        return getFlightControllerOptions({
          selectedBattery: selected.battery,
          selectedEsc: selectedEscForRules,
          flightControllers: catalogs.flightControllers,
          selectedFlightControllerId: selection.flightControllerId,
        });
      case "radio-receiver":
        return getRadioReceiverOptions(
          selectedFlightControllerForRules,
          catalogs.radioReceivers,
          selection.radioReceiverId,
        );
      case "video-transmitter":
        return getVideoTransmitterOptions({
          selectedBattery: selected.battery,
          selectedFlightController: selectedFlightControllerForRules,
          selectedRadioReceiver: selected.radioReceiver,
          videoTransmitters: catalogs.videoTransmitters,
          selectedVideoTransmitterId: selection.videoTransmitterId,
        });
      case "gps-module":
        return getGpsOptions({
          selectedFlightController: selectedFlightControllerForRules,
          selectedRadioReceiver: selected.radioReceiver,
          selectedVideoTransmitter: selected.videoTransmitter,
          gpsModules: catalogs.gpsModules,
          selectedGpsModuleId: selection.gpsModuleId,
        });
      case "buzzer":
        return getBuzzerOptions(selected.battery, catalogs.buzzers, selection.buzzerId);
      case "fpv-camera":
        return getFpvCameraOptions(
          selected.videoTransmitter,
          catalogs.fpvCameras,
          selection.fpvCameraId,
        );
      case "video-antenna":
        return getVideoAntennaOptions(
          selected.videoTransmitter,
          catalogs.videoAntennas,
          selection.videoAntennaId,
        );
    }
  })();

  const hasNoCompatibleOptions =
    options.length > 0 &&
    options.every((option) => option.compatibilityStatus === "incompatible");

  let noCompatibleOptionsMessage: string | null = null;
  let changePrerequisiteRedirect: { label: string; path: string } | null = null;

  if (hasNoCompatibleOptions) {
    const prerequisiteInfo = NO_COMPATIBLE_OPTIONS_PREREQUISITE[slug];

    if (prerequisiteInfo) {
      const prerequisiteComponent: { brand: string; model: string } | undefined =
        selected[prerequisiteInfo.prerequisiteKey];

      const prerequisiteRoute = getBuilderComponentRoute(
        prerequisiteInfo.prerequisiteSlug,
      );

      if (prerequisiteComponent && prerequisiteRoute) {
        noCompatibleOptionsMessage = prerequisiteInfo.buildMessage(prerequisiteComponent);
        changePrerequisiteRedirect = {
          label: prerequisiteInfo.changeLabel,
          path: prerequisiteRoute.path,
        };
      }
    }

    if (noCompatibleOptionsMessage === null) {
      noCompatibleOptionsMessage = NO_COMPATIBLE_OPTIONS_FALLBACK_MESSAGE[slug] ?? null;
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
  slug: BuilderComponentRouteSlug,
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
  }
}
