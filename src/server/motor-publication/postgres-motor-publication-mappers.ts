import { z } from "zod";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
} from "../../features/builder/builder-component-routes";
import { MotorSpecificationsSchema } from "../../features/catalog/motor-specifications";
import {
  PROVIDER_PRODUCT_REVIEW_STATUSES,
} from "../provider-product-review/provider-product-review-types";
import { MotorPublicationError } from "./motor-publication-errors";
import type {
  MotorPublicationPublicComponent,
  MotorPublicationSource,
} from "./motor-publication-types";

export type MotorPublicationSourceRow = {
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

export type MotorPublicationComponentRow = {
  id: string;
  category_id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  specifications: unknown;
  price_cents: number | null;
  catalog_status: string;
  withdrawn_at: Date | null;
};

const COMPONENTS_SLUG_UNIQUE_CONSTRAINT = "components_slug_key";
const FpvProductCategorySchema = z.enum([
  ...BUILDER_COMPONENT_ROUTE_SLUGS,
  "unknown",
] as const);
const BuilderCategorySchema = z.enum(BUILDER_COMPONENT_ROUTE_SLUGS);
const ExtractedSpecConfidenceSchema = z.enum(["high", "medium", "low"]);
const ExtractedNumberSpecSchema = z
  .object({
    value: z.number(),
    confidence: ExtractedSpecConfidenceSchema,
    evidence: z.string(),
  })
  .strict();
const MotorSpecsSchema = z
  .object({
    kv: ExtractedNumberSpecSchema.optional(),
    statorDiameterMm: ExtractedNumberSpecSchema.optional(),
    statorHeightMm: ExtractedNumberSpecSchema.optional(),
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
  classification_confidence: ExtractedSpecConfidenceSchema.nullable(),
  extraction_extractor_version: z.string().trim().min(1).nullable(),
  extraction_category: BuilderCategorySchema.nullable(),
  extraction_specs: JsonObjectSchema.nullable(),
});

export function isMotorPublicationComponentsSlugUniqueViolation(error: unknown) {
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

export function toMotorPublicationSourceFromPostgresRow(
  row: MotorPublicationSourceRow,
): MotorPublicationSource {
  const parsed = SourceRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new MotorPublicationError(
      "invalid-database-data",
      "Données PostgreSQL de publication moteur incohérentes.",
    );
  }

  const data = parsed.data;

  if (
    (data.classification_category === null) !==
    (data.classification_confidence === null)
  ) {
    throw new MotorPublicationError(
      "invalid-database-data",
      "Classification PostgreSQL de publication moteur incomplète.",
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
    throw new MotorPublicationError(
      "invalid-database-data",
      "Extraction PostgreSQL de publication moteur incomplète.",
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
    throw new MotorPublicationError(
      "invalid-database-data",
      "Extraction PostgreSQL de publication moteur incomplète.",
    );
  }

  if (extractionCategory !== "motor") {
    return {
      providerProduct,
      extraction: {
        extractorVersion,
        category: extractionCategory,
      },
    };
  }

  const parsedSpecs = MotorSpecsSchema.safeParse(extractionSpecs);

  if (!parsedSpecs.success) {
    throw new MotorPublicationError(
      "invalid-database-data",
      "Specs moteur PostgreSQL de publication incohérentes.",
    );
  }

  return {
    providerProduct,
    extraction: {
      extractorVersion,
      category: "motor",
      specifications: parsedSpecs.data,
    },
  };
}

export function toMotorPublicationComponentFromPostgresRow(
  row: MotorPublicationComponentRow,
): MotorPublicationPublicComponent {
  if (
    row.price_cents !== null ||
    row.catalog_status !== "active" ||
    row.withdrawn_at !== null
  ) {
    throw new MotorPublicationError(
      "invalid-database-data",
      "Composant public moteur incohérent.",
    );
  }

  const parsedSpecifications = MotorSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new MotorPublicationError(
      "invalid-database-data",
      "Spécifications du composant public moteur incohérentes.",
    );
  }

  return {
    id: row.id,
    categoryId: row.category_id,
    brand: row.brand,
    model: row.model,
    slug: row.slug,
    description: row.description,
    imageUrl: row.image_url,
    specifications: parsedSpecifications.data,
    priceCents: null,
    catalogStatus: "active",
    withdrawnAt: null,
  };
}
