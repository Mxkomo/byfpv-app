import type { Sql } from "postgres";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  PrepareFpvCameraPublicationDraftInput,
} from "../provider-publication-readiness/fpv-camera-publication-draft";
import {
  FpvCameraPublicationError,
  createFpvCameraPublicationProviderProductNotFoundError,
} from "./fpv-camera-publication-errors";
import type {
  FpvCameraPublicationExtractionSource,
  FpvCameraPublicationSource,
  FpvCameraPublicationTransaction,
} from "./fpv-camera-publication-types";
import {
  FPV_CAMERA_POSTGRES_PUBLICATION_ERRORS,
  FPV_CAMERA_POSTGRES_PUBLICATION_MESSAGES,
  toFpvCameraPublicationSourceFromProviderSource,
} from "./postgres-fpv-camera-publication-mappers";

export type FpvCameraPublicationSourceReader = Pick<
  FpvCameraPublicationTransaction,
  "getFpvCameraPublicationSource"
>;

export type CreatePostgresFpvCameraPublicationSourceReadModelOptions =
  Readonly<{
    sql: Sql;
  }>;

export function createFpvCameraPublicationSourceReader({
  sourceReader,
}: Readonly<{
  sourceReader: PostgresComponentPublicationSourceReader;
}>): FpvCameraPublicationSourceReader {
  return Object.freeze({
    async getFpvCameraPublicationSource(input) {
      const source =
        await sourceReader.getProviderProductPublicationSource(input);

      return source
        ? toFpvCameraPublicationSourceFromProviderSource(source)
        : null;
    },
  });
}

export function createPostgresFpvCameraPublicationSourceReadModel({
  sql,
}: CreatePostgresFpvCameraPublicationSourceReadModelOptions): FpvCameraPublicationSourceReader {
  return createFpvCameraPublicationSourceReader({
    sourceReader: createPostgresComponentPublicationSourceReader({
      sql,
      errors: FPV_CAMERA_POSTGRES_PUBLICATION_ERRORS,
      messages: FPV_CAMERA_POSTGRES_PUBLICATION_MESSAGES,
    }),
  });
}

export async function loadFpvCameraPublicationSource({
  reader,
  providerProductId,
}: Readonly<{
  reader: FpvCameraPublicationSourceReader;
  providerProductId: string;
}>): Promise<FpvCameraPublicationSource> {
  const normalizedProviderProductId = providerProductId.trim();

  if (!normalizedProviderProductId) {
    throw new FpvCameraPublicationError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  const source = await reader.getFpvCameraPublicationSource({
    providerProductId: normalizedProviderProductId,
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });

  if (!source) {
    throw createFpvCameraPublicationProviderProductNotFoundError();
  }

  if (source.providerProduct.reviewedCategory !== "fpv-camera") {
    throw new FpvCameraPublicationError(
      "unsupported-category",
      "La catégorie revue doit être fpv-camera.",
    );
  }

  return source;
}

export function narrowFpvCameraPublicationExtraction(
  extraction: FpvCameraPublicationExtractionSource | null,
): PrepareFpvCameraPublicationDraftInput["extraction"] {
  if (!extraction) {
    return null;
  }

  if (extraction.category !== "fpv-camera") {
    throw new FpvCameraPublicationError(
      "unsupported-category",
      "L'extraction courante n'est pas une extraction caméra FPV.",
    );
  }

  if (extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
    throw new FpvCameraPublicationError(
      "unsupported-version",
      "Version d'extraction de specs non supportée.",
    );
  }

  return extraction;
}

export function toFpvCameraPublicationDraftProviderProduct({
  providerProduct,
  providerProductId,
}: Readonly<{
  providerProduct: FpvCameraPublicationSource["providerProduct"];
  providerProductId: string;
}>): PrepareFpvCameraPublicationDraftInput["providerProduct"] {
  const normalizedInputId = providerProductId.trim();
  const normalizedSourceId = providerProduct.id.trim();

  if (
    !normalizedInputId ||
    !normalizedSourceId ||
    normalizedInputId !== normalizedSourceId
  ) {
    throw new FpvCameraPublicationError(
      "invalid-database-data",
      "La source de publication caméra FPV est incohérente.",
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
