import type { Sql } from "postgres";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  PrepareFramePublicationDraftInput,
} from "../provider-publication-readiness/frame-publication-draft";
import {
  createFramePublicationProviderProductNotFoundError,
  FramePublicationError,
} from "./frame-publication-errors";
import type {
  FramePublicationExtractionSource,
  FramePublicationSource,
  FramePublicationTransaction,
} from "./frame-publication-types";
import {
  FRAME_POSTGRES_PUBLICATION_ERRORS,
  FRAME_POSTGRES_PUBLICATION_MESSAGES,
  toFramePublicationSourceFromProviderSource,
} from "./postgres-frame-publication-mappers";

export type FramePublicationSourceReader = Pick<
  FramePublicationTransaction,
  "getFramePublicationSource"
>;

export type CreatePostgresFramePublicationSourceReadModelOptions =
  Readonly<{
    sql: Sql;
  }>;

export function createFramePublicationSourceReader({
  sourceReader,
}: Readonly<{
  sourceReader: PostgresComponentPublicationSourceReader;
}>): FramePublicationSourceReader {
  return Object.freeze({
    async getFramePublicationSource(input) {
      const source =
        await sourceReader.getProviderProductPublicationSource(input);

      return source
        ? toFramePublicationSourceFromProviderSource(source)
        : null;
    },
  });
}

export function createPostgresFramePublicationSourceReadModel({
  sql,
}: CreatePostgresFramePublicationSourceReadModelOptions): FramePublicationSourceReader {
  return createFramePublicationSourceReader({
    sourceReader: createPostgresComponentPublicationSourceReader({
      sql,
      errors: FRAME_POSTGRES_PUBLICATION_ERRORS,
      messages: FRAME_POSTGRES_PUBLICATION_MESSAGES,
    }),
  });
}

export async function loadFramePublicationSource({
  reader,
  providerProductId,
}: Readonly<{
  reader: FramePublicationSourceReader;
  providerProductId: string;
}>): Promise<FramePublicationSource> {
  const source = await reader.getFramePublicationSource({
    providerProductId,
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });

  if (!source) {
    throw createFramePublicationProviderProductNotFoundError();
  }

  return source;
}

export function narrowFramePublicationExtraction(
  extraction: FramePublicationExtractionSource | null,
): PrepareFramePublicationDraftInput["extraction"] {
  if (!extraction) {
    return null;
  }

  if (extraction.category !== "frame") {
    throw new FramePublicationError(
      "unsupported-category",
      "L'extraction courante n'est pas une extraction frame.",
    );
  }

  return extraction;
}

export function toFramePublicationDraftProviderProduct({
  providerProduct,
  providerProductId,
}: Readonly<{
  providerProduct: FramePublicationSource["providerProduct"];
  providerProductId: string;
}>): PrepareFramePublicationDraftInput["providerProduct"] {
  const normalizedInputId = providerProductId.trim();
  const normalizedSourceId = providerProduct.id.trim();

  if (
    !normalizedInputId ||
    !normalizedSourceId ||
    normalizedInputId !== normalizedSourceId
  ) {
    throw new FramePublicationError(
      "invalid-database-data",
      "La source de publication frame est incohérente.",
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
