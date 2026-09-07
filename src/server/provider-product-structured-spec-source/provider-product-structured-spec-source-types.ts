import type { ProviderProductStructuredSpecExtraction } from "./provider-product-structured-spec-source-adapters";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import type { BuzzerSpecifications } from "../../features/catalog/buzzer-specifications";
import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type { FpvCameraSpecifications } from "../../features/catalog/fpv-camera-specifications";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type { GpsModuleSpecifications } from "../../features/catalog/gps-module-specifications";
import type { PropellerSpecifications } from "../../features/catalog/propeller-specifications";
import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import type { MotorStructuredSpecSourceDraft } from "./provider-product-structured-spec-source-schema";

export const STRUCTURED_SPEC_SOURCE_VERSIONS = Object.freeze({
  "fc-esc-stack": "fc-esc-stack-draft-v1",
  "flight-controller": "flight-controller-draft-v1",
  esc: "esc-draft-v1",
  motor: "motor-draft-v1",
  frame: "frame-draft-v1",
  battery: "battery-draft-v1",
  propeller: "propeller-draft-v1",
  "fpv-camera": "fpv-camera-draft-v1",
  "video-transmitter": "video-transmitter-draft-v1",
  "video-antenna": "video-antenna-draft-v1",
  "radio-receiver": "radio-receiver-draft-v1",
  "gps-module": "gps-module-draft-v1",
  buzzer: "buzzer-draft-v1",
  "digital-vtx-system": "digital-vtx-system-draft-v1",
} as const);

export type ProviderProductStructuredSpecSourceCategory =
  keyof typeof STRUCTURED_SPEC_SOURCE_VERSIONS;

export type ProviderProductStructuredSpecSourceVersion<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
> = (typeof STRUCTURED_SPEC_SOURCE_VERSIONS)[TCategory];

export const FC_ESC_STACK_STRUCTURED_SPEC_SOURCE_VERSION =
  STRUCTURED_SPEC_SOURCE_VERSIONS["fc-esc-stack"];
export const FC_ESC_STACK_STRUCTURED_SPEC_CATEGORY = "fc-esc-stack" as const;

export type FcEscStackStructuredSpecSourceDraft = Readonly<{
  draftSourceVersion: typeof FC_ESC_STACK_STRUCTURED_SPEC_SOURCE_VERSION;
  bundleType: typeof FC_ESC_STACK_STRUCTURED_SPEC_CATEGORY;
  integrationMode: "two-board-stack" | "aio";
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  mountPatternMm: string;
  fcEscConnection: string;
  stackHeightMm: number | null;
  totalWeightGrams: number;
  items: Readonly<{
    flightController: FlightControllerSpecifications;
    esc: EscSpecifications;
  }>;
}>;

export type ProviderProductStructuredSpecSourceDraftMap = Readonly<{
  "fc-esc-stack": FcEscStackStructuredSpecSourceDraft;
  "flight-controller": FlightControllerSpecifications;
  esc: EscSpecifications;
  motor: MotorStructuredSpecSourceDraft;
  frame: FrameSpecifications;
  battery: BatterySpecifications;
  propeller: PropellerSpecifications;
  "fpv-camera": FpvCameraSpecifications;
  "video-transmitter": VideoTransmitterSpecifications;
  "video-antenna": VideoAntennaSpecifications;
  "radio-receiver": RadioReceiverSpecifications;
  "gps-module": GpsModuleSpecifications;
  buzzer: BuzzerSpecifications;
  "digital-vtx-system": DigitalVtxSystemSpecifications;
}>;

export type ProviderProductStructuredSpecSourceDraft<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
> = ProviderProductStructuredSpecSourceDraftMap[TCategory];

export type ProviderProductStructuredSpecSource<
  TCategory extends ProviderProductStructuredSpecSourceCategory = ProviderProductStructuredSpecSourceCategory,
> = Readonly<{
  id: string;
  providerProductId: string;
  category: TCategory;
  sourceVersion: ProviderProductStructuredSpecSourceVersion<TCategory>;
  revision: number;
  currentExtractionId: string | null;
  sourceSnapshotId: string | null;
  frameConfigurationResolutionEventId?: string | null;
  specs: ProviderProductStructuredSpecSourceDraft<TCategory>;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}>;

export type SaveProviderProductStructuredSpecSourceInput<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
> = Readonly<{
  providerProductId: string;
  category: TCategory;
  draft: unknown;
  createdBy?: string | null;
  sourceSnapshotId?: string | null;
  expectedSourceContext?: ProviderProductStructuredSpecSourceExpectedContext;
  frameConfigurationResolutionEventId?: string | null;
}>;

export type ProviderProductStructuredSpecSourceExpectedContext = Readonly<{
  sourceSnapshotId: string;
  automaticExtractionId: string;
  structuredSourceRevision: number | null;
}>;

export type SaveFcEscStackStructuredSpecSourceInput = Omit<
  SaveProviderProductStructuredSpecSourceInput<"fc-esc-stack">,
  "category"
>;

export type SaveProviderProductStructuredSpecSourceResult<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
> = Readonly<{
  source: ProviderProductStructuredSpecSource<TCategory>;
  extractionId: string;
  extractorVersion: string;
  changed: boolean;
}>;

export type SaveFcEscStackStructuredSpecSourceResult =
  SaveProviderProductStructuredSpecSourceResult<"fc-esc-stack">;

export type SaveProviderProductStructuredSpecSourceRepositoryInput<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
> = Readonly<{
  providerProductId: string;
  category: TCategory;
  sourceVersion: ProviderProductStructuredSpecSourceVersion<TCategory>;
  draft: ProviderProductStructuredSpecSourceDraft<TCategory>;
  extractionSpecs: ProviderProductStructuredSpecExtraction<TCategory>;
  createdBy: string | null;
  extractedAt: Date;
  extractorVersion: string;
  sourceSnapshotId: string | null;
  expectedSourceContext?: ProviderProductStructuredSpecSourceExpectedContext;
  /** Create an audit revision even when the technical payload is unchanged. */
  forceRevision?: boolean;
  frameConfigurationResolutionEventId?: string | null;
}>;

export type ProviderProductStructuredSpecSourceRepository = Readonly<{
  getSource<TCategory extends ProviderProductStructuredSpecSourceCategory>(
    providerProductId: string,
    category: TCategory,
  ): Promise<ProviderProductStructuredSpecSource<TCategory> | null>;
  saveSourceAndExtraction<
    TCategory extends ProviderProductStructuredSpecSourceCategory,
  >(
    input: SaveProviderProductStructuredSpecSourceRepositoryInput<TCategory>,
  ): Promise<SaveProviderProductStructuredSpecSourceResult<TCategory>>;

  /** Compatibility facade kept while FC+ESC callers migrate to the generic API. */
  getFcEscStackSource(
    providerProductId: string,
  ): Promise<ProviderProductStructuredSpecSource<"fc-esc-stack"> | null>;
  /** Compatibility facade kept while FC+ESC callers migrate to the generic API. */
  saveFcEscStackSourceAndExtraction(input: Omit<
    SaveProviderProductStructuredSpecSourceRepositoryInput<"fc-esc-stack">,
    "category" | "sourceVersion"
  >): Promise<SaveFcEscStackStructuredSpecSourceResult>;
}>;
