import type {
  ProductClassificationResult,
} from "../product-classification/fpv-product-classifier";
import type {
  ExtractedSpecValue,
  FcEscStackAutomaticSpecs,
  ProductSpecExtractionResult,
} from "../product-spec-extraction/product-spec-types";
import type { ProviderIngestionRecord } from "../product-ingestion/product-ingestion-types";

export const ALIEXPRESS_FC_ESC_STACK_ANALYZER_VERSION =
  "fc-esc-stack-import-v1" as const;

export const FC_ESC_STACK_AMBIGUITY_CODES = [
  "multiple-mount-patterns",
  "multiple-voltage-ranges",
  "multiple-esc-currents",
  "multiple-fc-models",
  "multiple-esc-models",
  "multiple-mcus",
  "multiple-gyros",
  "multiple-stack-versions",
  "optional-or-variable-bundle",
  "aio-not-two-board-stack",
  "accessory-only",
] as const;

export type FcEscStackAmbiguityCode =
  (typeof FC_ESC_STACK_AMBIGUITY_CODES)[number];

export type AliExpressFcEscStackAnalysis = Readonly<{
  analyzerVersion: typeof ALIEXPRESS_FC_ESC_STACK_ANALYZER_VERSION;
  isCompleteStack: boolean;
  isStandaloneFlightController: boolean;
  isStandaloneEsc: boolean;
  isAio: boolean;
  isAccessory: boolean;
  ambiguities: readonly FcEscStackAmbiguityCode[];
}>;

function normalize(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("fr-FR")
    .replace(/(?<=\d),(?=\d)/g, ".")
    .replace(/[×*]/g, "x")
    .replace(/[_/()[\]{}:;,'!?|\\]+/g, " ")
    .replace(/-/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function collectText(record: ProviderIngestionRecord) {
  const values = [record.normalized.title];
  for (const key of [
    "product_title",
    "first_level_category_name",
    "second_level_category_name",
  ]) {
    const value = record.snapshot.rawPayload[key];
    if (typeof value === "string") values.push(value);
  }
  return normalize(values.filter(Boolean).join(" "));
}

function uniqueMatches(text: string, pattern: RegExp, group = 0) {
  return Array.from(text.matchAll(pattern))
    .map((match) => match[group]?.trim())
    .filter((value): value is string => Boolean(value))
    .filter((value, index, values) => values.indexOf(value) === index)
    .sort();
}

function hasFlightController(text: string) {
  return /\b(?:flight controller|flight control|contr[oô]leur de vol|fc)\b/.test(text) ||
    /\b(?:f405|f411|f722|h743)\b/.test(text);
}

function hasFourInOneEsc(text: string) {
  return /\b(?:4\s*-?\s*in\s*-?\s*1|4in1|4 en 1)\s*esc\b/.test(text) ||
    /\besc\s*(?:4\s*-?\s*in\s*-?\s*1|4in1|4 en 1)\b/.test(text);
}

function hasStackContext(text: string) {
  return /\b(?:stack|pile|combo|bundle|fc\s*\+\s*esc|fc\s+esc)\b/.test(text);
}

function hasVariableBundle(text: string) {
  return /\b(?:fc only|esc only|fc seul|esc seul|choose|optional|option|au choix)\b/.test(text) ||
    /\b(?:fc|esc)\s*(?:\/|or|ou)\s*(?:fc|esc|stack)\b/.test(text);
}

function hasAccessory(text: string) {
  return /\b(?:cable|câble|connector|connecteur|case|bo[iî]tier|capacitor|condensateur|pdb|replacement|spare|accessor)\b/.test(text);
}

function extracted<T>(value: T, evidence: string): ExtractedSpecValue<T> {
  return { value, confidence: "high", evidence: evidence.trim().slice(0, 80) };
}

function singleMatch(text: string, pattern: RegExp, valueGroup = 1) {
  const matches = Array.from(text.matchAll(pattern));
  const values = new Map<string, RegExpMatchArray>();
  for (const match of matches) {
    const value = match[valueGroup];
    if (value) values.set(value.toUpperCase(), match);
  }
  return values.size === 1 ? Array.from(values.values())[0] : null;
}

function parseCellRange(text: string) {
  const matches = Array.from(text.matchAll(/\b([1-8])\s*(?:-|to|à)\s*([1-8])\s*s\b/g));
  const unique = new Map(matches.map((match) => [`${match[1]}-${match[2]}`, match]));
  if (unique.size !== 1) return null;
  const match = Array.from(unique.values())[0];
  if (!match?.[1] || !match[2]) return null;
  return {
    min: extracted(Number(match[1]), match[0]),
    max: extracted(Number(match[2]), match[0]),
  };
}

export function analyzeAliExpressFcEscStackRecord(
  record: ProviderIngestionRecord,
): AliExpressFcEscStackAnalysis {
  const text = collectText(record);
  const fc = hasFlightController(text);
  const esc = hasFourInOneEsc(text);
  const stack = hasStackContext(text);
  const aio = /\b(?:aio|all\s+in\s+one|tout\s+en\s+un)\b/.test(text);
  const accessory = hasAccessory(text);
  const variableBundle = hasVariableBundle(text);
  const patterns = uniqueMatches(text, /\b(?:20|25\.5|30\.5)\s*x\s*(?:20|25\.5|30\.5)(?:\s*mm)?\b/g);
  const voltages = uniqueMatches(text, /\b[1-8]\s*(?:-|to|à)\s*[1-8]\s*s\b/g);
  const currents = uniqueMatches(text, /\b\d{2,3}\s*a\b/g);
  const mcus = uniqueMatches(text, /\b(?:f405|f411|f722|h743|stm32f405|stm32f722|stm32h743)\b/g);
  const gyros = uniqueMatches(text, /\b(?:bmi270|mpu6000|icm42688p?|icm20602)\b/g);
  const versions = uniqueMatches(text, /\b(?:v\d+(?:\.\d+)?|version\s*\d+)\b/g);
  const fcModels = uniqueMatches(text, /\b(?:f405\s*v\d+|blitz\s*f7|kakute\s*h7|kakute\s*f7)\b/g);
  const escModels = uniqueMatches(text, /\b(?:bls\s*\d{2,3}a|e\d{2,3}s|tekko32(?:\s*f4)?\s*\d{2,3}a)\b/g);
  const ambiguities = new Set<FcEscStackAmbiguityCode>();
  if (patterns.length > 1) ambiguities.add("multiple-mount-patterns");
  if (voltages.length > 1) ambiguities.add("multiple-voltage-ranges");
  if (currents.length > 1) ambiguities.add("multiple-esc-currents");
  if (mcus.length > 1) ambiguities.add("multiple-mcus");
  if (gyros.length > 1) ambiguities.add("multiple-gyros");
  if (versions.length > 1) ambiguities.add("multiple-stack-versions");
  if (fcModels.length > 1) ambiguities.add("multiple-fc-models");
  if (escModels.length > 1) ambiguities.add("multiple-esc-models");
  if (variableBundle) ambiguities.add("optional-or-variable-bundle");
  if (aio) ambiguities.add("aio-not-two-board-stack");
  if (accessory) ambiguities.add("accessory-only");

  return {
    analyzerVersion: ALIEXPRESS_FC_ESC_STACK_ANALYZER_VERSION,
    isCompleteStack: fc && esc && stack && !aio && !accessory && !variableBundle,
    isStandaloneFlightController: fc && !esc,
    isStandaloneEsc: esc && !fc,
    isAio: aio,
    isAccessory: accessory,
    ambiguities: Array.from(ambiguities).sort(),
  };
}

export function classifyAliExpressFcEscStackRecord(
  record: ProviderIngestionRecord,
): ProductClassificationResult {
  const analysis = analyzeAliExpressFcEscStackRecord(record);
  if (!analysis.isCompleteStack || analysis.ambiguities.length > 0) {
    return {
      category: "unknown",
      confidence: "low",
      score: analysis.isCompleteStack ? 40 : 0,
      reasons: [{
        code: "fc_esc_stack.insufficient_or_ambiguous_bundle",
        weight: -50,
        evidence: "FC + ESC 4-en-1 complets non démontrés sans ambiguïté",
      }],
    };
  }
  return {
    category: "fc-esc-stack",
    confidence: "high",
    score: 95,
    reasons: [
      { code: "fc_esc_stack.flight_controller", weight: 35, evidence: "flight controller" },
      { code: "fc_esc_stack.four_in_one_esc", weight: 35, evidence: "4-in-1 ESC" },
      { code: "fc_esc_stack.complete_stack", weight: 25, evidence: "stack" },
    ],
  };
}

export function extractAliExpressFcEscStackRecord(
  record: ProviderIngestionRecord,
): ProductSpecExtractionResult {
  const text = collectText(record);
  const specs: FcEscStackAutomaticSpecs = {};
  const mount = singleMatch(text, /\b((?:20|25\.5|30\.5)\s*x\s*(?:20|25\.5|30\.5))(?:\s*mm)?\b/g);
  const current = singleMatch(text, /\b(\d{2,3})\s*a\b/g);
  const burst = singleMatch(text, /\b(?:burst|max)\s*(\d{2,3})\s*a\b|\b(\d{2,3})\s*a\s*(?:burst|max)\b/g);
  const mcu = singleMatch(text, /\b(f405|f411|f722|h743)\b/g);
  const gyro = singleMatch(text, /\b(bmi270|mpu6000|icm42688p|icm42688)\b/g);
  const uart = singleMatch(text, /\b(\d{1,2})\s*uarts?\b/g);
  const weight = singleMatch(text, /\b(?:weight|poids)\s*(?:of|de|:)?\s*(\d+(?:\.\d+)?)\s*g\b/g);
  const dimensions = singleMatch(text, /\b(\d+(?:\.\d+)?\s*x\s*\d+(?:\.\d+)?(?:\s*x\s*\d+(?:\.\d+)?)?)\s*mm\b/g);
  const cells = parseCellRange(text);
  const becs = uniqueMatches(text, /\b(?:5v|9v|10v|12v)\s*\d+(?:\.\d+)?\s*a\s*bec\b/g);

  specs.bundleType = extracted("fc-esc-stack", "FC + ESC 4-en-1 stack");
  specs.integrationMode = extracted("two-board-stack", "stack");
  if (mount?.[1]) specs.mountPatternMm = extracted(mount[1].replace(/\s/g, ""), mount[0]);
  if (weight?.[1]) specs.totalWeightGrams = extracted(Number(weight[1]), weight[0]);
  if (dimensions?.[1]) specs.dimensionsMm = extracted(dimensions[1].replace(/\s/g, ""), dimensions[0]);
  if (becs.length === 1) specs.becOutputs = extracted(becs, becs[0] ?? "BEC");

  specs.flightController = {};
  specs.esc = { architecture: extracted("4in1", "4-in-1 ESC") };
  if (mcu?.[1]) specs.flightController.mcu = extracted(mcu[1].toUpperCase() as "F405" | "F411" | "F722" | "H743", mcu[0]);
  if (gyro?.[1]) specs.flightController.gyro = extracted(gyro[1].toUpperCase() as "BMI270" | "MPU6000" | "ICM42688" | "ICM42688P", gyro[0]);
  if (uart?.[1]) specs.flightController.uartCount = extracted(Number(uart[1]), uart[0]);
  if (current?.[1] && !/burst|max/.test(current[0])) specs.esc.continuousCurrentA = extracted(Number(current[1]), current[0]);
  const burstValue = burst?.[1] ?? burst?.[2];
  if (burstValue && burst) specs.esc.burstCurrentA = extracted(Number(burstValue), burst[0]);
  if (cells) {
    specs.flightController.inputCellMin = cells.min;
    specs.flightController.inputCellMax = cells.max;
    specs.esc.inputCellMin = cells.min;
    specs.esc.inputCellMax = cells.max;
  }

  return { category: "fc-esc-stack", specs };
}
