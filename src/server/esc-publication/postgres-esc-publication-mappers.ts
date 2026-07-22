import { z } from "zod";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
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
import type { EscSpecs } from "../product-spec-extraction/product-spec-types";
import {
  EscPublicationError,
  toSafeEscPublicationRepositoryError,
} from "./esc-publication-errors";
import type {
  EscPublicationPublicComponent,
  EscPublicationSource,
} from "./esc-publication-types";

export type EscPublicationSourceRow = ComponentPublicationProviderSourceRow;
export type EscPublicationComponentRow = ComponentPublicationComponentRow;

const ConfidenceSchema = z.enum(["high", "medium", "low"]);
const NumberSpecSchema = z
  .object({ value: z.number(), confidence: ConfidenceSchema, evidence: z.string() })
  .strict();
const ArchitectureSpecSchema = z
  .object({
    value: z.enum(["single", "4in1"]),
    confidence: ConfidenceSchema,
    evidence: z.string(),
  })
  .strict();
const EscSpecsSchema = z
  .object({
    continuousCurrentA: NumberSpecSchema.optional(),
    burstCurrentA: NumberSpecSchema.optional(),
    inputCellMin: NumberSpecSchema.optional(),
    inputCellMax: NumberSpecSchema.optional(),
    architecture: ArchitectureSpecSchema.optional(),
  })
  .strict();

export const ESC_POSTGRES_PUBLICATION_ERRORS = {
  invalidDatabaseData(message) {
    return new EscPublicationError("invalid-database-data", message);
  },
  slugConflict() {
    return new EscPublicationError("slug-conflict", "Un composant public utilise déjà ce slug.");
  },
  componentInsertFailed() {
    return new EscPublicationError(
      "public-component-insert-failed",
      "Création du composant public impossible.",
    );
  },
  toSafeError: toSafeEscPublicationRepositoryError,
} satisfies PostgresComponentPublicationErrorAdapter;

export const ESC_POSTGRES_PUBLICATION_MESSAGES = {
  transaction: "Transaction de publication ESC impossible.",
  lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
  readSource: "Lecture des données de publication ESC impossible.",
  readCategory: "Lecture de la catégorie publique impossible.",
  readSlugConflict: "Lecture du slug du composant public impossible.",
  createComponent: "Création du composant public impossible.",
  invalidSource: "Données PostgreSQL de publication ESC incohérentes.",
  incompleteClassification: "Classification PostgreSQL de publication ESC incomplète.",
  incompleteExtraction: "Extraction PostgreSQL de publication ESC incomplète.",
  sourceIdentityMismatch: "Identité PostgreSQL du produit fournisseur ESC incohérente.",
  invalidCategory: "Catégorie publique esc incohérente.",
  invalidSlugConflict: "Slug de composant public incohérent.",
  invalidComponent: "Composant public ESC incohérent.",
} satisfies PostgresComponentPublicationMessages;

export function parseEscPublicationExtractionSpecifications(value: unknown): EscSpecs {
  const parsed = EscSpecsSchema.safeParse(value);
  if (!parsed.success) {
    throw new EscPublicationError(
      "invalid-database-data",
      "Specs ESC PostgreSQL de publication incohérentes.",
    );
  }
  return parsed.data;
}

export function parseEscPublicationPublicSpecifications(value: unknown) {
  const parsed = EscSpecificationsSchema.safeParse(value);
  if (!parsed.success) {
    throw new EscPublicationError(
      "invalid-database-data",
      "Spécifications du composant public ESC incohérentes.",
    );
  }
  return parsed.data;
}

export function toEscPublicationSourceFromProviderSource(
  source: ComponentPublicationProviderSource,
): EscPublicationSource {
  if (!source.extraction) {
    return { providerProduct: source.providerProduct, extraction: null };
  }
  if (source.extraction.category !== "esc") {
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
      category: "esc",
      specifications: parseEscPublicationExtractionSpecifications(
        source.extraction.specifications,
      ),
    },
  };
}

export function toEscPublicationSourceFromPostgresRow(
  row: EscPublicationSourceRow,
): EscPublicationSource {
  return toEscPublicationSourceFromProviderSource(
    toComponentPublicationProviderSourceFromPostgresRow({
      row,
      errors: ESC_POSTGRES_PUBLICATION_ERRORS,
      messages: ESC_POSTGRES_PUBLICATION_MESSAGES,
    }),
  );
}

export function toEscPublicationComponentFromPostgresRow(
  row: EscPublicationComponentRow,
): EscPublicationPublicComponent {
  return toComponentPublicationComponentFromPostgresRow({
    row,
    parsePublicSpecifications: parseEscPublicationPublicSpecifications,
    errors: ESC_POSTGRES_PUBLICATION_ERRORS,
    messages: ESC_POSTGRES_PUBLICATION_MESSAGES,
  });
}

export function isEscPublicationComponentsSlugUniqueViolation(error: unknown) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}
