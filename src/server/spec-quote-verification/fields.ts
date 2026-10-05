// Fields evaluated per category: only those for which an existing
// spec-rules parser (product-spec-extractor.ts) exists, since the verifier
// recomputes every value from its quote with that parser. A field without a
// parser cannot be proved (design report §3.3).

export type EvalCategory =
  | "video-antenna"
  | "motor"
  | "video-transmitter"
  | "frame"
  | "flight-controller"
  | "esc";

export type FieldDef = {
  name: string;
  // Description given to the model (value format = parser vocabulary).
  description: string;
  jsonType: "number" | "string" | "string[]" | "number[]" | "mount" | "range";
  enumValues?: readonly string[];
  // Variant axis (design report §3.3): a value on this axis must be pinned to
  // the target variant, never taken from a list covering the whole range.
  variantAxis?: boolean;
  bounds?: [number, number];
  // Closed list of numeric values (a frequency band is one of the parser's
  // band centers, never a centre frequency like 5100).
  allowedValues?: readonly number[];
};

// Band centers of the frequency quote parser (spec-quote-parsers.ts BANDS).
const FREQUENCY_BANDS_MHZ = [868, 915, 1300, 2400, 5800] as const;

export const CATEGORY_FIELDS: Record<EvalCategory, FieldDef[]> = {
  "video-antenna": [
    // A range in MHz, the compatibility engine's format (2026-10-05; was the
    // band center frequencyMhz, which cannot say "4.9 GHz" nor "wide band").
    {
      name: "frequencyRangeMhz",
      jsonType: "range",
      bounds: [100, 10000],
      description:
        "Frequency band of the antenna as a range in MHz {minMhz, maxMhz}: a stated range ('5.725-5.850GHz' → 5725-5850, 'Bandwidth: 4.9GHz~5.3GHz' → 4900-5300) or a single stated frequency ('5.8GHz' → 5800-5800). A centre, maximum or minimum frequency is not the band.",
    },
    { name: "polarization", jsonType: "string", enumValues: ["rhcp", "lhcp", "linear"], variantAxis: true, description: "Polarization of the target antenna." },
    { name: "connector", jsonType: "string", enumValues: ["sma", "rp-sma", "mmcx", "u.fl"], variantAxis: true, description: "RF connector of the target antenna (IPEX/IPX = u.fl)." },
  ],
  motor: [
    { name: "kv", jsonType: "number", variantAxis: true, bounds: [100, 60000], description: "KV rating of the target motor." },
    { name: "statorDiameterMm", jsonType: "number", bounds: [5, 80], description: "Stator diameter in mm (first two digits of a size like 2207 → 22)." },
    { name: "statorHeightMm", jsonType: "number", bounds: [1, 40], description: "Stator height in mm (last two digits of a size like 2207 → 7)." },
    {
      name: "shaftDiameterMm",
      jsonType: "number",
      bounds: [1, 12],
      description:
        "Diameter in mm of the shaft the propeller mounts on (the prop-side output shaft, e.g. 5 for an M5 shaft), NOT the inner rotor shaft. If the page states both (e.g. 'prop mounting shaft diameter: 5mm' and 'Shaft Diameter: 4.0mm'), report the propeller-side one.",
    },
  ],
  "video-transmitter": [
    { name: "videoSystem", jsonType: "string", enumValues: ["analog", "dji", "walksnail", "hdzero"], description: "Video system of the VTX." },
    { name: "frequencyMhz", jsonType: "number", allowedValues: FREQUENCY_BANDS_MHZ, description: "Frequency band in MHz: 5800 for a 5.8 GHz VTX." },
    { name: "outputPowerMw", jsonType: "number", bounds: [1, 10000], description: "Maximum output power in mW." },
    { name: "connector", jsonType: "string", enumValues: ["sma", "rp-sma", "mmcx", "u.fl"], variantAxis: true, description: "Antenna connector of the VTX (IPEX/IPX = u.fl)." },
  ],
  frame: [
    { name: "supportedPropSizeIn", jsonType: "number", bounds: [1, 15], description: "Maximum propeller size in inches." },
    { name: "wheelbaseMm", jsonType: "number", bounds: [50, 1500], description: "Wheelbase (diagonal motor-to-motor distance) in mm." },
    { name: "motorMountPatternsMm", jsonType: "string[]", description: "Motor mounting hole patterns, each as 'WxH' in mm, e.g. ['16x16','19x19']." },
    { name: "stackMountPatternsMm", jsonType: "string[]", description: "Flight controller / stack mounting patterns, each as 'WxH' in mm, e.g. ['20x20','30.5x30.5']." },
    { name: "cameraWidthsMm", jsonType: "number[]", description: "FPV camera widths the frame accepts, in mm (e.g. [19, 20])." },
    { name: "frameWeightGrams", jsonType: "number", bounds: [5, 2000], description: "Weight of the bare frame in grams (not a complete drone)." },
    { name: "frameFormat", jsonType: "string", enumValues: ["deadcat", "true-x", "squashed-x", "cinewhoop"], description: "Frame geometry." },
  ],
  "flight-controller": [
    { name: "mcu", jsonType: "string", enumValues: ["F405", "F411", "F722", "H743"], description: "MCU family." },
    { name: "gyro", jsonType: "string", enumValues: ["BMI270", "MPU6000", "ICM42688", "ICM42688P"], variantAxis: true, description: "Gyro / IMU of the target board version." },
    { name: "mountingPatternMm", jsonType: "mount", description: "Mounting hole pattern {widthMm, heightMm}, e.g. {20,20} or {30.5,30.5}." },
    { name: "inputCellMin", jsonType: "number", bounds: [1, 14], description: "Minimum LiPo cell count (S) of the input voltage range." },
    { name: "inputCellMax", jsonType: "number", bounds: [1, 14], description: "Maximum LiPo cell count (S) of the input voltage range." },
  ],
  esc: [
    { name: "continuousCurrentA", jsonType: "number", bounds: [1, 300], description: "Continuous current per motor channel in A." },
    { name: "burstCurrentA", jsonType: "number", bounds: [1, 400], description: "Burst current per motor channel in A." },
    { name: "inputCellMin", jsonType: "number", bounds: [1, 14], description: "Minimum LiPo cell count (S)." },
    { name: "inputCellMax", jsonType: "number", bounds: [1, 14], description: "Maximum LiPo cell count (S)." },
    { name: "architecture", jsonType: "string", enumValues: ["single", "4in1"], description: "'4in1' for a 4-in-1 ESC board, 'single' for an individual ESC." },
  ],
};

export function sameValue(a: unknown, b: unknown): boolean {
  if (a === null || a === undefined || b === null || b === undefined) {
    return (a ?? null) === (b ?? null);
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const left = [...new Set(a.map(String))].sort();
    const right = [...new Set(b.map(String))].sort();
    return left.length === right.length && left.every((value, index) => value === right[index]);
  }
  if (typeof a === "object" && typeof b === "object") {
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    return [...keys].every((key) => sameValue(left[key], right[key]));
  }
  if (typeof a === "number" && typeof b === "number") {
    return Math.abs(a - b) < 1e-9;
  }
  return String(a).toLowerCase() === String(b).toLowerCase();
}

// The field's vocabulary: type, enum values, closed list, bounds. Checked by
// the review tool on every value a reviewer keeps (proved, retained
// candidate or correction).
export function inFieldVocabulary(def: FieldDef, value: unknown): boolean {
  switch (def.jsonType) {
    case "number":
      return (
        typeof value === "number" &&
        Number.isFinite(value) &&
        (!def.allowedValues || def.allowedValues.includes(value)) &&
        (!def.bounds || (value >= def.bounds[0] && value <= def.bounds[1]))
      );
    case "string":
      return typeof value === "string" && (!def.enumValues || def.enumValues.includes(value));
    case "string[]":
      return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string" && /^\d+(?:\.\d+)?x\d+(?:\.\d+)?$/.test(item));
    case "number[]":
      return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "number" && Number.isFinite(item) && item > 0);
    case "range": {
      const range = value as { minMhz?: unknown; maxMhz?: unknown } | null;
      return (
        typeof range?.minMhz === "number" &&
        typeof range.maxMhz === "number" &&
        range.minMhz <= range.maxMhz &&
        (!def.bounds || (range.minMhz >= def.bounds[0] && range.maxMhz <= def.bounds[1]))
      );
    }
    case "mount": {
      const mount = value as { widthMm?: unknown; heightMm?: unknown } | null;
      return typeof mount?.widthMm === "number" && typeof mount.heightMm === "number" && mount.widthMm > 0 && mount.heightMm > 0;
    }
  }
}

export function describeFieldVocabulary(def: FieldDef): string {
  if (def.allowedValues) return def.allowedValues.join(", ");
  if (def.enumValues) return def.enumValues.join(", ");
  if (def.jsonType === "range" && def.bounds) return `plage min-max de ${def.bounds[0]} à ${def.bounds[1]}`;
  if (def.bounds) return `${def.bounds[0]} à ${def.bounds[1]}`;
  return def.jsonType;
}
