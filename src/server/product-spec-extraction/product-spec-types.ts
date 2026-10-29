import type {
  IntegratedRadioReceiverSpecifications,
  IntegratedVideoTransmitterSpecifications,
} from "../../features/catalog/aio-integrated-specifications";
import { BUILDER_COMPONENT_ROUTE_SLUGS } from "../../features/builder/builder-component-routes";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type { ProviderName } from "../product-ingestion/product-ingestion-types";

export const SUPPORTED_PRODUCT_SPEC_CATEGORIES = [
  ...BUILDER_COMPONENT_ROUTE_SLUGS,
  "fc-esc-stack",
] as const;

export type SupportedProductSpecCategory =
  (typeof SUPPORTED_PRODUCT_SPEC_CATEGORIES)[number];

export type ExtractedSpecConfidence = "high" | "medium" | "low";

export type ExtractedSpecValue<T> = {
  value: T;
  confidence: ExtractedSpecConfidence;
  evidence: string;
};

export type MountingPatternMm = {
  widthMm: number;
  heightMm: number;
};

export type VideoSystem = "analog" | "dji" | "walksnail" | "hdzero";

export type RfConnector = "sma" | "rp-sma" | "mmcx" | "u.fl";

export type AntennaPolarization = "rhcp" | "lhcp" | "linear";

export type RadioReceiverProtocol =
  | "elrs"
  | "crossfire"
  | "tracer"
  | "frsky"
  | "ghost";

export type FpvCameraFormFactor = "nano" | "micro" | "mini";

export type GpsChipset = "M10" | "M10Q" | "M8N" | "M9N";

export type GpsCommunicationInterface = "uart" | "i2c" | "can";

export type MotorSpecs = {
  kv?: ExtractedSpecValue<number>;
  statorDiameterMm?: ExtractedSpecValue<number>;
  statorHeightMm?: ExtractedSpecValue<number>;
  mountPatternMm?: ExtractedSpecValue<string>;
  // Nullable value (not just an absent key): distinguishes "confirmed absent
  // in the structured source" from "never extracted at all" — see
  // structuredSourceToExtractionSpecs's motor case.
  propellerMountType?: ExtractedSpecValue<string | null>;
  shaftDiameterMm?: ExtractedSpecValue<number>;
  motorWeightGrams?: ExtractedSpecValue<number>;
  inputCellMin?: ExtractedSpecValue<number>;
  inputCellMax?: ExtractedSpecValue<number>;
};

export type BatterySpecs = {
  cellCount?: ExtractedSpecValue<number>;
  capacityMah?: ExtractedSpecValue<number>;
  chemistry?: ExtractedSpecValue<"lipo" | "lihv">;
  chemistryText?: ExtractedSpecValue<string>;
  continuousDischargeC?: ExtractedSpecValue<number>;
  burstDischargeC?: ExtractedSpecValue<number>;
  connectorType?: ExtractedSpecValue<string>;
  batteryWeightGrams?: ExtractedSpecValue<number>;
};

export type EscSpecs = {
  continuousCurrentA?: ExtractedSpecValue<number>;
  burstCurrentA?: ExtractedSpecValue<number>;
  inputCellMin?: ExtractedSpecValue<number>;
  inputCellMax?: ExtractedSpecValue<number>;
  architecture?: ExtractedSpecValue<"single" | "4in1">;
  escType?: ExtractedSpecValue<string>;
  motorOutputCount?: ExtractedSpecValue<number>;
  mountPatternMm?: ExtractedSpecValue<string>;
  firmware?: ExtractedSpecValue<string>;
  powerConnectorType?: ExtractedSpecValue<string>;
  escWeightGrams?: ExtractedSpecValue<number>;
};

export type FlightControllerSpecs = {
  mcu?: ExtractedSpecValue<"F405" | "F411" | "F722" | "H743">;
  gyro?: ExtractedSpecValue<"BMI270" | "MPU6000" | "ICM42688" | "ICM42688P">;
  mountingPatternMm?: ExtractedSpecValue<MountingPatternMm>;
  inputCellMin?: ExtractedSpecValue<number>;
  inputCellMax?: ExtractedSpecValue<number>;
  controllerType?: ExtractedSpecValue<string>;
  mcuText?: ExtractedSpecValue<string>;
  gyroText?: ExtractedSpecValue<string>;
  uartCount?: ExtractedSpecValue<number>;
  motorOutputCount?: ExtractedSpecValue<number>;
  mountPatternMmText?: ExtractedSpecValue<string>;
  firmware?: ExtractedSpecValue<string>;
  hasOsd?: ExtractedSpecValue<boolean>;
  blackboxStorageMb?: ExtractedSpecValue<number>;
  hasBarometer?: ExtractedSpecValue<boolean>;
  fcWeightGrams?: ExtractedSpecValue<number>;
};

export type PropellerSpecs = {
  diameterIn?: ExtractedSpecValue<number>;
  pitchIn?: ExtractedSpecValue<number>;
  bladeCount?: ExtractedSpecValue<number>;
  shaftHoleMm?: ExtractedSpecValue<number>;
  hubThicknessMm?: ExtractedSpecValue<number>;
  material?: ExtractedSpecValue<string>;
  mountType?: ExtractedSpecValue<string>;
  propellerWeightGrams?: ExtractedSpecValue<number>;
};

export type FrameSpecs = {
  supportedPropSizeIn?: ExtractedSpecValue<number>;
  wheelbaseMm?: ExtractedSpecValue<number>;
  motorMountPatternsMm?: ExtractedSpecValue<string[]>;
  stackMountPatternsMm?: ExtractedSpecValue<string[]>;
  cameraWidthsMm?: ExtractedSpecValue<number[]>;
  frameWeightGrams?: ExtractedSpecValue<number>;
  frameFormat?: ExtractedSpecValue<string>;
};

export type RadioReceiverSpecs = {
  protocol?: ExtractedSpecValue<RadioReceiverProtocol>;
  frequencyMhz?: ExtractedSpecValue<number>;
  receiverType?: ExtractedSpecValue<string>;
  radioProtocolText?: ExtractedSpecValue<string>;
  frequencyBandText?: ExtractedSpecValue<string>;
  fcConnection?: ExtractedSpecValue<string>;
  uartCountRequired?: ExtractedSpecValue<number>;
  telemetrySupported?: ExtractedSpecValue<boolean>;
  diversityType?: ExtractedSpecValue<string>;
  antennaCount?: ExtractedSpecValue<number>;
  minInputVoltageVolts?: ExtractedSpecValue<number>;
  maxInputVoltageVolts?: ExtractedSpecValue<number>;
  failsafeSupported?: ExtractedSpecValue<boolean>;
  receiverWeightGrams?: ExtractedSpecValue<number>;
};

export type VideoTransmitterSpecs = {
  videoSystem?: ExtractedSpecValue<VideoSystem>;
  videoSystemText?: ExtractedSpecValue<string>;
  frequencyMhz?: ExtractedSpecValue<number>;
  outputPowerMw?: ExtractedSpecValue<number>;
  connector?: ExtractedSpecValue<RfConnector>;
  transmitterType?: ExtractedSpecValue<string>;
  frequencyBandText?: ExtractedSpecValue<string>;
  channelCount?: ExtractedSpecValue<number>;
  minBatteryCells?: ExtractedSpecValue<number>;
  maxBatteryCells?: ExtractedSpecValue<number>;
  fcConnection?: ExtractedSpecValue<string>;
  uartCountRequired?: ExtractedSpecValue<number>;
  antennaConnectorText?: ExtractedSpecValue<string>;
  pitModeSupported?: ExtractedSpecValue<boolean>;
  microphoneSupported?: ExtractedSpecValue<boolean>;
  vtxWeightGrams?: ExtractedSpecValue<number>;
};

export type FpvCameraSpecs = {
  videoSystem?: ExtractedSpecValue<VideoSystem>;
  videoSystemText?: ExtractedSpecValue<string>;
  formFactor?: ExtractedSpecValue<FpvCameraFormFactor>;
  cameraType?: ExtractedSpecValue<string>;
  sensorType?: ExtractedSpecValue<string>;
  aspectRatio?: ExtractedSpecValue<string>;
  videoResolution?: ExtractedSpecValue<string>;
  frameRateFps?: ExtractedSpecValue<number>;
  fieldOfViewDegrees?: ExtractedSpecValue<number>;
  minInputVoltageVolts?: ExtractedSpecValue<number>;
  maxInputVoltageVolts?: ExtractedSpecValue<number>;
  cameraFormat?: ExtractedSpecValue<string>;
  cameraWidthMm?: ExtractedSpecValue<number>;
  lowLightSupported?: ExtractedSpecValue<boolean>;
  cameraWeightGrams?: ExtractedSpecValue<number>;
};

export type DigitalVtxSystemSpecs = {
  systemBrand?: ExtractedSpecValue<string>;
  systemGeneration?: ExtractedSpecValue<string>;
  includesAirUnit?: ExtractedSpecValue<boolean>;
  includesGoggles?: ExtractedSpecValue<boolean>;
  includesAntenna?: ExtractedSpecValue<boolean>;
  maxResolution?: ExtractedSpecValue<string>;
  latencyMs?: ExtractedSpecValue<number>;
  weightGrams?: ExtractedSpecValue<number>;
  mountPatternMm?: ExtractedSpecValue<string>;
  compatibleGoggles?: ExtractedSpecValue<string>;
};

export type VideoAntennaSpecs = {
  frequencyMhz?: ExtractedSpecValue<number>;
  polarization?: ExtractedSpecValue<AntennaPolarization>;
  connector?: ExtractedSpecValue<RfConnector>;
  antennaType?: ExtractedSpecValue<string>;
  frequencyBandText?: ExtractedSpecValue<string>;
  polarizationText?: ExtractedSpecValue<string>;
  connectorTypeText?: ExtractedSpecValue<string>;
  gainDbi?: ExtractedSpecValue<number>;
  impedanceOhms?: ExtractedSpecValue<number>;
  vswr?: ExtractedSpecValue<number>;
  maxInputPowerWatts?: ExtractedSpecValue<number>;
  cableLengthMm?: ExtractedSpecValue<number>;
  antennaLengthMm?: ExtractedSpecValue<number>;
  mountingStyle?: ExtractedSpecValue<string>;
  weatherResistant?: ExtractedSpecValue<boolean>;
  antennaWeightGrams?: ExtractedSpecValue<number>;
};

export type GpsModuleSpecs = {
  chipset?: ExtractedSpecValue<GpsChipset>;
  communicationInterfaces?: ExtractedSpecValue<readonly GpsCommunicationInterface[]>;
  moduleType?: ExtractedSpecValue<string>;
  fcConnectionText?: ExtractedSpecValue<string>;
  uartCountRequired?: ExtractedSpecValue<number>;
  supportedConstellationsText?: ExtractedSpecValue<string>;
  updateRateHz?: ExtractedSpecValue<number>;
  positionAccuracyMeters?: ExtractedSpecValue<number>;
  coldStartTimeSeconds?: ExtractedSpecValue<number>;
  hotStartTimeSeconds?: ExtractedSpecValue<number>;
  minInputVoltageVolts?: ExtractedSpecValue<number>;
  maxInputVoltageVolts?: ExtractedSpecValue<number>;
  compassSupported?: ExtractedSpecValue<boolean>;
  antennaTypeText?: ExtractedSpecValue<string>;
  gpsWeightGrams?: ExtractedSpecValue<number>;
};

export type BuzzerSpecs = {
  selfPowered?: ExtractedSpecValue<boolean>;
  inputVoltageMinV?: ExtractedSpecValue<number>;
  inputVoltageMaxV?: ExtractedSpecValue<number>;
  buzzerType?: ExtractedSpecValue<string>;
  powerSourceText?: ExtractedSpecValue<string>;
  minBatteryCells?: ExtractedSpecValue<number>;
  maxBatteryCells?: ExtractedSpecValue<number>;
  controlInterface?: ExtractedSpecValue<string>;
  backupBatteryCapacityMah?: ExtractedSpecValue<number>;
  backupRuntimeMinutes?: ExtractedSpecValue<number>;
  soundLevelDb?: ExtractedSpecValue<number>;
  lostModelAlarmSupported?: ExtractedSpecValue<boolean>;
  lowVoltageAlarmSupported?: ExtractedSpecValue<boolean>;
  mountingStyle?: ExtractedSpecValue<string>;
  buzzerWeightGrams?: ExtractedSpecValue<number>;
};

export type FcEscStackCanonicalSpecs = {
  draftSourceVersion?: "fc-esc-stack-draft-v1";
  bundleType?: "fc-esc-stack";
  integrationMode?: "two-board-stack" | "aio";
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  mountPatternMm?: string;
  fcEscConnection?: string;
  stackHeightMm?: number | null;
  totalWeightGrams?: number;
  items?: {
    flightController: FlightControllerSpecifications;
    esc: EscSpecifications;
    radioReceiver?: IntegratedRadioReceiverSpecifications;
    videoTransmitter?: IntegratedVideoTransmitterSpecifications;
  };
};

export type FcEscStackAutomaticSpecs = {
  bundleType?: ExtractedSpecValue<"fc-esc-stack">;
  integrationMode?: ExtractedSpecValue<"two-board-stack" | "aio">;
  mountPatternMm?: ExtractedSpecValue<string>;
  fcEscConnection?: ExtractedSpecValue<string>;
  totalWeightGrams?: ExtractedSpecValue<number>;
  dimensionsMm?: ExtractedSpecValue<string>;
  becOutputs?: ExtractedSpecValue<readonly string[]>;
  flightController?: FlightControllerSpecs;
  esc?: EscSpecs;
};

export type FcEscStackSpecs =
  | FcEscStackCanonicalSpecs
  | FcEscStackAutomaticSpecs;

export type ProductSpecExtractionInput = {
  category: SupportedProductSpecCategory;
  title: string | null;
  rawPayload?: Record<string, unknown>;
};

export type ProductSpecExtractionResult =
  | { category: "frame"; specs: FrameSpecs }
  | { category: "motor"; specs: MotorSpecs }
  | { category: "propeller"; specs: PropellerSpecs }
  | { category: "battery"; specs: BatterySpecs }
  | { category: "esc"; specs: EscSpecs }
  | { category: "flight-controller"; specs: FlightControllerSpecs }
  | { category: "radio-receiver"; specs: RadioReceiverSpecs }
  | { category: "video-transmitter"; specs: VideoTransmitterSpecs }
  | { category: "gps-module"; specs: GpsModuleSpecs }
  | { category: "buzzer"; specs: BuzzerSpecs }
  | { category: "fpv-camera"; specs: FpvCameraSpecs }
  | { category: "video-antenna"; specs: VideoAntennaSpecs }
  | { category: "digital-vtx-system"; specs: DigitalVtxSystemSpecs }
  | { category: "fc-esc-stack"; specs: FcEscStackSpecs };

export type ProviderProductForSpecExtraction = {
  id: string;
  provider: ProviderName;
  externalProductId: string;
  title: string | null;
  rawPayload: Record<string, unknown>;
  classificationCategory: SupportedProductSpecCategory;
};

export type ProductSpecExtractionRepository = {
  getProductsToExtract(input: {
    limit: number;
    extractorVersion: string;
  }): Promise<ProviderProductForSpecExtraction[]>;
  saveExtraction(input: {
    providerProductId: string;
    result: ProductSpecExtractionResult;
    extractedAt: Date;
    extractorVersion: string;
  }): Promise<void>;
};

export type ProductSpecExtractionBatchSummary = {
  processedCount: number;
  extractedProductCount: number;
  emptyExtractionCount: number;
  extractedSpecCount: number;
  skippedUnsupportedCategoryCount: number;
};
