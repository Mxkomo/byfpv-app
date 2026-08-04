import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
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
import type { GenericPublicationCategoryConfig } from "./generic-component-publication-config";
import {
  GenericPublicationError,
  toSafeGenericPublicationRepositoryError,
} from "./generic-component-publication-errors";
import type {
  GenericPublicationPublicComponent,
  GenericPublicationSource,
} from "./generic-component-publication-types";

export function createGenericPublicationPostgresErrors<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
): PostgresComponentPublicationErrorAdapter {
  return {
    invalidDatabaseData(message) {
      return new GenericPublicationError(
        "invalid-database-data",
        message,
        config.categoryDisplayName,
      );
    },
    slugConflict() {
      return new GenericPublicationError(
        "slug-conflict",
        "Un composant public utilise déjà ce slug.",
        config.categoryDisplayName,
      );
    },
    componentInsertFailed() {
      return new GenericPublicationError(
        "public-component-insert-failed",
        "Création du composant public impossible.",
        config.categoryDisplayName,
      );
    },
    toSafeError: (error, message) =>
      toSafeGenericPublicationRepositoryError(
        config.categoryDisplayName,
        error,
        message,
      ),
  };
}

export function createGenericPublicationPostgresMessages<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
): PostgresComponentPublicationMessages {
  const name = config.categoryDisplayName;

  return {
    transaction: `Transaction de publication ${name} impossible.`,
    lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
    readSource: `Lecture des données de publication ${name} impossible.`,
    readCategory: "Lecture de la catégorie publique impossible.",
    readSlugConflict: "Lecture du slug du composant public impossible.",
    createComponent: "Création du composant public impossible.",
    invalidSource: `Données PostgreSQL de publication ${name} incohérentes.`,
    incompleteClassification: `Classification PostgreSQL de publication ${name} incomplète.`,
    incompleteExtraction: `Extraction PostgreSQL de publication ${name} incomplète.`,
    sourceIdentityMismatch: `Identité PostgreSQL du produit fournisseur ${name} incohérente.`,
    invalidCategory: `Catégorie publique ${config.category} incohérente.`,
    invalidSlugConflict: "Slug de composant public incohérent.",
    invalidComponent: `Composant public ${name} incohérent.`,
  };
}

export function parseGenericPublicationPublicSpecifications<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(config: GenericPublicationCategoryConfig<TCategory, TSpecs>, value: unknown): TSpecs {
  const parsed = config.specsSchema.safeParse(value);

  if (!parsed.success) {
    throw new GenericPublicationError(
      "invalid-database-data",
      `Spécifications du composant public ${config.categoryDisplayName} incohérentes.`,
      config.categoryDisplayName,
    );
  }

  return parsed.data;
}

export function toGenericPublicationSourceFromProviderSource<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  source: ComponentPublicationProviderSource,
): GenericPublicationSource<TCategory, TSpecs> {
  if (!source.extraction) {
    return { providerProduct: source.providerProduct, extraction: null };
  }

  if (source.extraction.category !== config.category) {
    return {
      providerProduct: source.providerProduct,
      extraction: {
        extractorVersion: source.extraction.extractorVersion,
        category: source.extraction.category as Exclude<
          BuilderComponentRouteSlug,
          TCategory
        >,
      },
    };
  }

  return {
    providerProduct: source.providerProduct,
    extraction: {
      extractorVersion: source.extraction.extractorVersion,
      category: config.category,
      specifications: (source.extraction.specifications ?? {}) as Record<
        string,
        unknown
      >,
    },
  };
}

export function isGenericPublicationComponentsSlugUniqueViolation(error: unknown) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}

export function toGenericPublicationSourceFromPostgresRow<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  row: ComponentPublicationProviderSourceRow,
): GenericPublicationSource<TCategory, TSpecs> {
  return toGenericPublicationSourceFromProviderSource(
    config,
    toComponentPublicationProviderSourceFromPostgresRow({
      row,
      errors: createGenericPublicationPostgresErrors(config),
      messages: createGenericPublicationPostgresMessages(config),
    }),
  );
}

export function toGenericPublicationComponentFromPostgresRow<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  row: ComponentPublicationComponentRow,
): GenericPublicationPublicComponent<TSpecs> {
  return toComponentPublicationComponentFromPostgresRow({
    row,
    parsePublicSpecifications: (value) =>
      parseGenericPublicationPublicSpecifications(config, value),
    errors: createGenericPublicationPostgresErrors(config),
    messages: createGenericPublicationPostgresMessages(config),
  });
}
