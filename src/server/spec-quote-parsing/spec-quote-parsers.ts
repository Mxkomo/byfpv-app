// Per-field parsers that re-read a quote copied verbatim from a spec sheet
// ("KV: 1750", "MCU: STM32F722", "Battery input voltage: 3S - 8S",
// "Antenna 1(IPEX)"…). They back the deterministic verifier of the
// densification pipeline (docs/component-scale-pipeline-design.md §3.3): a
// value proposed by a model is accepted only if the parser, run on the quote
// alone, returns exactly that value.
//
// Conservative by construction: a quote that states several values for a
// scalar field (a range of variants, two configurations, a list of options)
// is "ambiguous", never resolved to one of them. Unlike the title extractor
// (product-spec-extractor.ts), these parsers expect the quote to be about the
// field already: they do not need the surrounding words ("motor", "frame")
// that the title extractor uses to guess what a number refers to.

export const SPEC_QUOTE_FIELDS = [
  "frequencyMhz",
  "frequencyRangeMhz",
  "polarization",
  "connector",
  "kv",
  "statorDiameterMm",
  "statorHeightMm",
  "shaftDiameterMm",
  "videoSystem",
  "outputPowerMw",
  "supportedPropSizeIn",
  "wheelbaseMm",
  "motorMountPatternsMm",
  "stackMountPatternsMm",
  "cameraWidthsMm",
  "frameWeightGrams",
  "frameFormat",
  "mcu",
  "gyro",
  "mountingPatternMm",
  "inputCellMin",
  "inputCellMax",
  "continuousCurrentA",
  "burstCurrentA",
  "architecture",
  // Tinywhoop segment (2026-11): frame ducts and class, 3-screw motor
  // mount, battery plug and how it is attached, the elements integrated on
  // an AIO board, a VTX sold with its camera.
  "ductDiameterMm",
  "frameClass",
  "motorMountPatternMm",
  "batteryConnector",
  "batteryConnectorMounting",
  "receiverProtocol",
  "receiverFrequencyMhz",
  "vtxFrequencyMhz",
  "vtxOutputPowerMw",
  "vtxAntenna",
  "includesCamera",
] as const;

export type SpecQuoteField = (typeof SPEC_QUOTE_FIELDS)[number];

export type SpecQuoteParse =
  | { kind: "value"; value: unknown }
  | { kind: "ambiguous"; values: unknown[] }
  | { kind: "none" };

const NONE: SpecQuoteParse = { kind: "none" };

export function normalizeQuote(quote: string) {
  return quote
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(?<=\d),(?=\d)/g, ".")
    // "30. 5 x 30.5": a stray space inside a decimal number
    .replace(/(?<=\d)\.\s(?=\d)/g, ".")
    .replace(/[×*✕]/g, "x")
    .replace(/[–—−]/g, "-")
    .replace(/[：]/g, ":")
    // typographic inch marks right after a number: 5“ / 5” / 5″ → 5"
    .replace(/(?<=\d)\s*[“”″]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function sameScalar(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function unique<T>(values: T[]): T[] {
  const out: T[] = [];
  for (const value of values) {
    if (!out.some((known) => sameScalar(known, value))) out.push(value);
  }
  return out;
}

function single(values: unknown[]): SpecQuoteParse {
  const distinct = unique(values);
  if (distinct.length === 0) return NONE;
  if (distinct.length === 1) return { kind: "value", value: distinct[0] };
  return { kind: "ambiguous", values: distinct };
}

function num(value: string) {
  return Number(value);
}

// ---------------------------------------------------------------- frequency

const BANDS = [
  { center: 5800, min: 5100, max: 6100 },
  { center: 2400, min: 2300, max: 2500 },
  { center: 1300, min: 1000, max: 1400 },
  { center: 915, min: 900, max: 930 },
  { center: 868, min: 860, max: 870 },
];

function frequencyMentionsMhz(text: string): number[] {
  const values: number[] = [];
  // "5g8", "1g3", "2g4"
  for (const match of text.matchAll(/\b(\d)g(\d)\b/g)) {
    values.push(num(`${match[1]}.${match[2]}`) * 1000);
  }
  // ranges with a single unit: "5.725-5.850ghz", "5500-6000 mhz", "5.5g~6ghz"
  for (const match of text.matchAll(
    /\b(\d+(?:\.\d+)?)\s*(ghz|mhz|g)?\s*(?:-|~|to)\s*(\d+(?:\.\d+)?)\s*(ghz|mhz|g)\b/g,
  )) {
    const unit = match[4]!;
    const leftUnit = match[2] ?? unit;
    values.push(toMhz(num(match[1]!), leftUnit), toMhz(num(match[3]!), unit));
  }
  const withoutRanges = text.replace(
    /\b(\d+(?:\.\d+)?)\s*(ghz|mhz|g)?\s*(?:-|~|to)\s*(\d+(?:\.\d+)?)\s*(ghz|mhz|g)\b/g,
    " ",
  );
  for (const match of withoutRanges.matchAll(/\b(\d+(?:\.\d+)?)\s*(ghz|mhz|g)\b/g)) {
    values.push(toMhz(num(match[1]!), match[2]!));
  }
  // German compounds: "ELRS-2,4-GHz-Empfänger", "5,8-GHz-VTX" (GHz/MHz
  // only: a bare "-g" may be a weight).
  for (const match of withoutRanges.matchAll(/\b(\d+(?:\.\d+)?)-(ghz|mhz)\b/g)) {
    values.push(toMhz(num(match[1]!), match[2]!));
  }
  // "Frequency range(MHz):5500-6000" (unit in the label)
  if (/\(mhz\)|\bmhz\s*:/.test(text)) {
    for (const match of text.matchAll(/\b(\d{3,4})\s*(?:-|~)\s*(\d{3,4})\b/g)) {
      values.push(num(match[1]!), num(match[2]!));
    }
  }
  return values.filter((value) => Number.isFinite(value) && value > 0);
}

// A bare "g" (not "ghz") is a frequency only for the usual RF bands written
// that way ("5.8g", "2.4g", "1.3g", "4.9g", "5.5g~6ghz"); any other "Xg" is a
// weight ("2.6g", "1.6g~1.8g", "140g").
const BARE_G_BANDS: ReadonlyArray<readonly [number, number]> = [
  [1.2, 1.3],
  [2.4, 2.4],
  [3.3, 3.3],
  [4.9, 6.0],
];

function toMhz(value: number, unit: string) {
  if (unit === "mhz") return value;
  if (unit === "g" && !BARE_G_BANDS.some(([low, high]) => value >= low && value <= high)) return Number.NaN;
  return Math.round(value * 1000);
}

// A line labelled as a weight never states a frequency through a bare "g"
// ("Weight: 2.6g", "Poids : 1.6g~1.8g").
const WEIGHT_LINE = /\b(?:weight|poids|masse|grams?|grammes?)\b/;

function withoutWeights(text: string) {
  return text
    .split("\n")
    .map((line) => (WEIGHT_LINE.test(line) ? line.replace(/\b\d+(?:\.\d+)?\s*g\b(?!hz)/g, " ") : line))
    .join("\n");
}

// The receiver and the VTX of an AIO are told apart by their band: a
// receiver is 2.4 GHz / 900 MHz, a VTX 5.8 GHz (or 1.3 GHz). A line stating
// both ("ELRS 2.4GHz receiver and 5.8GHz VTX") gives each its own.
const RECEIVER_BANDS_MHZ = [2400, 915, 868];
const VTX_BANDS_MHZ = [5800, 1300];

function parseFrequencyAmong(text: string, centers: readonly number[]): SpecQuoteParse {
  const parsed = parseFrequency(text);
  if (parsed.kind === "value") return centers.includes(parsed.value as number) ? parsed : NONE;
  if (parsed.kind === "ambiguous") {
    const kept = (parsed.values as Array<number | null>).filter((value): value is number => value !== null && centers.includes(value));
    return parsed.values.some((value) => value === null) ? parsed : single(kept);
  }
  return NONE;
}

function parseFrequency(text: string): SpecQuoteParse {
  const bands = frequencyMentionsMhz(withoutWeights(text)).map(
    (mhz) => BANDS.find((band) => mhz >= band.min && mhz <= band.max)?.center ?? null,
  );
  if (bands.some((band) => band === null)) {
    return bands.every((band) => band === null) ? NONE : { kind: "ambiguous", values: unique(bands) };
  }
  return single(bands);
}

// Frequency band as a range in MHz, the format of the compatibility engine
// (src/features/compatibility/parse-frequency-band.ts, there in GHz): a
// stated range ("4.9GHz~5.3GHz", "Frequency range(MHz):5500-6000") or a
// single stated frequency ("5.8GHz", "5G8" → min = max). A centre, maximum
// or minimum frequency is not a band ("Center Frequency: 5.1GHz" on a 4.9G
// antenna). Single frequencies inside a stated range are that range.
export type FrequencyRangeMhz = { minMhz: number; maxMhz: number };

const FREQUENCY_RANGE_BOUNDS_MHZ = [100, 10000] as const;
const QUALIFIED_FREQUENCY =
  /\b(?:cent(?:er|re)|max(?:imum)?|min(?:imum)?|peak)\s*(?:frequency|freq\.?)?\s*(?:band)?\s*:?\s*\d+(?:\.\d+)?\s*(?:ghz|mhz|g)\b/g;
// Range separators: "-", "~", "to", and the French "à" ("5.5 à 6.1 GHz").
const RANGE_WITH_UNIT = /\b(\d+(?:\.\d+)?)\s*(ghz|mhz|g)?\s*(?:-|~|to|à)\s*(\d+(?:\.\d+)?)\s*(ghz|mhz|g)\b/g;

function inFrequencyBounds(mhz: number) {
  return Number.isFinite(mhz) && mhz >= FREQUENCY_RANGE_BOUNDS_MHZ[0] && mhz <= FREQUENCY_RANGE_BOUNDS_MHZ[1];
}

// "Bandwidth: 500 MHz (5.55 – 6.05 GHz)": a band WIDTH written next to the
// range it spans. When the width equals max − min (rounding tolerance), it is
// the same statement and only the range is kept; otherwise the width stays
// and reads as a second value (ambiguous, refused). Only this adjacent
// "width + range" form, in either order, with or without parentheses.
const RANGE_PARTS = String.raw`(\d+(?:\.\d+)?)\s*(ghz|mhz|g)?\s*(?:-|~|to|à)\s*(\d+(?:\.\d+)?)\s*(ghz|mhz|g)\b`;
const WIDTH_THEN_RANGE = new RegExp(String.raw`\b(\d+(?:\.\d+)?)\s*(ghz|mhz)\s*[(,]?\s*${RANGE_PARTS}\s*\)?`, "g");
const RANGE_THEN_WIDTH = new RegExp(String.raw`\b${RANGE_PARTS}\s*[(,]?\s*(\d+(?:\.\d+)?)\s*(ghz|mhz)\b\s*\)?`, "g");

function widthMatchesRange(width: string, widthUnit: string, low: string, lowUnit: string | undefined, high: string, highUnit: string) {
  const widthMhz = toMhz(num(width), widthUnit);
  const span = toMhz(num(high), highUnit) - toMhz(num(low), lowUnit ?? highUnit);
  return Number.isFinite(widthMhz) && span > 0 && Math.abs(widthMhz - span) <= Math.max(1, widthMhz * 0.01);
}

function dropConsistentBandWidths(text: string) {
  return text
    .replace(WIDTH_THEN_RANGE, (whole, width: string, widthUnit: string, low: string, lowUnit: string | undefined, high: string, highUnit: string) =>
      widthMatchesRange(width, widthUnit, low, lowUnit, high, highUnit) ? ` ${low}${lowUnit ?? ""}-${high}${highUnit} ` : whole,
    )
    .replace(RANGE_THEN_WIDTH, (whole, low: string, lowUnit: string | undefined, high: string, highUnit: string, width: string, widthUnit: string) =>
      widthMatchesRange(width, widthUnit, low, lowUnit, high, highUnit) ? ` ${low}${lowUnit ?? ""}-${high}${highUnit} ` : whole,
    );
}

// "Bandwidth: 500 MHz" with no range on the line: a width, not a band (no
// video band is below 1 GHz). With a range, dropConsistentBandWidths decides.
const LONE_BAND_WIDTH = /\bband\s*-?\s*width\s*:?\s*(\d+(?:\.\d+)?)\s*mhz\b/g;

function parseFrequencyRange(quote: string): SpecQuoteParse {
  let text = dropConsistentBandWidths(withoutWeights(quote).replace(QUALIFIED_FREQUENCY, " "));
  if (!new RegExp(RANGE_WITH_UNIT.source).test(text)) {
    text = text.replace(LONE_BAND_WIDTH, (whole, width: string) => (num(width) < 1000 ? " " : whole));
  }
  const ranges: FrequencyRangeMhz[] = [];
  const points: number[] = [];
  const addRange = (low: number, high: number) => {
    if (inFrequencyBounds(low) && inFrequencyBounds(high) && low < high) ranges.push({ minMhz: low, maxMhz: high });
  };

  for (const match of text.matchAll(RANGE_WITH_UNIT)) {
    const unit = match[4]!;
    addRange(toMhz(num(match[1]!), match[2] ?? unit), toMhz(num(match[3]!), unit));
  }
  // "Frequency range(MHz):5500-6000" (unit in the label)
  if (/\(mhz\)|\bmhz\s*:/.test(text)) {
    for (const match of text.matchAll(/\b(\d{3,4})\s*(?:-|~)\s*(\d{3,4})\b/g)) addRange(num(match[1]!), num(match[2]!));
  }
  const withoutRanges = text.replace(RANGE_WITH_UNIT, " ");
  for (const match of withoutRanges.matchAll(/\b(\d)g(\d)\b/g)) points.push(num(`${match[1]}.${match[2]}`) * 1000);
  for (const match of withoutRanges.matchAll(/\b(\d+(?:\.\d+)?)\s*(ghz|mhz|g)\b/g)) points.push(toMhz(num(match[1]!), match[2]!));

  const values: FrequencyRangeMhz[] = [
    ...ranges,
    ...points
      .filter((mhz) => inFrequencyBounds(mhz) && !ranges.some((range) => mhz >= range.minMhz && mhz <= range.maxMhz))
      .map((mhz) => ({ minMhz: mhz, maxMhz: mhz })),
  ];
  return single(values);
}

// ------------------------------------------------------------ RF / antennas

const CONNECTOR_PATTERNS: Array<[string, RegExp]> = [
  ["rp-sma", /\brp\s*-?\s*sma\b/g],
  ["u.fl", /\bu\s*\.?\s*fl\b|\bipex(?:\s*-?\s*1)?\b|\bipx\b|\bmhf\s*-?\s*1?\b/g],
  ["mmcx", /\bmmcx\b/g],
  ["sma", /\bsma\b/g],
];

function parseConnector(text: string): SpecQuoteParse {
  let rest = text;
  const found: string[] = [];
  for (const [value, pattern] of CONNECTOR_PATTERNS) {
    if (pattern.test(rest)) found.push(value);
    rest = rest.replace(pattern, " ");
  }
  return single(found);
}

function parsePolarization(text: string): SpecQuoteParse {
  const found: string[] = [];
  if (/\brhcp\b|right[\s-]hand(?:ed)? circular/.test(text)) found.push("rhcp");
  if (/\blhcp\b|left[\s-]hand(?:ed)? circular/.test(text)) found.push("lhcp");
  if (/\blinear(?:ly)?(?:\s+polari[sz]ed|\s+polari[sz]ation)?\b/.test(text)) found.push("linear");
  return single(found);
}

function parseVideoSystem(text: string): SpecQuoteParse {
  const found: string[] = [];
  if (/\banalog(?:ue)?\b/.test(text)) found.push("analog");
  if (/\bdji\b|\bo3\b|\bo4\b|\bair\s*unit\b|\bvista\b/.test(text)) found.push("dji");
  if (/\bwalksnail\b|\bavatar\b/.test(text)) found.push("walksnail");
  if (/\bhdzero\b|\bhd\s*zero\b/.test(text)) found.push("hdzero");
  return single(found);
}

function parseOutputPower(text: string): SpecQuoteParse {
  if (/\b(?:all|total|combined)\b/.test(text)) return NONE;
  const levels: number[] = [];
  let unresolvedMax = false;
  // A list/range of levels ending with one unit: "pit/25/400/800/max mw",
  // "25 / 100 / 400 / 500+ mw", "25-1000mw", "25mw/200mw".
  for (const match of text.matchAll(
    /((?:(?:\d+(?:\.\d+)?\+?|pit|max)\s*(?:mw|w)?\s*(?:\/|-|~|,|\bto\b)\s*)*)(\d+(?:\.\d+)?|max)\+?\s*(mw|w)\b/g,
  )) {
    const unit = match[3]!;
    const tokens = `${match[1] ?? ""} ${match[2]}`.split(/\/|-|~|,|\bto\b/).map((token) => token.trim());
    for (const token of tokens) {
      const value = /^(\d+(?:\.\d+)?)\+?\s*(mw|w)?$/.exec(token);
      if (value) {
        // A bare level in a list ending in W is in mW when it is too large
        // for watts ("PIT/25/400/800/1.6W": 25, 400, 800 are mW).
        const bare = num(value[1]!);
        const tokenUnit = value[2] ?? (unit === "w" && bare >= 20 ? "mw" : unit);
        levels.push(tokenUnit === "w" ? Math.round(bare * 1000) : bare);
      } else if (/^max/.test(token)) {
        unresolvedMax = true;
      }
    }
  }
  if (unresolvedMax || levels.length === 0) return unresolvedMax ? { kind: "ambiguous", values: levels } : NONE;
  return { kind: "value", value: Math.max(...levels) };
}

// ------------------------------------------------------------------ motors

function parseKv(text: string): SpecQuoteParse {
  const values: number[] = [];
  for (const match of text.matchAll(/\b(\d{3,5})\s*kv\b/g)) values.push(num(match[1]!));
  for (const match of text.matchAll(/\bkv\s*:?\s*(\d{3,5})\b(?!\s*kv)/g)) values.push(num(match[1]!));
  return single(values.filter((value) => value >= 100 && value <= 60000));
}

function statorSizes(text: string) {
  const sizes: Array<{ diameter: number; height: number }> = [];
  for (const match of text.matchAll(
    /(?:^|[^\d.])(?:[a-z]{1,6}-?)?(\d{2})(\d{2}(?:\.\d)?)(?![\d.]|\s*(?:kv|mah|mm|g\b|w\b|v\b|a\b|mw|rpm|hz))/g,
  )) {
    const diameter = num(match[1]!);
    const height = num(match[2]!);
    if (diameter >= 8 && diameter <= 60 && height >= 2 && height <= 40) {
      sizes.push({ diameter, height });
    }
  }
  return sizes;
}

function parseStator(text: string, part: "diameter" | "height"): SpecQuoteParse {
  // A KV value written "2207 1750kv" must not be read as a stator size.
  const withoutKv = text.replace(/\b\d{3,5}\s*kv\b|\bkv\s*:?\s*\d{3,5}\b/g, " ");
  return single(statorSizes(withoutKv).map((size) => size[part]));
}

function parseShaft(text: string): SpecQuoteParse {
  const values: number[] = [];
  // "Shaft length: 3mm" / "Shaft Protruding Length" are not diameters.
  for (const match of text.matchAll(/\b(?:shaft|arbre|axe)\b([^.;]{0,24}?)\b(?:m|φ|ø)?(\d+(?:\.\d+)?)\s*mm\b/g)) {
    if (/\b(?:length|long|protrud|height|longueur)/.test(match[1]!)) continue;
    values.push(num(match[2]!));
  }
  for (const match of text.matchAll(/\b(\d+(?:\.\d+)?)\s*mm\b[^.;]{0,24}?\b(?:shaft|arbre|axe)\b/g)) {
    values.push(num(match[1]!));
  }
  return single(values.filter((value) => value > 0 && value <= 12));
}

// ------------------------------------------------------------------ frames

// Square hole patterns written as one size ("Motor Mounting: 12mm（M2）/16mm(M3)").
const STANDARD_SQUARE_MM = [9, 12, 16, 19, 20, 25.5, 30.5];

function patternsIn(text: string): string[] {
  const patterns: string[] = [];
  // The end must not continue the number; letters may follow ("30.5mmxm3").
  for (const match of text.matchAll(/\b(\d{1,2}(?:\.\d)?)\s*(?:mm)?\s*x\s*(\d{1,2}(?:\.\d)?)(?![\d.])\s*(?:mm)?/g)) {
    patterns.push(`${num(match[1]!)}x${num(match[2]!)}`);
  }
  return patterns;
}

function squareFromSingle(text: string): string[] {
  // "Stack mounting: 30.5mm (M3)", "20mm/M2", "9/12mm": a single standard
  // size means a square pattern, only when no "WxH" pattern is written.
  const out: string[] = [];
  for (const match of text.matchAll(/\b((?:\d{1,2}(?:\.5)?\s*\/\s*)*\d{1,2}(?:\.5)?)\s*mm\b/g)) {
    for (const part of match[1]!.split("/")) {
      const size = num(part.trim());
      if (STANDARD_SQUARE_MM.includes(size)) out.push(`${size}x${size}`);
    }
  }
  return out;
}


function parseCameraWidths(text: string): SpecQuoteParse {
  if (!/\bcam(?:era)?\b|\bcaméra\b/.test(text)) return NONE;
  const widths: number[] = [];
  // A range of widths ("19-20mm") is only resolved when it spans two
  // adjacent sizes; "14mm-20mm" stays ambiguous.
  for (const match of text.matchAll(/\b(\d{2})\s*(?:mm)?\s*(?:-|~|to)\s*(\d{2})\s*mm\b/g)) {
    const low = num(match[1]!);
    const high = num(match[2]!);
    if (high - low !== 1) return { kind: "ambiguous", values: [] };
    widths.push(low, high);
  }
  const rest = text.replace(/\b(\d{2})\s*(?:mm)?\s*(?:-|~|to)\s*(\d{2})\s*mm\b/g, " ");
  // A list sharing one unit: "19/20mm".
  for (const match of rest.matchAll(/\b((?:\d{2}\s*\/\s*)+\d{2})\s*mm\b/g)) {
    widths.push(...match[1]!.split("/").map((value) => num(value.trim())));
  }
  const singles = rest.replace(/\b(?:\d{2}\s*\/\s*)+\d{2}\s*mm\b/g, " ");
  widths.push(...[...singles.matchAll(/\b(\d{2})\s*mm\b/g)].map((match) => num(match[1]!)));
  const distinct = unique(widths.filter((value) => value >= 12 && value <= 29)).sort((a, b) => a - b);
  return distinct.length ? { kind: "value", value: distinct } : NONE;
}

function parseWheelbase(text: string): SpecQuoteParse {
  const values: number[] = [];
  const withoutNotes = text.replace(/\([^)]*\)/g, " ");
  // The wheelbase is the motor-to-motor diagonal ("Distance moteur à
  // moteur 80.8 mm", studiosport.fr).
  const label = /\b(?:wheelbase|empattement|diagonal|radstand|distance moteur à moteur|motor[\s-]to[\s-]motor(?: distance)?)\b/.exec(withoutNotes);
  if (label) {
    // Every distance written after the label counts: "223mm / 226mm" is two
    // configurations, hence ambiguous.
    const tail = withoutNotes.slice(label.index + label[0].length);
    for (const match of tail.matchAll(/\b(\d{2,4}(?:\.\d)?)\s*(mm)?\b(?!\s*(?:inch|in\b|"|x\b))/g)) {
      values.push(num(match[1]!));
    }
    for (const match of withoutNotes.slice(0, label.index).matchAll(/\b(\d{2,4}(?:\.\d)?)\s*(?:mm)?\s*$/g)) {
      values.push(num(match[1]!));
    }
  }
  return single(values.filter((value) => value >= 50 && value <= 1500));
}

function parseFrameWeight(text: string): SpecQuoteParse {
  // Tolerances ("± 10g", "+/- 5g") are removed first.
  const cleaned = text.replace(/(?:±|\+\s*\/\s*-|\+-)\s*\d+(?:\.\d+)?\s*(?:g|grams?)\b/g, " ");
  if (!/\bweight\b|\bpoids\b|\bgewicht\b/.test(cleaned)) return NONE;
  const values = [...cleaned.matchAll(/\b(\d{1,4}(?:\.\d+)?)\s*(?:g|grams?|grammes?)\b/g)].map((match) => num(match[1]!));
  return single(values.filter((value) => value > 0));
}

function parseFrameFormat(text: string): SpecQuoteParse {
  const found: string[] = [];
  if (/\bdead\s*-?\s*cat\b/.test(text)) found.push("deadcat");
  if (/\btrue\s*-?\s*x\b/.test(text)) found.push("true-x");
  if (/\bsquashed\s*-?\s*x\b/.test(text)) found.push("squashed-x");
  if (/\bcinewhoop\b/.test(text)) found.push("cinewhoop");
  return single(found);
}

function parsePropSize(text: string): SpecQuoteParse {
  const values: number[] = [];
  // ranges: "5-5.1 inch" → maximum
  for (const match of text.matchAll(/\b(\d{1,2}(?:\.\d)?)\s*(?:-|~|to)\s*(\d{1,2}(?:\.\d)?)\s*(?:-\s*)?(?:inch(?:es)?|in\b|"|''|pouces?)/g)) {
    values.push(Math.max(num(match[1]!), num(match[2]!)));
  }
  const withoutRanges = text.replace(/\b(\d{1,2}(?:\.\d)?)\s*(?:-|~|to)\s*(\d{1,2}(?:\.\d)?)\s*(?:-\s*)?(?:inch(?:es)?|in\b|"|''|pouces?)/g, " ");
  for (const match of withoutRanges.matchAll(/\b(\d{1,2}(?:\.\d)?)\s*-?\s*(?:inch(?:es)?|in\b|"|''|pouces?)/g)) {
    values.push(num(match[1]!));
  }
  return single(values.filter((value) => value >= 1 && value <= 15));
}

// ---------------------------------------------------------- electronics

// Whoop AIO boards use the G473 (BETAFPV Matrix 1S, Happymodel CrazyG473)
// and the Artery AT32F435 (NewBeeDrone, Hummingbird).
const KNOWN_MCUS = ["F405", "F411", "F722", "F745", "H743", "G473", "AT32F435"];

function parseMcu(text: string): SpecQuoteParse {
  const found = [...text.matchAll(/(?:\b|stm32|(at32))(f405|f411|f722|f745|h743|h7a3|g473|f435)/g)].map((match) =>
    match[2] === "f435" ? (match[1] ? "AT32F435" : "F435") : match[2]!.toUpperCase(),
  );
  const known = found.filter((value) => KNOWN_MCUS.includes(value));
  return known.length === found.length ? single(known) : { kind: "ambiguous", values: unique(found) };
}

// Every gyro named on the line, known or not ("ICM42688P or LSM6DSV16X" is
// two possible gyros, never the first one), written with or without
// hyphens and spaces ("ICM-42688-P", "Gyroscope ICM42688P").
function parseGyro(text: string): SpecQuoteParse {
  const joined = text.replace(/\b(icm|bmi|mpu)\s*-?\s*(\d{3,5})(?:\s*-?\s*(p)\b)?/g, (_, family: string, digits: string, p?: string) => `${family}${digits}${p ?? ""}`);
  const found: string[] = [];
  for (const match of joined.matchAll(/\b(icm\d{5}p?|bmi\d{3}|mpu\d{4}|lsm6[a-z0-9]+|qmi\d{4}[a-z0-9]*)\b/g)) {
    found.push(match[1]!.toUpperCase());
  }
  return single(found);
}

function parseFcMount(text: string): SpecQuoteParse {
  const patterns = patternsIn(text);
  const values = patterns.length
    ? patterns
    : /\bmount|hole|pattern|\bm[23]\b|\/\s*m[23]\b/.test(text)
      ? squareFromSingle(text)
      : [];
  const parsed = unique(values).map((pattern) => {
    const [width, height] = pattern.split("x").map(Number);
    return { widthMm: width, heightMm: height };
  });
  return single(parsed);
}

function cellRanges(text: string) {
  const ranges: Array<{ min: number; max: number }> = [];
  for (const match of text.matchAll(/\b(\d{1,2})\s*s?\s*(?:-|~|to)\s*(\d{1,2})\s*s\b/g)) {
    const min = num(match[1]!);
    const max = num(match[2]!);
    if (min >= 1 && max <= 14 && min <= max) ranges.push({ min, max });
  }
  return ranges;
}

// A single cell count is the input range only on a line that says it is
// the board's supply ("Input voltage: 1S", "Power supply: 1S LiPo") — a
// whoop AIO takes 1S and nothing else. "Rated Voltage(Lipo): 6S" (a motor)
// is not an input range.
// French and German retailer sheets: "Alimentation 1S uniquement",
// "Stromeingang: Nur 1S".
const CELL_SUPPLY_LABEL =
  /\binput\b|\bsupply\b|\bsupport(?:s|ed)?\b|\bpower(?:ed)?\s+(?:by|input|source)\b|\bbattery\b|\balimentation\b|\bentrée\b|eingang\b|\bversorgung\b/;

function parseCells(text: string, part: "min" | "max"): SpecQuoteParse {
  const ranges = cellRanges(text);
  if (ranges.length) return single(ranges.map((range) => range[part]));
  if (!CELL_SUPPLY_LABEL.test(text) || /\brated\b/.test(text)) return NONE;
  const counts = [...text.matchAll(/\b(\d{1,2})\s*s\b/g)].map((match) => num(match[1]!)).filter((value) => value >= 1 && value <= 14);
  return single(counts);
}

// Burst current words, English, French and German ("18 A crête", "18A en
// pic", "18 A Spitze").
const BURST_WORD = String.raw`(?:burst|peak|spitze|spitzenstrom|crête|pointe|(?:en\s+)?pic)`;

function parseContinuousCurrent(text: string): SpecQuoteParse {
  if (/\b(?:all\s+channels|total|combined)\b/.test(text)) return NONE;
  const cleaned = text
    .replace(/\b(?:burst|peak|max(?:imum)?)\b[^,;]*?\b\d{1,3}\s*a\b/g, " ")
    .replace(new RegExp(String.raw`\b\d{1,3}\s*a\s*${BURST_WORD}(?![a-z])`, "g"), " ");
  if (/\bbec\b/.test(cleaned)) return NONE;
  const values = [...cleaned.matchAll(/\b(\d{1,3})\s*a\b/g)].map((match) => num(match[1]!));
  return single(values);
}

function parseBurstCurrent(text: string): SpecQuoteParse {
  if (/\b(?:all\s+channels|total|combined)\b/.test(text)) return NONE;
  const values: number[] = [];
  for (const match of text.matchAll(/\b(?:burst|peak)\b(?:\s*current)?\s*:?\s*(\d{1,3})\s*(?:a\b|\()/g)) values.push(num(match[1]!));
  for (const match of text.matchAll(new RegExp(String.raw`\b(\d{1,3})\s*a\s*${BURST_WORD}(?![a-z])`, "g"))) values.push(num(match[1]!));
  return single(values);
}

function parseArchitecture(text: string): SpecQuoteParse {
  const found: string[] = [];
  if (/\b4\s*-?\s*in\s*-?\s*1\b|\b4in1\b/.test(text)) found.push("4in1");
  if (/\bsingle\b|\bindividual\b/.test(text)) found.push("single");
  return single(found);
}

// ------------------------------------------------------------ tinywhoop

// 3-screw whoop motor mount: "3-M1.4-6.6mm" (BETAFPV), "3xM1.4@6.6",
// "3 x M1.4 6.6mm", "Φ6.6mm (3*M1.4)". Same canonical form as the
// compatibility engine (normalizeThreeScrewMountPattern): "3xm1.4@6.6".
function threeScrewPatterns(text: string): string[] {
  const out: string[] = [];
  // "3 × M1.4 (Ø 6,6 mm Lochkreis)" (fpv24.com) too.
  for (const match of text.matchAll(/\b3\s*(?:-|x)?\s*m(\d(?:\.\d)?)\s*(?:-|@|x|\s)\s*\(?\s*(?:φ|ø)?\s*(\d{1,2}(?:\.\d{1,2})?)\s*mm\b/g)) {
    out.push(`3xm${num(match[1]!)}@${num(match[2]!)}`);
  }
  for (const match of text.matchAll(/(?:φ|ø)\s*(\d{1,2}(?:\.\d{1,2})?)\s*mm\s*\(?\s*3\s*(?:-|x)\s*m(\d(?:\.\d)?)\b/g)) {
    out.push(`3xm${num(match[2]!)}@${num(match[1]!)}`);
  }
  return out;
}

// Motor side: one mounting pattern ("Mounting holes: 3-M1.4-6.6mm",
// "Mounting pattern: 9x9mm").
function parseMotorMountPattern(text: string): SpecQuoteParse {
  const threeScrew = threeScrewPatterns(text);
  if (threeScrew.length) return single(threeScrew);
  if (!/\bmount|\bhole|\bscrew|\bpattern/.test(text)) return NONE;
  return single(patternsIn(text));
}

// The propeller size a ducted frame is made for, in mm: "Propeller: 31mm",
// "for 40mm propellers", "Duct: 40mm". A size in inches is not converted
// (1.2" is sold for 31 mm ducts): only a stated millimetre value counts.
const DUCT_WORD = String.raw`(?:prop(?:eller)?s?|ducts?|hélices?|conduits?)`;

function parseDuctDiameter(text: string): SpecQuoteParse {
  const values: number[] = [];
  // "Hélices conseillées Bipales ou tripales de 45 mm" (studiosport.fr).
  for (const match of text.matchAll(new RegExp(String.raw`\b${DUCT_WORD}\b[^.;,]{0,40}?\b(\d{2}(?:\.\d)?)\s*mm\b`, "g"))) {
    values.push(num(match[1]!));
  }
  for (const match of text.matchAll(new RegExp(String.raw`\b(\d{2}(?:\.\d)?)\s*mm\s*(?:[a-z-]+\s+){0,2}${DUCT_WORD}\b`, "g"))) {
    values.push(num(match[1]!));
  }
  return single(values.filter((value) => value >= 20 && value <= 60));
}

// "tinywhoop-65" / "tinywhoop-75": a whoop frame of 65 or 75 mm, as stated
// on the line ("65mm brushless whoop frame", "Wheelbase: 75mm"). A model
// name ("Air65", "Meteor75") is not a stated size.
function parseFrameClass(text: string): SpecQuoteParse {
  const wheelbase = /\b(?:wheelbase|empattement|radstand)\b/.test(text);
  // "whoop" inside a word too: "Tinywhoop de 75mm".
  if (!wheelbase && !/whoop/.test(text)) return NONE;
  const sizes = [...text.matchAll(/(?<![a-z\d.])(\d{2,3}(?:\.\d)?)\s*mm\b/g)].map((match) => num(match[1]!));
  if (!sizes.length) return NONE;
  const classes = sizes.map((size) => (size === 65 ? "tinywhoop-65" : size === 75 ? "tinywhoop-75" : null));
  if (classes.some((value) => value === null)) {
    // Another size on a wheelbase line: not a whoop class (or two sizes).
    return wheelbase || classes.every((value) => value === null) ? NONE : { kind: "ambiguous", values: unique(sizes) };
  }
  return single(classes);
}

// Battery plugs, in the engine's spelling (battery-connector.ts).
const BATTERY_CONNECTOR_PATTERNS: Array<[string, RegExp]> = [
  ["BT2.0", /\bbt\s*-?\s*2(?:\.0)?\b/g],
  ["PH2.0", /\b(?:jst\s*-?\s*)?ph\s*-?\s*2(?:\.0)?\b/g],
  ["EM2.0", /\bem\s*-?\s*2(?:\.0)?\b/g],
  ["A30", /\ba30\b/g],
  ["NX69", /\bnx\s*-?\s*69\b/g],
  ["GNB27", /\bgnb\s*-?\s*27\b/g],
  ["XT30", /\bxt\s*-?\s*30(?:h|u|pw)?\b/g],
  ["XT60", /\bxt\s*-?\s*60(?:h|u|pw)?\b/g],
];

function parseBatteryConnector(text: string): SpecQuoteParse {
  const found: string[] = [];
  for (const [value, pattern] of BATTERY_CONNECTOR_PATTERNS) {
    if (pattern.test(text)) found.push(value);
    pattern.lastIndex = 0;
  }
  return single(found);
}

// How the plug is attached (power-connector-mounting.ts): "pigtail" — at
// the end of a lead soldered to the board, replaceable; "board" — a socket
// of the board itself. Read only on a line about the battery plug.
function parseBatteryConnectorMounting(text: string): SpecQuoteParse {
  const aboutPlug =
    BATTERY_CONNECTOR_PATTERNS.some(([, pattern]) => {
      const hit = pattern.test(text);
      pattern.lastIndex = 0;
      return hit;
    }) || /\b(?:battery|power)\s+(?:connector|plug|lead|cable|wire|socket|port)\b/.test(text);
  if (!aboutPlug) return NONE;
  const found: string[] = [];
  if (/\bpigtails?\b|\b(?:power|battery)\s+(?:lead|cable|wire)s?\b|\bsoldered\s+(?:on\s+)?(?:lead|cable|wire)\b|\b(?:lead|cable|wire)\s+with\b|\bcâble\b|\bkabel\b/.test(text)) found.push("pigtail");
  if (/\bon\s*-?\s*board\b|\bboard\s*-?\s*mounted\b|\bsocket\b|\b(?:integrated|built\s*-?\s*in)\s+(?:battery\s+)?(?:connector|plug|port|socket|bt\s*-?\s*2|ph\s*-?\s*2|a30)\b/.test(text)) found.push("board");
  return single(found);
}

// Protocol of a receiver integrated on an AIO, in the catalog's spelling
// ("ELRS", "FrSky", "Crossfire"…). CRSF is a serial protocol used by ELRS
// receivers too: never read as Crossfire.
function parseReceiverProtocol(text: string): SpecQuoteParse {
  const found: string[] = [];
  if (/\belrs\b|\bexpress\s*-?\s*lrs\b/.test(text)) found.push("ELRS");
  if (/\bfrsky\b|\baccst\b|\baccess\b(?=.*\b(?:receiver|rx|protocol)\b)/.test(text)) found.push("FrSky");
  if (/\bcrossfire\b/.test(text)) found.push("Crossfire");
  if (/\btracer\b/.test(text)) found.push("Tracer");
  if (/\bghost\b/.test(text)) found.push("Ghost");
  if (/\bdsm(?:x|2)\b|\bspektrum\b/.test(text)) found.push("DSMX");
  if (/\bflysky\b|\bafhds\b/.test(text)) found.push("Flysky");
  return single(found);
}

// Antenna of a VTX integrated on an AIO: a connector (u.fl, mmcx…) or an
// antenna soldered to the board ("soldered").
function parseVtxAntenna(text: string): SpecQuoteParse {
  if (!/\bantenna\b|\bantenne\b/.test(text)) return NONE;
  const connector = parseConnector(text);
  const found: string[] = connector.kind === "value" ? [connector.value as string] : connector.kind === "ambiguous" ? (connector.values as string[]) : [];
  if (/\b(?:pre\s*-?)?soldered\b|\bwelded\b|\bsoudée?s?\b/.test(text)) found.push("soldered");
  return single(found);
}

// A VTX sold with its camera (BETAFPV M03 + C03 kits, VTX/camera AIO):
// true; a line saying the camera is not included: false.
function parseIncludesCamera(text: string): SpecQuoteParse {
  const found: boolean[] = [];
  if (
    /\b(?:camera|cam)\s*(?:\+|&|and|with)\s*(?:[\w.-]+\s+){0,2}(?:vtx|video transmitter)\b|\b(?:vtx|video transmitter)\s*(?:\+|&|and|with)\s*(?:[\w.-]+\s+){0,2}(?:camera|cam)\b|\b(?:built\s*-?\s*in|integrated)\s+(?:fpv\s+)?camera\b|\bvtx\s+camera\b|\bcamera\s+vtx\b/.test(
      text,
    )
  ) {
    found.push(true);
  }
  if (/\b(?:no|without|excluding|excludes?)\s+(?:the\s+|a\s+)?camera\b|\bcamera\s+(?:is\s+)?(?:not\s+included|sold\s+separately)\b/.test(text)) found.push(false);
  return single(found);
}

// The part of a line that is about one subject, when the line names
// several ("moteurs 0603, 0702 et 0802, ainsi que les contrôleurs de vol
// tout-en-un en 25.5 x 25.5 mm": the pattern belongs to the FC). With only
// this subject named, the whole line; with several, each value belongs to
// the subject named just before it, and a value before any subject makes
// the line unreadable (null).
function ownedSegments(text: string, own: RegExp, others: readonly RegExp[]): string | null {
  const marks = [
    ...[...text.matchAll(new RegExp(own.source, "g"))].map((match) => ({ at: match.index!, mine: true })),
    ...others.flatMap((other) => [...text.matchAll(new RegExp(other.source, "g"))].map((match) => ({ at: match.index!, mine: false }))),
  ].sort((a, b) => a.at - b.at);
  if (!marks.some((mark) => mark.mine)) return "";
  if (marks.every((mark) => mark.mine)) return text;
  if (/\d/.test(text.slice(0, marks[0]!.at))) return null;
  return marks
    .map((mark, index) => (mark.mine ? text.slice(mark.at, marks[index + 1]?.at ?? text.length) : ""))
    .join(" ");
}

function parseOwnedMountPatterns(text: string, own: RegExp, others: readonly RegExp[]): SpecQuoteParse {
  const segment = ownedSegments(text, own, others);
  if (segment === null) return { kind: "ambiguous", values: [] };
  if (!segment) return NONE;
  const threeScrew = own === MOTOR_SUBJECT ? threeScrewPatterns(segment) : [];
  const squares = patternsIn(segment);
  const values = unique([...threeScrew, ...(squares.length || threeScrew.length ? squares : squareFromSingle(segment))]);
  return values.length ? { kind: "value", value: values } : NONE;
}

const OTHER_MOUNT_SUBJECT = /\bvtx\b|\bcam(?:era)?\b|\bcaméra\b|\bkamera\b/;

// Subjects of a frame's mounting lines, English, French and German
// ("Motorbefestigung", "contrôleurs de vol tout-en-un en 25.5 x 25.5 mm",
// "Flight Controller Montage").
const MOTOR_SUBJECT = /\bmotors?\b|\bmoteurs?\b|\bmotorbefestigung\b|\bmotorhalterung\b/;
const STACK_SUBJECT = /\bfc\b|\bstack\b|flight\s*controller|\baio\b|\bcontrôleurs?\s+de\s+vol\b|\bflugregler\b|\bflugsteuerung\b/;

// ------------------------------------------------------------------- entry

export function parseSpecQuote(field: SpecQuoteField, quote: string): SpecQuoteParse {
  const text = normalizeQuote(quote);
  if (!text) return NONE;

  switch (field) {
    case "frequencyMhz":
      return parseFrequency(text);
    case "frequencyRangeMhz":
      return parseFrequencyRange(text);
    case "polarization":
      return parsePolarization(text);
    case "connector":
      return parseConnector(text);
    case "kv":
      return parseKv(text);
    case "statorDiameterMm":
      return parseStator(text, "diameter");
    case "statorHeightMm":
      return parseStator(text, "height");
    case "shaftDiameterMm":
      return parseShaft(text);
    case "videoSystem":
      return parseVideoSystem(text);
    case "outputPowerMw":
      return parseOutputPower(text);
    case "supportedPropSizeIn":
      return parsePropSize(text);
    case "wheelbaseMm":
      return parseWheelbase(text);
    case "motorMountPatternsMm":
      // A whoop frame's 3-screw motor mount too ("Motor mounting: 3-M1.4-6.6mm").
      return parseOwnedMountPatterns(text, MOTOR_SUBJECT, [STACK_SUBJECT, OTHER_MOUNT_SUBJECT]);
    case "stackMountPatternsMm":
      return parseOwnedMountPatterns(text, STACK_SUBJECT, [MOTOR_SUBJECT, OTHER_MOUNT_SUBJECT]);
    case "cameraWidthsMm":
      return parseCameraWidths(text);
    case "frameWeightGrams":
      return parseFrameWeight(text);
    case "frameFormat":
      return parseFrameFormat(text);
    case "mcu":
      return parseMcu(text);
    case "gyro":
      return parseGyro(text);
    case "mountingPatternMm":
      return parseFcMount(text);
    case "inputCellMin":
      return parseCells(text, "min");
    case "inputCellMax":
      return parseCells(text, "max");
    case "continuousCurrentA":
      return parseContinuousCurrent(text);
    case "burstCurrentA":
      return parseBurstCurrent(text);
    case "architecture":
      return parseArchitecture(text);
    case "ductDiameterMm":
      return parseDuctDiameter(text);
    case "frameClass":
      return parseFrameClass(text);
    case "motorMountPatternMm":
      return parseMotorMountPattern(text);
    case "batteryConnector":
      return parseBatteryConnector(text);
    case "batteryConnectorMounting":
      return parseBatteryConnectorMounting(text);
    case "receiverProtocol":
      return parseReceiverProtocol(text);
    case "receiverFrequencyMhz":
      return parseFrequencyAmong(text, RECEIVER_BANDS_MHZ);
    case "vtxFrequencyMhz":
      return parseFrequencyAmong(text, VTX_BANDS_MHZ);
    case "vtxOutputPowerMw":
      return parseOutputPower(text);
    case "vtxAntenna":
      return parseVtxAntenna(text);
    case "includesCamera":
      return parseIncludesCamera(text);
  }
}
