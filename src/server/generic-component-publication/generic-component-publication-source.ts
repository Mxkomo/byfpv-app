import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import type {
  PostgresComponentPublicationErrorAdapter,
  PostgresComponentPublicationMessages,
} from "../component-publication/postgres-component-publication-types";
import type { PrepareGenericPublicationDraftInput } from "./generic-component-publication-draft";
import type { GenericPublicationCategoryConfig } from "./generic-component-publication-config";
import {
  createGenericPublicationProviderProductNotFoundError,
  GenericPublicationError,
} from "./generic-component-publication-errors";
import { toGenericPublicationSourceFromProviderSource } from "./postgres-generic-component-publication-mappers";
import type {
  GenericPublicationExtractionSource,
  GenericPublicationSource,
  GenericPublicationTransaction,
} from "./generic-component-publication-types";

export type GenericPublicationSourceReader<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = Pick<GenericPublicationTransaction<TCategory, TSpecs>, "getPublicationSource">;

export function createGenericPublicationSourceReader<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  {
    sourceReader,
  }: Readonly<{ sourceReader: PostgresComponentPublicationSourceReader }>,
): GenericPublicationSourceReader<TCategory, TSpecs> {
  return Object.freeze({
    async getPublicationSource(input) {
      const source = await sourceReader.getProviderProductPublicationSource(input);

      return source
        ? toGenericPublicationSourceFromProviderSource(config, source)
        : null;
    },
  });
}

export function createPostgresGenericPublicationSourceReadModel<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  {
    sql,
    errors,
    messages,
  }: Readonly<{
    sql: Parameters<typeof createPostgresComponentPublicationSourceReader>[0]["sql"];
    errors: PostgresComponentPublicationErrorAdapter;
    messages: PostgresComponentPublicationMessages;
  }>,
): GenericPublicationSourceReader<TCategory, TSpecs> {
  return createGenericPublicationSourceReader(config, {
    sourceReader: createPostgresComponentPublicationSourceReader({
      sql,
      errors,
      messages,
    }),
  });
}

export async function loadGenericPublicationSource<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  {
    reader,
    providerProductId,
  }: Readonly<{
    reader: GenericPublicationSourceReader<TCategory, TSpecs>;
    providerProductId: string;
  }>,
): Promise<GenericPublicationSource<TCategory, TSpecs>> {
  const normalizedProviderProductId = providerProductId.trim();

  if (!normalizedProviderProductId) {
    throw new GenericPublicationError(
      "invalid-input",
      "providerProductId is required.",
      config.categoryDisplayName,
    );
  }

  const source = await reader.getPublicationSource({
    providerProductId: normalizedProviderProductId,
    extractorVersion: config.extractorVersion,
  });

  if (!source) {
    throw createGenericPublicationProviderProductNotFoundError(
      config.categoryDisplayName,
    );
  }

  if (source.providerProduct.reviewedCategory !== config.category) {
    throw new GenericPublicationError(
      "unsupported-category",
      `La catégorie revue doit être ${config.category}.`,
      config.categoryDisplayName,
    );
  }

  return source;
}

export function narrowGenericPublicationExtraction<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  extraction: GenericPublicationExtractionSource<TCategory> | null,
): PrepareGenericPublicationDraftInput<TSpecs>["extraction"] {
  if (!extraction) {
    return null;
  }

  if (extraction.category !== config.category) {
    throw new GenericPublicationError(
      "unsupported-category",
      `L'extraction courante n'est pas une extraction ${config.categoryDisplayName}.`,
      config.categoryDisplayName,
    );
  }

  if (extraction.extractorVersion !== config.extractorVersion) {
    throw new GenericPublicationError(
      "unsupported-version",
      "Version d'extraction de specs non supportée.",
      config.categoryDisplayName,
    );
  }

  return {
    extractorVersion: extraction.extractorVersion,
    category: extraction.category,
    specifications:
      "specifications" in extraction ? extraction.specifications : {},
  };
}

export function toGenericPublicationDraftProviderProduct<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  {
    providerProduct,
    providerProductId,
  }: Readonly<{
    providerProduct: GenericPublicationSource<TCategory, TSpecs>["providerProduct"];
    providerProductId: string;
  }>,
): PrepareGenericPublicationDraftInput<TSpecs>["providerProduct"] {
  const normalizedInputId = providerProductId.trim();
  const normalizedSourceId = providerProduct.id.trim();

  if (
    !normalizedInputId ||
    !normalizedSourceId ||
    normalizedInputId !== normalizedSourceId
  ) {
    throw new GenericPublicationError(
      "invalid-database-data",
      `La source de publication ${config.categoryDisplayName} est incohérente.`,
      config.categoryDisplayName,
    );
  }

  return {
    providerProductId: normalizedSourceId,
    reviewStatus: providerProduct.reviewStatus,
    reviewedCategory: providerProduct.reviewedCategory,
    title: providerProduct.title,
    imageUrl: providerProduct.imageUrl,
    classification: providerProduct.classification,
  };
}
