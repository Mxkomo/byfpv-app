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

function parseMountPatterns(text: string, subject: RegExp, excluded?: RegExp): SpecQuoteParse {
  if (!subject.test(text) || (excluded && excluded.test(text))) return NONE;
  const patterns = patternsIn(text);
  const values = patterns.length ? patterns : squareFromSingle(text);
  const distinct = unique(values);
  return distinct.length ? { kind: "value", value: distinct } : NONE;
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
  const label = /\b(?:wheelbase|empattement|diagonal)\b/.exec(withoutNotes);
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
  if (!/\bweight\b|\bpoids\b/.test(cleaned)) return NONE;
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

function parseMcu(text: string): SpecQuoteParse {
  const found = [...text.matchAll(/(?:\b|stm32|at32)(f405|f411|f722|f745|h743|h7a3|g473)/g)].map((match) =>
    match[1]!.toUpperCase(),
  );
  const known = found.filter((value) => ["F405", "F411", "F722", "H743"].includes(value));
  return known.length === found.length ? single(known) : { kind: "ambiguous", values: unique(found) };
}

function parseGyro(text: string): SpecQuoteParse {
  const compact = text.replace(/(?<=[a-z0-9])[\s-](?=[a-z0-9])/g, "");
  const found: string[] = [];
  for (const match of compact.matchAll(/\b(icm42688p?|icm42605|bmi270|bmi088|mpu6000|mpu6500)\b/g)) {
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

function parseCells(text: string, part: "min" | "max"): SpecQuoteParse {
  return single(cellRanges(text).map((range) => range[part]));
}

function parseContinuousCurrent(text: string): SpecQuoteParse {
  if (/\b(?:all\s+channels|total|combined)\b/.test(text)) return NONE;
  const cleaned = text.replace(/\b(?:burst|peak|max(?:imum)?)\b[^,;]*?\b\d{1,3}\s*a\b/g, " ").replace(/\b\d{1,3}\s*a\s*(?:burst|peak)\b/g, " ");
  if (/\bbec\b/.test(cleaned)) return NONE;
  const values = [...cleaned.matchAll(/\b(\d{1,3})\s*a\b/g)].map((match) => num(match[1]!));
  return single(values);
}

function parseBurstCurrent(text: string): SpecQuoteParse {
  if (/\b(?:all\s+channels|total|combined)\b/.test(text)) return NONE;
  const values: number[] = [];
  for (const match of text.matchAll(/\b(?:burst|peak)\b(?:\s*current)?\s*:?\s*(\d{1,3})\s*(?:a\b|\()/g)) values.push(num(match[1]!));
  for (const match of text.matchAll(/\b(\d{1,3})\s*a\s*(?:burst|peak)\b/g)) values.push(num(match[1]!));
  return single(values);
}

function parseArchitecture(text: string): SpecQuoteParse {
  const found: string[] = [];
  if (/\b4\s*-?\s*in\s*-?\s*1\b|\b4in1\b/.test(text)) found.push("4in1");
  if (/\bsingle\b|\bindividual\b/.test(text)) found.push("single");
  return single(found);
}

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
      return parseMountPatterns(text, /\bmotors?\b|\bmoteurs?\b/);
    case "stackMountPatternsMm":
      return parseMountPatterns(text, /\bfc\b|\bstack\b|flight\s*controller|\baio\b/, /\bvtx\b|\bcamera\b|\bmotors?\b/);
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
  }
}
