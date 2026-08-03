import { z } from "zod";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import {
  PROVIDER_PRODUCT_REVIEW_STATUSES,
} from "../provider-product-review/provider-product-review-types";
import type {
  ComponentPublicationPublicCategory,
  ComponentPublicationPublicComponent,
  ComponentPublicationSlugConflict,
} from "./component-publication-types";
import type {
  ComponentPublicationCategoryRow,
  ComponentPublicationComponentRow,
  ComponentPublicationProviderSource,
  ComponentPublicationProviderSourceRow,
  ComponentPublicationSlugConflictRow,
  PostgresComponentPublicationErrorAdapter,
  PostgresComponentPublicationMessages,
} from "./postgres-component-publication-types";
import {
  isMotorVariantCandidate,
  PROVIDER_PRODUCT_VARIANT_RESOLUTION_STATUSES,
} from "../provider-product-variants/provider-product-variant-types";

const COMPONENTS_SLUG_UNIQUE_CONSTRAINT = "components_slug_key";

const BuilderCategorySchema = z.enum(BUILDER_COMPONENT_ROUTE_SLUGS);
const FpvProductCategorySchema = z.enum([
  ...BUILDER_COMPONENT_ROUTE_SLUGS,
  "unknown",
] as const);
const ConfidenceSchema = z.enum(["high", "medium", "low"]);
const ProviderSourceRowSchema = z
  .object({
    id: z.string().trim().min(1),
    review_status: z.enum(PROVIDER_PRODUCT_REVIEW_STATUSES),
    reviewed_category: BuilderCategorySchema.nullable(),
    title: z.string().nullable(),
    image_url: z.string().nullable(),
    classification_category: FpvProductCategorySchema.nullable(),
    classification_confidence: ConfidenceSchema.nullable(),
    extraction_extractor_version: z.string().trim().min(1).nullable(),
    extraction_category: BuilderCategorySchema.nullable(),
    extraction_specs: z.unknown().nullable(),
    source_revision: z.number().int().positive().nullable().optional().default(null),
    source_current_extraction_id: z.string().trim().min(1).nullable().optional().default(null),
    source_snapshot_id: z.string().trim().min(1).nullable().optional().default(null),
    variant_resolution_status: z
      .enum(PROVIDER_PRODUCT_VARIANT_RESOLUTION_STATUSES)
      .nullable()
      .optional(),
    variant_detected_candidates: z.unknown().nullable().optional(),
    resolved_variant_id: z.string().nullable().optional(),
    resolved_candidate: z.unknown().nullable().optional(),
  })
  .strict();
const SlugConflictRowSchema = z
  .object({
    id: z.string().trim().min(1),
    slug: z.string().trim().min(1),
  })
  .strict();
const ComponentRowSchema = z
  .object({
    id: z.string().trim().min(1),
    category_id: z.string().trim().min(1),
    brand: z.string().trim().min(1),
    model: z.string().trim().min(1),
    slug: z.string().trim().min(1),
    description: z.string().nullable(),
    image_url: z.string().nullable(),
    specifications: z.unknown(),
    price_cents: z.null(),
    catalog_status: z.literal("active"),
    withdrawn_at: z.null(),
  })
  .strict();

function normalizeProviderProductId(providerProductId: string) {
  return providerProductId.trim();
}

export function toComponentPublicationProviderSourceFromPostgresRow({
  row,
  expectedProviderProductId,
  errors,
  messages,
}: {
  row: ComponentPublicationProviderSourceRow;
  expectedProviderProductId?: string;
  errors: PostgresComponentPublicationErrorAdapter;
  messages: PostgresComponentPublicationMessages;
}): ComponentPublicationProviderSource {
  const parsed = ProviderSourceRowSchema.safeParse(row);

  if (!parsed.success) {
    throw errors.invalidDatabaseData(messages.invalidSource);
  }

  const data = parsed.data;

  if (
    expectedProviderProductId !== undefined &&
    data.id !== normalizeProviderProductId(expectedProviderProductId)
  ) {
    throw errors.invalidDatabaseData(messages.sourceIdentityMismatch);
  }

  if (
    (data.classification_category === null) !==
    (data.classification_confidence === null)
  ) {
    throw errors.invalidDatabaseData(messages.incompleteClassification);
  }

  const extractionFields = [
    data.extraction_extractor_version,
    data.extraction_category,
    data.extraction_specs,
  ];
  const hasExtraction = extractionFields.some((value) => value !== null);
  const hasCompleteExtraction = extractionFields.every(
    (value) => value !== null,
  );

  if (hasExtraction && !hasCompleteExtraction) {
    throw errors.invalidDatabaseData(messages.incompleteExtraction);
  }

  const providerProduct = {
    id: data.id,
    reviewStatus: data.review_status,
    reviewedCategory: data.reviewed_category,
    title: data.title,
    imageUrl: data.image_url,
    classification:
      data.classification_category && data.classification_confidence
        ? {
            category: data.classification_category,
            confidence: data.classification_confidence,
          }
        : null,
    ...(data.variant_resolution_status
      ? {
          variantResolution: {
            status: data.variant_resolution_status,
            candidates: Array.isArray(data.variant_detected_candidates)
              ? data.variant_detected_candidates.filter(isMotorVariantCandidate)
              : [],
            resolvedVariantId: data.resolved_variant_id ?? null,
            resolvedCandidate: isMotorVariantCandidate(
              data.resolved_candidate,
            )
              ? data.resolved_candidate
              : null,
          },
        }
      : {}),
  };
  // source_snapshot_id n'est renseigné que pour frame (seule catégorie dont
  // l'action de source structurée capture un snapshot) : il reste null pour
  // battery/esc/flight-controller/motor/propeller même une fois une source
  // enregistrée, donc il est exclu du contrôle de complétude ci-dessous.
  const structuredSourceFields = [
    data.source_revision,
    data.source_current_extraction_id,
  ];
  const hasStructuredSource = structuredSourceFields.some((value) => value !== null);
  const hasCompleteStructuredSource = structuredSourceFields.every((value) => value !== null);

  if (hasStructuredSource && !hasCompleteStructuredSource) {
    throw errors.invalidDatabaseData(messages.invalidSource);
  }
  const structuredSource = hasCompleteStructuredSource
    ? {
        revision: data.source_revision as number,
        currentExtractionId: data.source_current_extraction_id as string,
        sourceSnapshotId: data.source_snapshot_id,
      }
    : null;

  if (!hasExtraction) {
    return {
      providerProduct,
      extraction: null,
      ...(structuredSource ? { structuredSource } : {}),
    };
  }

  const extractorVersion = data.extraction_extractor_version;
  const category = data.extraction_category;
  const specifications = data.extraction_specs;

  if (
    extractorVersion === null ||
    category === null ||
    specifications === null
  ) {
    throw errors.invalidDatabaseData(messages.incompleteExtraction);
  }

  return {
    providerProduct,
    ...(structuredSource ? { structuredSource } : {}),
    extraction: {
      extractorVersion,
      category,
      specifications,
    },
  };
}

export function toComponentPublicationCategoryFromPostgresRow<
  TCategory extends BuilderComponentRouteSlug,
>({
  row,
  expectedCategory,
  errors,
  messages,
}: {
  row: ComponentPublicationCategoryRow;
  expectedCategory: TCategory;
  errors: PostgresComponentPublicationErrorAdapter;
  messages: PostgresComponentPublicationMessages;
}): ComponentPublicationPublicCategory<TCategory> {
  const parsed = z
    .object({
      id: z.string().trim().min(1),
      slug: z.literal(expectedCategory),
    })
    .strict()
    .safeParse(row);

  if (!parsed.success) {
    throw errors.invalidDatabaseData(messages.invalidCategory);
  }

  return parsed.data;
}

export function toComponentPublicationSlugConflictFromPostgresRow({
  row,
  errors,
  messages,
}: {
  row: ComponentPublicationSlugConflictRow;
  errors: PostgresComponentPublicationErrorAdapter;
  messages: PostgresComponentPublicationMessages;
}): ComponentPublicationSlugConflict {
  const parsed = SlugConflictRowSchema.safeParse(row);

  if (!parsed.success) {
    throw errors.invalidDatabaseData(messages.invalidSlugConflict);
  }

  return parsed.data;
}

export function toComponentPublicationComponentFromPostgresRow<
  TSpecifications,
>({
  row,
  parsePublicSpecifications,
  errors,
  messages,
}: {
  row: ComponentPublicationComponentRow;
  parsePublicSpecifications(value: unknown): TSpecifications;
  errors: PostgresComponentPublicationErrorAdapter;
  messages: PostgresComponentPublicationMessages;
}): ComponentPublicationPublicComponent<TSpecifications> {
  const parsed = ComponentRowSchema.safeParse(row);

  if (!parsed.success) {
    throw errors.invalidDatabaseData(messages.invalidComponent);
  }

  return {
    id: parsed.data.id,
    categoryId: parsed.data.category_id,
    brand: parsed.data.brand,
    model: parsed.data.model,
    slug: parsed.data.slug,
    description: parsed.data.description,
    imageUrl: parsed.data.image_url,
    specifications: parsePublicSpecifications(parsed.data.specifications),
    priceCents: null,
    catalogStatus: "active",
    withdrawnAt: null,
  };
}

export function isComponentPublicationComponentsSlugUniqueViolation(
  error: unknown,
) {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const postgresError = error as {
    code?: unknown;
    constraint?: unknown;
  };

  return (
    postgresError.code === "23505" &&
    postgresError.constraint === COMPONENTS_SLUG_UNIQUE_CONSTRAINT
  );
}
