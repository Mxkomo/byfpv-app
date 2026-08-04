import { createHash } from "node:crypto";
import {
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { normalizeProductClassificationText } from "../product-classification/fpv-product-classifier";
import type { DraftField } from "../provider-publication-readiness/provider-publication-draft-types";
import {
  type GenericProviderProductPublicationDraft,
  validateReadyGenericDraftSpecifications,
} from "./generic-component-publication-draft";
import { extractionValueFor, type GenericPublicationCategoryConfig } from "./generic-component-publication-config";

export const GENERIC_PUBLICATION_QUALITY_BLOCKER_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-model",
  "placeholder-critical-field",
  "invalid-ready-draft",
] as const;

export const GENERIC_PUBLICATION_QUALITY_WARNING_CODES = [
  "missing-title-signal",
  "classification-unknown",
  "confirmed-value-differs-from-extraction",
] as const;

export type GenericPublicationQualityBlockerCode =
  (typeof GENERIC_PUBLICATION_QUALITY_BLOCKER_CODES)[number];
export type GenericPublicationQualityWarningCode =
  (typeof GENERIC_PUBLICATION_QUALITY_WARNING_CODES)[number];

export type GenericPublicationQualityIssueDetail =
  | string
  | number
  | boolean
  | null
  | readonly string[];

type IssueBase = {
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, GenericPublicationQualityIssueDetail>>;
};

export type GenericPublicationQualityBlocker = IssueBase & {
  code: GenericPublicationQualityBlockerCode;
  severity: "blocking";
  fingerprint: null;
};

export type GenericPublicationQualityWarning = IssueBase & {
  code: GenericPublicationQualityWarningCode;
  severity: "warning";
  fingerprint: string;
};

export type GenericPublicationQualityAcknowledgement = {
  code: GenericPublicationQualityWarningCode;
  fingerprint: string;
};

export type GenericPublicationQualityAssessment = {
  blockers: readonly GenericPublicationQualityBlocker[];
  warnings: readonly GenericPublicationQualityWarning[];
  acknowledgedWarnings: readonly GenericPublicationQualityWarning[];
  unacknowledgedWarnings: readonly GenericPublicationQualityWarning[];
  staleAcknowledgements: readonly GenericPublicationQualityAcknowledgement[];
  canProceedToPublicationValidation: boolean;
};

export type EvaluateGenericPublicationQualityInput<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = {
  providerTitle: string | null;
  classification?: {
    category: string;
    confidence: "high" | "medium" | "low";
  } | null;
  draft: GenericProviderProductPublicationDraft<TCategory, TSpecs>;
  extraction: {
    extractorVersion: string;
    category: string;
    specifications: Record<string, unknown>;
  } | null;
  acknowledgedWarnings?: readonly GenericPublicationQualityAcknowledgement[];
};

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

const MODEL_PLACEHOLDER_TOKENS = new Set([...PLACEHOLDER_TOKENS, "component"]);

const BLOCKER_ORDER = new Map(
  GENERIC_PUBLICATION_QUALITY_BLOCKER_CODES.map((code, index) => [code, index]),
);
const WARNING_ORDER = new Map(
  GENERIC_PUBLICATION_QUALITY_WARNING_CODES.map((code, index) => [code, index]),
);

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

function normalizeComparableValue(value: string) {
  return normalizeText(value).replace(/[\s-]+/g, "");
}

function canonicalizeDetails(
  details: Readonly<Record<string, GenericPublicationQualityIssueDetail>>,
) {
  return Object.fromEntries(
    Object.entries(details).sort(([left], [right]) => compareText(left, right)),
  );
}

function warningFingerprint(
  categoryDisplaySlug: string,
  providerProductId: string,
  code: GenericPublicationQualityWarningCode,
  details: Readonly<Record<string, GenericPublicationQualityIssueDetail>>,
) {
  const version = `${categoryDisplaySlug}-quality-v1`;
  const canonical = JSON.stringify({
    version,
    scope: { providerProductId, category: categoryDisplaySlug },
    code,
    details: canonicalizeDetails(details),
  });
  const digest = createHash("sha256").update(canonical).digest("hex");

  return `${version}:${digest}`;
}

function blocker(
  code: GenericPublicationQualityBlockerCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, GenericPublicationQualityIssueDetail>> = {},
): GenericPublicationQualityBlocker {
  return { code, severity: "blocking", message, fields, details, fingerprint: null };
}

function warning(
  categoryDisplaySlug: string,
  providerProductId: string,
  code: GenericPublicationQualityWarningCode,
  message: string,
  fields: readonly string[],
  details: Readonly<Record<string, GenericPublicationQualityIssueDetail>> = {},
): GenericPublicationQualityWarning {
  return {
    code,
    severity: "warning",
    message,
    fields,
    details,
    fingerprint: warningFingerprint(categoryDisplaySlug, providerProductId, code, details),
  };
}

function addUniqueIssue<TIssue extends { code: string; fields: readonly string[]; fingerprint: string | null }>(
  issues: TIssue[],
  next: TIssue,
) {
  if (
    issues.some(
      (existing) =>
        existing.code === next.code &&
        existing.fields.join(" ") === next.fields.join(" ") &&
        existing.fingerprint === next.fingerprint,
    )
  ) {
    return;
  }

  issues.push(next);
}

function compareBlockers(
  left: GenericPublicationQualityBlocker,
  right: GenericPublicationQualityBlocker,
) {
  const leftOrder = BLOCKER_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = BLOCKER_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  return compareText(left.fields.join("."), right.fields.join("."));
}

function compareWarnings(
  left: GenericPublicationQualityWarning,
  right: GenericPublicationQualityWarning,
) {
  const leftOrder = WARNING_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = WARNING_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  return compareText(left.fingerprint, right.fingerprint);
}

function isWarningCode(value: string): value is GenericPublicationQualityWarningCode {
  return (GENERIC_PUBLICATION_QUALITY_WARNING_CODES as readonly string[]).includes(value);
}

function normalizeAcknowledgements(
  acknowledgements: readonly GenericPublicationQualityAcknowledgement[],
  warnings: readonly GenericPublicationQualityWarning[],
) {
  const currentByKey = new Map(
    warnings.map((item) => [`${item.code} ${item.fingerprint}`, item]),
  );
  const acknowledgedByKey = new Map<string, GenericPublicationQualityWarning>();
  const staleByKey = new Map<string, GenericPublicationQualityAcknowledgement>();

  for (const acknowledgement of acknowledgements) {
    const key = `${acknowledgement.code} ${acknowledgement.fingerprint}`;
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
    (item) => !acknowledgedKeys.has(`${item.code} ${item.fingerprint}`),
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

export function evaluateGenericPublicationQuality<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  input: EvaluateGenericPublicationQualityInput<TCategory, TSpecs>,
): GenericPublicationQualityAssessment {
  const blockers: GenericPublicationQualityBlocker[] = [];
  const warnings: GenericPublicationQualityWarning[] = [];
  const providerProductId = input.draft.providerProductId.trim();
  const category = config.category;

  // Classification conflict / unknown.
  const classification = input.classification;
  if (classification) {
    if (
      classification.confidence === "high" &&
      isBuilderComponentRouteSlug(classification.category) &&
      classification.category !== category
    ) {
      addUniqueIssue(
        blockers,
        blocker(
          "category-title-conflict",
          `La classification automatique indique ${classification.category}, pas ${config.categoryDisplayName}.`,
          ["classification.category"],
          { detectedCategory: classification.category },
        ),
      );
    } else if (
      classification.confidence === "high" &&
      classification.category === "unknown"
    ) {
      addUniqueIssue(
        warnings,
        warning(
          category,
          providerProductId,
          "classification-unknown",
          "La classification automatique reste inconnue avec une confiance élevée.",
          ["classification.category"],
          { category: "unknown", confidence: "high" },
        ),
      );
    }
  }

  // Identity placeholders.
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

  // Critical field placeholder + extraction-difference checks.
  const critical = config.criticalField;
  if (critical) {
    const criticalValue = humanValueOf(
      (input.draft.specifications as Record<string, DraftField<unknown>>)[
        critical.catalogField
      ],
    );

    if (typeof criticalValue === "string" && isPlaceholderText(criticalValue)) {
      addUniqueIssue(
        blockers,
        blocker(
          "placeholder-critical-field",
          `La valeur confirmée de ${critical.catalogField} ressemble à une valeur de test.`,
          [`specifications.${critical.catalogField}`],
          { field: critical.catalogField },
        ),
      );
    }

    if (
      input.extraction &&
      input.extraction.category === category &&
      input.extraction.extractorVersion === config.extractorVersion &&
      typeof criticalValue === "string"
    ) {
      const raw = extractionValueFor(
        input.extraction.specifications,
        critical.rawExtractionKey,
      );

      if (raw && typeof raw.value === "string") {
        const confirmedValue = normalizeComparableValue(criticalValue);
        const extractedValue = normalizeComparableValue(raw.value);

        if (confirmedValue !== extractedValue) {
          addUniqueIssue(
            warnings,
            warning(
              category,
              providerProductId,
              "confirmed-value-differs-from-extraction",
              `La valeur confirmée de ${critical.catalogField} diffère de la suggestion extraite.`,
              [`specifications.${critical.catalogField}`],
              {
                field: critical.catalogField,
                confirmedValue,
                extractedValue,
                extractionConfidence: raw.confidence,
              },
            ),
          );
        }
      }
    }
  }

  // Ready-draft validity.
  if (input.draft.readiness.status === "ready-for-publication-validation") {
    try {
      validateReadyGenericDraftSpecifications(config, input.draft);
    } catch {
      addUniqueIssue(
        blockers,
        blocker(
          "invalid-ready-draft",
          `Le brouillon ${config.categoryDisplayName} prêt ne respecte pas le schéma catalogue.`,
          ["specifications"],
        ),
      );
    }
  }

  // Title signal.
  const title = normalizeProductClassificationText(input.providerTitle ?? "");
  const hasTitleSignal =
    title !== "" &&
    config.titleSignalKeywords.some((keyword) => title.includes(keyword));

  if (!hasTitleSignal) {
    addUniqueIssue(
      warnings,
      warning(
        category,
        providerProductId,
        "missing-title-signal",
        `Le titre fournisseur ne contient pas de signal ${config.categoryDisplayName} suffisamment clair.`,
        ["providerProduct.title"],
        { titleSignal: "missing" },
      ),
    );
  }

  blockers.sort(compareBlockers);
  warnings.sort(compareWarnings);

  const { acknowledgedWarnings, unacknowledgedWarnings, staleAcknowledgements } =
    normalizeAcknowledgements(input.acknowledgedWarnings ?? [], warnings);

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
