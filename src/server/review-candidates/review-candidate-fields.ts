// Fields reviewed in the semi-automatic review, per category: the fields the
// densification pipeline extracts and proves with a quote (each one has a
// quote parser in src/server/spec-quote-parsing). Field names are those of
// the quote parsers.

import type { SpecQuoteField } from "../spec-quote-parsing/spec-quote-parsers";
import { CATEGORY_FIELDS, inFieldVocabulary } from "../spec-quote-verification/fields";

export type ReviewCandidateCategory =
  | "video-antenna"
  | "motor"
  | "video-transmitter"
  | "frame"
  | "flight-controller"
  | "esc";

export type ReviewFieldKind = "number" | "enum" | "pattern-list" | "number-list" | "mount" | "range";

export type ReviewFieldDefinition = Readonly<{
  field: SpecQuoteField;
  label: string;
  unit?: string;
  kind: ReviewFieldKind;
  options?: readonly string[];
  // What the field means, shown to the reviewer when the label alone is
  // ambiguous.
  help?: string;
  // Used by the compatibility engine (design report §2.2).
  compatibility: boolean;
}>;

const CONNECTORS = ["sma", "rp-sma", "mmcx", "u.fl"] as const;

export const REVIEW_CANDIDATE_FIELDS: Readonly<Record<ReviewCandidateCategory, readonly ReviewFieldDefinition[]>> = {
  "video-antenna": [
    {
      field: "frequencyRangeMhz",
      label: "Bande de fréquence",
      unit: "MHz",
      kind: "range",
      help: "Plage en MHz (« 5725-5850 », « 4900-5300 ») ou valeur seule (« 5800 »), format du moteur de compatibilité. Une fréquence centrale n’est pas une bande.",
      compatibility: true,
    },
    { field: "connector", label: "Connecteur", kind: "enum", options: CONNECTORS, compatibility: true },
    { field: "polarization", label: "Polarisation", kind: "enum", options: ["rhcp", "lhcp", "linear"], compatibility: false },
  ],
  motor: [
    { field: "kv", label: "KV", kind: "number", compatibility: false },
    { field: "statorDiameterMm", label: "Diamètre du stator", unit: "mm", kind: "number", compatibility: false },
    { field: "statorHeightMm", label: "Hauteur du stator", unit: "mm", kind: "number", compatibility: false },
    {
      field: "shaftDiameterMm",
      label: "Diamètre de l’arbre d’hélice",
      unit: "mm",
      kind: "number",
      help: "Arbre de fixation de l’hélice (5 pour un arbre M5), pas l’arbre interne du rotor : si la page donne les deux, retenir celui de l’hélice.",
      compatibility: false,
    },
  ],
  "video-transmitter": [
    { field: "videoSystem", label: "Système vidéo", kind: "enum", options: ["analog", "dji", "walksnail", "hdzero"], compatibility: true },
    { field: "frequencyMhz", label: "Bande de fréquence", unit: "MHz", kind: "number", compatibility: true },
    { field: "connector", label: "Connecteur d’antenne", kind: "enum", options: CONNECTORS, compatibility: true },
    { field: "outputPowerMw", label: "Puissance max", unit: "mW", kind: "number", compatibility: false },
  ],
  frame: [
    { field: "supportedPropSizeIn", label: "Hélice max", unit: "pouces", kind: "number", compatibility: true },
    { field: "motorMountPatternsMm", label: "Entraxes moteur", unit: "mm", kind: "pattern-list", compatibility: true },
    { field: "cameraWidthsMm", label: "Largeurs caméra", unit: "mm", kind: "number-list", compatibility: true },
    { field: "wheelbaseMm", label: "Empattement", unit: "mm", kind: "number", compatibility: false },
    { field: "stackMountPatternsMm", label: "Entraxes stack", unit: "mm", kind: "pattern-list", compatibility: false },
    { field: "frameWeightGrams", label: "Poids du frame", unit: "g", kind: "number", compatibility: false },
    { field: "frameFormat", label: "Format", kind: "enum", options: ["deadcat", "true-x", "squashed-x", "cinewhoop"], compatibility: false },
  ],
  "flight-controller": [
    { field: "mountingPatternMm", label: "Entraxe de fixation", unit: "mm", kind: "mount", compatibility: true },
    { field: "inputCellMin", label: "Cellules min", unit: "S", kind: "number", compatibility: true },
    { field: "inputCellMax", label: "Cellules max", unit: "S", kind: "number", compatibility: true },
    { field: "mcu", label: "MCU", kind: "enum", options: ["F405", "F411", "F722", "H743"], compatibility: false },
    { field: "gyro", label: "Gyroscope", kind: "enum", options: ["BMI270", "MPU6000", "ICM42688", "ICM42688P"], compatibility: false },
  ],
  esc: [
    { field: "inputCellMin", label: "Cellules min", unit: "S", kind: "number", compatibility: true },
    { field: "inputCellMax", label: "Cellules max", unit: "S", kind: "number", compatibility: true },
    { field: "continuousCurrentA", label: "Courant continu", unit: "A", kind: "number", compatibility: false },
    { field: "burstCurrentA", label: "Courant de pointe", unit: "A", kind: "number", compatibility: false },
    { field: "architecture", label: "Architecture", kind: "enum", options: ["4in1", "single"], compatibility: false },
  ],
};

export function isReviewCandidateCategory(value: string): value is ReviewCandidateCategory {
  return Object.prototype.hasOwnProperty.call(REVIEW_CANDIDATE_FIELDS, value);
}

export function getReviewFieldDefinition(category: ReviewCandidateCategory, field: string) {
  return REVIEW_CANDIDATE_FIELDS[category].find((definition) => definition.field === field) ?? null;
}

export function formatReviewFieldValue(definition: ReviewFieldDefinition, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (definition.kind === "mount" && typeof value === "object") {
    const mount = value as { widthMm?: number; heightMm?: number };
    return `${mount.widthMm}×${mount.heightMm}`;
  }
  if (definition.kind === "range" && typeof value === "object") {
    const range = value as { minMhz?: number; maxMhz?: number };
    return range.minMhz === range.maxMhz ? `${range.minMhz}` : `${range.minMhz}–${range.maxMhz}`;
  }
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

// Value typed by a reviewer → field value, or null when it cannot be read.
export function parseReviewFieldInput(definition: ReviewFieldDefinition, raw: string): unknown {
  const text = raw.trim().toLowerCase().replace(",", ".").replace(/[×*]/g, "x");
  if (!text) return null;

  switch (definition.kind) {
    case "number": {
      const value = Number(text);
      return Number.isFinite(value) ? value : null;
    }
    case "enum":
      return definition.options?.find((option) => option.toLowerCase() === text) ?? null;
    case "pattern-list": {
      const patterns = text.split(/[\s;,/]+/).filter(Boolean);
      const valid = patterns.every((pattern) => /^\d{1,2}(\.\d)?x\d{1,2}(\.\d)?$/.test(pattern));
      return valid && patterns.length ? patterns.map((pattern) => pattern.split("x").map(Number).join("x")) : null;
    }
    case "number-list": {
      const values = text.split(/[\s;,/]+/).filter(Boolean).map(Number);
      return values.length && values.every(Number.isFinite) ? [...new Set(values)].sort((a, b) => a - b) : null;
    }
    case "range": {
      const match = /^(\d{3,5})(?:\s*(?:-|~|to)\s*(\d{3,5}))?$/.exec(text.replace(/[–—]/g, "-").replace(/\s*mhz$/, ""));
      if (!match) return null;
      const minMhz = Number(match[1]);
      const maxMhz = Number(match[2] ?? match[1]);
      return minMhz <= maxMhz ? { minMhz, maxMhz } : null;
    }
    case "mount": {
      const match = /^(\d{1,2}(?:\.\d)?)\s*x\s*(\d{1,2}(?:\.\d)?)$/.exec(text);
      return match ? { widthMm: Number(match[1]), heightMm: Number(match[2]) } : null;
    }
  }
}

// The value is in the field's vocabulary (spec-quote-verification/fields.ts).
export function inReviewFieldVocabulary(category: ReviewCandidateCategory, field: string, value: unknown) {
  const definition = CATEGORY_FIELDS[category].find((candidate) => candidate.name === field);
  return definition ? inFieldVocabulary(definition, value) : true;
}
