import { z } from "zod";
import { BatterySpecificationsSchema } from "../../features/catalog/battery-specifications";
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
import type { BatterySpecs } from "../product-spec-extraction/product-spec-types";
import {
  BatteryPublicationError,
  toSafeBatteryPublicationRepositoryError,
} from "./battery-publication-errors";
import type {
  BatteryPublicationPublicComponent,
  BatteryPublicationSource,
} from "./battery-publication-types";

export type BatteryPublicationSourceRow = ComponentPublicationProviderSourceRow;
export type BatteryPublicationComponentRow = ComponentPublicationComponentRow;

const ConfidenceSchema = z.enum(["high", "medium", "low"]);
const ExtractedNumberSpecSchema = z
  .object({
    value: z.number(),
    confidence: ConfidenceSchema,
    evidence: z.string(),
  })
  .strict();
const ExtractedChemistrySpecSchema = z
  .object({
    value: z.enum(["lipo", "lihv"]),
    confidence: ConfidenceSchema,
    evidence: z.string(),
  })
  .strict();
const BatterySpecsSchema = z
  .object({
    cellCount: ExtractedNumberSpecSchema.optional(),
    capacityMah: ExtractedNumberSpecSchema.optional(),
    chemistry: ExtractedChemistrySpecSchema.optional(),
  })
  .strict();

export const BATTERY_POSTGRES_PUBLICATION_ERRORS = {
  invalidDatabaseData(message) {
    return new BatteryPublicationError("invalid-database-data", message);
  },
  slugConflict() {
    return new BatteryPublicationError(
      "slug-conflict",
      "Un composant public utilise déjà ce slug.",
    );
  },
  componentInsertFailed() {
    return new BatteryPublicationError(
      "public-component-insert-failed",
      "Création du composant public impossible.",
    );
  },
  toSafeError: toSafeBatteryPublicationRepositoryError,
} satisfies PostgresComponentPublicationErrorAdapter;

export const BATTERY_POSTGRES_PUBLICATION_MESSAGES = {
  transaction: "Transaction de publication batterie impossible.",
  lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
  readSource: "Lecture des données de publication batterie impossible.",
  readCategory: "Lecture de la catégorie publique impossible.",
  readSlugConflict: "Lecture du slug du composant public impossible.",
  createComponent: "Création du composant public impossible.",
  invalidSource: "Données PostgreSQL de publication batterie incohérentes.",
  incompleteClassification:
    "Classification PostgreSQL de publication batterie incomplète.",
  incompleteExtraction:
    "Extraction PostgreSQL de publication batterie incomplète.",
  sourceIdentityMismatch:
    "Identité PostgreSQL du produit fournisseur batterie incohérente.",
  invalidCategory: "Catégorie publique battery incohérente.",
  invalidSlugConflict: "Slug de composant public incohérent.",
  invalidComponent: "Composant public batterie incohérent.",
} satisfies PostgresComponentPublicationMessages;

export function parseBatteryPublicationExtractionSpecifications(
  value: unknown,
): BatterySpecs {
  const parsed = BatterySpecsSchema.safeParse(value);

  if (!parsed.success) {
    throw new BatteryPublicationError(
      "invalid-database-data",
      "Specs batterie PostgreSQL de publication incohérentes.",
    );
  }

  return parsed.data;
}

export function parseBatteryPublicationPublicSpecifications(value: unknown) {
  const parsed = BatterySpecificationsSchema.safeParse(value);

  if (!parsed.success) {
    throw new BatteryPublicationError(
      "invalid-database-data",
      "Spécifications du composant public batterie incohérentes.",
    );
  }

  return parsed.data;
}

export function toBatteryPublicationSourceFromProviderSource(
  source: ComponentPublicationProviderSource,
): BatteryPublicationSource {
  if (!source.extraction) {
    return { providerProduct: source.providerProduct, extraction: null };
  }

  if (source.extraction.category !== "battery") {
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
      category: "battery",
      specifications: parseBatteryPublicationExtractionSpecifications(
        source.extraction.specifications,
      ),
    },
  };
}

export function isBatteryPublicationComponentsSlugUniqueViolation(
  error: unknown,
) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}

export function toBatteryPublicationSourceFromPostgresRow(
  row: BatteryPublicationSourceRow,
): BatteryPublicationSource {
  return toBatteryPublicationSourceFromProviderSource(
    toComponentPublicationProviderSourceFromPostgresRow({
      row,
      errors: BATTERY_POSTGRES_PUBLICATION_ERRORS,
      messages: BATTERY_POSTGRES_PUBLICATION_MESSAGES,
    }),
  );
}

export function toBatteryPublicationComponentFromPostgresRow(
  row: BatteryPublicationComponentRow,
): BatteryPublicationPublicComponent {
  return toComponentPublicationComponentFromPostgresRow({
    row,
    parsePublicSpecifications: parseBatteryPublicationPublicSpecifications,
    errors: BATTERY_POSTGRES_PUBLICATION_ERRORS,
    messages: BATTERY_POSTGRES_PUBLICATION_MESSAGES,
  });
}
