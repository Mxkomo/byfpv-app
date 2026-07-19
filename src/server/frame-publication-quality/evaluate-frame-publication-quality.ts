import { createHash } from "node:crypto";
import {
  isBuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import { normalizeProductClassificationText } from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { ExtractedSpecValue } from "../product-spec-extraction/product-spec-types";
import type { DraftField } from "../provider-publication-readiness";
import { validateReadyFrameDraftSpecifications } from "../provider-publication-readiness/frame-publication-draft";
import {
  FRAME_PUBLICATION_QUALITY_BLOCKER_CODES,
  FRAME_PUBLICATION_QUALITY_WARNING_CODES,
  type EvaluateFramePublicationQualityInput,
  type FramePublicationQualityAcknowledgement,
  type FramePublicationQualityAssessment,
  type FramePublicationQualityBlocker,
  type FramePublicationQualityBlockerCode,
  type FramePublicationQualityIssue,
  type FramePublicationQualityIssueDetail,
  type FramePublicationQualityWarning,
  type FramePublicationQualityWarningCode,
} from "./frame-publication-quality-types";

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

const MODEL_PLACEHOLDER_TOKENS = new Set([...PLACEHOLDER_TOKENS, "frame"]);
const MOUNT_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "mount",
  "mounting",
]);
const FRAME_FORMAT_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "frame",
]);

const BLOCKER_ORDER = new Map(
  FRAME_PUBLICATION_QUALITY_BLOCKER_CODES.map((code, index) => [code, index]),
);

const WARNING_ORDER = new Map(
  FRAME_PUBLICATION_QUALITY_WARNING_CODES.map((code, index) => [code, index]),
);

const DIFFERENCE_WARNING_FIELD_ORDER = [
  "wheelbase_mm",
  "max_prop_size_inches",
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

function canonicalizeDetails(
  details: Readonly<Record<string, FramePublicationQualityIssueDetail>>,
) {
  return Object.fromEntries(
    Object.entries(details).sort(([left], [right]) => compareText(left, right)),
  );
}

function warningFingerprint(
  providerProductId: string,
  code: FramePublicationQualityWarningCode,
  details: Readonly<Record<string, FramePublicationQualityIssueDetail>>,
) {
  const version = "frame-quality-v1";
  const canonical = JSON.stringify({
    version,
    scope: {
      providerProductId,
      category: "frame",
    },
    code,
    details: canonicalizeDetails(details),
  });
  const digest = createHash("sha256").update(canonical).digest("hex");

  return `${version}:${digest}`;
}

function blocker(
  code: FramePublicationQualityBlockerCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, FramePublicationQualityIssueDetail>> = {},
): FramePublicationQualityBlocker {
  return { code, severity: "blocking", message, fields, details, fingerprint: null };
}

function warning(
  providerProductId: string,
  code: FramePublicationQualityWarningCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, FramePublicationQualityIssueDetail>> = {},
): FramePublicationQualityWarning {
  return {
    code,
    severity: "warning",
    message,
    fields,
    details,
    fingerprint: warningFingerprint(providerProductId, code, details),
  };
}

function addUniqueIssue<TIssue extends FramePublicationQualityIssue>(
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
  left: FramePublicationQualityBlocker,
  right: FramePublicationQualityBlocker,
) {
  const leftOrder = BLOCKER_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = BLOCKER_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  return compareText(left.fields.join("."), right.fields.join("."));
}

function compareWarnings(
  left: FramePublicationQualityWarning,
  right: FramePublicationQualityWarning,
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
  input: EvaluateFramePublicationQualityInput,
  providerProductId: string,
  blockers: FramePublicationQualityBlocker[],
  warnings: FramePublicationQualityWarning[],
) {
  const classification = input.classification;

  if (!classification) {
    return;
  }

  if (
    classification.confidence === "high" &&
    isBuilderComponentRouteSlug(classification.category) &&
    classification.category !== "frame"
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "category-title-conflict",
        `La classification automatique indique ${classification.category}, pas frame.`,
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
  input: EvaluateFramePublicationQualityInput,
  blockers: FramePublicationQualityBlocker[],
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

  if (typeof model === "string" && isPlaceholderText(model, MODEL_PLACEHOLDER_TOKENS)) {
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

function allValuesArePlaceholders(
  values: readonly string[],
  tokens: ReadonlySet<string>,
) {
  return values.every((value) => isPlaceholderText(value, tokens));
}

function evaluateSpecificationPlaceholders(
  input: EvaluateFramePublicationQualityInput,
  blockers: FramePublicationQualityBlocker[],
) {
  const motorMountPatterns = humanValueOf(
    input.draft.specifications.motor_mount_patterns_mm,
  );
  const stackMountPatterns = humanValueOf(
    input.draft.specifications.stack_mount_patterns_mm,
  );
  const frameFormat = humanValueOf(input.draft.specifications.frame_format);

  if (
    Array.isArray(motorMountPatterns) &&
    allValuesArePlaceholders(motorMountPatterns, MOUNT_PLACEHOLDER_TOKENS)
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-motor-mount-pattern",
        "Les entraxes moteur confirmés ressemblent à des valeurs de test.",
        ["specifications.motor_mount_patterns_mm"],
        { field: "motor_mount_patterns_mm" },
      ),
    );
  }

  if (
    Array.isArray(stackMountPatterns) &&
    allValuesArePlaceholders(stackMountPatterns, MOUNT_PLACEHOLDER_TOKENS)
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-stack-mount-pattern",
        "Les entraxes stack confirmés ressemblent à des valeurs de test.",
        ["specifications.stack_mount_patterns_mm"],
        { field: "stack_mount_patterns_mm" },
      ),
    );
  }

  if (
    typeof frameFormat === "string" &&
    isPlaceholderText(frameFormat, FRAME_FORMAT_PLACEHOLDER_TOKENS)
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "placeholder-frame-format",
        "Le format de frame confirmé ressemble à une valeur de test.",
        ["specifications.frame_format"],
        { field: "frame_format" },
      ),
    );
  }
}

function hasCredibleFrameTitleSignal(providerTitle: string | null) {
  const title = normalizeProductClassificationText(
    (providerTitle ?? "").replace(/(\d)\s*"/g, "$1 inch"),
  );

  if (!title) {
    return false;
  }

  if (hasFrameAccessorySignal(title)) {
    return false;
  }

  return (
    /\b(?:frame kit|fpv frame|freestyle frame|racing frame|cinewhoop frame|toothpick frame|carbon frame)\b/.test(
      title,
    ) ||
    /\bframe\b/.test(title) ||
    /\b\d+(?:\.\d+)?\s*(?:inch|in)\s*frame\b/.test(title)
  );
}

function hasFrameAccessorySignal(title: string) {
  return /\b(?:replacement arm|camera mount|antenna holder|frame spare parts|spare parts|replacement parts)\b/.test(
    title,
  );
}

function evaluateTitleSignal(
  input: EvaluateFramePublicationQualityInput,
  providerProductId: string,
  warnings: FramePublicationQualityWarning[],
) {
  if (hasCredibleFrameTitleSignal(input.providerTitle)) {
    return;
  }

  addUniqueIssue(
    warnings,
    warning(
      providerProductId,
      "missing-frame-title-signal",
      "Le titre fournisseur ne contient pas de signal frame FPV suffisamment clair.",
      ["providerProduct.title"],
      {
        titleSignal: "missing",
      },
    ),
  );
}

function validExtractedNumber(
  field: "wheelbase_mm" | "max_prop_size_inches",
  extracted: ExtractedSpecValue<number> | undefined,
) {
  if (!extracted) {
    return null;
  }

  const parsed = FrameSpecificationsSchema.shape[field].safeParse(extracted.value);

  return parsed.success ? { ...extracted, value: parsed.data } : null;
}

function currentFrameExtraction(input: EvaluateFramePublicationQualityInput) {
  if (!input.extraction) {
    return null;
  }

  if (input.extraction.category !== "frame") {
    return null;
  }

  if (input.extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
    return null;
  }

  if (!input.extraction.specifications) {
    return null;
  }

  return input.extraction.specifications;
}

function evaluateExtractionDifference(
  warnings: FramePublicationQualityWarning[],
  providerProductId: string,
  field: "wheelbase_mm" | "max_prop_size_inches",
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

function evaluateExtractionDifferences(
  input: EvaluateFramePublicationQualityInput,
  providerProductId: string,
  warnings: FramePublicationQualityWarning[],
) {
  const extraction = currentFrameExtraction(input);

  if (!extraction) {
    return;
  }

  evaluateExtractionDifference(
    warnings,
    providerProductId,
    "wheelbase_mm",
    humanValueOf(input.draft.specifications.wheelbase_mm),
    validExtractedNumber("wheelbase_mm", extraction.wheelbaseMm),
  );
  evaluateExtractionDifference(
    warnings,
    providerProductId,
    "max_prop_size_inches",
    humanValueOf(input.draft.specifications.max_prop_size_inches),
    validExtractedNumber("max_prop_size_inches", extraction.supportedPropSizeIn),
  );
}

function evaluateReadyDraftValidity(
  input: EvaluateFramePublicationQualityInput,
  providerProductId: string,
  blockers: FramePublicationQualityBlocker[],
) {
  if (input.draft.readiness.status !== "ready-for-publication-validation") {
    return;
  }

  try {
    if (!providerProductId) {
      throw new Error("providerProductId is required");
    }

    validateReadyFrameDraftSpecifications(input.draft);
  } catch {
    addUniqueIssue(
      blockers,
      blocker(
        "invalid-ready-draft",
        "Le brouillon frame prêt ne respecte pas le schéma catalogue frame.",
        ["specifications"],
      ),
    );
  }
}

function isWarningCode(value: string): value is FramePublicationQualityWarningCode {
  return FRAME_PUBLICATION_QUALITY_WARNING_CODES.includes(
    value as FramePublicationQualityWarningCode,
  );
}

function normalizeAcknowledgements(
  acknowledgements: readonly FramePublicationQualityAcknowledgement[],
  warnings: readonly FramePublicationQualityWarning[],
) {
  const currentByKey = new Map(
    warnings.map((item) => [`${item.code}\u0000${item.fingerprint}`, item]),
  );
  const acknowledgedByKey = new Map<string, FramePublicationQualityWarning>();
  const staleByKey = new Map<string, FramePublicationQualityAcknowledgement>();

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

export function evaluateFramePublicationQuality(
  input: EvaluateFramePublicationQualityInput,
): FramePublicationQualityAssessment {
  const blockers: FramePublicationQualityBlocker[] = [];
  const warnings: FramePublicationQualityWarning[] = [];
  const providerProductId = input.draft.providerProductId.trim();

  evaluateClassification(input, providerProductId, blockers, warnings);
  evaluateIdentityPlaceholders(input, blockers);
  evaluateSpecificationPlaceholders(input, blockers);
  evaluateReadyDraftValidity(input, providerProductId, blockers);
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
