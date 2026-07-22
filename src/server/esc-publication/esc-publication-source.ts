import type { Sql } from "postgres";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { PrepareEscPublicationDraftInput } from "../provider-publication-readiness/esc-publication-draft";
import {
  createEscPublicationProviderProductNotFoundError,
  EscPublicationError,
} from "./esc-publication-errors";
import type {
  EscPublicationExtractionSource,
  EscPublicationSource,
  EscPublicationTransaction,
} from "./esc-publication-types";
import {
  ESC_POSTGRES_PUBLICATION_ERRORS,
  ESC_POSTGRES_PUBLICATION_MESSAGES,
  toEscPublicationSourceFromProviderSource,
} from "./postgres-esc-publication-mappers";

export type EscPublicationSourceReader = Pick<
  EscPublicationTransaction,
  "getEscPublicationSource"
>;

export type CreatePostgresEscPublicationSourceReadModelOptions = Readonly<{
  sql: Sql;
}>;

export function createEscPublicationSourceReader({
  sourceReader,
}: Readonly<{
  sourceReader: PostgresComponentPublicationSourceReader;
}>): EscPublicationSourceReader {
  return Object.freeze({
    async getEscPublicationSource(input) {
      const source = await sourceReader.getProviderProductPublicationSource(input);
      return source ? toEscPublicationSourceFromProviderSource(source) : null;
    },
  });
}

export function createPostgresEscPublicationSourceReadModel({
  sql,
}: CreatePostgresEscPublicationSourceReadModelOptions): EscPublicationSourceReader {
  return createEscPublicationSourceReader({
    sourceReader: createPostgresComponentPublicationSourceReader({
      sql,
      errors: ESC_POSTGRES_PUBLICATION_ERRORS,
      messages: ESC_POSTGRES_PUBLICATION_MESSAGES,
    }),
  });
}

export async function loadEscPublicationSource({
  reader,
  providerProductId,
}: Readonly<{
  reader: EscPublicationSourceReader;
  providerProductId: string;
}>): Promise<EscPublicationSource> {
  const normalizedProviderProductId = providerProductId.trim();
  if (!normalizedProviderProductId) {
    throw new EscPublicationError("invalid-input", "providerProductId is required.");
  }
  const source = await reader.getEscPublicationSource({
    providerProductId: normalizedProviderProductId,
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });
  if (!source) throw createEscPublicationProviderProductNotFoundError();
  if (source.providerProduct.reviewedCategory !== "esc") {
    throw new EscPublicationError(
      "unsupported-category",
      "La catégorie revue doit être esc.",
    );
  }
  return source;
}

export function narrowEscPublicationExtraction(
  extraction: EscPublicationExtractionSource | null,
): PrepareEscPublicationDraftInput["extraction"] {
  if (!extraction) return null;
  if (extraction.category !== "esc") {
    throw new EscPublicationError(
      "unsupported-category",
      "L'extraction courante n'est pas une extraction ESC.",
    );
  }
  if (extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
    throw new EscPublicationError(
      "unsupported-version",
      "Version d'extraction de specs non supportée.",
    );
  }
  return extraction;
}

export function toEscPublicationDraftProviderProduct({
  providerProduct,
  providerProductId,
}: Readonly<{
  providerProduct: EscPublicationSource["providerProduct"];
  providerProductId: string;
}>): PrepareEscPublicationDraftInput["providerProduct"] {
  const normalizedInputId = providerProductId.trim();
  const normalizedSourceId = providerProduct.id.trim();
  if (
    !normalizedInputId ||
    !normalizedSourceId ||
    normalizedInputId !== normalizedSourceId
  ) {
    throw new EscPublicationError(
      "invalid-database-data",
      "La source de publication ESC est incohérente.",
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
