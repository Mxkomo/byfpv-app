import { createHash } from "node:crypto";
import { isBuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import { normalizeProductClassificationText } from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecValue,
  MountingPatternMm,
} from "../product-spec-extraction/product-spec-types";
import type { DraftField } from "../provider-publication-readiness";
import {
  FLIGHT_CONTROLLER_SPECIFICATION_FIELDS,
  validateReadyFlightControllerDraftSpecifications,
} from "../provider-publication-readiness/flight-controller-publication-draft";
import {
  FLIGHT_CONTROLLER_PUBLICATION_QUALITY_BLOCKER_CODES,
  FLIGHT_CONTROLLER_PUBLICATION_QUALITY_WARNING_CODES,
  type EvaluateFlightControllerPublicationQualityInput,
  type FlightControllerPublicationQualityAcknowledgement,
  type FlightControllerPublicationQualityAssessment,
  type FlightControllerPublicationQualityBlocker,
  type FlightControllerPublicationQualityBlockerCode,
  type FlightControllerPublicationQualityIssue,
  type FlightControllerPublicationQualityIssueDetail,
  type FlightControllerPublicationQualityWarning,
  type FlightControllerPublicationQualityWarningCode,
} from "./flight-controller-publication-quality-types";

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
const MODEL_PLACEHOLDER_TOKENS = new Set([
  ...PLACEHOLDER_TOKENS,
  "flight controller",
  "fc",
]);
const SPECIFICATION_PLACEHOLDERS = {
  controller_type: new Set([...PLACEHOLDER_TOKENS, "controller", "type"]),
  mcu: new Set([...PLACEHOLDER_TOKENS, "mcu", "processor"]),
  gyro: new Set([...PLACEHOLDER_TOKENS, "gyro"]),
  firmware: new Set([...PLACEHOLDER_TOKENS, "firmware"]),
  mount_pattern_mm: new Set([
    ...PLACEHOLDER_TOKENS,
    "mount",
    "mounting",
  ]),
} as const;
const NUMERIC_FIELDS = [
  "uart_count",
  "motor_output_count",
  "min_battery_cells",
  "max_battery_cells",
  "blackbox_storage_mb",
  "fc_weight_grams",
] as const;
const BLOCKER_ORDER = new Map(
  FLIGHT_CONTROLLER_PUBLICATION_QUALITY_BLOCKER_CODES.map((code, index) => [
    code,
    index,
  ]),
);
const WARNING_ORDER = new Map(
  FLIGHT_CONTROLLER_PUBLICATION_QUALITY_WARNING_CODES.map((code, index) => [
    code,
    index,
  ]),
);
const DIFFERENCE_FIELD_ORDER = [
  "mcu",
  "gyro",
  "mount_pattern_mm",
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

function isPlaceholderText(value: string, tokens = PLACEHOLDER_TOKENS) {
  const normalized = normalizeText(value);
  return normalized === "" || tokens.has(normalized) || /^\d+(?:[.,]\d+)?$/.test(normalized);
}

function valueOf<T>(field: DraftField<T>) {
  return field.status === "missing" ? null : field.value;
}

function humanValueOf<T>(field: DraftField<T>) {
  return field.status === "confirmed" && field.source === "human"
    ? field.value
    : null;
}

function canonicalizeDetails(
  details: Readonly<
    Record<string, FlightControllerPublicationQualityIssueDetail>
  >,
) {
  return Object.fromEntries(
    Object.entries(details).sort(([left], [right]) => compareText(left, right)),
  );
}

function warningFingerprint(
  providerProductId: string,
  code: FlightControllerPublicationQualityWarningCode,
  details: Readonly<
    Record<string, FlightControllerPublicationQualityIssueDetail>
  >,
) {
  const version = "flight-controller-quality-v1";
  const canonical = JSON.stringify({
    version,
    scope: { providerProductId, category: "flight-controller" },
    code,
    details: canonicalizeDetails(details),
  });
  return `${version}:${createHash("sha256").update(canonical).digest("hex")}`;
}

function blocker(
  code: FlightControllerPublicationQualityBlockerCode,
  message: string,
  fields: readonly string[],
  details: Readonly<
    Record<string, FlightControllerPublicationQualityIssueDetail>
  > = {},
): FlightControllerPublicationQualityBlocker {
  return { code, severity: "blocking", message, fields, details, fingerprint: null };
}

function warning(
  providerProductId: string,
  code: FlightControllerPublicationQualityWarningCode,
  message: string,
  fields: readonly string[],
  details: Readonly<
    Record<string, FlightControllerPublicationQualityIssueDetail>
  > = {},
): FlightControllerPublicationQualityWarning {
  return {
    code,
    severity: "warning",
    message,
    fields,
    details,
    fingerprint: warningFingerprint(providerProductId, code, details),
  };
}

function addUniqueIssue<TIssue extends FlightControllerPublicationQualityIssue>(
  issues: TIssue[],
  next: TIssue,
) {
  if (
    issues.some(
      (current) =>
        current.code === next.code &&
        current.fields.join("\u0000") === next.fields.join("\u0000") &&
        current.fingerprint === next.fingerprint,
    )
  ) {
    return;
  }
  issues.push(next);
}

function compareBlockers(
  left: FlightControllerPublicationQualityBlocker,
  right: FlightControllerPublicationQualityBlocker,
) {
  const order =
    (BLOCKER_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER) -
    (BLOCKER_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER);
  return order || compareText(left.fields.join("."), right.fields.join("."));
}

function compareWarnings(
  left: FlightControllerPublicationQualityWarning,
  right: FlightControllerPublicationQualityWarning,
) {
  const order =
    (WARNING_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER) -
    (WARNING_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER);
  if (order) return order;
  if (left.code === "confirmed-value-differs-from-extraction") {
    const leftIndex = DIFFERENCE_FIELD_ORDER.indexOf(
      String(left.details.field) as (typeof DIFFERENCE_FIELD_ORDER)[number],
    );
    const rightIndex = DIFFERENCE_FIELD_ORDER.indexOf(
      String(right.details.field) as (typeof DIFFERENCE_FIELD_ORDER)[number],
    );
    if (leftIndex !== rightIndex) return leftIndex - rightIndex;
  }
  return compareText(left.fingerprint, right.fingerprint);
}

function evaluateClassification(
  input: EvaluateFlightControllerPublicationQualityInput,
  providerProductId: string,
  blockers: FlightControllerPublicationQualityBlocker[],
  warnings: FlightControllerPublicationQualityWarning[],
) {
  const classification = input.classification;
  if (!classification) return;
  if (
    classification.confidence === "high" &&
    isBuilderComponentRouteSlug(classification.category) &&
    classification.category !== "flight-controller"
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "category-title-conflict",
        `La classification automatique indique ${classification.category}, pas contrôleur de vol.`,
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
        providerProductId,
        "classification-unknown",
        "La classification automatique reste inconnue avec une confiance élevée.",
        ["classification.category"],
        { category: "unknown", confidence: "high" },
      ),
    );
  }
}

function evaluateIdentity(
  input: EvaluateFlightControllerPublicationQualityInput,
  blockers: FlightControllerPublicationQualityBlocker[],
) {
  const brand = humanValueOf(input.draft.identity.brand);
  const model = humanValueOf(input.draft.identity.model);
  const slug = humanValueOf(input.draft.identity.slug);
  if (typeof brand === "string" && isPlaceholderText(brand)) {
    addUniqueIssue(
      blockers,
      blocker("placeholder-brand", "La marque confirmée est invalide.", [
        "identity.brand",
      ]),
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
      ),
    );
  }
  if (
    typeof model === "string" &&
    isPlaceholderText(model, MODEL_PLACEHOLDER_TOKENS)
  ) {
    addUniqueIssue(
      blockers,
      blocker("placeholder-model", "Le modèle confirmé est invalide.", [
        "identity.model",
      ]),
    );
  }
}

function evaluateSpecifications(
  input: EvaluateFlightControllerPublicationQualityInput,
  blockers: FlightControllerPublicationQualityBlocker[],
) {
  for (const fieldName of FLIGHT_CONTROLLER_SPECIFICATION_FIELDS) {
    const field = input.draft.specifications[fieldName];
    if (field.status === "missing") {
      addUniqueIssue(
        blockers,
        blocker(
          "missing-required-specification",
          `La spécification ${fieldName} est obligatoire.`,
          [`specifications.${fieldName}`],
          { field: fieldName },
        ),
      );
    }
  }

  for (const fieldName of NUMERIC_FIELDS) {
    const field = input.draft.specifications[fieldName];
    if (
      field.status !== "missing" &&
      !FlightControllerSpecificationsSchema.shape[fieldName].safeParse(
        field.value,
      ).success
    ) {
      addUniqueIssue(
        blockers,
        blocker(
          "invalid-numeric-specification",
          `La spécification numérique ${fieldName} est invalide.`,
          [`specifications.${fieldName}`],
          { field: fieldName },
        ),
      );
    }
  }

  const minimum = valueOf(input.draft.specifications.min_battery_cells);
  const maximum = valueOf(input.draft.specifications.max_battery_cells);
  if (
    typeof minimum === "number" &&
    typeof maximum === "number" &&
    maximum < minimum
  ) {
    addUniqueIssue(
      blockers,
      blocker(
        "invalid-battery-cell-range",
        "Le maximum de cellules est inférieur au minimum.",
        [
          "specifications.min_battery_cells",
          "specifications.max_battery_cells",
        ],
        { minimum, maximum },
      ),
    );
  }

  for (const [fieldName, tokens, code] of [
    ["controller_type", SPECIFICATION_PLACEHOLDERS.controller_type, "placeholder-controller-type"],
    ["mcu", SPECIFICATION_PLACEHOLDERS.mcu, "placeholder-mcu"],
    ["gyro", SPECIFICATION_PLACEHOLDERS.gyro, "placeholder-gyro"],
    ["firmware", SPECIFICATION_PLACEHOLDERS.firmware, "placeholder-firmware"],
    ["mount_pattern_mm", SPECIFICATION_PLACEHOLDERS.mount_pattern_mm, "placeholder-mount-pattern"],
  ] as const) {
    const value = humanValueOf(input.draft.specifications[fieldName]);
    if (typeof value === "string" && isPlaceholderText(value, tokens)) {
      addUniqueIssue(
        blockers,
        blocker(code, `La spécification ${fieldName} est invalide.`, [
          `specifications.${fieldName}`,
        ]),
      );
    }
  }

  if (input.draft.readiness.status !== "ready-for-publication-validation") {
    addUniqueIssue(
      blockers,
      blocker(
        "draft-not-ready",
        "Le brouillon du contrôleur de vol n'est pas prêt.",
        ["readiness.status"],
      ),
    );
  } else {
    try {
      validateReadyFlightControllerDraftSpecifications(input.draft);
    } catch {
      addUniqueIssue(
        blockers,
        blocker(
          "invalid-ready-draft",
          "Le brouillon prêt ne respecte pas le schéma catalogue.",
          ["specifications"],
        ),
      );
    }
  }
}

function hasTitleSignal(providerTitle: string | null) {
  const title = normalizeProductClassificationText(providerTitle ?? "");
  return (
    /\bflight\s*controller\b/.test(title) ||
    /\bfc\b/.test(title) ||
    /\b(?:f405|f411|f722|h743)\b/.test(title)
  );
}

function evaluateWarnings(
  input: EvaluateFlightControllerPublicationQualityInput,
  providerProductId: string,
  warnings: FlightControllerPublicationQualityWarning[],
) {
  if (!hasTitleSignal(input.providerTitle)) {
    addUniqueIssue(
      warnings,
      warning(
        providerProductId,
        "missing-flight-controller-title-signal",
        "Le titre fournisseur ne contient pas de signal contrôleur de vol clair.",
        ["providerProduct.title"],
        { titleSignal: "missing" },
      ),
    );
  }

  for (const [fieldName, code] of [
    ["mcu", "unconfirmed-mcu"],
    ["gyro", "unconfirmed-gyro"],
    ["mount_pattern_mm", "unconfirmed-mount-pattern"],
  ] as const) {
    if (input.draft.specifications[fieldName].status === "suggested") {
      addUniqueIssue(
        warnings,
        warning(
          providerProductId,
          code,
          `La suggestion ${fieldName} doit être confirmée.`,
          [`specifications.${fieldName}`],
          { field: fieldName },
        ),
      );
    }
  }
}

function mountingPattern(value: MountingPatternMm) {
  return `${value.widthMm}x${value.heightMm}`;
}

function currentExtraction(input: EvaluateFlightControllerPublicationQualityInput) {
  return input.extraction?.category === "flight-controller" &&
    input.extraction.extractorVersion === FPV_PRODUCT_SPEC_EXTRACTOR_VERSION
    ? input.extraction.specifications
    : null;
}

function addDifferenceWarning(
  warnings: FlightControllerPublicationQualityWarning[],
  providerProductId: string,
  field: (typeof DIFFERENCE_FIELD_ORDER)[number],
  confirmedValue: string | number | null,
  extracted: ExtractedSpecValue<string | number> | undefined,
) {
  if (confirmedValue === null || !extracted) return;
  const confirmed = normalizeText(String(confirmedValue));
  const suggested = normalizeText(String(extracted.value));
  if (confirmed === suggested) return;
  addUniqueIssue(
    warnings,
    warning(
      providerProductId,
      "confirmed-value-differs-from-extraction",
      `La valeur confirmée de ${field} diffère de l'extraction.`,
      [`specifications.${field}`],
      { field, confirmedValue: confirmed, extractedValue: suggested },
    ),
  );
}

function evaluateExtractionDifferences(
  input: EvaluateFlightControllerPublicationQualityInput,
  providerProductId: string,
  warnings: FlightControllerPublicationQualityWarning[],
) {
  const extraction = currentExtraction(input);
  if (!extraction) return;
  addDifferenceWarning(
    warnings,
    providerProductId,
    "mcu",
    humanValueOf(input.draft.specifications.mcu),
    extraction.mcu,
  );
  addDifferenceWarning(
    warnings,
    providerProductId,
    "gyro",
    humanValueOf(input.draft.specifications.gyro),
    extraction.gyro,
  );
  const mount = extraction.mountingPatternMm;
  addDifferenceWarning(
    warnings,
    providerProductId,
    "mount_pattern_mm",
    humanValueOf(input.draft.specifications.mount_pattern_mm),
    mount ? { ...mount, value: mountingPattern(mount.value) } : undefined,
  );
  addDifferenceWarning(
    warnings,
    providerProductId,
    "min_battery_cells",
    humanValueOf(input.draft.specifications.min_battery_cells),
    extraction.inputCellMin,
  );
  addDifferenceWarning(
    warnings,
    providerProductId,
    "max_battery_cells",
    humanValueOf(input.draft.specifications.max_battery_cells),
    extraction.inputCellMax,
  );
}

function normalizeAcknowledgements(
  acknowledgements: readonly FlightControllerPublicationQualityAcknowledgement[],
  warnings: readonly FlightControllerPublicationQualityWarning[],
) {
  const currentByKey = new Map(
    warnings.map((item) => [`${item.code}\u0000${item.fingerprint}`, item]),
  );
  const acknowledgedByKey = new Map<
    string,
    FlightControllerPublicationQualityWarning
  >();
  const staleByKey = new Map<
    string,
    FlightControllerPublicationQualityAcknowledgement
  >();

  for (const acknowledgement of acknowledgements) {
    const key = `${acknowledgement.code}\u0000${acknowledgement.fingerprint}`;
    const current = currentByKey.get(key);
    if (current) acknowledgedByKey.set(key, current);
    else staleByKey.set(key, acknowledgement);
  }

  const acknowledgedWarnings = [...acknowledgedByKey.values()].sort(
    compareWarnings,
  );
  const acknowledgedKeys = new Set(acknowledgedByKey.keys());
  return {
    acknowledgedWarnings,
    unacknowledgedWarnings: warnings.filter(
      (item) =>
        !acknowledgedKeys.has(`${item.code}\u0000${item.fingerprint}`),
    ),
    staleAcknowledgements: [...staleByKey.values()].sort((left, right) => {
      const order =
        (WARNING_ORDER.get(left.code) ?? Number.MAX_SAFE_INTEGER) -
        (WARNING_ORDER.get(right.code) ?? Number.MAX_SAFE_INTEGER);
      return order || compareText(left.fingerprint, right.fingerprint);
    }),
  };
}

export function evaluateFlightControllerPublicationQuality(
  input: EvaluateFlightControllerPublicationQualityInput,
): FlightControllerPublicationQualityAssessment {
  const blockers: FlightControllerPublicationQualityBlocker[] = [];
  const warnings: FlightControllerPublicationQualityWarning[] = [];
  const providerProductId = input.draft.providerProductId.trim();

  evaluateClassification(input, providerProductId, blockers, warnings);
  evaluateIdentity(input, blockers);
  evaluateSpecifications(input, blockers);
  evaluateWarnings(input, providerProductId, warnings);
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
