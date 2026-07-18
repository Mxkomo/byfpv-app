import { createHash } from "node:crypto";
import {
  isBuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { normalizeProductClassificationText } from "../product-classification/fpv-product-classifier";
import type { ExtractedSpecValue } from "../product-spec-extraction/product-spec-types";
import type { DraftField } from "../provider-publication-readiness";
import { validateReadyMotorDraftSpecifications } from "../provider-publication-readiness/motor-publication-draft";
import {
  MOTOR_PUBLICATION_QUALITY_BLOCKER_CODES,
  MOTOR_PUBLICATION_QUALITY_WARNING_CODES,
  type EvaluateMotorPublicationQualityInput,
  type MotorPublicationQualityAcknowledgement,
  type MotorPublicationQualityAssessment,
  type MotorPublicationQualityBlocker,
  type MotorPublicationQualityBlockerCode,
  type MotorPublicationQualityIssue,
  type MotorPublicationQualityIssueDetail,
  type MotorPublicationQualityWarning,
  type MotorPublicationQualityWarningCode,
} from "./motor-publication-quality-types";

const PLACEHOLDER_TOKENS = new Set([
  "unknown",
  "unknow",
  "n/a",
  "na",
  "none",
  "null",
  "generic",
  "brand",
  "no brand",
  "unbranded",
  "test",
  "demo",
  "sample",
  "placeholder",
  "todo",
  "tbd",
]);

const BLOCKER_ORDER = new Map(
  MOTOR_PUBLICATION_QUALITY_BLOCKER_CODES.map((code, index) => [code, index]),
);

const WARNING_ORDER = new Map(
  MOTOR_PUBLICATION_QUALITY_WARNING_CODES.map((code, index) => [code, index]),
);

const DIFFERENCE_WARNING_FIELD_ORDER = [
  "stator_width_mm",
  "stator_height_mm",
  "kv",
] as const;

const UNIFORM_NUMERIC_FIELDS = [
  "stator_width_mm",
  "stator_height_mm",
  "kv",
  "shaft_diameter_mm",
  "motor_weight_grams",
  "min_battery_cells",
  "max_battery_cells",
] as const;

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeSlugLike(value: string) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");
}

function isNumericOnly(value: string) {
  return /^[0-9]+(?:[.,][0-9]+)?$/.test(normalizeText(value));
}

function isPlaceholderText(value: string) {
  const normalized = normalizeText(value);

  return (
    normalized === "" ||
    PLACEHOLDER_TOKENS.has(normalized) ||
    isNumericOnly(normalized)
  );
}

function humanValueOf<T>(field: DraftField<T>) {
  return field.status === "confirmed" && field.source === "human"
    ? field.value
    : null;
}

function normalizeNumber(value: number) {
  return Number.isInteger(value)
    ? String(value)
    : String(value).replace(/0+$/g, "").replace(/\.$/, "");
}

function canonicalizeDetails(
  details: Readonly<Record<string, MotorPublicationQualityIssueDetail>>,
) {
  return Object.fromEntries(
    Object.entries(details).sort(([left], [right]) => compareText(left, right)),
  );
}

function warningFingerprint(
  code: MotorPublicationQualityWarningCode,
  details: Readonly<Record<string, MotorPublicationQualityIssueDetail>>,
) {
  const canonical = JSON.stringify({
    code,
    details: canonicalizeDetails(details),
  });
  const digest = createHash("sha256").update(canonical).digest("hex");

  return `motor-quality-v1:${digest}`;
}

function blocker(
  code: MotorPublicationQualityBlockerCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, MotorPublicationQualityIssueDetail>> = {},
): MotorPublicationQualityBlocker {
  return { code, severity: "blocking", message, fields, details, fingerprint: null };
}

function warning(
  code: MotorPublicationQualityWarningCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, MotorPublicationQualityIssueDetail>> = {},
): MotorPublicationQualityWarning {
  return {
    code,
    severity: "warning",
    message,
    fields,
    details,
    fingerprint: warningFingerprint(code, details),
  };
}

function addUniqueIssue<TIssue extends MotorPublicationQualityIssue>(
  issues: TIssue[],
  next: TIssue,
) {
  if (
    issues.some(
      (existing) =>
        existing.code === next.code &&
        existing.fields.join("\u0000") === next.fields.join("\u0000") &&
        existing.fingerprint === next.fingerprint,
    )
  ) {
    return;
  }

  issues.push(next);
}

function compareBlockers(
  left: MotorPublicationQualityBlocker,
  right: MotorPublicationQualityBlocker,
) {
  const leftOrder = BLOCKER_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = BLOCKER_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  return compareText(left.fields.join("."), right.fields.join("."));
}

function compareText(left: string, right: string) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function compareWarnings(
  left: MotorPublicationQualityWarning,
  right: MotorPublicationQualityWarning,
) {
  const leftOrder = WARNING_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = WARNING_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) return leftOrder - rightOrder;

  if (left.code === "confirmed-value-differs-from-extraction") {
    const leftField = String(left.details.field ?? "");
    const rightField = String(right.details.field ?? "");
    const leftFieldOrder = DIFFERENCE_WARNING_FIELD_ORDER.indexOf(
      leftField as (typeof DIFFERENCE_WARNING_FIELD_ORDER)[number],
    );
    const rightFieldOrder = DIFFERENCE_WARNING_FIELD_ORDER.indexOf(
      rightField as (typeof DIFFERENCE_WARNING_FIELD_ORDER)[number],
    );

    if (leftFieldOrder !== rightFieldOrder) {
      return leftFieldOrder - rightFieldOrder;
    }
  }

  return compareText(left.fingerprint, right.fingerprint);
}

function evaluateClassification(
  input: EvaluateMotorPublicationQualityInput,
  blockers: MotorPublicationQualityBlocker[],
  warnings: MotorPublicationQualityWarning[],
) {
  const classification = input.classification;

  if (!classification) {
    return;
  }

  if (
    classification.confidence === "high" &&
    isBuilderComponentRouteSlug(classification.category) &&
    classification.category !== "motor"
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "category-title-conflict",
        `La classification automatique indique ${classification.category}, pas moteur.`,
        ["classification.category"],
        { detectedCategory: classification.category },
      ),
    );
    return;
  }

  if (
    classification.confidence === "high" &&
    classification.category === "unknown"
  ) {
    addUniqueIssue(
      warnings,
      warning(
        "classification-unknown",
        "La classification automatique reste inconnue avec une confiance élevée.",
        ["classification.category"],
        { category: "unknown", confidence: "high" },
      ),
    );
  }
}

function evaluateIdentityPlaceholders(
  input: EvaluateMotorPublicationQualityInput,
  blockers: MotorPublicationQualityBlocker[],
) {
  const brand = humanValueOf(input.draft.identity.brand);
  const model = humanValueOf(input.draft.identity.model);
  const slug = humanValueOf(input.draft.identity.slug);

  if (typeof brand === "string" && isPlaceholderText(brand)) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-brand",
        "La marque confirmée ressemble à une valeur de test ou de remplacement.",
        ["identity.brand"],
        { field: "brand" },
      ),
    );
  }

  if (typeof brand === "string" && typeof slug === "string") {
    const normalizedBrand = normalizeSlugLike(brand);
    const normalizedSlug = normalizeSlugLike(slug);

    if (normalizedBrand !== "" && normalizedBrand === normalizedSlug) {
      addUniqueIssue(
        blockers,
        blocker(
          "brand-copies-slug",
          "La marque confirmée copie le slug de publication.",
          ["identity.brand", "identity.slug"],
          { field: "brand" },
        ),
      );
    }
  }

  if (typeof model === "string" && isPlaceholderText(model)) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-model",
        "Le modèle confirmé ressemble à une valeur de test ou de remplacement.",
        ["identity.model"],
        { field: "model" },
      ),
    );
  }

  if (typeof model === "string" && typeof slug === "string") {
    const normalizedModel = normalizeSlugLike(model);
    const normalizedSlug = normalizeSlugLike(slug);

    if (normalizedModel !== "" && normalizedModel === normalizedSlug) {
      addUniqueIssue(
        blockers,
        blocker(
          "placeholder-model",
          "Le modèle confirmé copie le slug de publication.",
          ["identity.model", "identity.slug"],
          { field: "model", reason: "copies-slug" },
        ),
      );
    }
  }
}

function evaluateMountPlaceholders(
  input: EvaluateMotorPublicationQualityInput,
  blockers: MotorPublicationQualityBlocker[],
) {
  const mountPattern = humanValueOf(input.draft.specifications.mount_pattern_mm);
  const propellerMountType = humanValueOf(
    input.draft.specifications.propeller_mount_type,
  );

  if (
    typeof mountPattern === "string" &&
    (isPlaceholderText(mountPattern) || isNumericOnly(mountPattern))
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-mount-pattern",
        "L'entraxe de montage confirmé ressemble à une valeur de test.",
        ["specifications.mount_pattern_mm"],
        { field: "mount_pattern_mm" },
      ),
    );
  }

  if (
    typeof propellerMountType === "string" &&
    (isPlaceholderText(propellerMountType) || isNumericOnly(propellerMountType))
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-propeller-mount-type",
        "Le type de montage d'hélice confirmé ressemble à une valeur de test.",
        ["specifications.propeller_mount_type"],
        { field: "propeller_mount_type" },
      ),
    );
  }
}

function hasCredibleMotorTitleSignal(providerTitle: string | null) {
  const title = normalizeProductClassificationText(providerTitle ?? "");

  if (!title) {
    return false;
  }

  if (hasMotorAccessorySignal(title)) {
    return false;
  }

  return (
    /\bbrushless\s+motor\b/.test(title) ||
    /\bbldc\b/.test(title) ||
    /\b\d{3,4}\s*kv\b/.test(title) ||
    hasCompactMotorSizeSignal(title)
  );
}

function hasMotorAccessorySignal(title: string) {
  return /\bmotor\s+(?:protector|protectors|guard|guards|mount|mounts|bearing|bearings|lubricant|oil)\b/.test(
    title,
  );
}

function hasCompactMotorSizeSignal(title: string) {
  return /\b(?:0[8-9]|1[0-9]|2[0-9]|3[0-5])(?:0[2-9]|1[0-2])\b/.test(
    title,
  );
}

function evaluateTitleSignal(
  input: EvaluateMotorPublicationQualityInput,
  warnings: MotorPublicationQualityWarning[],
) {
  if (hasCredibleMotorTitleSignal(input.providerTitle)) {
    return;
  }

  addUniqueIssue(
    warnings,
    warning(
      "missing-motor-title-signal",
      "Le titre fournisseur ne contient pas de signal moteur FPV suffisamment clair.",
      ["providerProduct.title"],
      {
        titleSignal: normalizeProductClassificationText(input.providerTitle ?? ""),
      },
    ),
  );
}

function evaluateUniformNumbers(
  input: EvaluateMotorPublicationQualityInput,
  warnings: MotorPublicationQualityWarning[],
) {
  const grouped = new Map<string, string[]>();

  for (const field of UNIFORM_NUMERIC_FIELDS) {
    const value = humanValueOf(input.draft.specifications[field]);

    if (typeof value !== "number") {
      continue;
    }

    const normalized = normalizeNumber(value);
    grouped.set(normalized, [...(grouped.get(normalized) ?? []), field]);
  }

  const repeated = [...grouped.entries()]
    .filter(([, fields]) => fields.length >= 4)
    .sort(([left], [right]) => compareText(left, right))[0];

  if (!repeated) {
    return;
  }

  addUniqueIssue(
    warnings,
    warning(
      "suspicious-uniform-numeric-values",
      "Plusieurs champs numériques indépendants ont exactement la même valeur.",
      ["specifications"],
      { value: repeated[0], fields: repeated[1] },
    ),
  );
}

function evaluateExtractionDifference(
  warnings: MotorPublicationQualityWarning[],
  field: "stator_width_mm" | "stator_height_mm" | "kv",
  humanValue: number | null,
  extracted: ExtractedSpecValue<number> | undefined,
) {
  if (typeof humanValue !== "number" || !extracted) {
    return;
  }

  if (normalizeNumber(humanValue) === normalizeNumber(extracted.value)) {
    return;
  }

  addUniqueIssue(
    warnings,
    warning(
      "confirmed-value-differs-from-extraction",
      `La valeur confirmée de ${field} diffère de la suggestion extraite.`,
      [`specifications.${field}`],
      {
        field,
        confirmedValue: normalizeNumber(humanValue),
        extractedValue: normalizeNumber(extracted.value),
        extractionConfidence: extracted.confidence,
        evidence: extracted.evidence,
      },
    ),
  );
}

function evaluateExtractionDifferences(
  input: EvaluateMotorPublicationQualityInput,
  warnings: MotorPublicationQualityWarning[],
) {
  const extraction = input.extraction?.specifications;

  if (!extraction) {
    return;
  }

  evaluateExtractionDifference(
    warnings,
    "stator_width_mm",
    humanValueOf(input.draft.specifications.stator_width_mm),
    extraction.statorDiameterMm,
  );
  evaluateExtractionDifference(
    warnings,
    "stator_height_mm",
    humanValueOf(input.draft.specifications.stator_height_mm),
    extraction.statorHeightMm,
  );
  evaluateExtractionDifference(
    warnings,
    "kv",
    humanValueOf(input.draft.specifications.kv),
    extraction.kv,
  );
}

function evaluateReadyDraftValidity(
  input: EvaluateMotorPublicationQualityInput,
  blockers: MotorPublicationQualityBlocker[],
) {
  if (input.draft.readiness.status !== "ready-for-publication-validation") {
    return;
  }

  try {
    validateReadyMotorDraftSpecifications(input.draft);
  } catch {
    addUniqueIssue(
      blockers,
      blocker(
        "invalid-ready-draft",
        "Le brouillon moteur prêt ne respecte pas le schéma catalogue moteur.",
        ["specifications"],
      ),
    );
  }
}

function isWarningCode(value: string): value is MotorPublicationQualityWarningCode {
  return MOTOR_PUBLICATION_QUALITY_WARNING_CODES.includes(
    value as MotorPublicationQualityWarningCode,
  );
}

function normalizeAcknowledgements(
  acknowledgements: readonly MotorPublicationQualityAcknowledgement[],
  warnings: readonly MotorPublicationQualityWarning[],
) {
  const currentByKey = new Map(
    warnings.map((item) => [`${item.code}\u0000${item.fingerprint}`, item]),
  );
  const acknowledgedByKey = new Map<string, MotorPublicationQualityWarning>();
  const staleByKey = new Map<string, MotorPublicationQualityAcknowledgement>();

  for (const acknowledgement of acknowledgements) {
    const key = `${acknowledgement.code}\u0000${acknowledgement.fingerprint}`;

    if (!isWarningCode(acknowledgement.code)) {
      staleByKey.set(key, acknowledgement);
      continue;
    }

    const current = currentByKey.get(key);

    if (current) {
      acknowledgedByKey.set(key, current);
    } else {
      staleByKey.set(key, acknowledgement);
    }
  }

  const acknowledgedWarnings = [...acknowledgedByKey.values()].sort(compareWarnings);
  const acknowledgedKeys = new Set(acknowledgedByKey.keys());
  const unacknowledgedWarnings = warnings.filter(
    (item) => !acknowledgedKeys.has(`${item.code}\u0000${item.fingerprint}`),
  );
  const staleAcknowledgements = [...staleByKey.values()].sort((left, right) => {
    const codeOrder =
      (WARNING_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER) -
      (WARNING_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER);

    if (codeOrder !== 0) return codeOrder;
    return compareText(left.fingerprint, right.fingerprint);
  });

  return { acknowledgedWarnings, unacknowledgedWarnings, staleAcknowledgements };
}

export function evaluateMotorPublicationQuality(
  input: EvaluateMotorPublicationQualityInput,
): MotorPublicationQualityAssessment {
  const blockers: MotorPublicationQualityBlocker[] = [];
  const warnings: MotorPublicationQualityWarning[] = [];

  evaluateClassification(input, blockers, warnings);
  evaluateIdentityPlaceholders(input, blockers);
  evaluateMountPlaceholders(input, blockers);
  evaluateReadyDraftValidity(input, blockers);
  evaluateTitleSignal(input, warnings);
  evaluateUniformNumbers(input, warnings);
  evaluateExtractionDifferences(input, warnings);

  blockers.sort(compareBlockers);
  warnings.sort(compareWarnings);

  const {
    acknowledgedWarnings,
    unacknowledgedWarnings,
    staleAcknowledgements,
  } = normalizeAcknowledgements(input.acknowledgedWarnings ?? [], warnings);

  return {
    blockers,
    warnings,
    acknowledgedWarnings,
    unacknowledgedWarnings,
    staleAcknowledgements,
    canProceedToPublicationValidation:
      input.draft.readiness.status === "ready-for-publication-validation" &&
      blockers.length === 0 &&
      unacknowledgedWarnings.length === 0 &&
      staleAcknowledgements.length === 0,
  };
}
