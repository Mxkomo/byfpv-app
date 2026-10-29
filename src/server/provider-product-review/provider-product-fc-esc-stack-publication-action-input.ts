import { z } from "zod";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type {
  ParsedProviderProductFcEscStackPublicationActionInput,
  ProviderProductFcEscStackPublicationActionIssue,
} from "./provider-product-fc-esc-stack-publication-action-types";

const FORM_FIELDS = [
  "providerProductId",
  "bundleType",
  "integrationMode",
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "mountPatternMm",
  "fcEscConnection",
  "stackHeightMm",
  "totalWeightGrams",
  "fcControllerType",
  "fcMcu",
  "fcGyro",
  "fcUartCount",
  "fcMotorOutputCount",
  "fcMinBatteryCells",
  "fcMaxBatteryCells",
  "fcMountPatternMm",
  "fcFirmware",
  "fcHasOsd",
  "fcBlackboxStorageMb",
  "fcHasBarometer",
  "fcWeightGrams",
  "escType",
  "escMotorOutputCount",
  "escContinuousCurrentAmps",
  "escBurstCurrentAmps",
  "escMinBatteryCells",
  "escMaxBatteryCells",
  "escMountPatternMm",
  "escFirmware",
  "escPowerConnectorType",
  "escWeightGrams",
  // Whoop AIO: the plug on the board, and the receiver / VTX it carries.
  // Each group is emitted as a bundle item only when its first field is
  // filled (radio protocol, video system).
  "fcBatteryConnector",
  "rxRadioProtocol",
  "rxFrequencyBand",
  "rxTelemetrySupported",
  "rxAntennaCount",
  "vtxVideoSystem",
  "vtxFrequencyBand",
  "vtxMaxOutputPowerMw",
  "vtxAntennaConnector",
  "vtxIncludesAntenna",
] as const;

const FORM_FIELD_SET = new Set<string>(FORM_FIELDS);
const NUMERIC_TEXT_PATTERN =
  /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;

const requiredText = z.string().trim().min(1);
const finiteNumericText = z
  .string()
  .trim()
  .regex(NUMERIC_TEXT_PATTERN)
  .transform((value) => Number(value.replace(",", ".")))
  .pipe(z.number().finite());
const integerText = finiteNumericText.pipe(z.number().int());
const booleanText = z
  .enum(["true", "false"])
  .transform((value) => value === "true");
const optionalText = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  z.string().trim().min(1).nullable(),
);
const optionalBooleanText = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  booleanText.nullable(),
);
const optionalHttpUrl = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  z
    .string()
    .trim()
    .refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    })
    .nullable(),
);
const optionalNumericText = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  finiteNumericText.nullable(),
);
const optionalIntegerText = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  integerText.nullable(),
);

const FormSchema = z
  .object({
    providerProductId: requiredText,
    bundleType: z.literal("fc-esc-stack"),
    integrationMode: z.enum(["two-board-stack", "aio"]),
    brand: requiredText,
    model: requiredText,
    slug: requiredText,
    description: optionalText,
    imageUrl: optionalHttpUrl,
    mountPatternMm: requiredText,
    fcEscConnection: requiredText,
    stackHeightMm: optionalNumericText,
    totalWeightGrams: finiteNumericText,
    fcControllerType: requiredText,
    fcMcu: requiredText,
    fcGyro: requiredText,
    fcUartCount: optionalIntegerText,
    fcMotorOutputCount: integerText,
    fcMinBatteryCells: integerText,
    fcMaxBatteryCells: integerText,
    fcMountPatternMm: requiredText,
    fcFirmware: requiredText,
    fcHasOsd: booleanText,
    fcBlackboxStorageMb: optionalIntegerText,
    fcHasBarometer: booleanText,
    fcWeightGrams: finiteNumericText,
    escType: requiredText,
    escMotorOutputCount: integerText,
    escContinuousCurrentAmps: finiteNumericText,
    // Optional: some ESCs only publish a continuous current.
    escBurstCurrentAmps: optionalNumericText,
    escMinBatteryCells: integerText,
    escMaxBatteryCells: integerText,
    escMountPatternMm: requiredText,
    escFirmware: requiredText,
    // Optional: on a whoop AIO the battery plugs into the board
    // (fcBatteryConnector), not into an ESC lead.
    escPowerConnectorType: optionalText,
    escWeightGrams: finiteNumericText,
    fcBatteryConnector: optionalText,
    rxRadioProtocol: optionalText,
    rxFrequencyBand: optionalText,
    rxTelemetrySupported: optionalBooleanText,
    rxAntennaCount: optionalIntegerText,
    vtxVideoSystem: optionalText,
    vtxFrequencyBand: optionalText,
    vtxMaxOutputPowerMw: optionalNumericText,
    vtxAntennaConnector: optionalText,
    vtxIncludesAntenna: optionalBooleanText,
  })
  .strict();

export class ProviderProductFcEscStackPublicationActionInputError extends Error {
  readonly code = "invalid-input" as const;
  readonly issues: readonly ProviderProductFcEscStackPublicationActionIssue[];

  constructor(
    issues: readonly ProviderProductFcEscStackPublicationActionIssue[],
  ) {
    super("Les valeurs du formulaire de publication sont invalides.");
    this.name = "ProviderProductFcEscStackPublicationActionInputError";
    this.issues = Object.freeze(issues.map((issue) => Object.freeze({ ...issue })));
  }
}

function inputIssue(
  field: string,
  code: string,
): ProviderProductFcEscStackPublicationActionIssue {
  return Object.freeze({
    field,
    code,
    message: "Valeur de formulaire invalide.",
  });
}

function assertSupportedSingleValueFields(formData: FormData) {
  const issues: ProviderProductFcEscStackPublicationActionIssue[] = [];

  for (const field of formData.keys()) {
    if (!FORM_FIELD_SET.has(field) && !field.startsWith("$ACTION_")) {
      issues.push(inputIssue(field, "unsupported-field"));
    }
  }

  for (const field of FORM_FIELDS) {
    if (formData.getAll(field).length > 1) {
      issues.push(inputIssue(field, "duplicate-field"));
    }
  }

  if (issues.length > 0) {
    throw new ProviderProductFcEscStackPublicationActionInputError(issues);
  }
}

function safeIssues(
  issues: readonly z.core.$ZodIssue[],
): readonly ProviderProductFcEscStackPublicationActionIssue[] {
  return Object.freeze(
    issues.map((issue) =>
      inputIssue(
        issue.path.length > 0 ? issue.path.join(".") : "form",
        issue.code,
      ),
    ),
  );
}

function rawFormValues(formData: FormData) {
  return Object.fromEntries(
    FORM_FIELDS.map((field) => [field, formData.get(field)]),
  );
}

export function parseProviderProductFcEscStackPublicationActionInput(
  formData: FormData,
): ParsedProviderProductFcEscStackPublicationActionInput {
  assertSupportedSingleValueFields(formData);

  const result = FormSchema.safeParse(rawFormValues(formData));

  if (!result.success) {
    throw new ProviderProductFcEscStackPublicationActionInputError(
      safeIssues(result.error.issues),
    );
  }

  const fields = result.data;
  const flightControllerSpecifications = Object.freeze({
    controller_type: fields.fcControllerType,
    mcu: fields.fcMcu,
    gyro: fields.fcGyro,
    uart_count: fields.fcUartCount,
    motor_output_count: fields.fcMotorOutputCount,
    min_battery_cells: fields.fcMinBatteryCells,
    max_battery_cells: fields.fcMaxBatteryCells,
    mount_pattern_mm: fields.fcMountPatternMm,
    firmware: fields.fcFirmware,
    has_osd: fields.fcHasOsd,
    blackbox_storage_mb: fields.fcBlackboxStorageMb,
    has_barometer: fields.fcHasBarometer,
    fc_weight_grams: fields.fcWeightGrams,
    battery_connector: fields.fcBatteryConnector,
  }) satisfies FlightControllerSpecifications;
  // Integrated items: the prepare step checks them against the integrated
  // schemas (a missing frequency band blocks publication there).
  const integratedItems = [
    ...(fields.rxRadioProtocol
      ? [
          Object.freeze({
            role: "radio-receiver" as const,
            specifications: Object.freeze({
              radio_protocol: fields.rxRadioProtocol,
              frequency_band: fields.rxFrequencyBand,
              telemetry_supported: fields.rxTelemetrySupported,
              antenna_count: fields.rxAntennaCount,
            }),
          }),
        ]
      : []),
    ...(fields.vtxVideoSystem
      ? [
          Object.freeze({
            role: "video-transmitter" as const,
            specifications: Object.freeze({
              video_system: fields.vtxVideoSystem,
              frequency_band: fields.vtxFrequencyBand,
              max_output_power_mw: fields.vtxMaxOutputPowerMw,
              antenna_connector: fields.vtxAntennaConnector,
              includes_antenna: fields.vtxIncludesAntenna,
            }),
          }),
        ]
      : []),
  ];
  const escSpecifications = Object.freeze({
    esc_type: fields.escType,
    motor_output_count: fields.escMotorOutputCount,
    continuous_current_amps: fields.escContinuousCurrentAmps,
    burst_current_amps: fields.escBurstCurrentAmps,
    min_battery_cells: fields.escMinBatteryCells,
    max_battery_cells: fields.escMaxBatteryCells,
    mount_pattern_mm: fields.escMountPatternMm,
    firmware: fields.escFirmware,
    power_connector_type: fields.escPowerConnectorType,
    esc_weight_grams: fields.escWeightGrams,
  }) satisfies EscSpecifications;

  return Object.freeze({
    providerProductId: fields.providerProductId,
    bundleType: fields.bundleType,
    integrationMode: fields.integrationMode,
    brand: fields.brand,
    model: fields.model,
    slug: fields.slug,
    description: fields.description,
    imageUrl: fields.imageUrl,
    mountPatternMm: fields.mountPatternMm,
    fcEscConnection: fields.fcEscConnection,
    stackHeightMm: fields.stackHeightMm,
    totalWeightGrams: fields.totalWeightGrams,
    items: Object.freeze([
      Object.freeze({
        role: "flight-controller" as const,
        specifications: flightControllerSpecifications,
      }),
      Object.freeze({
        role: "esc" as const,
        specifications: escSpecifications,
      }),
      ...integratedItems,
    ]),
  });
}
