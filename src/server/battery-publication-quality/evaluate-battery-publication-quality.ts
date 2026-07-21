import { createHash } from "node:crypto";
import { isBuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { BatterySpecificationsSchema } from "../../features/catalog/battery-specifications";
import { normalizeProductClassificationText } from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { ExtractedSpecValue } from "../product-spec-extraction/product-spec-types";
import type { DraftField } from "../provider-publication-readiness";
import { validateReadyBatteryDraftSpecifications } from "../provider-publication-readiness/battery-publication-draft";
import {
  BATTERY_PUBLICATION_QUALITY_BLOCKER_CODES,
  BATTERY_PUBLICATION_QUALITY_WARNING_CODES,
  type BatteryPublicationQualityAcknowledgement,
  type BatteryPublicationQualityAssessment,
  type BatteryPublicationQualityBlocker,
  type BatteryPublicationQualityBlockerCode,
  type BatteryPublicationQualityIssue,
  type BatteryPublicationQualityIssueDetail,
  type BatteryPublicationQualityWarning,
  type BatteryPublicationQualityWarningCode,
  type EvaluateBatteryPublicationQualityInput,
} from "./battery-publication-quality-types";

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

const MODEL_PLACEHOLDER_TOKENS = new Set([...PLACEHOLDER_TOKENS, "battery"]);
const CHEMISTRY_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "battery",
  "chemistry",
]);
const CONNECTOR_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "connector",
]);

const BLOCKER_ORDER = new Map(
  BATTERY_PUBLICATION_QUALITY_BLOCKER_CODES.map((code, index) => [code, index]),
);

const WARNING_ORDER = new Map(
  BATTERY_PUBLICATION_QUALITY_WARNING_CODES.map((code, index) => [code, index]),
);

const DIFFERENCE_WARNING_FIELD_ORDER = [
  "chemistry",
  "cell_count",
  "capacity_mah",
] as const;

function compareText(left: string, right: string) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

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

function isPlaceholderText(
  value: string,
  tokens: ReadonlySet<string> = PLACEHOLDER_TOKENS,
) {
  const normalized = normalizeText(value);

  return normalized === "" || tokens.has(normalized) || isNumericOnly(normalized);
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

function normalizeChemistry(value: string) {
  const normalized = normalizeText(value).replace(/[\s-]+/g, "");

  if (normalized === "lipo") return "LiPo";
  if (normalized === "lihv") return "LiHV";
  return value.trim();
}

function canonicalizeDetails(
  details: Readonly<Record<string, BatteryPublicationQualityIssueDetail>>,
) {
  return Object.fromEntries(
    Object.entries(details).sort(([left], [right]) => compareText(left, right)),
  );
}

function warningFingerprint(
  providerProductId: string,
  code: BatteryPublicationQualityWarningCode,
  details: Readonly<Record<string, BatteryPublicationQualityIssueDetail>>,
) {
  const version = "battery-quality-v1";
  const canonical = JSON.stringify({
    version,
    scope: {
      providerProductId,
      category: "battery",
    },
    code,
    details: canonicalizeDetails(details),
  });
  const digest = createHash("sha256").update(canonical).digest("hex");

  return `${version}:${digest}`;
}

function blocker(
  code: BatteryPublicationQualityBlockerCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, BatteryPublicationQualityIssueDetail>> = {},
): BatteryPublicationQualityBlocker {
  return { code, severity: "blocking", message, fields, details, fingerprint: null };
}

function warning(
  providerProductId: string,
  code: BatteryPublicationQualityWarningCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, BatteryPublicationQualityIssueDetail>> = {},
): BatteryPublicationQualityWarning {
  return {
    code,
    severity: "warning",
    message,
    fields,
    details,
    fingerprint: warningFingerprint(providerProductId, code, details),
  };
}

function addUniqueIssue<TIssue extends BatteryPublicationQualityIssue>(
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
  left: BatteryPublicationQualityBlocker,
  right: BatteryPublicationQualityBlocker,
) {
  const leftOrder = BLOCKER_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = BLOCKER_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  return compareText(left.fields.join("."), right.fields.join("."));
}

function compareWarnings(
  left: BatteryPublicationQualityWarning,
  right: BatteryPublicationQualityWarning,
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
  input: EvaluateBatteryPublicationQualityInput,
  providerProductId: string,
  blockers: BatteryPublicationQualityBlocker[],
  warnings: BatteryPublicationQualityWarning[],
) {
  const classification = input.classification;

  if (!classification) {
    return;
  }

  if (
    classification.confidence === "high" &&
    isBuilderComponentRouteSlug(classification.category) &&
    classification.category !== "battery"
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "category-title-conflict",
        `La classification automatique indique ${classification.category}, pas batterie.`,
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
        providerProductId,
        "classification-unknown",
        "La classification automatique reste inconnue avec une confiance élevée.",
        ["classification.category"],
        { category: "unknown", confidence: "high" },
      ),
    );
  }
}

function evaluateIdentityPlaceholders(
  input: EvaluateBatteryPublicationQualityInput,
  blockers: BatteryPublicationQualityBlocker[],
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

  if (
    typeof model === "string" &&
    isPlaceholderText(model, MODEL_PLACEHOLDER_TOKENS)
  ) {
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

function evaluateSpecificationPlaceholders(
  input: EvaluateBatteryPublicationQualityInput,
  blockers: BatteryPublicationQualityBlocker[],
) {
  const chemistry = humanValueOf(input.draft.specifications.chemistry);
  const connectorType = humanValueOf(input.draft.specifications.connector_type);

  if (
    typeof chemistry === "string" &&
    isPlaceholderText(chemistry, CHEMISTRY_PLACEHOLDER_TOKENS)
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-chemistry",
        "La chimie confirmée ressemble à une valeur de test.",
        ["specifications.chemistry"],
        { field: "chemistry" },
      ),
    );
  }

  if (
    typeof connectorType === "string" &&
    isPlaceholderText(connectorType, CONNECTOR_PLACEHOLDER_TOKENS)
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-connector-type",
        "Le connecteur confirmé ressemble à une valeur de test.",
        ["specifications.connector_type"],
        { field: "connector_type" },
      ),
    );
  }
}

function hasCredibleBatteryTitleSignal(providerTitle: string | null) {
  const title = normalizeProductClassificationText(providerTitle ?? "");

  if (!title) {
    return false;
  }

  return (
    /\b(?:battery|lipo|lihv)\b/.test(title) ||
    /\b\d{3,5}\s*mah\b/.test(title) ||
    /\b[2-8]s\b/.test(title)
  );
}

function evaluateTitleSignal(
  input: EvaluateBatteryPublicationQualityInput,
  providerProductId: string,
  warnings: BatteryPublicationQualityWarning[],
) {
  if (hasCredibleBatteryTitleSignal(input.providerTitle)) {
    return;
  }

  addUniqueIssue(
    warnings,
    warning(
      providerProductId,
      "missing-battery-title-signal",
      "Le titre fournisseur ne contient pas de signal batterie FPV suffisamment clair.",
      ["providerProduct.title"],
      { titleSignal: "missing" },
    ),
  );
}

function currentBatteryExtraction(input: EvaluateBatteryPublicationQualityInput) {
  if (!input.extraction) {
    return null;
  }

  if (input.extraction.category !== "battery") {
    return null;
  }

  if (input.extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
    return null;
  }

  return input.extraction.specifications;
}

function validExtractedNumber(
  field: "cell_count" | "capacity_mah",
  extracted: ExtractedSpecValue<number> | undefined,
) {
  if (!extracted) {
    return null;
  }

  const parsed = BatterySpecificationsSchema.shape[field].safeParse(extracted.value);

  return parsed.success ? { ...extracted, value: parsed.data } : null;
}

function evaluateNumberExtractionDifference(
  warnings: BatteryPublicationQualityWarning[],
  providerProductId: string,
  field: "cell_count" | "capacity_mah",
  humanValue: number | null,
  extracted: ExtractedSpecValue<number> | null,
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
      providerProductId,
      "confirmed-value-differs-from-extraction",
      `La valeur confirmée de ${field} diffère de la suggestion extraite.`,
      [`specifications.${field}`],
      {
        field,
        confirmedValue: normalizeNumber(humanValue),
        extractedValue: normalizeNumber(extracted.value),
        extractionConfidence: extracted.confidence,
      },
    ),
  );
}

function evaluateChemistryExtractionDifference(
  warnings: BatteryPublicationQualityWarning[],
  providerProductId: string,
  humanValue: string | null,
  extracted: ExtractedSpecValue<"lipo" | "lihv"> | undefined,
) {
  if (typeof humanValue !== "string" || !extracted) {
    return;
  }

  const confirmedValue = normalizeChemistry(humanValue);
  const extractedValue = normalizeChemistry(extracted.value);

  if (confirmedValue === extractedValue) {
    return;
  }

  addUniqueIssue(
    warnings,
    warning(
      providerProductId,
      "confirmed-value-differs-from-extraction",
      "La chimie confirmée diffère de la suggestion extraite.",
      ["specifications.chemistry"],
      {
        field: "chemistry",
        confirmedValue,
        extractedValue,
        extractionConfidence: extracted.confidence,
      },
    ),
  );
}

function evaluateExtractionDifferences(
  input: EvaluateBatteryPublicationQualityInput,
  providerProductId: string,
  warnings: BatteryPublicationQualityWarning[],
) {
  const extraction = currentBatteryExtraction(input);

  if (!extraction) {
    return;
  }

  evaluateChemistryExtractionDifference(
    warnings,
    providerProductId,
    humanValueOf(input.draft.specifications.chemistry),
    extraction.chemistry,
  );
  evaluateNumberExtractionDifference(
    warnings,
    providerProductId,
    "cell_count",
    humanValueOf(input.draft.specifications.cell_count),
    validExtractedNumber("cell_count", extraction.cellCount),
  );
  evaluateNumberExtractionDifference(
    warnings,
    providerProductId,
    "capacity_mah",
    humanValueOf(input.draft.specifications.capacity_mah),
    validExtractedNumber("capacity_mah", extraction.capacityMah),
  );
}

function evaluateReadyDraftValidity(
  input: EvaluateBatteryPublicationQualityInput,
  blockers: BatteryPublicationQualityBlocker[],
) {
  if (input.draft.readiness.status !== "ready-for-publication-validation") {
    return;
  }

  try {
    validateReadyBatteryDraftSpecifications(input.draft);
  } catch {
    addUniqueIssue(
      blockers,
      blocker(
        "invalid-ready-draft",
        "Le brouillon batterie prêt ne respecte pas le schéma catalogue batterie.",
        ["specifications"],
      ),
    );
  }
}

function isWarningCode(
  value: string,
): value is BatteryPublicationQualityWarningCode {
  return BATTERY_PUBLICATION_QUALITY_WARNING_CODES.includes(
    value as BatteryPublicationQualityWarningCode,
  );
}

function normalizeAcknowledgements(
  acknowledgements: readonly BatteryPublicationQualityAcknowledgement[],
  warnings: readonly BatteryPublicationQualityWarning[],
) {
  const currentByKey = new Map(
    warnings.map((item) => [`${item.code}\u0000${item.fingerprint}`, item]),
  );
  const acknowledgedByKey = new Map<string, BatteryPublicationQualityWarning>();
  const staleByKey = new Map<
    string,
    BatteryPublicationQualityAcknowledgement
  >();

  for (const acknowledgement of acknowledgements) {
    const key = `${acknowledgement.code}\u0000${acknowledgement.fingerprint}`;
    const current = currentByKey.get(key);

    if (isWarningCode(acknowledgement.code) && current) {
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

export function evaluateBatteryPublicationQuality(
  input: EvaluateBatteryPublicationQualityInput,
): BatteryPublicationQualityAssessment {
  const blockers: BatteryPublicationQualityBlocker[] = [];
  const warnings: BatteryPublicationQualityWarning[] = [];
  const providerProductId = input.draft.providerProductId.trim();

  evaluateClassification(input, providerProductId, blockers, warnings);
  evaluateIdentityPlaceholders(input, blockers);
  evaluateSpecificationPlaceholders(input, blockers);
  evaluateReadyDraftValidity(input, blockers);
  evaluateTitleSignal(input, providerProductId, warnings);
  evaluateExtractionDifferences(input, providerProductId, warnings);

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
