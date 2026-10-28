import { createHash } from "node:crypto";
import { isBuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { normalizeProductClassificationText } from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { ExtractedSpecValue } from "../product-spec-extraction/product-spec-types";
import type { DraftField } from "../provider-publication-readiness";
import { validateReadyEscDraftSpecifications } from "../provider-publication-readiness/esc-publication-draft";
import {
  ESC_PUBLICATION_QUALITY_BLOCKER_CODES,
  ESC_PUBLICATION_QUALITY_WARNING_CODES,
  type EscPublicationQualityAcknowledgement,
  type EscPublicationQualityAssessment,
  type EscPublicationQualityBlocker,
  type EscPublicationQualityBlockerCode,
  type EscPublicationQualityIssue,
  type EscPublicationQualityIssueDetail,
  type EscPublicationQualityWarning,
  type EscPublicationQualityWarningCode,
  type EvaluateEscPublicationQualityInput,
} from "./esc-publication-quality-types";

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
const MODEL_PLACEHOLDER_TOKENS = new Set([...PLACEHOLDER_TOKENS, "esc"]);
const ESC_TYPE_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "esc",
  "type",
]);
const MOUNT_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "mount",
  "mounting",
]);
const FIRMWARE_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "firmware",
]);
const CONNECTOR_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "connector",
]);

const BLOCKER_ORDER = new Map(
  ESC_PUBLICATION_QUALITY_BLOCKER_CODES.map((code, index) => [code, index]),
);
const WARNING_ORDER = new Map(
  ESC_PUBLICATION_QUALITY_WARNING_CODES.map((code, index) => [code, index]),
);
const DIFFERENCE_WARNING_FIELD_ORDER = [
  "esc_type",
  "continuous_current_amps",
  "burst_current_amps",
  "min_battery_cells",
  "max_battery_cells",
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

function normalizeEscType(value: string) {
  return normalizeText(value).replace(/[^a-z0-9]+/g, "");
}

function canonicalizeDetails(
  details: Readonly<Record<string, EscPublicationQualityIssueDetail>>,
) {
  return Object.fromEntries(
    Object.entries(details).sort(([left], [right]) => compareText(left, right)),
  );
}

function warningFingerprint(
  providerProductId: string,
  code: EscPublicationQualityWarningCode,
  details: Readonly<Record<string, EscPublicationQualityIssueDetail>>,
) {
  const version = "esc-quality-v1";
  const canonical = JSON.stringify({
    version,
    scope: { providerProductId, category: "esc" },
    code,
    details: canonicalizeDetails(details),
  });
  const digest = createHash("sha256").update(canonical).digest("hex");
  return `${version}:${digest}`;
}

function blocker(
  code: EscPublicationQualityBlockerCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, EscPublicationQualityIssueDetail>> = {},
): EscPublicationQualityBlocker {
  return { code, severity: "blocking", message, fields, details, fingerprint: null };
}

function warning(
  providerProductId: string,
  code: EscPublicationQualityWarningCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, EscPublicationQualityIssueDetail>> = {},
): EscPublicationQualityWarning {
  return {
    code,
    severity: "warning",
    message,
    fields,
    details,
    fingerprint: warningFingerprint(providerProductId, code, details),
  };
}

function addUniqueIssue<TIssue extends EscPublicationQualityIssue>(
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
  left: EscPublicationQualityBlocker,
  right: EscPublicationQualityBlocker,
) {
  const order =
    (BLOCKER_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER) -
    (BLOCKER_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER);
  return order || compareText(left.fields.join("."), right.fields.join("."));
}

function compareWarnings(
  left: EscPublicationQualityWarning,
  right: EscPublicationQualityWarning,
) {
  const order =
    (WARNING_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER) -
    (WARNING_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER);
  if (order) return order;

  if (left.code === "confirmed-value-differs-from-extraction") {
    const leftField = String(left.details.field ?? "");
    const rightField = String(right.details.field ?? "");
    const fieldOrder =
      DIFFERENCE_WARNING_FIELD_ORDER.indexOf(
        leftField as (typeof DIFFERENCE_WARNING_FIELD_ORDER)[number],
      ) -
      DIFFERENCE_WARNING_FIELD_ORDER.indexOf(
        rightField as (typeof DIFFERENCE_WARNING_FIELD_ORDER)[number],
      );
    if (fieldOrder) return fieldOrder;
  }
  return compareText(left.fingerprint, right.fingerprint);
}

function evaluateClassification(
  input: EvaluateEscPublicationQualityInput,
  providerProductId: string,
  blockers: EscPublicationQualityBlocker[],
  warnings: EscPublicationQualityWarning[],
) {
  const classification = input.classification;
  if (!classification) return;

  if (
    classification.confidence === "high" &&
    isBuilderComponentRouteSlug(classification.category) &&
    classification.category !== "esc"
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "category-title-conflict",
        `La classification automatique indique ${classification.category}, pas ESC.`,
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
  input: EvaluateEscPublicationQualityInput,
  blockers: EscPublicationQualityBlocker[],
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
  if (
    typeof brand === "string" &&
    typeof slug === "string" &&
    normalizeSlugLike(brand) !== "" &&
    normalizeSlugLike(brand) === normalizeSlugLike(slug)
  ) {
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
  if (
    typeof model === "string" &&
    typeof slug === "string" &&
    normalizeSlugLike(model) !== "" &&
    normalizeSlugLike(model) === normalizeSlugLike(slug)
  ) {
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

function evaluateSpecificationPlaceholders(
  input: EvaluateEscPublicationQualityInput,
  blockers: EscPublicationQualityBlocker[],
) {
  const candidates = [
    {
      value: humanValueOf(input.draft.specifications.esc_type),
      tokens: ESC_TYPE_PLACEHOLDER_TOKENS,
      code: "placeholder-esc-type",
      field: "esc_type",
      label: "Le type ESC",
    },
    {
      value: humanValueOf(input.draft.specifications.mount_pattern_mm),
      tokens: MOUNT_PLACEHOLDER_TOKENS,
      code: "placeholder-mount-pattern",
      field: "mount_pattern_mm",
      label: "Le montage",
    },
    {
      value: humanValueOf(input.draft.specifications.firmware),
      tokens: FIRMWARE_PLACEHOLDER_TOKENS,
      code: "placeholder-firmware",
      field: "firmware",
      label: "Le firmware",
    },
    {
      value: humanValueOf(input.draft.specifications.power_connector_type),
      tokens: CONNECTOR_PLACEHOLDER_TOKENS,
      code: "placeholder-power-connector-type",
      field: "power_connector_type",
      label: "Le connecteur d'alimentation",
    },
  ] as const;

  for (const candidate of candidates) {
    if (
      typeof candidate.value === "string" &&
      isPlaceholderText(candidate.value, candidate.tokens)
    ) {
      addUniqueIssue(
        blockers,
        blocker(
          candidate.code,
          `${candidate.label} confirmé ressemble à une valeur de test.`,
          [`specifications.${candidate.field}`],
          { field: candidate.field },
        ),
      );
    }
  }
}

function hasCredibleEscTitleSignal(providerTitle: string | null) {
  const title = normalizeProductClassificationText(providerTitle ?? "");
  return (
    title !== "" &&
    (/\besc\b/.test(title) ||
      /\belectronic speed controller\b/.test(title) ||
      /\b4\s*(?:in|en)?\s*1\b/.test(title))
  );
}

function evaluateTitleSignal(
  input: EvaluateEscPublicationQualityInput,
  providerProductId: string,
  warnings: EscPublicationQualityWarning[],
) {
  if (hasCredibleEscTitleSignal(input.providerTitle)) return;
  addUniqueIssue(
    warnings,
    warning(
      providerProductId,
      "missing-esc-title-signal",
      "Le titre fournisseur ne contient pas de signal ESC FPV suffisamment clair.",
      ["providerProduct.title"],
      { titleSignal: "missing" },
    ),
  );
}

function currentEscExtraction(input: EvaluateEscPublicationQualityInput) {
  if (
    !input.extraction ||
    input.extraction.category !== "esc" ||
    input.extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION
  ) {
    return null;
  }
  return input.extraction.specifications;
}

function evaluateNumberDifference(
  warnings: EscPublicationQualityWarning[],
  providerProductId: string,
  field:
    | "continuous_current_amps"
    | "burst_current_amps"
    | "min_battery_cells"
    | "max_battery_cells",
  humanValue: number | null,
  extracted: ExtractedSpecValue<number> | undefined,
) {
  if (typeof humanValue !== "number" || !extracted) return;
  const parsed = EscSpecificationsSchema.shape[field].safeParse(extracted.value);
  if (
    !parsed.success ||
    parsed.data === null ||
    normalizeNumber(humanValue) === normalizeNumber(parsed.data)
  ) {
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
        extractedValue: normalizeNumber(parsed.data),
        extractionConfidence: extracted.confidence,
      },
    ),
  );
}

function evaluateEscTypeDifference(
  warnings: EscPublicationQualityWarning[],
  providerProductId: string,
  humanValue: string | null,
  extracted: ExtractedSpecValue<"single" | "4in1"> | undefined,
) {
  if (
    typeof humanValue !== "string" ||
    !extracted ||
    normalizeEscType(humanValue) === normalizeEscType(extracted.value)
  ) {
    return;
  }
  addUniqueIssue(
    warnings,
    warning(
      providerProductId,
      "confirmed-value-differs-from-extraction",
      "Le type ESC confirmé diffère de la suggestion extraite.",
      ["specifications.esc_type"],
      {
        field: "esc_type",
        confirmedValue: normalizeEscType(humanValue),
        extractedValue: normalizeEscType(extracted.value),
        extractionConfidence: extracted.confidence,
      },
    ),
  );
}

function evaluateExtractionDifferences(
  input: EvaluateEscPublicationQualityInput,
  providerProductId: string,
  warnings: EscPublicationQualityWarning[],
) {
  const extraction = currentEscExtraction(input);
  if (!extraction) return;

  evaluateEscTypeDifference(
    warnings,
    providerProductId,
    humanValueOf(input.draft.specifications.esc_type),
    extraction.architecture,
  );
  evaluateNumberDifference(
    warnings,
    providerProductId,
    "continuous_current_amps",
    humanValueOf(input.draft.specifications.continuous_current_amps),
    extraction.continuousCurrentA,
  );
  evaluateNumberDifference(
    warnings,
    providerProductId,
    "burst_current_amps",
    humanValueOf(input.draft.specifications.burst_current_amps),
    extraction.burstCurrentA,
  );
  evaluateNumberDifference(
    warnings,
    providerProductId,
    "min_battery_cells",
    humanValueOf(input.draft.specifications.min_battery_cells),
    extraction.inputCellMin,
  );
  evaluateNumberDifference(
    warnings,
    providerProductId,
    "max_battery_cells",
    humanValueOf(input.draft.specifications.max_battery_cells),
    extraction.inputCellMax,
  );
}

function evaluateReadyDraftValidity(
  input: EvaluateEscPublicationQualityInput,
  blockers: EscPublicationQualityBlocker[],
) {
  if (input.draft.readiness.status !== "ready-for-publication-validation") return;
  try {
    validateReadyEscDraftSpecifications(input.draft);
  } catch {
    addUniqueIssue(
      blockers,
      blocker(
        "invalid-ready-draft",
        "Le brouillon ESC prêt ne respecte pas le schéma catalogue ESC.",
        ["specifications"],
      ),
    );
  }
}

function isWarningCode(value: string): value is EscPublicationQualityWarningCode {
  return ESC_PUBLICATION_QUALITY_WARNING_CODES.includes(
    value as EscPublicationQualityWarningCode,
  );
}

function normalizeAcknowledgements(
  acknowledgements: readonly EscPublicationQualityAcknowledgement[],
  warnings: readonly EscPublicationQualityWarning[],
) {
  const currentByKey = new Map(
    warnings.map((item) => [`${item.code}\u0000${item.fingerprint}`, item]),
  );
  const acknowledgedByKey = new Map<string, EscPublicationQualityWarning>();
  const staleByKey = new Map<string, EscPublicationQualityAcknowledgement>();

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
    const order =
      (WARNING_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER) -
      (WARNING_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER);
    return order || compareText(left.fingerprint, right.fingerprint);
  });

  return { acknowledgedWarnings, unacknowledgedWarnings, staleAcknowledgements };
}

export function evaluateEscPublicationQuality(
  input: EvaluateEscPublicationQualityInput,
): EscPublicationQualityAssessment {
  const blockers: EscPublicationQualityBlocker[] = [];
  const warnings: EscPublicationQualityWarning[] = [];
  const providerProductId = input.draft.providerProductId.trim();

  evaluateClassification(input, providerProductId, blockers, warnings);
  evaluateIdentityPlaceholders(input, blockers);
  evaluateSpecificationPlaceholders(input, blockers);
  evaluateReadyDraftValidity(input, blockers);
  evaluateTitleSignal(input, providerProductId, warnings);
  evaluateExtractionDifferences(input, providerProductId, warnings);

  blockers.sort(compareBlockers);
  warnings.sort(compareWarnings);
  const acknowledgementState = normalizeAcknowledgements(
    input.acknowledgedWarnings ?? [],
    warnings,
  );

  return {
    blockers,
    warnings,
    ...acknowledgementState,
    canProceedToPublicationValidation:
      input.draft.readiness.status === "ready-for-publication-validation" &&
      blockers.length === 0 &&
      acknowledgementState.unacknowledgedWarnings.length === 0 &&
      acknowledgementState.staleAcknowledgements.length === 0,
  };
}
