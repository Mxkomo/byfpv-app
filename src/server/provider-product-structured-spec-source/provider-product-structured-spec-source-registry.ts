import type { z } from "zod";
import { BatterySpecificationsSchema } from "../../features/catalog/battery-specifications";
import { BuzzerSpecificationsSchema } from "../../features/catalog/buzzer-specifications";
import { DigitalVtxSystemSpecificationsSchema } from "../../features/catalog/digital-vtx-system-specifications";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import { FpvCameraSpecificationsSchema } from "../../features/catalog/fpv-camera-specifications";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import { GpsModuleSpecificationsSchema } from "../../features/catalog/gps-module-specifications";
import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import { RadioReceiverSpecificationsSchema } from "../../features/catalog/radio-receiver-specifications";
import { VideoAntennaSpecificationsSchema } from "../../features/catalog/video-antenna-specifications";
import { VideoTransmitterSpecificationsSchema } from "../../features/catalog/video-transmitter-specifications";
import {
  structuredSourceToExtractionSpecs,
  type ProviderProductStructuredSpecExtraction,
} from "./provider-product-structured-spec-source-adapters";
import {
  FcEscStackStructuredSpecSourceDraftSchema,
  MotorStructuredSpecSourceDraftSchema,
} from "./provider-product-structured-spec-source-schema";
import {
  STRUCTURED_SPEC_SOURCE_VERSIONS,
  type ProviderProductStructuredSpecSourceCategory,
  type ProviderProductStructuredSpecSourceDraft,
  type ProviderProductStructuredSpecSourceVersion,
} from "./provider-product-structured-spec-source-types";

export type ProviderProductStructuredSpecSourceDefinition<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
> = Readonly<{
  category: TCategory;
  sourceVersion: ProviderProductStructuredSpecSourceVersion<TCategory>;
  schema: z.ZodType<ProviderProductStructuredSpecSourceDraft<TCategory>>;
  toExtractionSpecs: (
    draft: ProviderProductStructuredSpecSourceDraft<TCategory>,
  ) => ProviderProductStructuredSpecExtraction<TCategory>;
}>;

const definitions = {
  "fc-esc-stack": {
    category: "fc-esc-stack",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["fc-esc-stack"],
    schema: FcEscStackStructuredSpecSourceDraftSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("fc-esc-stack", draft),
  },
  "flight-controller": {
    category: "flight-controller",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["flight-controller"],
    schema: FlightControllerSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("flight-controller", draft),
  },
  esc: {
    category: "esc",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS.esc,
    schema: EscSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("esc", draft),
  },
  motor: {
    category: "motor",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS.motor,
    schema: MotorStructuredSpecSourceDraftSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("motor", draft),
  },
  frame: {
    category: "frame",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS.frame,
    schema: FrameSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("frame", draft),
  },
  battery: {
    category: "battery",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS.battery,
    schema: BatterySpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("battery", draft),
  },
  propeller: {
    category: "propeller",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS.propeller,
    schema: PropellerSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("propeller", draft),
  },
  "fpv-camera": {
    category: "fpv-camera",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["fpv-camera"],
    schema: FpvCameraSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("fpv-camera", draft),
  },
  "video-transmitter": {
    category: "video-transmitter",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["video-transmitter"],
    schema: VideoTransmitterSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("video-transmitter", draft),
  },
  "video-antenna": {
    category: "video-antenna",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["video-antenna"],
    schema: VideoAntennaSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("video-antenna", draft),
  },
  "radio-receiver": {
    category: "radio-receiver",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["radio-receiver"],
    schema: RadioReceiverSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("radio-receiver", draft),
  },
  "gps-module": {
    category: "gps-module",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["gps-module"],
    schema: GpsModuleSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("gps-module", draft),
  },
  buzzer: {
    category: "buzzer",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS.buzzer,
    schema: BuzzerSpecificationsSchema,
    toExtractionSpecs: (draft) => structuredSourceToExtractionSpecs("buzzer", draft),
  },
  "digital-vtx-system": {
    category: "digital-vtx-system",
    sourceVersion: STRUCTURED_SPEC_SOURCE_VERSIONS["digital-vtx-system"],
    schema: DigitalVtxSystemSpecificationsSchema,
    toExtractionSpecs: (draft) =>
      structuredSourceToExtractionSpecs("digital-vtx-system", draft),
  },
} satisfies {
  [TCategory in ProviderProductStructuredSpecSourceCategory]:
    ProviderProductStructuredSpecSourceDefinition<TCategory>;
};

export const PROVIDER_PRODUCT_STRUCTURED_SPEC_SOURCE_REGISTRY: {
  readonly [TCategory in ProviderProductStructuredSpecSourceCategory]:
    ProviderProductStructuredSpecSourceDefinition<TCategory>;
} = Object.freeze(definitions);

export function getProviderProductStructuredSpecSourceDefinition<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
>(
  category: TCategory,
): ProviderProductStructuredSpecSourceDefinition<TCategory> {
  return PROVIDER_PRODUCT_STRUCTURED_SPEC_SOURCE_REGISTRY[category];
}

export function isProviderProductStructuredSpecSourceCategory(
  value: string,
): value is ProviderProductStructuredSpecSourceCategory {
  return Object.hasOwn(PROVIDER_PRODUCT_STRUCTURED_SPEC_SOURCE_REGISTRY, value);
}
