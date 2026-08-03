import { FpvCameraSpecificationsSchema } from "../../features/catalog/fpv-camera-specifications";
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
import type { FpvCameraSpecs } from "../product-spec-extraction/product-spec-types";
import { FpvCameraExtractionSpecsSchema } from "../product-spec-extraction/product-spec-schemas";
import {
  FpvCameraPublicationError,
  toSafeFpvCameraPublicationRepositoryError,
} from "./fpv-camera-publication-errors";
import type {
  FpvCameraPublicationPublicComponent,
  FpvCameraPublicationSource,
} from "./fpv-camera-publication-types";

export type FpvCameraPublicationSourceRow = ComponentPublicationProviderSourceRow;
export type FpvCameraPublicationComponentRow = ComponentPublicationComponentRow;

export const FPV_CAMERA_POSTGRES_PUBLICATION_ERRORS = {
  invalidDatabaseData(message) {
    return new FpvCameraPublicationError("invalid-database-data", message);
  },
  slugConflict() {
    return new FpvCameraPublicationError(
      "slug-conflict",
      "Un composant public utilise déjà ce slug.",
    );
  },
  componentInsertFailed() {
    return new FpvCameraPublicationError(
      "public-component-insert-failed",
      "Création du composant public impossible.",
    );
  },
  toSafeError: toSafeFpvCameraPublicationRepositoryError,
} satisfies PostgresComponentPublicationErrorAdapter;

export const FPV_CAMERA_POSTGRES_PUBLICATION_MESSAGES = {
  transaction: "Transaction de publication caméra FPV impossible.",
  lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
  readSource: "Lecture des données de publication caméra FPV impossible.",
  readCategory: "Lecture de la catégorie publique impossible.",
  readSlugConflict: "Lecture du slug du composant public impossible.",
  createComponent: "Création du composant public impossible.",
  invalidSource: "Données PostgreSQL de publication caméra FPV incohérentes.",
  incompleteClassification:
    "Classification PostgreSQL de publication caméra FPV incomplète.",
  incompleteExtraction:
    "Extraction PostgreSQL de publication caméra FPV incomplète.",
  sourceIdentityMismatch:
    "Identité PostgreSQL du produit fournisseur caméra FPV incohérente.",
  invalidCategory: "Catégorie publique fpv-camera incohérente.",
  invalidSlugConflict: "Slug de composant public incohérent.",
  invalidComponent: "Composant public caméra FPV incohérent.",
} satisfies PostgresComponentPublicationMessages;

export function parseFpvCameraPublicationExtractionSpecifications(
  value: unknown,
): FpvCameraSpecs {
  const parsed = FpvCameraExtractionSpecsSchema.safeParse(value);

  if (!parsed.success) {
    throw new FpvCameraPublicationError(
      "invalid-database-data",
      "Specs caméra FPV PostgreSQL de publication incohérentes.",
    );
  }

  return parsed.data;
}

export function parseFpvCameraPublicationPublicSpecifications(value: unknown) {
  const parsed = FpvCameraSpecificationsSchema.safeParse(value);

  if (!parsed.success) {
    throw new FpvCameraPublicationError(
      "invalid-database-data",
      "Spécifications du composant public caméra FPV incohérentes.",
    );
  }

  return parsed.data;
}

export function toFpvCameraPublicationSourceFromProviderSource(
  source: ComponentPublicationProviderSource,
): FpvCameraPublicationSource {
  if (!source.extraction) {
    return { providerProduct: source.providerProduct, extraction: null };
  }

  if (source.extraction.category !== "fpv-camera") {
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
      category: "fpv-camera",
      specifications: parseFpvCameraPublicationExtractionSpecifications(
        source.extraction.specifications,
      ),
    },
  };
}

export function isFpvCameraPublicationComponentsSlugUniqueViolation(
  error: unknown,
) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}

export function toFpvCameraPublicationSourceFromPostgresRow(
  row: FpvCameraPublicationSourceRow,
): FpvCameraPublicationSource {
  return toFpvCameraPublicationSourceFromProviderSource(
    toComponentPublicationProviderSourceFromPostgresRow({
      row,
      errors: FPV_CAMERA_POSTGRES_PUBLICATION_ERRORS,
      messages: FPV_CAMERA_POSTGRES_PUBLICATION_MESSAGES,
    }),
  );
}

export function toFpvCameraPublicationComponentFromPostgresRow(
  row: FpvCameraPublicationComponentRow,
): FpvCameraPublicationPublicComponent {
  return toComponentPublicationComponentFromPostgresRow({
    row,
    parsePublicSpecifications: parseFpvCameraPublicationPublicSpecifications,
    errors: FPV_CAMERA_POSTGRES_PUBLICATION_ERRORS,
    messages: FPV_CAMERA_POSTGRES_PUBLICATION_MESSAGES,
  });
}
