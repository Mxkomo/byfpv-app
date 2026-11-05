// Fields reviewed in the semi-automatic review, per category: the fields the
// densification pipeline extracts and proves with a quote (each one has a
// quote parser in src/server/spec-quote-parsing). Field names are those of
// the quote parsers.

import type { SpecQuoteField } from "../spec-quote-parsing/spec-quote-parsers";
import { CATEGORY_FIELDS, inFieldVocabulary, isMountPatternText } from "../spec-quote-verification/fields";

export type ReviewCandidateCategory =
  | "video-antenna"
  | "motor"
  | "video-transmitter"
  | "frame"
  | "flight-controller"
  | "esc"
  | "aio";

export type ReviewFieldKind = "number" | "enum" | "pattern-list" | "number-list" | "mount" | "range" | "boolean" | "pattern";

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
const MCUS = ["F405", "F411", "F722", "F745", "H743", "G473", "AT32F435"] as const;
const GYROS = ["BMI270", "MPU6000", "ICM42688", "ICM42688P"] as const;
const BATTERY_CONNECTORS = ["BT2.0", "A30", "PH2.0", "NX69", "EM2.0", "GNB27", "XT30", "XT60"] as const;
const MOUNT_PATTERN_HELP = "« 25.5x25.5 », ou fixation moteur whoop à 3 vis sous la forme « 3xm1.4@6.6 » (3 vis M1.4 sur un cercle de 6,6 mm).";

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
      // Read by the shaft ↔ propeller hole rule (≤ 2 mm, 2026-10-28).
      compatibility: true,
    },
    {
      field: "motorMountPatternMm",
      label: "Fixation moteur",
      unit: "mm",
      kind: "pattern",
      help: `Motif de la base du moteur : ${MOUNT_PATTERN_HELP}`,
      compatibility: true,
    },
  ],
  "video-transmitter": [
    { field: "videoSystem", label: "Système vidéo", kind: "enum", options: ["analog", "dji", "walksnail", "hdzero"], compatibility: true },
    { field: "frequencyMhz", label: "Bande de fréquence", unit: "MHz", kind: "number", compatibility: true },
    { field: "connector", label: "Connecteur d’antenne", kind: "enum", options: CONNECTORS, compatibility: true },
    { field: "outputPowerMw", label: "Puissance max", unit: "mW", kind: "number", compatibility: false },
    {
      field: "includesCamera",
      label: "Caméra incluse",
      kind: "boolean",
      help: "« oui » si le VTX est vendu avec sa caméra (combo VTX + caméra) : l’étape caméra du Builder est alors couverte.",
      compatibility: true,
    },
  ],
  frame: [
    { field: "supportedPropSizeIn", label: "Hélice max", unit: "pouces", kind: "number", compatibility: true },
    { field: "motorMountPatternsMm", label: "Entraxes moteur", unit: "mm", kind: "pattern-list", help: MOUNT_PATTERN_HELP, compatibility: true },
    { field: "cameraWidthsMm", label: "Largeurs caméra", unit: "mm", kind: "number-list", compatibility: true },
    { field: "wheelbaseMm", label: "Empattement", unit: "mm", kind: "number", compatibility: false },
    // Read by the frame ↔ FC/stack/AIO mount rule since 2026-10-28.
    { field: "stackMountPatternsMm", label: "Entraxes stack / AIO", unit: "mm", kind: "pattern-list", compatibility: true },
    { field: "frameWeightGrams", label: "Poids du frame", unit: "g", kind: "number", compatibility: false },
    { field: "frameFormat", label: "Format", kind: "enum", options: ["deadcat", "true-x", "squashed-x", "cinewhoop"], compatibility: false },
    {
      field: "ductDiameterMm",
      label: "Hélices des conduits",
      unit: "mm",
      kind: "number",
      help: "Frame à conduits : taille d’hélice pour laquelle les conduits sont faits, en mm écrits sur la page (« Propeller: 31mm »). Vide pour un frame ouvert.",
      compatibility: true,
    },
    {
      field: "frameClass",
      label: "Classe de frame",
      kind: "enum",
      options: ["tinywhoop-65", "tinywhoop-75"],
      help: "Whoop de 65 ou 75 mm, d’après une taille écrite (« 65mm whoop frame », « Wheelbase: 75mm »), pas d’après le nom du modèle. Pilote l’affichage du Builder (GPS et buzzer masqués).",
      compatibility: false,
    },
  ],
  "flight-controller": [
    { field: "mountingPatternMm", label: "Entraxe de fixation", unit: "mm", kind: "mount", compatibility: true },
    { field: "inputCellMin", label: "Cellules min", unit: "S", kind: "number", compatibility: true },
    { field: "inputCellMax", label: "Cellules max", unit: "S", kind: "number", compatibility: true },
    { field: "mcu", label: "MCU", kind: "enum", options: MCUS, compatibility: false },
    { field: "gyro", label: "Gyroscope", kind: "enum", options: GYROS, compatibility: false },
  ],
  esc: [
    { field: "inputCellMin", label: "Cellules min", unit: "S", kind: "number", compatibility: true },
    { field: "inputCellMax", label: "Cellules max", unit: "S", kind: "number", compatibility: true },
    { field: "continuousCurrentA", label: "Courant continu", unit: "A", kind: "number", compatibility: false },
    { field: "burstCurrentA", label: "Courant de pointe", unit: "A", kind: "number", compatibility: false },
    { field: "architecture", label: "Architecture", kind: "enum", options: ["4in1", "single"], compatibility: false },
  ],
  // Whoop AIO board. A board without receiver or VTX (a 3in1 for a digital
  // system) declares it for the whole part (review-candidate-integrated.ts):
  // every field of the part is then « Non applicable ».
  aio: [
    { field: "mountingPatternMm", label: "Entraxe de fixation", unit: "mm", kind: "mount", compatibility: true },
    { field: "inputCellMin", label: "Cellules min", unit: "S", kind: "number", compatibility: true },
    { field: "inputCellMax", label: "Cellules max", unit: "S", kind: "number", compatibility: true },
    {
      field: "batteryConnector",
      label: "Prise batterie",
      kind: "enum",
      options: BATTERY_CONNECTORS,
      compatibility: true,
    },
    {
      field: "batteryConnectorMounting",
      label: "Montage de la prise",
      kind: "enum",
      options: ["pigtail", "board"],
      help: "« pigtail » : la prise termine un câble soudé à la carte (remplaçable) ; « board » : la prise est une embase de la carte.",
      compatibility: true,
    },
    {
      field: "receiverProtocol",
      label: "Récepteur intégré",
      kind: "enum",
      options: ["ELRS", "FrSky", "Crossfire", "Tracer", "Ghost", "DSMX", "Flysky"],
      help: "Protocole du récepteur soudé sur la carte. Carte sans récepteur : « Pas de récepteur intégré » en haut de la fiche.",
      compatibility: true,
    },
    { field: "receiverFrequencyMhz", label: "Bande du récepteur", unit: "MHz", kind: "number", compatibility: false },
    {
      field: "vtxFrequencyMhz",
      label: "Bande du VTX intégré",
      unit: "MHz",
      kind: "number",
      help: "Carte sans VTX (3in1 pour un système numérique) : « Pas de VTX intégré » en haut de la fiche.",
      compatibility: true,
    },
    { field: "vtxOutputPowerMw", label: "Puissance du VTX", unit: "mW", kind: "number", compatibility: false },
    {
      field: "vtxAntenna",
      label: "Antenne du VTX",
      kind: "enum",
      options: ["u.fl", "mmcx", "sma", "rp-sma", "soldered"],
      help: "Connecteur d’antenne du VTX intégré, ou « soldered » si l’antenne est soudée à la carte (l’étape antenne du Builder est alors couverte).",
      compatibility: true,
    },
    { field: "mcu", label: "MCU", kind: "enum", options: MCUS, compatibility: false },
    { field: "gyro", label: "Gyroscope", kind: "enum", options: GYROS, compatibility: false },
    { field: "continuousCurrentA", label: "Courant continu de l’ESC", unit: "A", kind: "number", compatibility: false },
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
  if (definition.kind === "boolean" && typeof value === "boolean") return value ? "oui" : "non";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

// Value typed by a reviewer → field value, or null when it cannot be read.
export function parseReviewFieldInput(definition: ReviewFieldDefinition, raw: string): unknown {
  // A comma between two digits is a decimal comma ("25,5"); any other comma
  // separates list items ("16x16, 19x19").
  const text = raw.trim().toLowerCase().replace(/(?<=\d),(?=\d)/g, ".").replace(/[×*]/g, "x");
  if (!text) return null;

  switch (definition.kind) {
    case "number": {
      const value = Number(text);
      return Number.isFinite(value) ? value : null;
    }
    case "enum":
      return definition.options?.find((option) => option.toLowerCase() === text) ?? null;
    case "pattern-list": {
      const patterns = text.split(/[\s;,/]+/).filter(Boolean).map(normalizeTypedPattern);
      return patterns.length && patterns.every((pattern) => pattern !== null) ? patterns : null;
    }
    case "pattern":
      return normalizeTypedPattern(text.replace(/\s+/g, ""));
    case "boolean":
      return ["oui", "yes", "true", "vrai"].includes(text) ? true : ["non", "no", "false", "faux"].includes(text) ? false : null;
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

// "25.5x25.5" → "25.5x25.5", "16.0x16" → "16x16", "3xm1.4@6.6" kept: the
// field vocabulary's two forms (isMountPatternText).
function normalizeTypedPattern(pattern: string): string | null {
  if (/^\d{1,2}(\.\d)?x\d{1,2}(\.\d)?$/.test(pattern)) return pattern.split("x").map(Number).join("x");
  const threeScrew = /^3xm(\d(?:\.\d)?)@(\d{1,2}(?:\.\d{1,2})?)$/.exec(pattern);
  if (threeScrew) return `3xm${Number(threeScrew[1])}@${Number(threeScrew[2])}`;
  return isMountPatternText(pattern) ? pattern : null;
}

// The value is in the field's vocabulary (spec-quote-verification/fields.ts).
export function inReviewFieldVocabulary(category: ReviewCandidateCategory, field: string, value: unknown) {
  const definition = CATEGORY_FIELDS[category].find((candidate) => candidate.name === field);
  return definition ? inFieldVocabulary(definition, value) : true;
}
