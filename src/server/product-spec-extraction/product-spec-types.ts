import { BUILDER_COMPONENT_ROUTE_SLUGS } from "../../features/builder/builder-component-routes";
import type { ProviderName } from "../product-ingestion/product-ingestion-types";

export const SUPPORTED_PRODUCT_SPEC_CATEGORIES = BUILDER_COMPONENT_ROUTE_SLUGS;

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
};

export type BatterySpecs = {
  cellCount?: ExtractedSpecValue<number>;
  capacityMah?: ExtractedSpecValue<number>;
  chemistry?: ExtractedSpecValue<"lipo" | "lihv">;
};

export type EscSpecs = {
  continuousCurrentA?: ExtractedSpecValue<number>;
  burstCurrentA?: ExtractedSpecValue<number>;
  inputCellMin?: ExtractedSpecValue<number>;
  inputCellMax?: ExtractedSpecValue<number>;
  architecture?: ExtractedSpecValue<"single" | "4in1">;
};

export type FlightControllerSpecs = {
  mcu?: ExtractedSpecValue<"F405" | "F411" | "F722" | "H743">;
  gyro?: ExtractedSpecValue<"BMI270" | "MPU6000" | "ICM42688" | "ICM42688P">;
  mountingPatternMm?: ExtractedSpecValue<MountingPatternMm>;
  inputCellMin?: ExtractedSpecValue<number>;
  inputCellMax?: ExtractedSpecValue<number>;
};

export type PropellerSpecs = {
  diameterIn?: ExtractedSpecValue<number>;
  pitchIn?: ExtractedSpecValue<number>;
  bladeCount?: ExtractedSpecValue<number>;
};

export type FrameSpecs = {
  supportedPropSizeIn?: ExtractedSpecValue<number>;
  wheelbaseMm?: ExtractedSpecValue<number>;
};

export type RadioReceiverSpecs = {
  protocol?: ExtractedSpecValue<RadioReceiverProtocol>;
  frequencyMhz?: ExtractedSpecValue<number>;
};

export type VideoTransmitterSpecs = {
  videoSystem?: ExtractedSpecValue<VideoSystem>;
  frequencyMhz?: ExtractedSpecValue<number>;
  outputPowerMw?: ExtractedSpecValue<number>;
  connector?: ExtractedSpecValue<RfConnector>;
};

export type FpvCameraSpecs = {
  videoSystem?: ExtractedSpecValue<VideoSystem>;
  formFactor?: ExtractedSpecValue<FpvCameraFormFactor>;
};

export type VideoAntennaSpecs = {
  frequencyMhz?: ExtractedSpecValue<number>;
  polarization?: ExtractedSpecValue<AntennaPolarization>;
  connector?: ExtractedSpecValue<RfConnector>;
};

export type GpsModuleSpecs = {
  chipset?: ExtractedSpecValue<GpsChipset>;
  communicationInterfaces?: ExtractedSpecValue<readonly GpsCommunicationInterface[]>;
};

export type BuzzerSpecs = {
  selfPowered?: ExtractedSpecValue<boolean>;
  inputVoltageMinV?: ExtractedSpecValue<number>;
  inputVoltageMaxV?: ExtractedSpecValue<number>;
};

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
  | { category: "video-antenna"; specs: VideoAntennaSpecs };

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
