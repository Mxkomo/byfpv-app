import type { Sql } from "postgres";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  PrepareMotorPublicationDraftInput,
} from "../provider-publication-readiness/motor-publication-draft";
import {
  createMotorPublicationProviderProductNotFoundError,
  MotorPublicationError,
} from "./motor-publication-errors";
import type {
  MotorPublicationExtractionSource,
  MotorPublicationSource,
  MotorPublicationTransaction,
} from "./motor-publication-types";
import {
  MOTOR_POSTGRES_PUBLICATION_ERRORS,
  MOTOR_POSTGRES_PUBLICATION_MESSAGES,
  toMotorPublicationSourceFromProviderSource,
} from "./postgres-motor-publication-mappers";

export type MotorPublicationSourceReader = Pick<
  MotorPublicationTransaction,
  "getMotorPublicationSource"
>;

export type CreatePostgresMotorPublicationSourceReadModelOptions =
  Readonly<{
    sql: Sql;
  }>;

export function createMotorPublicationSourceReader({
  sourceReader,
}: Readonly<{
  sourceReader: PostgresComponentPublicationSourceReader;
}>): MotorPublicationSourceReader {
  return Object.freeze({
    async getMotorPublicationSource(input) {
      const source =
        await sourceReader.getProviderProductPublicationSource(input);

      return source
        ? toMotorPublicationSourceFromProviderSource(source)
        : null;
    },
  });
}

export function createPostgresMotorPublicationSourceReadModel({
  sql,
}: CreatePostgresMotorPublicationSourceReadModelOptions): MotorPublicationSourceReader {
  return createMotorPublicationSourceReader({
    sourceReader: createPostgresComponentPublicationSourceReader({
      sql,
      errors: MOTOR_POSTGRES_PUBLICATION_ERRORS,
      messages: MOTOR_POSTGRES_PUBLICATION_MESSAGES,
    }),
  });
}

export async function loadMotorPublicationSource({
  reader,
  providerProductId,
}: Readonly<{
  reader: MotorPublicationSourceReader;
  providerProductId: string;
}>): Promise<MotorPublicationSource> {
  const source = await reader.getMotorPublicationSource({
    providerProductId,
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });

  if (!source) {
    throw createMotorPublicationProviderProductNotFoundError();
  }

  return source;
}

export function narrowMotorPublicationExtraction(
  extraction: MotorPublicationExtractionSource | null,
): PrepareMotorPublicationDraftInput["extraction"] {
  if (!extraction) {
    return null;
  }

  if (extraction.category !== "motor") {
    throw new MotorPublicationError(
      "unsupported-category",
      "L'extraction courante n'est pas une extraction moteur.",
    );
  }

  return extraction;
}

export function toMotorPublicationDraftProviderProduct(
  providerProduct: MotorPublicationSource["providerProduct"],
): PrepareMotorPublicationDraftInput["providerProduct"] {
  return {
    providerProductId: providerProduct.id,
    reviewStatus: providerProduct.reviewStatus,
    reviewedCategory: providerProduct.reviewedCategory,
    title: providerProduct.title,
    imageUrl: providerProduct.imageUrl,
    classification: providerProduct.classification,
  };
}
