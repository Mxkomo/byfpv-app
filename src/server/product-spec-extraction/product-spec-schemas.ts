import { z } from "zod";

const ExtractedSpecConfidenceSchema = z.enum(["high", "medium", "low"]);

const extracted = <T extends z.ZodType>(value: T) =>
  z
    .object({
      value,
      confidence: ExtractedSpecConfidenceSchema,
      evidence: z.string(),
    })
    .strict();

const ExtractedNumberSpecSchema = extracted(z.number());
const ExtractedStringSpecSchema = extracted(z.string());
const ExtractedNullableStringSpecSchema = extracted(z.string().nullable());

export const BatteryExtractionSpecsSchema = z
  .object({
    cellCount: ExtractedNumberSpecSchema.optional(),
    capacityMah: ExtractedNumberSpecSchema.optional(),
    chemistry: extracted(z.enum(["lipo", "lihv"])).optional(),
    chemistryText: ExtractedStringSpecSchema.optional(),
    continuousDischargeC: ExtractedNumberSpecSchema.optional(),
    burstDischargeC: ExtractedNumberSpecSchema.optional(),
    connectorType: ExtractedStringSpecSchema.optional(),
    batteryWeightGrams: ExtractedNumberSpecSchema.optional(),
  })
  .strict();

export const EscExtractionSpecsSchema = z
  .object({
    continuousCurrentA: ExtractedNumberSpecSchema.optional(),
    burstCurrentA: ExtractedNumberSpecSchema.optional(),
    inputCellMin: ExtractedNumberSpecSchema.optional(),
    inputCellMax: ExtractedNumberSpecSchema.optional(),
    architecture: extracted(z.enum(["single", "4in1"])).optional(),
    escType: ExtractedStringSpecSchema.optional(),
    motorOutputCount: ExtractedNumberSpecSchema.optional(),
    mountPatternMm: ExtractedStringSpecSchema.optional(),
    firmware: ExtractedStringSpecSchema.optional(),
    powerConnectorType: ExtractedStringSpecSchema.optional(),
    escWeightGrams: ExtractedNumberSpecSchema.optional(),
  })
  .strict();

export const FlightControllerExtractionSpecsSchema = z
  .object({
    mcu: extracted(z.enum(["F405", "F411", "F722", "H743"])).optional(),
    gyro: extracted(
      z.enum(["BMI270", "MPU6000", "ICM42688", "ICM42688P"]),
    ).optional(),
    mountingPatternMm: extracted(
      z
        .object({
          widthMm: z.number(),
          heightMm: z.number(),
        })
        .strict(),
    ).optional(),
    inputCellMin: ExtractedNumberSpecSchema.optional(),
    inputCellMax: ExtractedNumberSpecSchema.optional(),
    controllerType: ExtractedStringSpecSchema.optional(),
    mcuText: ExtractedStringSpecSchema.optional(),
    gyroText: ExtractedStringSpecSchema.optional(),
    uartCount: ExtractedNumberSpecSchema.optional(),
    motorOutputCount: ExtractedNumberSpecSchema.optional(),
    mountPatternMmText: ExtractedStringSpecSchema.optional(),
    firmware: ExtractedStringSpecSchema.optional(),
    hasOsd: extracted(z.boolean()).optional(),
    blackboxStorageMb: ExtractedNumberSpecSchema.optional(),
    hasBarometer: extracted(z.boolean()).optional(),
    fcWeightGrams: ExtractedNumberSpecSchema.optional(),
  })
  .strict();

export const FrameExtractionSpecsSchema = z
  .object({
    supportedPropSizeIn: ExtractedNumberSpecSchema.optional(),
    wheelbaseMm: ExtractedNumberSpecSchema.optional(),
    motorMountPatternsMm: extracted(z.array(z.string())).optional(),
    stackMountPatternsMm: extracted(z.array(z.string())).optional(),
    cameraWidthsMm: extracted(z.array(z.number())).optional(),
    frameWeightGrams: ExtractedNumberSpecSchema.optional(),
    frameFormat: ExtractedStringSpecSchema.optional(),
  })
  .strict();

export const MotorExtractionSpecsSchema = z
  .object({
    kv: ExtractedNumberSpecSchema.optional(),
    statorDiameterMm: ExtractedNumberSpecSchema.optional(),
    statorHeightMm: ExtractedNumberSpecSchema.optional(),
    mountPatternMm: ExtractedStringSpecSchema.optional(),
    propellerMountType: ExtractedNullableStringSpecSchema.optional(),
    shaftDiameterMm: ExtractedNumberSpecSchema.optional(),
    motorWeightGrams: ExtractedNumberSpecSchema.optional(),
    inputCellMin: ExtractedNumberSpecSchema.optional(),
    inputCellMax: ExtractedNumberSpecSchema.optional(),
  })
  .strict();

export const PropellerExtractionSpecsSchema = z
  .object({
    diameterIn: ExtractedNumberSpecSchema.optional(),
    pitchIn: ExtractedNumberSpecSchema.optional(),
    bladeCount: ExtractedNumberSpecSchema.optional(),
    shaftHoleMm: ExtractedNumberSpecSchema.optional(),
    hubThicknessMm: ExtractedNumberSpecSchema.optional(),
    material: ExtractedStringSpecSchema.optional(),
    mountType: ExtractedStringSpecSchema.optional(),
    propellerWeightGrams: ExtractedNumberSpecSchema.optional(),
  })
  .strict();

export const FpvCameraExtractionSpecsSchema = z
  .object({
    videoSystem: extracted(
      z.enum(["analog", "dji", "walksnail", "hdzero"]),
    ).optional(),
    videoSystemText: ExtractedStringSpecSchema.optional(),
    formFactor: extracted(z.enum(["nano", "micro", "mini"])).optional(),
    cameraType: ExtractedStringSpecSchema.optional(),
    sensorType: ExtractedStringSpecSchema.optional(),
    aspectRatio: ExtractedStringSpecSchema.optional(),
    videoResolution: ExtractedStringSpecSchema.optional(),
    frameRateFps: ExtractedNumberSpecSchema.optional(),
    fieldOfViewDegrees: ExtractedNumberSpecSchema.optional(),
    minInputVoltageVolts: ExtractedNumberSpecSchema.optional(),
    maxInputVoltageVolts: ExtractedNumberSpecSchema.optional(),
    cameraFormat: ExtractedStringSpecSchema.optional(),
    cameraWidthMm: ExtractedNumberSpecSchema.optional(),
    lowLightSupported: extracted(z.boolean()).optional(),
    cameraWeightGrams: ExtractedNumberSpecSchema.optional(),
  })
  .strict();
