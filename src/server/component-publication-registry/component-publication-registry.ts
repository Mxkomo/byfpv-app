import {
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { BatterySpecificationsSchema } from "../../features/catalog/battery-specifications";
import { BuzzerSpecificationsSchema } from "../../features/catalog/buzzer-specifications";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import { FpvCameraSpecificationsSchema } from "../../features/catalog/fpv-camera-specifications";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import { GpsModuleSpecificationsSchema } from "../../features/catalog/gps-module-specifications";
import { MotorSpecificationsSchema } from "../../features/catalog/motor-specifications";
import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import { RadioReceiverSpecificationsSchema } from "../../features/catalog/radio-receiver-specifications";
import { DigitalVtxSystemSpecificationsSchema } from "../../features/catalog/digital-vtx-system-specifications";
import { VideoAntennaSpecificationsSchema } from "../../features/catalog/video-antenna-specifications";
import { VideoTransmitterSpecificationsSchema } from "../../features/catalog/video-transmitter-specifications";
import {
  publishBatteryProviderProduct,
} from "../battery-publication/battery-publication";
import {
  publishFpvCameraProviderProduct,
} from "../fpv-camera-publication/fpv-camera-publication";
import {
  publishVideoTransmitterProviderProduct,
} from "../generic-component-publication-configs/video-transmitter-publication";
import {
  publishVideoAntennaProviderProduct,
} from "../generic-component-publication-configs/video-antenna-publication";
import {
  publishRadioReceiverProviderProduct,
} from "../generic-component-publication-configs/radio-receiver-publication";
import {
  publishGpsModuleProviderProduct,
} from "../generic-component-publication-configs/gps-module-publication";
import {
  publishBuzzerProviderProduct,
} from "../generic-component-publication-configs/buzzer-publication";
import {
  publishDigitalVtxSystemProviderProduct,
} from "../generic-component-publication-configs/digital-vtx-system-publication";
import { publishEscProviderProduct } from "../esc-publication/esc-publication";
import { publishFlightControllerProviderProduct } from "../flight-controller-publication/flight-controller-publication";
import { publishFrameProviderProduct } from "../frame-publication/frame-publication";
import { publishMotorProviderProduct } from "../motor-publication/motor-publication";
import { publishPropellerProviderProduct } from "../propeller-publication/propeller-publication";
import { ComponentPublicationRegistryError } from "./component-publication-registry-errors";
import type {
  AnyAvailableComponentPublicationCategoryDefinition,
  ComponentPublicationCategoryDefinition,
  ComponentPublicationCategoryRegistry,
} from "./component-publication-registry-types";

export const COMPONENT_PUBLICATION_CATEGORY_REGISTRY: Readonly<ComponentPublicationCategoryRegistry> =
  Object.freeze({
    frame: {
      status: "available",
      category: "frame",
      specificationsSchema: FrameSpecificationsSchema,
      publish: publishFrameProviderProduct,
    },
    propeller: {
      status: "available",
      category: "propeller",
      specificationsSchema: PropellerSpecificationsSchema,
      publish: publishPropellerProviderProduct,
    },
    motor: {
      status: "available",
      category: "motor",
      specificationsSchema: MotorSpecificationsSchema,
      publish: publishMotorProviderProduct,
    },
    battery: {
      status: "available",
      category: "battery",
      specificationsSchema: BatterySpecificationsSchema,
      publish: publishBatteryProviderProduct,
    },
    esc: {
      status: "available",
      category: "esc",
      specificationsSchema: EscSpecificationsSchema,
      publish: publishEscProviderProduct,
    },
    "flight-controller": {
      status: "available",
      category: "flight-controller",
      specificationsSchema: FlightControllerSpecificationsSchema,
      publish: publishFlightControllerProviderProduct,
    },
    "radio-receiver": {
      status: "available",
      category: "radio-receiver",
      specificationsSchema: RadioReceiverSpecificationsSchema,
      publish: publishRadioReceiverProviderProduct,
    },
    "video-transmitter": {
      status: "available",
      category: "video-transmitter",
      specificationsSchema: VideoTransmitterSpecificationsSchema,
      publish: publishVideoTransmitterProviderProduct,
    },
    "gps-module": {
      status: "available",
      category: "gps-module",
      specificationsSchema: GpsModuleSpecificationsSchema,
      publish: publishGpsModuleProviderProduct,
    },
    buzzer: {
      status: "available",
      category: "buzzer",
      specificationsSchema: BuzzerSpecificationsSchema,
      publish: publishBuzzerProviderProduct,
    },
    "fpv-camera": {
      status: "available",
      category: "fpv-camera",
      specificationsSchema: FpvCameraSpecificationsSchema,
      publish: publishFpvCameraProviderProduct,
    },
    "video-antenna": {
      status: "available",
      category: "video-antenna",
      specificationsSchema: VideoAntennaSpecificationsSchema,
      publish: publishVideoAntennaProviderProduct,
    },
    "digital-vtx-system": {
      status: "available",
      category: "digital-vtx-system",
      specificationsSchema: DigitalVtxSystemSpecificationsSchema,
      publish: publishDigitalVtxSystemProviderProduct,
    },
  } satisfies ComponentPublicationCategoryRegistry);

export function getComponentPublicationCategoryDefinition<
  K extends BuilderComponentRouteSlug,
>(category: K): ComponentPublicationCategoryRegistry[K] {
  return COMPONENT_PUBLICATION_CATEGORY_REGISTRY[category];
}

export function resolveComponentPublicationCategoryDefinition(
  value: unknown,
): ComponentPublicationCategoryDefinition {
  if (
    typeof value !== "string" ||
    !isBuilderComponentRouteSlug(value)
  ) {
    throw new ComponentPublicationRegistryError(
      "invalid-category",
      "Categorie de publication invalide.",
    );
  }

  return getComponentPublicationCategoryDefinition(value);
}

export function requireAvailableComponentPublicationCategoryDefinition(
  value: unknown,
): AnyAvailableComponentPublicationCategoryDefinition {
  const definition = resolveComponentPublicationCategoryDefinition(value);

  if (definition.status !== "available") {
    throw new ComponentPublicationRegistryError(
      "publication-unavailable",
      "Publication indisponible pour cette categorie.",
    );
  }

  return definition;
}
