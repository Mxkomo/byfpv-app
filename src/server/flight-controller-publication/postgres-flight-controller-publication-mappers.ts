import { z } from "zod";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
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
import type { FlightControllerSpecs } from "../product-spec-extraction/product-spec-types";
import {
  FlightControllerPublicationError,
  toSafeFlightControllerPublicationRepositoryError,
} from "./flight-controller-publication-errors";
import type {
  FlightControllerPublicationPublicComponent,
  FlightControllerPublicationSource,
} from "./flight-controller-publication-types";

export type FlightControllerPublicationSourceRow =
  ComponentPublicationProviderSourceRow;
export type FlightControllerPublicationComponentRow =
  ComponentPublicationComponentRow;

const ConfidenceSchema = z.enum(["high", "medium", "low"]);
const extracted = <T extends z.ZodType>(value: T) =>
  z
    .object({
      value,
      confidence: ConfidenceSchema,
      evidence: z.string(),
    })
    .strict();
const FlightControllerSpecsSchema = z
  .object({
    mcu: extracted(z.enum(["F405", "F411", "F722", "H743"])).optional(),
    gyro: extracted(
      z.enum(["BMI270", "MPU6000", "ICM42688", "ICM42688P"]),
    ).optional(),
    mountingPatternMm: extracted(
      z
        .object({ widthMm: z.number(), heightMm: z.number() })
        .strict(),
    ).optional(),
    inputCellMin: extracted(z.number()).optional(),
    inputCellMax: extracted(z.number()).optional(),
  })
  .strict();

export const FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_ERRORS = {
  invalidDatabaseData(message) {
    return new FlightControllerPublicationError("invalid-database-data", message);
  },
  slugConflict() {
    return new FlightControllerPublicationError(
      "slug-conflict",
      "Un composant public utilise déjà ce slug.",
    );
  },
  componentInsertFailed() {
    return new FlightControllerPublicationError(
      "public-component-insert-failed",
      "Création du contrôleur de vol public impossible.",
    );
  },
  toSafeError: toSafeFlightControllerPublicationRepositoryError,
} satisfies PostgresComponentPublicationErrorAdapter;

export const FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_MESSAGES = {
  transaction: "Transaction de publication du contrôleur de vol impossible.",
  lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
  readSource: "Lecture des données de publication du contrôleur de vol impossible.",
  readCategory: "Lecture de la catégorie publique impossible.",
  readSlugConflict: "Lecture du slug du composant public impossible.",
  createComponent: "Création du contrôleur de vol public impossible.",
  invalidSource: "Données PostgreSQL de publication du contrôleur de vol incohérentes.",
  incompleteClassification: "Classification PostgreSQL de publication du contrôleur de vol incomplète.",
  incompleteExtraction: "Extraction PostgreSQL de publication du contrôleur de vol incomplète.",
  sourceIdentityMismatch: "Identité PostgreSQL du produit fournisseur incohérente.",
  invalidCategory: "Catégorie publique flight-controller incohérente.",
  invalidSlugConflict: "Slug de composant public incohérent.",
  invalidComponent: "Contrôleur de vol public incohérent.",
} satisfies PostgresComponentPublicationMessages;

export function parseFlightControllerPublicationExtractionSpecifications(
  value: unknown,
): FlightControllerSpecs {
  const parsed = FlightControllerSpecsSchema.safeParse(value);
  if (!parsed.success) {
    throw new FlightControllerPublicationError(
      "invalid-database-data",
      "Specs Flight Controller PostgreSQL de publication incohérentes.",
    );
  }
  return parsed.data;
}

export function parseFlightControllerPublicationPublicSpecifications(
  value: unknown,
) {
  const parsed = FlightControllerSpecificationsSchema.safeParse(value);
  if (!parsed.success) {
    throw new FlightControllerPublicationError(
      "invalid-database-data",
      "Spécifications du contrôleur de vol public incohérentes.",
    );
  }
  return parsed.data;
}

export function toFlightControllerPublicationSourceFromProviderSource(
  source: ComponentPublicationProviderSource,
): FlightControllerPublicationSource {
  if (!source.extraction) {
    return { providerProduct: source.providerProduct, extraction: null };
  }
  if (source.extraction.category !== "flight-controller") {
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
      category: "flight-controller",
      specifications: parseFlightControllerPublicationExtractionSpecifications(
        source.extraction.specifications,
      ),
    },
  };
}

export function toFlightControllerPublicationSourceFromPostgresRow(
  row: FlightControllerPublicationSourceRow,
): FlightControllerPublicationSource {
  return toFlightControllerPublicationSourceFromProviderSource(
    toComponentPublicationProviderSourceFromPostgresRow({
      row,
      errors: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_ERRORS,
      messages: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_MESSAGES,
    }),
  );
}

export function toFlightControllerPublicationComponentFromPostgresRow(
  row: FlightControllerPublicationComponentRow,
): FlightControllerPublicationPublicComponent {
  return toComponentPublicationComponentFromPostgresRow({
    row,
    parsePublicSpecifications:
      parseFlightControllerPublicationPublicSpecifications,
    errors: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_ERRORS,
    messages: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_MESSAGES,
  });
}

export function isFlightControllerPublicationComponentsSlugUniqueViolation(
  error: unknown,
) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}
