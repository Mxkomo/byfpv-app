import { z } from "zod";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
} from "../../features/builder/builder-component-routes";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import {
  isComponentPublicationComponentsSlugUniqueViolation,
} from "../component-publication";
import {
  PROVIDER_PRODUCT_REVIEW_STATUSES,
} from "../provider-product-review/provider-product-review-types";
import { FramePublicationError } from "./frame-publication-errors";
import type {
  FramePublicationPublicCategory,
  FramePublicationPublicComponent,
  FramePublicationSlugConflict,
  FramePublicationSource,
} from "./frame-publication-types";

export type FramePublicationSourceRow = {
  id: unknown;
  review_status: unknown;
  reviewed_category: unknown;
  title: unknown;
  image_url: unknown;
  classification_category: unknown;
  classification_confidence: unknown;
  extraction_extractor_version: unknown;
  extraction_category: unknown;
  extraction_specs: unknown;
};

export type FramePublicationCategoryRow = {
  id: unknown;
  slug: unknown;
};

export type FramePublicationSlugConflictRow = {
  id: unknown;
  slug: unknown;
};

export type FramePublicationComponentRow = {
  id: unknown;
  category_id: unknown;
  brand: unknown;
  model: unknown;
  slug: unknown;
  description: unknown;
  image_url: unknown;
  specifications: unknown;
  price_cents: unknown;
  catalog_status: unknown;
  withdrawn_at: unknown;
};

const FpvProductCategorySchema = z.enum([
  ...BUILDER_COMPONENT_ROUTE_SLUGS,
  "unknown",
] as const);
const BuilderCategorySchema = z.enum(BUILDER_COMPONENT_ROUTE_SLUGS);
const ConfidenceSchema = z.enum(["high", "medium", "low"]);
const ExtractedNumberSpecSchema = z
  .object({
    value: z.number(),
    confidence: ConfidenceSchema,
    evidence: z.string(),
  })
  .strict();
const FrameSpecsSchema = z
  .object({
    supportedPropSizeIn: ExtractedNumberSpecSchema.optional(),
    wheelbaseMm: ExtractedNumberSpecSchema.optional(),
  })
  .strict();
const JsonObjectSchema = z.record(z.string(), z.unknown());
const SourceRowSchema = z.object({
  id: z.string().trim().min(1),
  review_status: z.enum(PROVIDER_PRODUCT_REVIEW_STATUSES),
  reviewed_category: BuilderCategorySchema.nullable(),
  title: z.string().nullable(),
  image_url: z.string().nullable(),
  classification_category: FpvProductCategorySchema.nullable(),
  classification_confidence: ConfidenceSchema.nullable(),
  extraction_extractor_version: z.string().trim().min(1).nullable(),
  extraction_category: BuilderCategorySchema.nullable(),
  extraction_specs: JsonObjectSchema.nullable(),
});
const CategoryRowSchema = z
  .object({
    id: z.string().trim().min(1),
    slug: z.literal("frame"),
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

export function isFramePublicationComponentsSlugUniqueViolation(
  error: unknown,
) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}

export function toFramePublicationSourceFromPostgresRow(
  row: FramePublicationSourceRow,
): FramePublicationSource {
  const parsed = SourceRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Données PostgreSQL de publication frame incohérentes.",
    );
  }

  const data = parsed.data;

  if (
    (data.classification_category === null) !==
    (data.classification_confidence === null)
  ) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Classification PostgreSQL de publication frame incomplète.",
    );
  }

  const extractionFields = [
    data.extraction_extractor_version,
    data.extraction_category,
    data.extraction_specs,
  ];
  const hasExtraction = extractionFields.some((value) => value !== null);
  const hasCompleteExtraction = extractionFields.every((value) => value !== null);

  if (hasExtraction && !hasCompleteExtraction) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Extraction PostgreSQL de publication frame incomplète.",
    );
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
  };

  if (!hasExtraction) {
    return { providerProduct, extraction: null };
  }

  const extractorVersion = data.extraction_extractor_version;
  const extractionCategory = data.extraction_category;
  const extractionSpecs = data.extraction_specs;

  if (
    extractorVersion === null ||
    extractionCategory === null ||
    extractionSpecs === null
  ) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Extraction PostgreSQL de publication frame incomplète.",
    );
  }

  if (extractionCategory !== "frame") {
    return {
      providerProduct,
      extraction: {
        extractorVersion,
        category: extractionCategory,
      },
    };
  }

  const parsedSpecs = FrameSpecsSchema.safeParse(extractionSpecs);

  if (!parsedSpecs.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Specs frame PostgreSQL de publication incohérentes.",
    );
  }

  return {
    providerProduct,
    extraction: {
      extractorVersion,
      category: "frame",
      specifications: parsedSpecs.data,
    },
  };
}

export function toFramePublicationCategoryFromPostgresRow(
  row: FramePublicationCategoryRow,
): FramePublicationPublicCategory {
  const parsed = CategoryRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Catégorie publique frame incohérente.",
    );
  }

  return parsed.data;
}

export function toFramePublicationSlugConflictFromPostgresRow(
  row: FramePublicationSlugConflictRow,
): FramePublicationSlugConflict {
  const parsed = SlugConflictRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Slug de composant public incohérent.",
    );
  }

  return parsed.data;
}

export function toFramePublicationComponentFromPostgresRow(
  row: FramePublicationComponentRow,
): FramePublicationPublicComponent {
  const parsedRow = ComponentRowSchema.safeParse(row);

  if (!parsedRow.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Composant public frame incohérent.",
    );
  }

  const parsedSpecifications = FrameSpecificationsSchema.safeParse(
    parsedRow.data.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Spécifications du composant public frame incohérentes.",
    );
  }

  return {
    id: parsedRow.data.id,
    categoryId: parsedRow.data.category_id,
    brand: parsedRow.data.brand,
    model: parsedRow.data.model,
    slug: parsedRow.data.slug,
    description: parsedRow.data.description,
    imageUrl: parsedRow.data.image_url,
    specifications: parsedSpecifications.data,
    priceCents: null,
    catalogStatus: "active",
    withdrawnAt: null,
  };
}
