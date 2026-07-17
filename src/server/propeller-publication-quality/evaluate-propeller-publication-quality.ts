import { isBuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { classifyFpvProduct } from "../product-classification/fpv-product-classifier";
import type { DraftField } from "../provider-publication-readiness";
import { PropellerPublicationQualityError } from "./propeller-publication-quality-errors";
import {
  PROPELLER_PUBLICATION_QUALITY_ISSUE_CODES,
  type EvaluatePropellerPublicationQualityInput,
  type PropellerPublicationQualityAssessment,
  type PropellerPublicationQualityIssue,
  type PropellerPublicationQualityIssueCode,
} from "./propeller-publication-quality-types";

const PLACEHOLDER_TOKENS = new Set([
  "test",
  "demo",
  "sample",
  "placeholder",
  "unknown",
  "inconnu",
  "todo",
  "tbd",
  "n/a",
  "na",
  "none",
  "null",
  "-",
]);

const ISSUE_ORDER = new Map(
  PROPELLER_PUBLICATION_QUALITY_ISSUE_CODES.map((code, index) => [code, index]),
);

function isQualityIssueCode(
  value: string,
): value is PropellerPublicationQualityIssueCode {
  return PROPELLER_PUBLICATION_QUALITY_ISSUE_CODES.includes(
    value as PropellerPublicationQualityIssueCode,
  );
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

function isPlaceholderText(value: string) {
  const normalized = normalizeText(value);

  return (
    PLACEHOLDER_TOKENS.has(normalized) ||
    /^[0-9]+(?:[.,][0-9]+)?$/.test(normalized)
  );
}

function valueOf<T>(field: DraftField<T>) {
  return field.status === "missing" ? null : field.value;
}

function humanValueOf<T>(field: DraftField<T>) {
  return field.status === "confirmed" && field.source === "human"
    ? field.value
    : null;
}

function issue(
  code: PropellerPublicationQualityIssueCode,
  severity: PropellerPublicationQualityIssue["severity"],
  field: string | null,
  message: string,
  evidence: readonly string[],
): PropellerPublicationQualityIssue {
  return { code, severity, field, message, evidence };
}

function compareIssues(
  left: PropellerPublicationQualityIssue,
  right: PropellerPublicationQualityIssue,
) {
  const leftOrder = ISSUE_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = ISSUE_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) return leftOrder - rightOrder;
  if ((left.field ?? "") < (right.field ?? "")) return -1;
  if ((left.field ?? "") > (right.field ?? "")) return 1;
  return 0;
}

function addUniqueIssue(
  issues: PropellerPublicationQualityIssue[],
  next: PropellerPublicationQualityIssue,
) {
  if (issues.some((existing) => existing.code === next.code && existing.field === next.field)) {
    return;
  }

  issues.push(next);
}

function evaluateTitle(
  input: EvaluatePropellerPublicationQualityInput,
  issues: PropellerPublicationQualityIssue[],
) {
  const classification = classifyFpvProduct({ title: input.providerTitle });

  if (
    input.reviewedCategory === "propeller" &&
    classification.confidence === "high" &&
    isBuilderComponentRouteSlug(classification.category) &&
    classification.category !== "propeller"
  ) {
    addUniqueIssue(
      issues,
      issue(
        "category-title-conflict",
        "blocking",
        "providerProduct.title",
        `Le titre fournisseur est fortement classifié comme ${classification.category}, pas comme hélice.`,
        classification.reasons.slice(0, 3).map((reason) => reason.evidence),
      ),
    );
    return;
  }

  if (classification.category !== "propeller") {
    addUniqueIssue(
      issues,
      issue(
        "missing-propeller-title-signal",
        "warning",
        "providerProduct.title",
        "Le titre fournisseur ne contient pas de signal hélice suffisamment clair.",
        classification.reasons.slice(0, 3).map((reason) => reason.evidence),
      ),
    );
  }
}

function evaluatePlaceholders(
  input: EvaluatePropellerPublicationQualityInput,
  issues: PropellerPublicationQualityIssue[],
) {
  const brand = humanValueOf(input.draft.identity.brand);
  const slug = humanValueOf(input.draft.identity.slug);
  const material = humanValueOf(input.draft.specifications.material);
  const mountType = humanValueOf(input.draft.specifications.mount_type);

  if (typeof brand === "string" && isPlaceholderText(brand)) {
    addUniqueIssue(
      issues,
      issue(
        "placeholder-brand",
        "blocking",
        "brand",
        "La marque confirmée ressemble à une valeur de test ou de remplacement.",
        ["brand"],
      ),
    );
  }

  if (typeof brand === "string" && typeof slug === "string") {
    const normalizedBrand = normalizeSlugLike(brand);
    const normalizedSlug = normalizeSlugLike(slug);
    const exactlyCopiesSlug =
      normalizedBrand !== "" && normalizedBrand === normalizedSlug;
    const containsFullTechnicalSlug =
      normalizedSlug.length >= 8 && normalizedBrand.includes(normalizedSlug);

    if (exactlyCopiesSlug || containsFullTechnicalSlug) {
      addUniqueIssue(
        issues,
        issue(
          "brand-copies-slug",
          "blocking",
          "brand",
          "La marque confirmée copie le slug technique de publication.",
          ["brand", "slug"],
        ),
      );
    }
  }

  if (typeof material === "string" && isPlaceholderText(material)) {
    addUniqueIssue(
      issues,
      issue(
        "placeholder-material",
        "blocking",
        "material",
        "Le matériau confirmé ressemble à une valeur de test ou de remplacement.",
        ["material"],
      ),
    );
  }

  if (typeof mountType === "string" && isPlaceholderText(mountType)) {
    addUniqueIssue(
      issues,
      issue(
        "placeholder-mount-type",
        "blocking",
        "mount_type",
        "Le type de montage confirmé ressemble à une valeur de test ou de remplacement.",
        ["mount_type"],
      ),
    );
  }
}

function normalizeNumber(value: number) {
  return Number.isInteger(value) ? String(value) : String(value).replace(/0+$/g, "").replace(/\.$/, "");
}

function evaluateUniformNumbers(
  input: EvaluatePropellerPublicationQualityInput,
  issues: PropellerPublicationQualityIssue[],
) {
  const values = [
    valueOf(input.draft.specifications.diameter_inches),
    valueOf(input.draft.specifications.pitch_inches),
    valueOf(input.draft.specifications.blade_count),
    valueOf(input.draft.specifications.shaft_hole_mm),
    valueOf(input.draft.specifications.hub_thickness_mm),
    valueOf(input.draft.specifications.propeller_weight_grams),
  ].filter((value): value is number => typeof value === "number");
  const counts = new Map<string, number>();

  for (const value of values) {
    const normalized = normalizeNumber(value);
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }

  const repeated = [...counts.entries()].find(([, count]) => count >= 5);

  if (repeated) {
    addUniqueIssue(
      issues,
      issue(
        "suspicious-uniform-numeric-values",
        "warning",
        "specifications",
        "Plusieurs champs numériques indépendants ont exactement la même valeur.",
        [`${repeated[1]} champs valent ${repeated[0]}`],
      ),
    );
  }
}

function evaluateExtractionDifferences(
  input: EvaluatePropellerPublicationQualityInput,
  issues: PropellerPublicationQualityIssue[],
) {
  const extraction = input.extraction?.specifications;

  if (!extraction) {
    return;
  }

  const comparisons = [
    {
      field: "diameter_inches",
      human: humanValueOf(input.draft.specifications.diameter_inches),
      extracted: extraction.diameterIn,
    },
    {
      field: "pitch_inches",
      human: humanValueOf(input.draft.specifications.pitch_inches),
      extracted: extraction.pitchIn,
    },
    {
      field: "blade_count",
      human: humanValueOf(input.draft.specifications.blade_count),
      extracted: extraction.bladeCount,
    },
  ];
  const evidence: string[] = [];

  for (const comparison of comparisons) {
    if (
      typeof comparison.human !== "number" ||
      !comparison.extracted ||
      comparison.extracted.confidence === "low"
    ) {
      continue;
    }

    if (normalizeNumber(comparison.human) !== normalizeNumber(comparison.extracted.value)) {
      evidence.push(
        `${comparison.field}: confirmé ${comparison.human}, extrait ${comparison.extracted.value}`,
      );
    }
  }

  if (evidence.length > 0) {
    addUniqueIssue(
      issues,
      issue(
        "confirmed-value-differs-from-extraction",
        "warning",
        "specifications",
        "Des valeurs confirmées diffèrent des suggestions extraites.",
        evidence,
      ),
    );
  }
}

function normalizeAcknowledgements({
  acknowledgedWarningCodes,
  issues,
}: {
  acknowledgedWarningCodes: readonly string[];
  issues: readonly PropellerPublicationQualityIssue[];
}) {
  const warningCodes = new Set(
    issues
      .filter((item) => item.severity === "warning")
      .map((item) => item.code),
  );
  const blockerCodes = new Set(
    issues
      .filter((item) => item.severity === "blocking")
      .map((item) => item.code),
  );
  const normalized = new Set<PropellerPublicationQualityIssueCode>();

  for (const code of acknowledgedWarningCodes) {
    if (!isQualityIssueCode(code) || blockerCodes.has(code) || !warningCodes.has(code)) {
      throw new PropellerPublicationQualityError(
        "invalid-quality-acknowledgement",
        "Acquittement qualité invalide.",
      );
    }

    normalized.add(code);
  }

  return [...normalized].sort(
    (left, right) => (ISSUE_ORDER.get(left) ?? 0) - (ISSUE_ORDER.get(right) ?? 0),
  );
}

export function evaluatePropellerPublicationQuality(
  input: EvaluatePropellerPublicationQualityInput,
): PropellerPublicationQualityAssessment {
  const issues: PropellerPublicationQualityIssue[] = [];

  evaluateTitle(input, issues);
  evaluatePlaceholders(input, issues);
  evaluateUniformNumbers(input, issues);
  evaluateExtractionDifferences(input, issues);

  issues.sort(compareIssues);

  const blockers = issues.filter((item) => item.severity === "blocking");
  const warnings = issues.filter((item) => item.severity === "warning");
  const acknowledgedWarningCodes = normalizeAcknowledgements({
    acknowledgedWarningCodes: input.acknowledgedWarningCodes ?? [],
    issues,
  });
  const acknowledgedSet = new Set(acknowledgedWarningCodes);
  const missingAcknowledgementCodes = warnings
    .map((warning) => warning.code)
    .filter((code) => !acknowledgedSet.has(code));

  return {
    blockers,
    warnings,
    acknowledgedWarningCodes,
    missingAcknowledgementCodes,
    canPublish: blockers.length === 0 && missingAcknowledgementCodes.length === 0,
  };
}
