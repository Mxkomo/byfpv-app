import {
  IntegratedRadioReceiverSpecificationsSchema,
  IntegratedVideoTransmitterSpecificationsSchema,
} from "../../features/catalog/aio-integrated-specifications";
import { z } from "zod";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import {
  SUPPORTED_PRODUCT_SPEC_CATEGORIES,
  type BuzzerSpecs,
  type DigitalVtxSystemSpecs,
  type FpvCameraFormFactor,
  type FpvCameraSpecs,
  type GpsChipset,
  type GpsCommunicationInterface,
  type GpsModuleSpecs,
  type RadioReceiverProtocol,
  type RadioReceiverSpecs,
  type RfConnector,
  type VideoAntennaSpecs,
  type VideoSystem,
  type VideoTransmitterSpecs,
  type AntennaPolarization,
  type BatterySpecs,
  type EscSpecs,
  type ExtractedSpecConfidence,
  type ExtractedSpecValue,
  type FlightControllerSpecs,
  type FcEscStackSpecs,
  type FrameSpecs,
  type MotorSpecs,
  type ProductSpecExtractionInput,
  type ProductSpecExtractionResult,
  type PropellerSpecs,
  type SupportedProductSpecCategory,
} from "./product-spec-types";

export const FPV_PRODUCT_SPEC_EXTRACTOR_VERSION = "spec-rules-v3";

const STRUCTURED_PRODUCT_PAYLOAD_KEY = "byfpv_structured_product" as const;

const OptionalHttpUrlSchema = z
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
  .nullable();

const FcEscStackStructuredDraftSchema = z
  .object({
    draftSourceVersion: z.literal("fc-esc-stack-draft-v1"),
    bundleType: z.literal("fc-esc-stack"),
    integrationMode: z.enum(["two-board-stack", "aio"]),
    brand: z.string().trim().min(1),
    model: z.string().trim().min(1),
    slug: z.string().trim().min(1),
    description: z
      .string()
      .trim()
      .transform((value) => value || null)
      .nullable(),
    imageUrl: OptionalHttpUrlSchema,
    mountPatternMm: z.string().trim().min(1),
    fcEscConnection: z.string().trim().min(1),
    stackHeightMm: z.number().finite().positive().nullable(),
    totalWeightGrams: z.number().finite().positive(),
    items: z
      .object({
        flightController: FlightControllerSpecificationsSchema,
        esc: EscSpecificationsSchema,
        // Whoop AIO only (the publication refuses them on a two-board stack).
        radioReceiver: IntegratedRadioReceiverSpecificationsSchema.optional(),
        videoTransmitter: IntegratedVideoTransmitterSpecificationsSchema.optional(),
      })
      .strict(),
  })
  .strict();

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function extractFcEscStackSpecs(
  rawPayload: Record<string, unknown> | undefined,
): FcEscStackSpecs {
  const structured = rawPayload?.[STRUCTURED_PRODUCT_PAYLOAD_KEY];

  if (!isPlainRecord(structured) || structured.category !== "fc-esc-stack") {
    return {};
  }

  const parsed = FcEscStackStructuredDraftSchema.safeParse(structured.draft);

  if (!parsed.success) {
    return {};
  }

  return parsed.data;
}

const RAW_TEXT_FIELDS = [
  "product_title",
  "first_level_category_name",
  "second_level_category_name",
] as const;

export function isSupportedProductSpecCategory(
  category: string,
): category is SupportedProductSpecCategory {
  return SUPPORTED_PRODUCT_SPEC_CATEGORIES.includes(
    category as SupportedProductSpecCategory,
  );
}

export function normalizeProductSpecText(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("fr-FR")
    .replace(/(?<=\d),(?=\d)/g, ".")
    .replace(/[×*]/g, "x")
    .replace(/[+/_()[\]{}:;,'!?|\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function collectProductSpecTextFields(input: {
  title: string | null;
  rawPayload?: Record<string, unknown>;
}) {
  const values: string[] = [];

  if (input.title?.trim()) {
    values.push(input.title);
  }

  for (const field of RAW_TEXT_FIELDS) {
    const value = input.rawPayload?.[field];

    if (typeof value === "string" && value.trim()) {
      values.push(value);
    }
  }

  return values;
}

function extracted<T>(
  value: T,
  evidence: string,
  confidence: ExtractedSpecConfidence = "high",
): ExtractedSpecValue<T> {
  return {
    value,
    confidence,
    evidence: evidence.trim().slice(0, 80),
  };
}

function parseNumber(value: string) {
  return Number(value.replace(",", "."));
}

function countSpecs(specs: Record<string, unknown>) {
  return Object.values(specs).filter((value) => value !== undefined).length;
}

export function countExtractedSpecs(result: ProductSpecExtractionResult) {
  return countSpecs(result.specs);
}

function extractCellRange(text: string) {
  const match = /\b([1-8])\s*-\s*([1-8])s\b/.exec(text);

  if (!match) return null;

  const min = Number(match[1]);
  const max = Number(match[2]);

  if (min > max) return null;

  return {
    min: extracted(min, match[0]),
    max: extracted(max, match[0]),
  };
}

function uniqueValues<T>(values: readonly T[]) {
  return Array.from(new Set(values));
}

function extractFrequencyMhz(text: string, allowedValues?: readonly number[]) {
  const candidates = Array.from(
    text.matchAll(/\b(\d+(?:\.\d+)?)\s*(ghz|mhz)\b/g),
  )
    .map((match) => {
      const value = parseNumber(match[1] ?? "");
      const unit = match[2];
      const mhz = unit === "ghz" ? Math.round(value * 1000) : value;

      return {
        mhz,
        evidence: match[0],
      };
    })
    .filter((candidate) =>
      allowedValues ? allowedValues.includes(candidate.mhz) : true,
    );
  const unique = new Map(candidates.map((candidate) => [candidate.mhz, candidate]));

  if (unique.size !== 1) {
    return undefined;
  }

  const candidate = Array.from(unique.values())[0];

  return extracted(candidate.mhz, candidate.evidence);
}

function extractRfConnector(text: string) {
  const rpSmaMatch = /\brp\s*-?\s*sma\b/.exec(text);
  const textWithoutRpSma = text.replace(/\brp\s*-?\s*sma\b/g, " ");
  const matches: Array<{ value: RfConnector; evidence: string }> = [];

  if (rpSmaMatch) {
    matches.push({ value: "rp-sma", evidence: rpSmaMatch[0] });
  }

  const mmcxMatch = /\bmmcx\b/.exec(text);

  if (mmcxMatch) {
    matches.push({ value: "mmcx", evidence: mmcxMatch[0] });
  }

  const uflMatch = /\bu\s*\.?\s*fl\b|\bufl\b/.exec(text);

  if (uflMatch) {
    matches.push({ value: "u.fl", evidence: uflMatch[0] });
  }

  const smaMatch = /\bsma\b/.exec(textWithoutRpSma);

  if (smaMatch) {
    matches.push({ value: "sma", evidence: smaMatch[0] });
  }

  const values = uniqueValues(matches.map((match) => match.value));

  if (values.length !== 1) {
    return undefined;
  }

  const match = matches.find((candidate) => candidate.value === values[0]);

  return match ? extracted(match.value, match.evidence) : undefined;
}

function extractVideoSystem(text: string) {
  const matches: Array<{ value: VideoSystem; evidence: string }> = [];
  const analogMatch = /\banalog(?:ue)?\b/.exec(text);

  if (analogMatch) {
    matches.push({ value: "analog", evidence: analogMatch[0] });
  }

  const djiMatch = /\bdji\b|\bo3\b|\bair\s+unit\b|\bvista\b/.exec(text);

  if (djiMatch) {
    matches.push({ value: "dji", evidence: djiMatch[0] });
  }

  const walksnailMatch = /\bwalksnail\b|\bavatar\b/.exec(text);

  if (walksnailMatch) {
    matches.push({ value: "walksnail", evidence: walksnailMatch[0] });
  }

  const hdzeroMatch = /\bhdzero\b/.exec(text);

  if (hdzeroMatch) {
    matches.push({ value: "hdzero", evidence: hdzeroMatch[0] });
  }

  const values = uniqueValues(matches.map((match) => match.value));

  if (values.length !== 1) {
    return undefined;
  }

  const match = matches.find((candidate) => candidate.value === values[0]);

  return match ? extracted(match.value, match.evidence) : undefined;
}

function extractRadioReceiverProtocol(text: string) {
  const matches: Array<{ value: RadioReceiverProtocol; evidence: string }> = [];
  const elrsMatch = /\belrs\b|\bexpress\s*lrs\b|\bexpresslrs\b/.exec(text);

  if (elrsMatch) {
    matches.push({ value: "elrs", evidence: elrsMatch[0] });
  }

  const crossfireMatch = /\bcrossfire\b/.exec(text);

  if (crossfireMatch) {
    matches.push({ value: "crossfire", evidence: crossfireMatch[0] });
  }

  const tracerMatch = /\btracer\b/.exec(text);

  if (tracerMatch) {
    matches.push({ value: "tracer", evidence: tracerMatch[0] });
  }

  const frskyMatch = /\bfrsky\b/.exec(text);

  if (frskyMatch) {
    matches.push({ value: "frsky", evidence: frskyMatch[0] });
  }

  const ghostMatch = /\bghost\b/.exec(text);

  if (ghostMatch) {
    matches.push({ value: "ghost", evidence: ghostMatch[0] });
  }

  const values = uniqueValues(matches.map((match) => match.value));

  if (values.length !== 1) {
    return undefined;
  }

  const match = matches.find((candidate) => candidate.value === values[0]);

  return match ? extracted(match.value, match.evidence) : undefined;
}

function extractVtxOutputPowerMw(text: string) {
  const slashList =
    /\b\d+(?:\s*\/\s*\d+)+\s*mw\b/.exec(text) ??
    /\b\d+(?:\s+\d+){1,}\s*mw\b/.exec(text);

  if (slashList) {
    return undefined;
  }

  const matches = Array.from(
    text.matchAll(/\b(?:up\s+to\s+)?(\d+(?:\.\d+)?)\s*(mw|w)\b/g),
  ).map((match) => {
    const rawValue = parseNumber(match[1] ?? "");
    const unit = match[2];

    return {
      value: unit === "w" ? Math.round(rawValue * 1000) : rawValue,
      evidence: match[0],
    };
  });
  const unique = new Map(matches.map((match) => [match.value, match]));

  if (unique.size !== 1) {
    return undefined;
  }

  const match = Array.from(unique.values())[0];

  return extracted(match.value, match.evidence);
}

function extractCameraFormFactor(text: string) {
  const matches: Array<{ value: FpvCameraFormFactor; evidence: string }> = [];

  for (const value of ["nano", "micro", "mini"] as const) {
    const pattern = new RegExp(
      `\\b${value}\\b(?:\\s+\\S+){0,2}\\s+\\bcamera\\b|\\bcamera\\b(?:\\s+\\S+){0,2}\\s+\\b${value}\\b`,
    );
    const match = pattern.exec(text);

    if (match) {
      matches.push({ value, evidence: match[0] });
    }
  }

  const values = uniqueValues(matches.map((match) => match.value));

  if (values.length !== 1) {
    return undefined;
  }

  const match = matches.find((candidate) => candidate.value === values[0]);

  return match ? extracted(match.value, match.evidence) : undefined;
}

function extractAntennaPolarization(text: string) {
  const matches: Array<{ value: AntennaPolarization; evidence: string }> = [];
  const rhcpMatch = /\brhcp\b/.exec(text);

  if (rhcpMatch) {
    matches.push({ value: "rhcp", evidence: rhcpMatch[0] });
  }

  const lhcpMatch = /\blhcp\b/.exec(text);

  if (lhcpMatch) {
    matches.push({ value: "lhcp", evidence: lhcpMatch[0] });
  }

  const linearMatch = /\blinear(?:\s+polarization)?\b/.exec(text);

  if (linearMatch) {
    matches.push({ value: "linear", evidence: linearMatch[0] });
  }

  const values = uniqueValues(matches.map((match) => match.value));

  if (values.length !== 1) {
    return undefined;
  }

  const match = matches.find((candidate) => candidate.value === values[0]);

  return match ? extracted(match.value, match.evidence) : undefined;
}

function extractGpsChipset(text: string) {
  const matches: Array<{ value: GpsChipset; evidence: string }> = [];
  const patterns: Array<{ value: GpsChipset; pattern: RegExp }> = [
    { value: "M10Q", pattern: /\b(?:u\s*-?\s*blox\s+)?m10q\b/ },
    { value: "M10", pattern: /\b(?:u\s*-?\s*blox\s+)?m10\b/ },
    { value: "M8N", pattern: /\b(?:u\s*-?\s*blox\s+|neo\s*-?)m8n\b/ },
    { value: "M9N", pattern: /\b(?:u\s*-?\s*blox\s+|neo\s*-?)m9n\b/ },
  ];

  for (const candidate of patterns) {
    const match = candidate.pattern.exec(text);

    if (match) {
      matches.push({ value: candidate.value, evidence: match[0] });
    }
  }

  const values = uniqueValues(matches.map((match) => match.value));

  if (values.length !== 1) {
    return undefined;
  }

  const match = matches.find((candidate) => candidate.value === values[0]);

  return match ? extracted(match.value, match.evidence) : undefined;
}

function extractGpsInterfaces(text: string) {
  const values: GpsCommunicationInterface[] = [];

  for (const candidate of ["uart", "i2c"] as const) {
    if (new RegExp(`\\b${candidate}\\b`).test(text)) {
      values.push(candidate);
    }
  }

  if (
    /\bcan\s*(?:bus|interface|port)\b|\bcanbus\b/.test(text) ||
    /\b(?:uart|i2c)(?:\s+(?:uart|i2c))*\s+can\b/.test(text) ||
    /\bcan\s+(?:uart|i2c)(?:\s+(?:uart|i2c))*\b/.test(text)
  ) {
    values.push("can");
  }

  if (values.length === 0) {
    return undefined;
  }

  return extracted(values, values.join(" + ").toUpperCase());
}

function extractBuzzerVoltage(text: string) {
  const ranges = Array.from(
    text.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:-|\bto\b)\s*(\d+(?:\.\d+)?)\s*v\b/g),
  )
    .map((match) => {
      const min = parseNumber(match[1] ?? "");
      const max = parseNumber(match[2] ?? "");

      return {
        min,
        max,
        evidence: match[0],
        start: match.index ?? 0,
        end: (match.index ?? 0) + match[0].length,
      };
    })
    .filter((candidate) => candidate.min <= candidate.max);
  const singleText = ranges.reduce(
    (current, range) =>
      `${current.slice(0, range.start)}${" ".repeat(range.end - range.start)}${current.slice(range.end)}`,
    text,
  );
  const singles = Array.from(
    singleText.matchAll(/\b(\d+(?:\.\d+)?)\s*v\b/g),
  ).map((match) => ({
    min: parseNumber(match[1] ?? ""),
    max: parseNumber(match[1] ?? ""),
    evidence: match[0],
  }));
  const candidates = [...ranges, ...singles];
  const unique = new Map(
    candidates.map((candidate) => [
      `${candidate.min}:${candidate.max}`,
      candidate,
    ]),
  );

  if (unique.size !== 1) {
    return null;
  }

  const candidate = Array.from(unique.values())[0];

  return {
    min: extracted(candidate.min, candidate.evidence),
    max: extracted(candidate.max, candidate.evidence),
  };
}

function extractMotorSpecs(text: string): MotorSpecs {
  const specs: MotorSpecs = {};
  const kvMatches = Array.from(text.matchAll(/\b(\d{3,5})\s*kv\b/g));
  const kvValues = new Map(
    kvMatches.flatMap((match) =>
      match[1] ? [[Number(match[1]), match[0]] as const] : [],
    ),
  );

  if (kvValues.size === 1) {
    const [value, evidence] = Array.from(kvValues.entries())[0];
    specs.kv = extracted(value, evidence);
  }

  const candidates = Array.from(text.matchAll(/\b([a-z]{1,5})?(\d{4})\b/g))
    .map((match) => {
      const full = match[0];
      const number = match[2] ?? "";
      const index = match.index ?? 0;
      const diameter = Number(number.slice(0, 2));
      const height = Number(number.slice(2));
      const following = text.slice(index, index + 48);
      const preceding = text.slice(Math.max(0, index - 40), index);
      const looksLikeYear = Number(number) >= 1900 && Number(number) <= 2099;
      const contextual =
        /\b(?:motor|moteur|brushless|kv)\b/.test(following) ||
        /\b(?:motor|moteur|brushless)\b/.test(preceding);

      return {
        full,
        diameter,
        height,
        valid:
          contextual &&
          !looksLikeYear &&
          diameter >= 10 &&
          diameter <= 60 &&
          height >= 2 &&
          height <= 40,
      };
    })
    .filter((candidate) => candidate.valid);

  const unique = new Map(
    candidates.map((candidate) => [
      `${candidate.diameter}:${candidate.height}`,
      candidate,
    ]),
  );

  if (unique.size === 1) {
    const candidate = Array.from(unique.values())[0];

    specs.statorDiameterMm = extracted(candidate.diameter, candidate.full);
    specs.statorHeightMm = extracted(candidate.height, candidate.full);
  }

  const shaftDiameterMatches = [
    ...Array.from(
      text.matchAll(
        /\b(?:shaft|arbre|axe)\b[^.;]{0,48}?\b(\d+(?:\.\d+)?)\s*mm\b/g,
      ),
    ),
    ...Array.from(
      text.matchAll(
        /\b(\d+(?:\.\d+)?)\s*mm\b[^.;]{0,24}?\b(?:shaft|arbre|axe)\b/g,
      ),
    ),
  ];
  const validShaftDiameters = shaftDiameterMatches.flatMap((match) => {
    const value = parseNumber(match[1] ?? "");

    return Number.isFinite(value) && value > 0 && value <= 20
      ? [{ value, evidence: match[0] }]
      : [];
  });
  const uniqueShaftDiameters = new Map(
    validShaftDiameters.map((candidate) => [candidate.value, candidate]),
  );

  if (uniqueShaftDiameters.size === 1) {
    const candidate = Array.from(uniqueShaftDiameters.values())[0];
    const allDiameterMentions = Array.from(
      text.matchAll(/\b(\d+(?:\.\d+)?)\s*mm\b/g),
    ).filter((match) => parseNumber(match[1] ?? "") === candidate.value);

    // A same-size value used elsewhere (for example a mount or a spacer)
    // makes the attribution unsafe. Exact duplicated provider titles remain
    // acceptable because every occurrence is still explicitly shaft-related.
    if (allDiameterMentions.length === validShaftDiameters.length) {
      specs.shaftDiameterMm = extracted(
        candidate.value,
        candidate.evidence,
      );
    }
  }

  return specs;
}

function extractBatterySpecs(text: string): BatterySpecs {
  const specs: BatterySpecs = {};
  const cellMatch = /\b([1-8])s\b/.exec(text);
  const capacityMatch = /\b(\d{3,6})\s*mah\b/.exec(text);

  if (cellMatch?.[1]) {
    specs.cellCount = extracted(Number(cellMatch[1]), cellMatch[0]);
  }

  if (capacityMatch?.[1]) {
    specs.capacityMah = extracted(Number(capacityMatch[1]), capacityMatch[0]);
  }

  if (/\blihv\b/.test(text)) {
    specs.chemistry = extracted("lihv", "LiHV");
  } else if (/\blipo\b/.test(text)) {
    specs.chemistry = extracted("lipo", "LiPo");
  }

  return specs;
}

function extractEscSpecs(text: string): EscSpecs {
  const specs: EscSpecs = {};
  const burstMatch = /\b(\d{1,3})\s*a\s*burst\b|\bburst\s*(\d{1,3})\s*a\b/.exec(text);
  const continuousCandidates = Array.from(text.matchAll(/\b(\d{1,3})\s*a\b/g))
    .filter((match) => {
      const index = match.index ?? 0;
      const around = text.slice(Math.max(0, index - 10), index + 16);

      return !/\bburst\b/.test(around);
    })
    .map((match) => ({
      value: Number(match[1]),
      evidence: match[0],
    }));
  const uniqueContinuous = new Map(
    continuousCandidates.map((candidate) => [candidate.value, candidate]),
  );

  if (uniqueContinuous.size === 1) {
    const candidate = Array.from(uniqueContinuous.values())[0];

    specs.continuousCurrentA = extracted(candidate.value, candidate.evidence);
  }

  const burstValue = burstMatch ? burstMatch[1] ?? burstMatch[2] : undefined;
  const burstEvidence = burstMatch?.[0];

  if (burstValue && burstEvidence) {
    specs.burstCurrentA = extracted(Number(burstValue), burstEvidence);
  }

  const cellRange = extractCellRange(text);

  if (cellRange) {
    specs.inputCellMin = cellRange.min;
    specs.inputCellMax = cellRange.max;
  }

  if (/\b4\s*-?\s*in\s*-?\s*1\b|\b4in1\b/.test(text)) {
    specs.architecture = extracted("4in1", "4in1");
  } else if (/\besc\b/.test(text)) {
    specs.architecture = extracted("single", "ESC", "medium");
  }

  return specs;
}

function extractFlightControllerSpecs(text: string): FlightControllerSpecs {
  const specs: FlightControllerSpecs = {};
  const mcuMatch = /\b(f405|f411|f722|h743)\b/.exec(text);
  const gyroMatch = /\b(bmi270|mpu6000|icm42688p|icm42688)\b/.exec(text);
  const mountMatch = /\b(30\.5|25\.5|20)\s*x\s*(30\.5|25\.5|20)\s*mm\b/.exec(text);
  const cellRange = extractCellRange(text);

  if (mcuMatch?.[1]) {
    specs.mcu = extracted(
      mcuMatch[1].toUpperCase() as "F405" | "F411" | "F722" | "H743",
      mcuMatch[0],
    );
  }

  if (gyroMatch?.[1]) {
    specs.gyro = extracted(
      gyroMatch[1].toUpperCase() as "BMI270" | "MPU6000" | "ICM42688" | "ICM42688P",
      gyroMatch[0],
    );
  }

  if (mountMatch?.[1] && mountMatch[2]) {
    const index = mountMatch.index ?? 0;
    const around = text.slice(Math.max(0, index - 24), index + 40);

    if (/\b(?:mount|mounting|pattern|stack)\b/.test(around)) {
      specs.mountingPatternMm = extracted(
        {
          widthMm: parseNumber(mountMatch[1]),
          heightMm: parseNumber(mountMatch[2]),
        },
        mountMatch[0],
      );
    }
  }

  if (cellRange) {
    specs.inputCellMin = cellRange.min;
    specs.inputCellMax = cellRange.max;
  }

  return specs;
}

function extractPropellerSpecs(text: string): PropellerSpecs {
  const specs: PropellerSpecs = {};
  const diameterMatch = /\b(\d(?:\.\d)?)\s*(?:(?:inch|in)\b|")/.exec(text);
  const pitchMatch = /\bpitch\s*(\d(?:\.\d)?)\b|\b(\d(?:\.\d)?)\s*pitch\b/.exec(text);

  if (diameterMatch?.[1]) {
    specs.diameterIn = extracted(parseNumber(diameterMatch[1]), diameterMatch[0]);
  }

  const pitchValue = pitchMatch?.[1] ?? pitchMatch?.[2];

  if (pitchValue && pitchMatch) {
    specs.pitchIn = extracted(parseNumber(pitchValue), pitchMatch[0]);
  }

  if (/\b(?:3\s*blade|3-blade|tri\s*blade|tri-blade|three\s*blade)\b/.test(text)) {
    specs.bladeCount = extracted(3, "3-blade");
  }

  return specs;
}

function extractFrameSpecs(text: string): FrameSpecs {
  const specs: FrameSpecs = {};
  const uniqueNumbers = (values: readonly number[]) => [...new Set(values)];
  const uniqueTexts = (values: readonly string[]) => [...new Set(values)];
  const propSizeMatches = [
    ...text.matchAll(
      /\b(\d(?:\.\d)?)\s*(?:inch(?:es)?\b|in\b|pouces?\b|")(?:\s+\S+){0,6}\s+\b(?:frame|cadre|châssis|chassis)\b/g,
    ),
    ...text.matchAll(
      /\b(?:frame|cadre|châssis|chassis)\b(?:\s+\S+){0,6}\s+\b(\d(?:\.\d)?)\s*(?:inch(?:es)?\b|in\b|pouces?\b|")/g,
    ),
  ];
  const propSizes = uniqueNumbers(
    propSizeMatches
      .map((match) => Number(match[1]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
  const wheelbaseMatches = Array.from(
    text.matchAll(
      /\b(\d{2,3}(?:\.\d)?)\s*mm\s+(?:wheelbase|empattement)\b|\b(?:wheelbase|empattement)\s*(?:(?:of|de)\s*)?(\d{2,3}(?:\.\d)?)\s*mm\b/g,
    ),
  );
  const wheelbases = uniqueNumbers(
    wheelbaseMatches
      .map((match) => Number(match[1] ?? match[2]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
  const mountPatterns = (subject: "motor" | "stack") => {
    const subjectPattern = subject === "motor" ? "motor|moteur" : "stack|fc";
    const matches = Array.from(
      text.matchAll(
        new RegExp(
          `(?:${subjectPattern})\\s+(?:mount(?:ing)?|pattern|holes?|montage)\\s+(\\d{2}(?:\\.5)?)\\s*x\\s*(\\d{2}(?:\\.5)?)`,
          "g",
        ),
      ),
    );
    const values = uniqueTexts(
      matches.map((match) => {
        const width = Number(match[1]);
        const height = Number(match[2]);
        return `${width}x${height}`;
      }),
    );
    return { matches, values };
  };
  const motorMounts = mountPatterns("motor");
  const stackMounts = mountPatterns("stack");
  const cameraMatches = [
    ...text.matchAll(/(?:camera|caméra)\s+(\d{2}(?:\.\d)?)\s*mm\b/g),
    ...text.matchAll(/\b(\d{2}(?:\.\d)?)\s*mm\s+(?:camera|caméra)\b/g),
  ];
  const cameraWidths = uniqueNumbers(
    cameraMatches
      .map((match) => Number(match[1]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
  // The words skipped between the label and the value must not be numbers:
  // otherwise "Weight: 172.4g ± 10g" skips "172.4g ±" and reads the
  // tolerance (10 g) as the weight. A value right after "±" / "-" is a
  // tolerance, never a weight.
  const weightMatches = Array.from(
    text.matchAll(
      /(?:frame\s+weight|weight|poids)(?:\s+(?![±-]?\d)\S+){0,2}\s+(\d{1,3}(?:\.\d)?)\s*(?:g|grams?|grammes?)\b|(?<![±-]\s?)\b(\d{1,3}(?:\.\d)?)\s*(?:g|grams?|grammes?)(?:\s+(?![±-]?\d)\S+){0,2}\s+(?:frame\s+weight|weight|poids)\b/g,
    ),
  );
  const frameWeights = uniqueNumbers(
    weightMatches
      .map((match) => Number(match[1] ?? match[2]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
  const formats = [
    ["deadcat", /\bdead\s*cat\b|\bdeadcat\b/],
    ["true-x", /\btrue[-\s]*x\b/],
    ["squashed-x", /\bsquashed[-\s]*x\b/],
    ["cinewhoop", /\bcinewhoop\b/],
  ] as const;
  const detectedFormats = formats.flatMap(([value, pattern]) => {
    const match = pattern.exec(text);

    return match ? [{ value, evidence: match[0] }] : [];
  });

  if (propSizes.length === 1 && propSizeMatches[0]) {
    specs.supportedPropSizeIn = extracted(propSizes[0]!, propSizeMatches[0][0]);
  }

  if (wheelbases.length === 1 && wheelbaseMatches[0]) {
    specs.wheelbaseMm = extracted(wheelbases[0]!, wheelbaseMatches[0][0]);
  }

  if (motorMounts.values.length > 0 && motorMounts.matches[0]) {
    specs.motorMountPatternsMm = extracted(
      motorMounts.values,
      motorMounts.matches.map((match) => match[0]).join("; "),
    );
  }

  if (stackMounts.values.length > 0 && stackMounts.matches[0]) {
    specs.stackMountPatternsMm = extracted(
      stackMounts.values,
      stackMounts.matches.map((match) => match[0]).join("; "),
    );
  }

  if (cameraWidths.length > 0 && cameraMatches[0]) {
    specs.cameraWidthsMm = extracted(
      cameraWidths,
      cameraMatches.map((match) => match[0]).join("; "),
    );
  }

  if (frameWeights.length === 1 && weightMatches[0]) {
    specs.frameWeightGrams = extracted(frameWeights[0]!, weightMatches[0][0]);
  }

  if (detectedFormats.length === 1) {
    specs.frameFormat = extracted(
      detectedFormats[0]!.value,
      detectedFormats[0]!.evidence,
    );
  }

  return specs;
}

function extractRadioReceiverSpecs(text: string): RadioReceiverSpecs {
  const specs: RadioReceiverSpecs = {};
  const protocol = extractRadioReceiverProtocol(text);
  const frequency = extractFrequencyMhz(text, [2400, 915, 868]);

  if (protocol) {
    specs.protocol = protocol;
  }

  if (frequency) {
    specs.frequencyMhz = frequency;
  }

  return specs;
}

function extractVideoTransmitterSpecs(text: string): VideoTransmitterSpecs {
  const specs: VideoTransmitterSpecs = {};
  const videoSystem = extractVideoSystem(text);
  const frequency = extractFrequencyMhz(text, [5800]);
  const outputPower = extractVtxOutputPowerMw(text);
  const connector = extractRfConnector(text);

  if (videoSystem) {
    specs.videoSystem = videoSystem;
  }

  if (frequency) {
    specs.frequencyMhz = frequency;
  }

  if (outputPower) {
    specs.outputPowerMw = outputPower;
  }

  if (connector) {
    specs.connector = connector;
  }

  return specs;
}

function extractFpvCameraSpecs(text: string): FpvCameraSpecs {
  const specs: FpvCameraSpecs = {};
  const videoSystem = extractVideoSystem(text);
  const formFactor = extractCameraFormFactor(text);

  if (videoSystem) {
    specs.videoSystem = videoSystem;
  }

  if (formFactor) {
    specs.formFactor = formFactor;
  }

  return specs;
}

function extractVideoAntennaSpecs(text: string): VideoAntennaSpecs {
  const specs: VideoAntennaSpecs = {};
  const frequency = extractFrequencyMhz(text, [5800, 2400]);
  const polarization = extractAntennaPolarization(text);
  const connector = extractRfConnector(text);

  if (frequency) {
    specs.frequencyMhz = frequency;
  }

  if (polarization) {
    specs.polarization = polarization;
  }

  if (connector) {
    specs.connector = connector;
  }

  return specs;
}

function extractGpsModuleSpecs(text: string): GpsModuleSpecs {
  const specs: GpsModuleSpecs = {};
  const chipset = extractGpsChipset(text);
  const communicationInterfaces = extractGpsInterfaces(text);

  if (chipset) {
    specs.chipset = chipset;
  }

  if (communicationInterfaces) {
    specs.communicationInterfaces = communicationInterfaces;
  }

  return specs;
}

function extractBuzzerSpecs(text: string): BuzzerSpecs {
  const specs: BuzzerSpecs = {};
  const voltage = extractBuzzerVoltage(text);

  if (/\bself-powered\b|\bself\s+powered\b|\bbuilt\s*-?\s*in\s+battery\b|\bbackup\s+battery\b/.test(text)) {
    specs.selfPowered = extracted(true, "self-powered");
  } else if (/\bpassive\s+buzzer\b/.test(text)) {
    specs.selfPowered = extracted(false, "passive buzzer");
  }

  if (voltage) {
    specs.inputVoltageMinV = voltage.min;
    specs.inputVoltageMaxV = voltage.max;
  }

  return specs;
}

export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "frame" },
): { category: "frame"; specs: FrameSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "motor" },
): { category: "motor"; specs: MotorSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "propeller" },
): { category: "propeller"; specs: PropellerSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "battery" },
): { category: "battery"; specs: BatterySpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "esc" },
): { category: "esc"; specs: EscSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "flight-controller" },
): { category: "flight-controller"; specs: FlightControllerSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "radio-receiver" },
): { category: "radio-receiver"; specs: RadioReceiverSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "video-transmitter" },
): { category: "video-transmitter"; specs: VideoTransmitterSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "fpv-camera" },
): { category: "fpv-camera"; specs: FpvCameraSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "video-antenna" },
): { category: "video-antenna"; specs: VideoAntennaSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "digital-vtx-system" },
): { category: "digital-vtx-system"; specs: DigitalVtxSystemSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "gps-module" },
): { category: "gps-module"; specs: GpsModuleSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "buzzer" },
): { category: "buzzer"; specs: BuzzerSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput & { category: "fc-esc-stack" },
): { category: "fc-esc-stack"; specs: FcEscStackSpecs };
export function extractProductSpecs(
  input: ProductSpecExtractionInput,
): ProductSpecExtractionResult;
export function extractProductSpecs(
  input: ProductSpecExtractionInput,
): ProductSpecExtractionResult {
  const text = normalizeProductSpecText(
    collectProductSpecTextFields(input).join(" "),
  );

  switch (input.category) {
    case "frame":
      return { category: input.category, specs: extractFrameSpecs(text) };
    case "motor":
      return { category: input.category, specs: extractMotorSpecs(text) };
    case "propeller":
      return { category: input.category, specs: extractPropellerSpecs(text) };
    case "battery":
      return { category: input.category, specs: extractBatterySpecs(text) };
    case "esc":
      return { category: input.category, specs: extractEscSpecs(text) };
    case "flight-controller":
      return {
        category: input.category,
        specs: extractFlightControllerSpecs(text),
      };
    case "radio-receiver":
      return { category: input.category, specs: extractRadioReceiverSpecs(text) };
    case "video-transmitter":
      return { category: input.category, specs: extractVideoTransmitterSpecs(text) };
    case "fpv-camera":
      return { category: input.category, specs: extractFpvCameraSpecs(text) };
    case "video-antenna":
      return { category: input.category, specs: extractVideoAntennaSpecs(text) };
    // Pas d'extraction automatique : catégorie sourcée uniquement via
    // l'import par ID exact (systèmes propriétaires en kit), voir
    // digital-vtx-system-config.ts.
    case "digital-vtx-system":
      return { category: input.category, specs: {} };
    case "gps-module":
      return { category: input.category, specs: extractGpsModuleSpecs(text) };
    case "buzzer":
      return { category: input.category, specs: extractBuzzerSpecs(text) };
    case "fc-esc-stack":
      return {
        category: input.category,
        specs: extractFcEscStackSpecs(input.rawPayload),
      };
  }
}
