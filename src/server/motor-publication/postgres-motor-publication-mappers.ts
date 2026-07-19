import { z } from "zod";
import { MotorSpecificationsSchema } from "../../features/catalog/motor-specifications";
import {
  isComponentPublicationComponentsSlugUniqueViolation,
  toComponentPublicationComponentFromPostgresRow,
  toComponentPublicationProviderSourceFromPostgresRow,
  type ComponentPublicationComponentRow,
  type ComponentPublicationProviderSource,
  type ComponentPublicationProviderSourceRow,
  type PostgresComponentPublicationErrorAdapter,
  type PostgresComponentPublicationMessages,
} from "../component-publication";
import type { MotorSpecs } from "../product-spec-extraction/product-spec-types";
import { MotorPublicationError } from "./motor-publication-errors";
import type {
  MotorPublicationPublicComponent,
  MotorPublicationSource,
} from "./motor-publication-types";

export type MotorPublicationSourceRow = ComponentPublicationProviderSourceRow;
export type MotorPublicationComponentRow = ComponentPublicationComponentRow;

const ConfidenceSchema = z.enum(["high", "medium", "low"]);
const ExtractedNumberSpecSchema = z
  .object({
    value: z.number(),
    confidence: ConfidenceSchema,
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

export const MOTOR_POSTGRES_PUBLICATION_ERRORS = {
  invalidDatabaseData(message) {
    return new MotorPublicationError("invalid-database-data", message);
  },
  slugConflict() {
    return new MotorPublicationError(
      "slug-conflict",
      "Un composant public utilise déjà ce slug.",
    );
  },
  componentInsertFailed() {
    return new MotorPublicationError(
      "public-component-insert-failed",
      "Création du composant public impossible.",
    );
  },
  toSafeError(error, message) {
    return error instanceof MotorPublicationError
      ? error
      : new MotorPublicationError("repository-error", message);
  },
} satisfies PostgresComponentPublicationErrorAdapter;

export const MOTOR_POSTGRES_PUBLICATION_MESSAGES = {
  transaction: "Transaction de publication moteur impossible.",
  lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
  readSource: "Lecture des données de publication moteur impossible.",
  readCategory: "Lecture de la catégorie publique impossible.",
  readSlugConflict: "Lecture du slug du composant public impossible.",
  createComponent: "Création du composant public impossible.",
  invalidSource: "Données PostgreSQL de publication moteur incohérentes.",
  incompleteClassification:
    "Classification PostgreSQL de publication moteur incomplète.",
  incompleteExtraction:
    "Extraction PostgreSQL de publication moteur incomplète.",
  sourceIdentityMismatch:
    "Identité PostgreSQL du produit fournisseur moteur incohérente.",
  invalidCategory: "Catégorie publique moteur incohérente.",
  invalidSlugConflict: "Slug de composant public incohérent.",
  invalidComponent: "Composant public moteur incohérent.",
} satisfies PostgresComponentPublicationMessages;

export function parseMotorPublicationExtractionSpecifications(
  value: unknown,
): MotorSpecs {
  const parsed = MotorSpecsSchema.safeParse(value);

  if (!parsed.success) {
    throw new MotorPublicationError(
      "invalid-database-data",
      "Specs moteur PostgreSQL de publication incohérentes.",
    );
  }

  return parsed.data;
}

export function parseMotorPublicationPublicSpecifications(value: unknown) {
  const parsed = MotorSpecificationsSchema.safeParse(value);

  if (!parsed.success) {
    throw new MotorPublicationError(
      "invalid-database-data",
      "Spécifications du composant public moteur incohérentes.",
    );
  }

  return parsed.data;
}

export function toMotorPublicationSourceFromProviderSource(
  source: ComponentPublicationProviderSource,
): MotorPublicationSource {
  if (!source.extraction) {
    return { providerProduct: source.providerProduct, extraction: null };
  }

  if (source.extraction.category !== "motor") {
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
      category: "motor",
      specifications: parseMotorPublicationExtractionSpecifications(
        source.extraction.specifications,
      ),
    },
  };
}

export function isMotorPublicationComponentsSlugUniqueViolation(error: unknown) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}

export function toMotorPublicationSourceFromPostgresRow(
  row: MotorPublicationSourceRow,
): MotorPublicationSource {
  return toMotorPublicationSourceFromProviderSource(
    toComponentPublicationProviderSourceFromPostgresRow({
      row,
      errors: MOTOR_POSTGRES_PUBLICATION_ERRORS,
      messages: MOTOR_POSTGRES_PUBLICATION_MESSAGES,
    }),
  );
}

export function toMotorPublicationComponentFromPostgresRow(
  row: MotorPublicationComponentRow,
): MotorPublicationPublicComponent {
  return toComponentPublicationComponentFromPostgresRow({
    row,
    parsePublicSpecifications: parseMotorPublicationPublicSpecifications,
    errors: MOTOR_POSTGRES_PUBLICATION_ERRORS,
    messages: MOTOR_POSTGRES_PUBLICATION_MESSAGES,
  });
}
