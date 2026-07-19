import { z } from "zod";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import {
  isComponentPublicationComponentsSlugUniqueViolation,
  toComponentPublicationCategoryFromPostgresRow,
  toComponentPublicationComponentFromPostgresRow,
  toComponentPublicationProviderSourceFromPostgresRow,
  toComponentPublicationSlugConflictFromPostgresRow,
  type ComponentPublicationCategoryRow,
  type ComponentPublicationComponentRow,
  type ComponentPublicationProviderSource,
  type ComponentPublicationProviderSourceRow,
  type ComponentPublicationSlugConflictRow,
  type PostgresComponentPublicationErrorAdapter,
  type PostgresComponentPublicationMessages,
} from "../component-publication";
import type { FrameSpecs } from "../product-spec-extraction/product-spec-types";
import { FramePublicationError } from "./frame-publication-errors";
import type {
  FramePublicationPublicCategory,
  FramePublicationPublicComponent,
  FramePublicationSlugConflict,
  FramePublicationSource,
} from "./frame-publication-types";

export type FramePublicationSourceRow = ComponentPublicationProviderSourceRow;
export type FramePublicationCategoryRow = ComponentPublicationCategoryRow;
export type FramePublicationSlugConflictRow =
  ComponentPublicationSlugConflictRow;
export type FramePublicationComponentRow = ComponentPublicationComponentRow;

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

export const FRAME_POSTGRES_PUBLICATION_ERRORS = {
  invalidDatabaseData(message) {
    return new FramePublicationError("invalid-database-data", message);
  },
  slugConflict() {
    return new FramePublicationError(
      "slug-conflict",
      "Un composant public utilise déjà ce slug.",
    );
  },
  componentInsertFailed() {
    return new FramePublicationError(
      "public-component-insert-failed",
      "Création du composant public impossible.",
    );
  },
  toSafeError(error, message) {
    return error instanceof FramePublicationError
      ? error
      : new FramePublicationError("repository-error", message);
  },
} satisfies PostgresComponentPublicationErrorAdapter;

export const FRAME_POSTGRES_PUBLICATION_MESSAGES = {
  transaction: "Transaction de publication frame impossible.",
  lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
  readSource: "Lecture des données de publication frame impossible.",
  readCategory: "Lecture de la catégorie publique impossible.",
  readSlugConflict: "Lecture du slug du composant public impossible.",
  createComponent: "Création du composant public impossible.",
  invalidSource: "Données PostgreSQL de publication frame incohérentes.",
  incompleteClassification:
    "Classification PostgreSQL de publication frame incomplète.",
  incompleteExtraction:
    "Extraction PostgreSQL de publication frame incomplète.",
  sourceIdentityMismatch:
    "Identité PostgreSQL du produit fournisseur frame incohérente.",
  invalidCategory: "Catégorie publique frame incohérente.",
  invalidSlugConflict: "Slug de composant public incohérent.",
  invalidComponent: "Composant public frame incohérent.",
} satisfies PostgresComponentPublicationMessages;

export function parseFramePublicationExtractionSpecifications(
  value: unknown,
): FrameSpecs {
  const parsed = FrameSpecsSchema.safeParse(value);

  if (!parsed.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Specs frame PostgreSQL de publication incohérentes.",
    );
  }

  return parsed.data;
}

export function parseFramePublicationPublicSpecifications(value: unknown) {
  const parsed = FrameSpecificationsSchema.safeParse(value);

  if (!parsed.success) {
    throw new FramePublicationError(
      "invalid-database-data",
      "Spécifications du composant public frame incohérentes.",
    );
  }

  return parsed.data;
}

export function toFramePublicationSourceFromProviderSource(
  source: ComponentPublicationProviderSource,
): FramePublicationSource {
  if (!source.extraction) {
    return { providerProduct: source.providerProduct, extraction: null };
  }

  if (source.extraction.category !== "frame") {
    return {
      providerProduct: source.providerProduct,
      extraction: {
        extractorVersion: source.extraction.extractorVersion,
        category: source.extraction.category,
      },
    };
  }

  return {
    providerProduct: source.providerProduct,
    extraction: {
      extractorVersion: source.extraction.extractorVersion,
      category: "frame",
      specifications: parseFramePublicationExtractionSpecifications(
        source.extraction.specifications,
      ),
    },
  };
}

export function isFramePublicationComponentsSlugUniqueViolation(
  error: unknown,
) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}

export function toFramePublicationSourceFromPostgresRow(
  row: FramePublicationSourceRow,
): FramePublicationSource {
  return toFramePublicationSourceFromProviderSource(
    toComponentPublicationProviderSourceFromPostgresRow({
      row,
      errors: FRAME_POSTGRES_PUBLICATION_ERRORS,
      messages: FRAME_POSTGRES_PUBLICATION_MESSAGES,
    }),
  );
}

export function toFramePublicationCategoryFromPostgresRow(
  row: FramePublicationCategoryRow,
): FramePublicationPublicCategory {
  return toComponentPublicationCategoryFromPostgresRow({
    row,
    expectedCategory: "frame",
    errors: FRAME_POSTGRES_PUBLICATION_ERRORS,
    messages: FRAME_POSTGRES_PUBLICATION_MESSAGES,
  });
}

export function toFramePublicationSlugConflictFromPostgresRow(
  row: FramePublicationSlugConflictRow,
): FramePublicationSlugConflict {
  return toComponentPublicationSlugConflictFromPostgresRow({
    row,
    errors: FRAME_POSTGRES_PUBLICATION_ERRORS,
    messages: FRAME_POSTGRES_PUBLICATION_MESSAGES,
  });
}

export function toFramePublicationComponentFromPostgresRow(
  row: FramePublicationComponentRow,
): FramePublicationPublicComponent {
  return toComponentPublicationComponentFromPostgresRow({
    row,
    parsePublicSpecifications: parseFramePublicationPublicSpecifications,
    errors: FRAME_POSTGRES_PUBLICATION_ERRORS,
    messages: FRAME_POSTGRES_PUBLICATION_MESSAGES,
  });
}
