import type { ProductClassificationResult } from "../product-classification/fpv-product-classifier";
import {
  collectProductSpecTextFields,
  normalizeProductSpecText,
} from "../product-spec-extraction/product-spec-extractor";

export type FrameVariantAmbiguityAnalysis = Readonly<{
  ambiguities: readonly string[];
  detectedPropSizesInches: readonly number[];
  detectedWheelbasesMm: readonly number[];
  detectedFormats: readonly string[];
  detectedStackPatternsMm: readonly string[];
  detectedCameraWidthsMm: readonly number[];
  detectedArmThicknessesMm: readonly number[];
  detectedMaterials: readonly string[];
  videoVersions: readonly string[];
}>;

function uniqueNumbers(values: readonly number[]) {
  return [...new Set(values)].sort((left, right) => left - right);
}

function uniqueTexts(values: readonly string[]) {
  return [...new Set(values)].sort();
}

function numbersFromMatches(text: string, pattern: RegExp) {
  return uniqueNumbers(
    Array.from(text.matchAll(pattern))
      .map((match) => Number(match[1]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
}

function contextualMountPatterns(text: string, subjectPattern: string) {
  const matches = Array.from(
    text.matchAll(
      new RegExp(
        `(?:${subjectPattern})\\s+(?:mount(?:ing)?|pattern|holes?|montage)\\s+(\\d{2}(?:\\.5)?)\\s*x\\s*(\\d{2}(?:\\.5)?)`,
        "g",
      ),
    ),
  );

  return uniqueTexts(
    matches.map((match) => `${Number(match[1])}x${Number(match[2])}`),
  );
}

export function analyzeFrameProviderVariantAmbiguity(input: Readonly<{
  title: string | null;
  rawPayload?: Record<string, unknown>;
  classification: ProductClassificationResult;
}>): FrameVariantAmbiguityAnalysis {
  const text = normalizeProductSpecText(
    collectProductSpecTextFields(input).join(" "),
  );
  const detectedPropSizesInches = numbersFromMatches(
    text,
    /\b(\d(?:\.\d)?)\s*(?:inch(?:es)?\b|in\b|pouces?\b|")/g,
  );
  const detectedWheelbasesMm = uniqueNumbers(
    Array.from(
      text.matchAll(
        /(?:\bwheelbase\b|\bempattement\b)\s*(?:(?:of|de)\s*)?(\d{2,3}(?:\.\d)?)\s*mm\b|\b(\d{2,3}(?:\.\d)?)\s*mm\s*(?:wheelbase|empattement)\b/g,
      ),
    )
      .map((match) => Number(match[1] ?? match[2]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
  const formats = [
    ["deadcat", /\bdead\s*cat\b|\bdeadcat\b/],
    ["true-x", /\btrue[-\s]*x\b/],
    ["squashed-x", /\bsquashed[-\s]*x\b/],
    ["cinewhoop", /\bcinewhoop\b/],
  ] as const;
  const detectedFormats = formats
    .filter(([, pattern]) => pattern.test(text))
    .map(([format]) => format);
  const detectedStackPatternsMm = contextualMountPatterns(
    text,
    "stack|flight\\s*controller|fc",
  );
  const cameraMatches = [
    ...text.matchAll(/(?:camera|caméra)\s+(\d{2}(?:\.\d)?)\s*mm\b/g),
    ...text.matchAll(/\b(\d{2}(?:\.\d)?)\s*mm\s+(?:camera|caméra)\b/g),
  ];
  const detectedCameraWidthsMm = uniqueNumbers(
    cameraMatches
      .map((match) => Number(match[1]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
  const detectedArmThicknessesMm = uniqueNumbers(
    Array.from(
      text.matchAll(
        /(?:arm|bras)(?:\s+\S+){0,3}\s+(\d(?:\.\d)?)\s*mm\b|\b(\d(?:\.\d)?)\s*mm(?:\s+\S+){0,3}\s+(?:arm|bras)\b/g,
      ),
    )
      .map((match) => Number(match[1] ?? match[2]))
      .filter((value) => Number.isFinite(value) && value > 0),
  );
  const materialPatterns = [
      ["carbon", /\bcarbon(?:\s+fiber|\s+fibre)?\b/],
      ["aluminium", /\baluminium\b|\baluminum\b/],
      ["fiberglass", /\bfiberglass\b|\bfibre\s+de\s+verre\b/],
    ] as const;
  const detectedMaterials = uniqueTexts(
    materialPatterns
      .filter(([, pattern]) => pattern.test(text))
      .map(([material]) => material),
  );
  const videoVersions = uniqueTexts([
    ...(/\banalog(?:ue|ic)?\b/.test(text) ? ["analog"] : []),
    ...(/\b(?:hd|dji|o3|walksnail|hdzero)\b/.test(text) ? ["hd"] : []),
  ]);
  const ambiguities: string[] = [];

  if (detectedPropSizesInches.length > 1) ambiguities.push("multiple-prop-sizes");
  if (detectedWheelbasesMm.length > 1) ambiguities.push("multiple-wheelbases");
  if (detectedFormats.length > 1) ambiguities.push("multiple-frame-formats");
  if (detectedStackPatternsMm.length > 1) ambiguities.push("multiple-stack-patterns");
  if (detectedCameraWidthsMm.length > 1) ambiguities.push("multiple-camera-widths");
  if (detectedArmThicknessesMm.length > 1) ambiguities.push("multiple-arm-thicknesses");
  if (detectedMaterials.length > 1) ambiguities.push("multiple-materials");
  if (videoVersions.length > 1) ambiguities.push("multiple-video-versions");

  return {
    ambiguities,
    detectedPropSizesInches,
    detectedWheelbasesMm,
    detectedFormats,
    detectedStackPatternsMm,
    detectedCameraWidthsMm,
    detectedArmThicknessesMm,
    detectedMaterials,
    videoVersions,
  };
}
