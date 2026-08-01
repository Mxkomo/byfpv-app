import {
  BUILDER_COMPONENT_ROUTES,
} from "../../features/builder/builder-component-routes";
import {
  SUPPORTED_PRODUCT_SPEC_CATEGORIES,
} from "../../server/product-spec-extraction/product-spec-types";
import {
  getSupportedMarketLabel,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import {
  PROVIDER_PRODUCT_REVIEW_STATUSES,
  type ProviderProductReviewProduct,
  type ProviderProductReviewCategory,
  type ProviderProductReviewQueueItem,
  type ReviewStatus,
} from "../../server/provider-product-review/provider-product-review-types";
import { formatProviderProductReviewPrice } from "../../server/provider-product-review/provider-product-review-price";
import { createMotorVariantCandidateKey } from "../../server/provider-product-variants/provider-product-variant-review-resolution";

export type ProviderProductReviewStatusFilter = ReviewStatus | "all";

export type ProviderProductReviewFeedback =
  | "updated"
  | "unchanged"
  | "category-required"
  | "variant-resolved"
  | "variant-unchanged"
  | "variant-cancelled"
  | "variant-error"
  | "error";

export type ReviewSpecDisplayRow = {
  key: string;
  value: string;
  confidence: string | null;
  evidence: string | null;
};

export type ReviewActionFields = {
  providerProductId: string;
  nextStatus: ReviewStatus;
  reviewedCategory: ProviderProductReviewCategory | null;
  note: string | null;
};

export const REVIEW_QUEUE_LIMIT = 50;

const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: "En attente",
  approved: "Approuvé",
  rejected: "Rejeté",
};

const FILTER_LABELS: Record<ProviderProductReviewStatusFilter, string> = {
  all: "Tous",
  pending: "En attente",
  approved: "Approuvés",
  rejected: "Rejetés",
};

const MARKET_OFFER_AVAILABILITY_LABELS = {
  unknown: "Non déterminée",
  available: "Disponible",
  unavailable: "Indisponible",
} as const;

const CATEGORY_LABELS: Record<ProviderProductReviewCategory, string> = {
  ...Object.fromEntries(
    BUILDER_COMPONENT_ROUTES.map((route) => [route.slug, route.title]),
  ),
  "fc-esc-stack": "Stack FC + ESC",
} as Record<ProviderProductReviewCategory, string>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isReviewStatus(value: string): value is ReviewStatus {
  return PROVIDER_PRODUCT_REVIEW_STATUSES.includes(value as ReviewStatus);
}

export function parseReviewStatusFilter(
  value: string | string[] | null | undefined,
): ProviderProductReviewStatusFilter {
  const candidate = Array.isArray(value) ? value[0] : value;

  if (!candidate || candidate === "all") {
    return "all";
  }

  return isReviewStatus(candidate) ? candidate : "all";
}

export function getRepositoryReviewStatusFilter(
  filter: ProviderProductReviewStatusFilter,
) {
  return filter === "all" ? null : filter;
}

export function getReviewStatusLabel(status: ReviewStatus) {
  return REVIEW_STATUS_LABELS[status];
}

export function getReviewFilterLabel(filter: ProviderProductReviewStatusFilter) {
  return FILTER_LABELS[filter];
}

export function getReviewCategoryLabel(
  category: ProviderProductReviewCategory | string | null,
) {
  return category && SUPPORTED_PRODUCT_SPEC_CATEGORIES.includes(
    category as ProviderProductReviewCategory,
  )
    ? CATEGORY_LABELS[category as ProviderProductReviewCategory]
    : "Non définie";
}

export function getReviewCategoryOptions() {
  return SUPPORTED_PRODUCT_SPEC_CATEGORIES.map((value) => ({
    value,
    label: CATEGORY_LABELS[value],
  }));
}

export function getMarketOfferAvailabilityLabel(
  availabilityStatus: NonNullable<
    ProviderProductReviewQueueItem["marketOffer"]
  >["availabilityStatus"],
) {
  return MARKET_OFFER_AVAILABILITY_LABELS[availabilityStatus];
}

export function formatReviewMarketObservedAt(value: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

export function createReviewMarketOfferViewModel({
  marketOffer,
  activeMarket,
}: {
  marketOffer: ProviderProductReviewQueueItem["marketOffer"];
  activeMarket: MarketCountryCode;
}) {
  const marketLabel = `${getSupportedMarketLabel(activeMarket)} (${activeMarket})`;

  if (!marketOffer) {
    return {
      present: false as const,
      countryCode: activeMarket,
      marketLabel,
      absentLabel: `Aucune offre observée pour ${getSupportedMarketLabel(activeMarket)}.`,
      priceLabel: "Aucune offre observée",
      availabilityLabel: "Aucune donnée observée",
      observedAtLabel: "Non disponible",
      purchaseUrl: null,
      productUrl: null,
      affiliateUrl: null,
      scope: null,
      scopeLabel: "Non disponible",
    };
  }

  return {
    present: true as const,
    countryCode: marketOffer.countryCode,
    marketLabel: `${getSupportedMarketLabel(marketOffer.countryCode)} (${marketOffer.countryCode})`,
    absentLabel: null,
    priceLabel: formatProviderProductReviewPrice(marketOffer.price),
    availabilityLabel: getMarketOfferAvailabilityLabel(
      marketOffer.availabilityStatus,
    ),
    observedAtLabel: formatReviewMarketObservedAt(marketOffer.observedAt),
    purchaseUrl: marketOffer.affiliateUrl ?? marketOffer.productUrl,
    productUrl: marketOffer.productUrl,
    affiliateUrl: marketOffer.affiliateUrl,
    scope: marketOffer.scope,
    scopeLabel:
      marketOffer.scope === "listing"
        ? "Annonce fournisseur"
        : "Variante fournisseur",
  };
}

export function getReviewFeedbackMessage(
  feedback: string | string[] | null | undefined,
) {
  const value = Array.isArray(feedback) ? feedback[0] : feedback;

  switch (value) {
    case "updated":
      return "Statut de revue mis à jour.";
    case "unchanged":
      return "Aucun changement nécessaire.";
    case "category-required":
      return "Sélectionnez une catégorie avant d'approuver le produit.";
    case "variant-resolved":
      return "Variante technique résolue et nouvelle source structurée enregistrée.";
    case "variant-unchanged":
      return "Cette variante technique est déjà sélectionnée.";
    case "variant-cancelled":
      return "Résolution annulée. Le produit est de nouveau ambigu.";
    case "variant-error":
      return "La résolution de la variante technique a échoué.";
    case "frame-source-stale":
      return "La source structurée Frame ne correspond plus aux données fournisseur courantes. Rechargez et reconfirmez les spécifications.";
    case "error":
      return "La mise à jour du statut a échoué.";
    default:
      return null;
  }
}

function formatPrimitive(value: unknown): string | null {
  switch (typeof value) {
    case "string":
      return value.trim() || null;
    case "number":
      return Number.isFinite(value) ? String(value) : null;
    case "boolean":
      return value ? "Oui" : "Non";
    default:
      return value === null ? "Non disponible" : null;
  }
}

function formatDisplayValue(value: unknown): string {
  const primitive = formatPrimitive(value);

  if (primitive) {
    return primitive;
  }

  if (Array.isArray(value)) {
    const values = value
      .map(formatPrimitive)
      .filter((item): item is string => Boolean(item));

    return values.length > 0 ? values.join(", ") : "Non disponible";
  }

  if (isRecord(value)) {
    const values = Object.entries(value)
      .filter(([, entryValue]) => formatPrimitive(entryValue) !== null)
      .map(([entryKey, entryValue]) => `${entryKey}: ${formatPrimitive(entryValue)}`);

    return values.length > 0 ? values.join(", ") : "Non disponible";
  }

  return "Non disponible";
}

function formatSpecRow(key: string, value: unknown): ReviewSpecDisplayRow {
  if (isRecord(value) && "value" in value) {
    return {
      key,
      value: formatDisplayValue(value.value),
      confidence: typeof value.confidence === "string" ? value.confidence : null,
      evidence: typeof value.evidence === "string" ? value.evidence : null,
    };
  }

  return {
    key,
    value: formatDisplayValue(value),
    confidence: null,
    evidence: null,
  };
}

export function createReviewSpecDisplayRows(
  specs: unknown,
): ReviewSpecDisplayRow[] {
  if (!isRecord(specs)) {
    return [];
  }

  return Object.entries(specs).map(([key, value]) => formatSpecRow(key, value));
}

export function createReviewQueueItemViewModel(
  item: ProviderProductReviewQueueItem,
  activeMarket: MarketCountryCode = "FR",
) {
  const marketOffer = createReviewMarketOfferViewModel({
    marketOffer: item.marketOffer,
    activeMarket,
  });
  const variantResolutionLabel = item.variantResolution
    ? {
        "not-required": "Unique",
        resolved: "Résolue",
        ambiguous: "Ambiguë",
        unavailable: "Non disponible",
      }[item.variantResolution.status]
    : "Non disponible";
  const formatVariantCandidate = (candidate: {
    kv: number | null;
    batteryCells: number | null;
    motorSize: string | null;
  }) => {
      const kv = candidate.kv === null ? "KV non renseigné" : `${candidate.kv}KV`;
      const cells =
        candidate.batteryCells === null ? null : `${candidate.batteryCells}S`;
      const size = candidate.motorSize;
      return [kv, cells, size].filter(Boolean).join(" — ");
    };
  const variantCandidates =
    item.variantResolution?.candidates.map((candidate) => ({
      key: createMotorVariantCandidateKey(candidate),
      label: formatVariantCandidate(candidate),
      kvLabel: candidate.kv === null ? "KV non renseigné" : `${candidate.kv}KV`,
      detailLabel: [
        candidate.batteryCells === null ? null : `${candidate.batteryCells}S`,
        candidate.motorSize,
      ]
        .filter(Boolean)
        .join(" · "),
      isSelected:
        item.variantResolution?.resolvedCandidate?.kv === candidate.kv &&
        item.variantResolution.resolvedCandidate.batteryCells ===
          candidate.batteryCells &&
        item.variantResolution.resolvedCandidate.motorSize ===
          candidate.motorSize,
    })) ?? [];
  const variantCandidateLabels = variantCandidates.map(
    (candidate) => candidate.label,
  );

  return {
    id: item.id,
    provider: item.provider,
    externalProductId: item.externalProductId,
    title: item.title ?? "Titre non disponible",
    reviewStatus: item.reviewStatus,
    reviewStatusLabel: getReviewStatusLabel(item.reviewStatus),
    reviewedCategory: item.reviewedCategory,
    reviewedCategoryLabel: getReviewCategoryLabel(item.reviewedCategory),
    price: item.price,
    priceLabel: formatProviderProductReviewPrice(item.price),
    historicalPriceLabel: formatProviderProductReviewPrice(item.price),
    marketOffer,
    supplierUrl: item.supplierUrl,
    imageUrls: item.imageUrls,
    primaryImageUrl: item.imageUrls[0] ?? null,
    classificationCategory: item.classification.category ?? "Non classifié",
    classificationCategoryValue: item.classification.category,
    hasMotorVariantResolution: item.classification.category === "motor",
    classificationConfidence: item.classification.confidence ?? "Non disponible",
    classificationScore:
      item.classification.score === null
        ? "Non disponible"
        : String(item.classification.score),
    variantResolutionLabel,
    variantCandidateLabels,
    variantCandidates,
    variantCandidateSelectionEnabled:
      item.variantResolution?.status === "ambiguous" ||
      (item.variantResolution?.status === "resolved" &&
        item.variantResolution.resolvedCandidate !== null),
    resolvedVariantCandidateLabel: item.variantResolution?.resolvedCandidate
      ? formatVariantCandidate(item.variantResolution.resolvedCandidate)
      : null,
    isMotorExtractionHistoricalOnly:
      item.specExtraction !== null &&
      (item.variantResolution?.status === "ambiguous" ||
        item.variantResolution?.status === "unavailable"),
    hasSpecExtraction: item.specExtraction !== null,
    specExtractorVersion: item.specExtraction?.extractorVersion ?? null,
    structuredSourceLabel: item.structuredSpecSource
      ? `${getReviewCategoryLabel(item.structuredSpecSource.category)} · révision ${item.structuredSpecSource.revision}`
      : "Aucune source structurée",
    publicationLabel: item.publication
      ? item.publication.status === "published"
        ? "Publié"
        : item.publication.status === "withdrawn"
          ? "Retiré"
          : "Non publié"
      : "Non publié",
    updatedAtLabel: formatReviewMarketObservedAt(item.updatedAt),
  };
}

export function createReviewProductViewModel(
  product: ProviderProductReviewProduct,
  activeMarket: MarketCountryCode = "FR",
) {
  return {
    ...createReviewQueueItemViewModel(product, activeMarket),
    categorySelectValue:
      product.reviewedCategory ??
      (product.classification.category &&
      SUPPORTED_PRODUCT_SPEC_CATEGORIES.includes(
        product.classification.category as ProviderProductReviewCategory,
      )
        ? product.classification.category
        : ""),
    classificationVersion: product.classification.version ?? "Non disponible",
    specExtraction: product.specExtraction
      ? {
          id: product.specExtraction.id,
          category: product.specExtraction.category,
          extractorVersion: product.specExtraction.extractorVersion,
          extractedAt: product.specExtraction.extractedAt,
          rows: createReviewSpecDisplayRows(product.specExtraction.specs),
        }
      : null,
    history: product.history.map((event) => ({
      id: event.id,
      transition: `${getReviewStatusLabel(event.previousStatus)} → ${getReviewStatusLabel(event.nextStatus)}`,
      note: event.note,
      previousReviewedCategory: getReviewCategoryLabel(
        event.previousReviewedCategory,
      ),
      nextReviewedCategory: getReviewCategoryLabel(event.nextReviewedCategory),
      classificationCategory: event.classificationCategory ?? "Non disponible",
      classificationVersion: event.classificationVersion ?? "Non disponible",
      specExtractorVersion: event.specExtractorVersion ?? "Non disponible",
      createdAt: event.createdAt,
    })),
  };
}

export function parseReviewActionFields(input: {
  providerProductId: unknown;
  nextStatus: unknown;
  reviewedCategory: unknown;
  note: unknown;
}): ReviewActionFields | null {
  if (
    typeof input.providerProductId !== "string" ||
    input.providerProductId.trim() === "" ||
    typeof input.nextStatus !== "string" ||
    !isReviewStatus(input.nextStatus)
  ) {
    return null;
  }

  const reviewedCategoryValue =
    typeof input.reviewedCategory === "string"
      ? input.reviewedCategory.trim()
      : "";

  let reviewedCategory: ProviderProductReviewCategory | null = null;

  if (reviewedCategoryValue.length > 0) {
    if (
      !SUPPORTED_PRODUCT_SPEC_CATEGORIES.includes(
        reviewedCategoryValue as ProviderProductReviewCategory,
      )
    ) {
      return null;
    }

    reviewedCategory = reviewedCategoryValue as ProviderProductReviewCategory;
  }

  const note = typeof input.note === "string" ? input.note.trim() : "";

  return {
    providerProductId: input.providerProductId.trim(),
    nextStatus: input.nextStatus,
    reviewedCategory,
    note: note.length > 0 ? note : null,
  };
}
