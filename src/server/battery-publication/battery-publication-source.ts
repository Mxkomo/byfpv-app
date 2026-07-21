import type { Sql } from "postgres";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  PrepareBatteryPublicationDraftInput,
} from "../provider-publication-readiness/battery-publication-draft";
import {
  BatteryPublicationError,
  createBatteryPublicationProviderProductNotFoundError,
} from "./battery-publication-errors";
import type {
  BatteryPublicationExtractionSource,
  BatteryPublicationSource,
  BatteryPublicationTransaction,
} from "./battery-publication-types";
import {
  BATTERY_POSTGRES_PUBLICATION_ERRORS,
  BATTERY_POSTGRES_PUBLICATION_MESSAGES,
  toBatteryPublicationSourceFromProviderSource,
} from "./postgres-battery-publication-mappers";

export type BatteryPublicationSourceReader = Pick<
  BatteryPublicationTransaction,
  "getBatteryPublicationSource"
>;

export type CreatePostgresBatteryPublicationSourceReadModelOptions =
  Readonly<{
    sql: Sql;
  }>;

export function createBatteryPublicationSourceReader({
  sourceReader,
}: Readonly<{
  sourceReader: PostgresComponentPublicationSourceReader;
}>): BatteryPublicationSourceReader {
  return Object.freeze({
    async getBatteryPublicationSource(input) {
      const source =
        await sourceReader.getProviderProductPublicationSource(input);

      return source
        ? toBatteryPublicationSourceFromProviderSource(source)
        : null;
    },
  });
}

export function createPostgresBatteryPublicationSourceReadModel({
  sql,
}: CreatePostgresBatteryPublicationSourceReadModelOptions): BatteryPublicationSourceReader {
  return createBatteryPublicationSourceReader({
    sourceReader: createPostgresComponentPublicationSourceReader({
      sql,
      errors: BATTERY_POSTGRES_PUBLICATION_ERRORS,
      messages: BATTERY_POSTGRES_PUBLICATION_MESSAGES,
    }),
  });
}

export async function loadBatteryPublicationSource({
  reader,
  providerProductId,
}: Readonly<{
  reader: BatteryPublicationSourceReader;
  providerProductId: string;
}>): Promise<BatteryPublicationSource> {
  const normalizedProviderProductId = providerProductId.trim();

  if (!normalizedProviderProductId) {
    throw new BatteryPublicationError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  const source = await reader.getBatteryPublicationSource({
    providerProductId: normalizedProviderProductId,
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });

  if (!source) {
    throw createBatteryPublicationProviderProductNotFoundError();
  }

  if (source.providerProduct.reviewedCategory !== "battery") {
    throw new BatteryPublicationError(
      "unsupported-category",
      "La catégorie revue doit être battery.",
    );
  }

  return source;
}

export function narrowBatteryPublicationExtraction(
  extraction: BatteryPublicationExtractionSource | null,
): PrepareBatteryPublicationDraftInput["extraction"] {
  if (!extraction) {
    return null;
  }

  if (extraction.category !== "battery") {
    throw new BatteryPublicationError(
      "unsupported-category",
      "L'extraction courante n'est pas une extraction batterie.",
    );
  }

  if (extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
    throw new BatteryPublicationError(
      "unsupported-version",
      "Version d'extraction de specs non supportée.",
    );
  }

  return extraction;
}

export function toBatteryPublicationDraftProviderProduct({
  providerProduct,
  providerProductId,
}: Readonly<{
  providerProduct: BatteryPublicationSource["providerProduct"];
  providerProductId: string;
}>): PrepareBatteryPublicationDraftInput["providerProduct"] {
  const normalizedInputId = providerProductId.trim();
  const normalizedSourceId = providerProduct.id.trim();

  if (
    !normalizedInputId ||
    !normalizedSourceId ||
    normalizedInputId !== normalizedSourceId
  ) {
    throw new BatteryPublicationError(
      "invalid-database-data",
      "La source de publication batterie est incohérente.",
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
