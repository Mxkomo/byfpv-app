import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";

export const FPV_PRODUCT_CLASSIFIER_VERSION = "rules-v3";

export type FpvProductCategory =
  | BuilderComponentRouteSlug
  | "fc-esc-stack"
  | "unknown";

export type ProductClassificationConfidence = "high" | "medium" | "low";

export type ProductClassificationReason = {
  code: string;
  weight: number;
  evidence: string;
};

export type ProductClassificationResult = {
  category: FpvProductCategory;
  confidence: ProductClassificationConfidence;
  score: number;
  reasons: ProductClassificationReason[];
};

export type ProductClassificationInput = {
  title: string | null;
  rawPayload?: Record<string, unknown>;
};

type MatchKind = "strong" | "secondary" | "technical" | "exclusion";

type TextSignal = {
  code: string;
  weight: number;
  evidence: string;
  terms?: readonly string[];
  patterns?: readonly RegExp[];
  predicate?: (text: string) => boolean;
  kind: MatchKind;
};

type CategoryRule = {
  category: BuilderComponentRouteSlug;
  signals: readonly TextSignal[];
};

const FPV_PRODUCT_CATEGORIES = [
  ...BUILDER_COMPONENT_ROUTE_SLUGS,
  "fc-esc-stack",
] as const;

const SCORE_MAX = 100;
const HIGH_CONFIDENCE_SCORE = 70;
const MEDIUM_CONFIDENCE_SCORE = 45;
const LOW_CONFIDENCE_SCORE = 30;
const HIGH_CONFIDENCE_MARGIN = 30;
const MEDIUM_CONFIDENCE_MARGIN = 20;
const AMBIGUOUS_MARGIN = 25;

const STRUCTURED_PRODUCT_PAYLOAD_KEY = "byfpv_structured_product" as const;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasExplicitFcEscStackClassification(
  rawPayload: Record<string, unknown> | undefined,
) {
  const structured = rawPayload?.[STRUCTURED_PRODUCT_PAYLOAD_KEY];

  return (
    isPlainRecord(structured) &&
    structured.category === "fc-esc-stack" &&
    isPlainRecord(structured.draft)
  );
}

const RAW_TEXT_FIELDS = [
  "product_title",
  "first_level_category_name",
  "second_level_category_name",
] as const;

const AMBIGUITY_SIGNALS: readonly TextSignal[] = [
  signal("ambiguity.bundle", -45, "bundle", ["bundle", "combo", "complete"]),
  signal("ambiguity.multi_set", -35, "set multi-composants", [
    "starter kit",
    "set with",
    "kit with",
  ]),
  signal(
    "ambiguity.with_motor",
    -25,
    "motors included",
    undefined,
    undefined,
    "exclusion",
    hasIncludedMotorMention,
  ),
  signal("ambiguity.with_esc", -25, "with esc", ["with esc", "and esc"]),
  signal("ambiguity.with_fc", -25, "with fc", ["with fc", "with flight controller"]),
  signal(
    "ambiguity.stack",
    -50,
    "stack",
    undefined,
    undefined,
    "exclusion",
    hasStandaloneStackMention,
  ),
  signal("ambiguity.parts", -35, "replacement parts", [
    "replacement parts",
    "accessories",
    "spare parts",
  ]),
];

const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    category: "frame",
    signals: [
      signal("frame.frame_kit", 55, "frame kit", ["frame kit"]),
      signal("frame.strong", 50, "frame", [
        "frame",
        "cadre",
        "châssis",
        "chassis",
        "cadre fpv",
        "châssis fpv",
        "freestyle frame",
        "racing frame",
        "toothpick frame",
        "cinewhoop frame",
      ]),
      signal("frame.size", 25, "inch frame", undefined, [
        /\b[357]\s*(?:inch|in)\s*frame\b/,
        /\b[357]\s*inch\b/,
        /\b[357](?:\.5)?\s*pouces?\b/,
      ]),
      signal("frame.arm", 15, "arm", ["arm", "bras", "carbon frame"]),
      signal(
        "frame.part_only_exclusion",
        -160,
        "pièce ou accessoire de frame isolé",
        undefined,
        undefined,
        "exclusion",
        hasFramePartOnlyMention,
      ),
      signal(
        "frame.complete_drone_exclusion",
        -80,
        "drone complet",
        ["complete drone", "fpv drone rtf", "ready to fly drone"],
        undefined,
        "exclusion",
      ),
    ],
  },
  {
    category: "propeller",
    signals: [
      signal("propeller.strong", 50, "propeller", [
        "propeller",
        "propellers",
        "props",
        "prop",
        "hélice",
        "hélices",
      ]),
      signal("propeller.blade", 25, "blade", [
        "tri blade",
        "tri-blade",
        "three blade",
        "blade prop",
      ]),
      signal("propeller.brand", 20, "propeller brand", ["gemfan", "hqprop"]),
    ],
  },
  {
    category: "motor",
    signals: [
      signal("motor.strong", 50, "motor", [
        "brushless motor",
        "motor",
        "moteur brushless",
        "moteur",
      ]),
      signal("motor.size", 30, "motor size", undefined, [
        /\b(?:2207|2306|2004|1404|1806|2806)\b/,
      ]),
      signal("motor.kv", 20, "kv", undefined, [/\b\d{3,4}\s*kv\b/]),
      signal("motor.combo_exclusion", -35, "motor bundle", [
        "with motor",
        "with motors",
        "kit with motors",
      ], undefined, "exclusion"),
      signal("motor.lubricant_exclusion", -65, "motor lubricant", [
        "motor bearing lubricant",
        "bearing lubricant",
        "lubricant oil",
        "bearing oil",
      ], undefined, "exclusion"),
    ],
  },
  {
    category: "battery",
    signals: [
      signal("battery.strong", 50, "battery", [
        "battery",
        "lipo",
        "lihv",
        "batterie",
      ]),
      signal("battery.capacity", 30, "mAh", undefined, [/\b\d{3,5}\s*mah\b/]),
      signal("battery.cells", 20, "cell count", undefined, [/\b[2-8]s\b/]),
      signal("battery.compat_exclusion", -25, "compatibility mention", [
        "supports 6s",
        "for 6s",
        "compatible 6s",
      ], undefined, "exclusion"),
    ],
  },
  {
    category: "esc",
    signals: [
      signal("esc.strong", 55, "ESC", ["esc", "electronic speed controller"]),
      signal("esc.4in1", 30, "4in1 ESC", ["4in1 esc", "4-in-1 esc", "4 in 1 esc"]),
      signal("esc.current", 25, "amp ESC", undefined, [/\b\d{2,3}\s*a\s*esc\b/]),
    ],
  },
  {
    category: "flight-controller",
    signals: [
      signal("flight_controller.strong", 55, "flight controller", [
        "flight controller",
        "fc",
        "contrôleur de vol",
      ]),
      signal("flight_controller.mcu", 35, "controller MCU", undefined, [
        /\b(?:f405|f411|f722|h743)\b/,
      ]),
      signal(
        "flight_controller.frame_compatibility_exclusion",
        -70,
        "compatibilité FC d’une frame",
        undefined,
        undefined,
        "exclusion",
        hasFrameFcCompatibilityMention,
      ),
    ],
  },
  {
    category: "radio-receiver",
    signals: [
      signal("radio_receiver.strong", 55, "receiver", [
        "radio receiver",
        "receiver",
        "rx",
        "récepteur radio",
        "récepteur",
      ]),
      signal("radio_receiver.protocol", 35, "receiver protocol", [
        "elrs receiver",
        "expresslrs receiver",
        "crossfire receiver",
        "tbs nano rx",
      ]),
    ],
  },
  {
    category: "video-transmitter",
    signals: [
      signal("video_transmitter.strong", 60, "video transmitter", [
        "video transmitter",
        "vtx",
        "émetteur vidéo",
      ]),
      signal("video_transmitter.frequency", 30, "5.8GHz transmitter", [
        "5.8ghz transmitter",
        "5 8ghz transmitter",
        "5.8g vtx",
      ]),
      signal("video_transmitter.power", 20, "mW", undefined, [/\b\d{2,4}\s*mw\b/]),
    ],
  },
  {
    category: "gps-module",
    signals: [
      signal("gps_module.strong", 55, "GPS", ["gps", "gnss"]),
      signal("gps_module.chip", 35, "GPS chip", ["m10 gps", "m8n", "bn-220"]),
    ],
  },
  {
    category: "buzzer",
    signals: [
      signal("buzzer.strong", 60, "buzzer", ["buzzer"]),
      signal("buzzer.beeper", 40, "beeper", [
        "lost model beeper",
        "self powered buzzer",
        "self-powered buzzer",
        "beeper",
      ]),
    ],
  },
  {
    category: "fpv-camera",
    signals: [
      signal("fpv_camera.strong", 60, "FPV camera", [
        "fpv camera",
        "fpv caméra",
        "caméra fpv",
      ]),
      signal("fpv_camera.form_factor", 30, "nano camera", [
        "nano camera",
        "micro camera",
        "caméra nano",
        "caméra micro",
      ]),
      signal("fpv_camera.camera", 20, "camera", ["camera", "caméra"]),
      signal("fpv_camera.action_exclusion", -65, "action camera", [
        "action camera",
        "gopro",
        "thumb camera",
      ], undefined, "exclusion"),
    ],
  },
  {
    category: "video-antenna",
    signals: [
      signal("video_antenna.strong", 60, "FPV antenna", [
        "fpv antenna",
        "5.8ghz antenna",
        "5 8ghz antenna",
        "antenne fpv",
        "antenne 5.8ghz",
        "antenne 5 8ghz",
      ]),
      signal("video_antenna.polarization", 40, "polarization", ["rhcp", "lhcp"]),
      signal("video_antenna.generic", 10, "antenna", ["antenna", "antenne"]),
    ],
  },
];

function signal(
  code: string,
  weight: number,
  evidence: string,
  terms?: readonly string[],
  patterns?: readonly RegExp[],
  kind: MatchKind = weight < 0 ? "exclusion" : weight >= 50 ? "strong" : "secondary",
  predicate?: (text: string) => boolean,
): TextSignal {
  return { code, weight, evidence, terms, patterns, predicate, kind };
}

export function normalizeProductClassificationText(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("fr-FR")
    .replace(/[+/_()[\]{}:;,'"!?|\\]+/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function collectProductClassificationTextFields(
  input: ProductClassificationInput,
) {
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

function normalizeTerm(term: string) {
  return normalizeProductClassificationText(term);
}

function includesTerm(text: string, term: string) {
  const normalizedTerm = normalizeTerm(term);

  if (!normalizedTerm) {
    return false;
  }

  return ` ${text} `.includes(` ${normalizedTerm} `);
}

function signalMatches(text: string, signal: TextSignal) {
  return (
    signal.predicate?.(text) === true ||
    signal.terms?.some((term) => includesTerm(text, term)) === true ||
    signal.patterns?.some((pattern) => pattern.test(text)) === true
  );
}

function hasIncludedMotorMention(text: string) {
  const compatibilityMentionsRemoved = text
    .replace(/\bcompatible\s+with\b(?:\s+\S+){0,6}\s+\bmotors?\b/g, " ")
    .replace(/\bfor\b(?:\s+\S+){0,6}\s+\bmotors?\b/g, " ");

  return [
    /\bwith\s+\d+\s*pcs\b(?:\s+\S+){0,6}\s+\bmotors?\b/,
    /\bwith\s+\d+\s+motors?\b/,
    /\bcomes\s+with\b(?:\s+\S+){0,6}\s+\bmotors?\b/,
    /\bincludes?\b(?:\s+\S+){0,6}\s+\bmotors?\b/,
    /\bmotors?\s+included\b/,
  ].some((pattern) => pattern.test(compatibilityMentionsRemoved));
}

function hasStandaloneStackMention(text: string) {
  const mountingMentionsRemoved = text
    .replace(/\bstack\s+(?:mount|mounting|pattern|holes?)\b(?:\s+\S+){0,4}/g, " ")
    .replace(/\b(?:mount|mounting|pattern|holes?)\b(?:\s+\S+){0,4}\s+\bstack\b/g, " ");

  return /\b(?:stack|fc\s+esc\s+stack)\b/.test(mountingMentionsRemoved);
}

function hasFramePartOnlyMention(text: string) {
  return [
    /^(?:bras|arm)\b/,
    /\b(?:replacement|spare)\s+(?:frame\s+)?arm\b/,
    /\bbras\s+(?:de\s+)?remplacement\b/,
    /\b(?:top|bottom|side)\s+plate\b/,
    /\btpu\b/,
    /\bcanopy\b/,
    /\blanding\s+gear\b/,
    /\bcamera\s+(?:mount|support|bracket)\b/,
    /\b(?:screw|screws|hardware|standoff|standoffs)\s+(?:kit|set)\b/,
    /\baccessor(?:y|ies)\s+kit\b/,
  ].some((pattern) => pattern.test(text));
}

function hasFrameFcCompatibilityMention(text: string) {
  const hasFrameSignal = /\b(?:frame|cadre|châssis|chassis)\b/.test(text);
  const hasCompatibilitySignal =
    /\b(?:for|pour|compatible|adapté|adapte)\b(?:\s+\S+){0,8}\s+\b(?:fc|f3|f4|f7)\b/.test(
      text,
    );

  return hasFrameSignal && hasCompatibilitySignal;
}

function clampScore(score: number) {
  return Math.max(0, Math.min(SCORE_MAX, score));
}

function sortReasons(reasons: ProductClassificationReason[]) {
  return reasons.slice().sort((left, right) => {
    if (right.weight !== left.weight) return right.weight - left.weight;
    return left.code < right.code ? -1 : left.code > right.code ? 1 : 0;
  });
}

function scoreCategory(text: string, rule: CategoryRule) {
  const reasons: ProductClassificationReason[] = [];
  let rawScore = 0;
  let strongSignalCount = 0;

  for (const item of rule.signals) {
    if (!signalMatches(text, item)) {
      continue;
    }

    rawScore += item.weight;
    reasons.push({
      code: item.code,
      weight: item.weight,
      evidence: item.evidence,
    });

    if (item.kind === "strong" || item.kind === "technical") {
      strongSignalCount += 1;
    }
  }

  return {
    category: rule.category,
    score: clampScore(rawScore),
    rawScore,
    strongSignalCount,
    reasons: sortReasons(reasons),
  };
}

function findAmbiguityReasons(text: string) {
  return AMBIGUITY_SIGNALS.filter((item) => signalMatches(text, item)).map(
    (item) => ({
      code: item.code,
      weight: item.weight,
      evidence: item.evidence,
    }),
  );
}

function classifyConfidence(score: number, margin: number): ProductClassificationConfidence {
  if (score >= HIGH_CONFIDENCE_SCORE && margin >= HIGH_CONFIDENCE_MARGIN) {
    return "high";
  }

  if (score >= MEDIUM_CONFIDENCE_SCORE && margin >= MEDIUM_CONFIDENCE_MARGIN) {
    return "medium";
  }

  return "low";
}

export function isFpvProductCategory(value: string): value is FpvProductCategory {
  return (
    value === "unknown" ||
    value === "fc-esc-stack" ||
    isBuilderComponentRouteSlug(value)
  );
}

export function getFpvProductCategories() {
  return [...FPV_PRODUCT_CATEGORIES, "unknown"] as const;
}

export function classifyFpvProduct(
  input: ProductClassificationInput,
): ProductClassificationResult {
  if (hasExplicitFcEscStackClassification(input.rawPayload)) {
    return {
      category: "fc-esc-stack",
      confidence: "high",
      score: 100,
      reasons: [
        {
          code: "fc_esc_stack.structured_source",
          weight: 100,
          evidence: STRUCTURED_PRODUCT_PAYLOAD_KEY,
        },
      ],
    };
  }

  const text = normalizeProductClassificationText(
    collectProductClassificationTextFields(input).join(" "),
  );

  if (!text) {
    return {
      category: "unknown",
      confidence: "low",
      score: 0,
      reasons: [],
    };
  }

  const scored = CATEGORY_RULES.map((rule) => scoreCategory(text, rule)).sort(
    (left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      return (
        BUILDER_COMPONENT_ROUTE_SLUGS.indexOf(left.category) -
        BUILDER_COMPONENT_ROUTE_SLUGS.indexOf(right.category)
      );
    },
  );
  const top = scored[0];
  const runnerUp = scored[1];
  const margin = top.score - (runnerUp?.score ?? 0);
  const ambiguityReasons = findAmbiguityReasons(text);
  const strongCategoryCount = scored.filter(
    (item) => item.score >= LOW_CONFIDENCE_SCORE && item.strongSignalCount > 0,
  ).length;
  const hasAmbiguousBundle = ambiguityReasons.some((reason) =>
    [
      "ambiguity.bundle",
      "ambiguity.multi_set",
      "ambiguity.stack",
      "ambiguity.with_motor",
    ].includes(reason.code),
  );
  const hasCloseMultiComponentConflict =
    strongCategoryCount > 1 && margin < AMBIGUOUS_MARGIN;

  if (
    !top ||
    top.score < LOW_CONFIDENCE_SCORE ||
    hasAmbiguousBundle ||
    hasCloseMultiComponentConflict
  ) {
    return {
      category: "unknown",
      confidence: "low",
      score: top ? top.score : 0,
      reasons: sortReasons([
        ...(top?.reasons ?? []),
        ...(runnerUp?.score ? runnerUp.reasons : []),
        ...ambiguityReasons,
        {
          code: hasCloseMultiComponentConflict
            ? "classification.multi_component_conflict"
            : "classification.insufficient_signal",
          weight: hasCloseMultiComponentConflict ? -50 : -30,
          evidence: hasCloseMultiComponentConflict
            ? "plusieurs catégories proches"
            : "signal insuffisant",
        },
      ]),
    };
  }

  const confidence = classifyConfidence(top.score, margin);

  return {
    category: top.category,
    confidence,
    score: top.score,
    reasons: sortReasons([...top.reasons, ...ambiguityReasons]),
  };
}
