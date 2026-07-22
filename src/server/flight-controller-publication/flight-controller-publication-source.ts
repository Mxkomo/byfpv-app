import type { Sql } from "postgres";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { PrepareFlightControllerPublicationDraftInput } from "../provider-publication-readiness/flight-controller-publication-draft";
import {
  createFlightControllerPublicationProviderProductNotFoundError,
  FlightControllerPublicationError,
} from "./flight-controller-publication-errors";
import type {
  FlightControllerPublicationExtractionSource,
  FlightControllerPublicationSource,
  FlightControllerPublicationTransaction,
} from "./flight-controller-publication-types";
import {
  FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_ERRORS,
  FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_MESSAGES,
  toFlightControllerPublicationSourceFromProviderSource,
} from "./postgres-flight-controller-publication-mappers";

export type FlightControllerPublicationSourceReader = Pick<
  FlightControllerPublicationTransaction,
  "getFlightControllerPublicationSource"
>;

export type CreatePostgresFlightControllerPublicationSourceReadModelOptions =
  Readonly<{ sql: Sql }>;

export function createFlightControllerPublicationSourceReader({
  sourceReader,
}: Readonly<{
  sourceReader: PostgresComponentPublicationSourceReader;
}>): FlightControllerPublicationSourceReader {
  return Object.freeze({
    async getFlightControllerPublicationSource(input) {
      const source =
        await sourceReader.getProviderProductPublicationSource(input);
      return source
        ? toFlightControllerPublicationSourceFromProviderSource(source)
        : null;
    },
  });
}

export function createPostgresFlightControllerPublicationSourceReadModel({
  sql,
}: CreatePostgresFlightControllerPublicationSourceReadModelOptions): FlightControllerPublicationSourceReader {
  return createFlightControllerPublicationSourceReader({
    sourceReader: createPostgresComponentPublicationSourceReader({
      sql,
      errors: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_ERRORS,
      messages: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_MESSAGES,
    }),
  });
}

export async function loadFlightControllerPublicationSource({
  reader,
  providerProductId,
}: Readonly<{
  reader: FlightControllerPublicationSourceReader;
  providerProductId: string;
}>): Promise<FlightControllerPublicationSource> {
  const normalizedProviderProductId = providerProductId.trim();
  if (!normalizedProviderProductId) {
    throw new FlightControllerPublicationError(
      "invalid-input",
      "providerProductId is required.",
    );
  }
  const source = await reader.getFlightControllerPublicationSource({
    providerProductId: normalizedProviderProductId,
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });
  if (!source) {
    throw createFlightControllerPublicationProviderProductNotFoundError();
  }
  if (source.providerProduct.reviewedCategory !== "flight-controller") {
    throw new FlightControllerPublicationError(
      "unsupported-category",
      "La catégorie revue doit être flight-controller.",
    );
  }
  return source;
}

export function narrowFlightControllerPublicationExtraction(
  extraction: FlightControllerPublicationExtractionSource | null,
): PrepareFlightControllerPublicationDraftInput["extraction"] {
  if (!extraction) return null;
  if (extraction.category !== "flight-controller") {
    throw new FlightControllerPublicationError(
      "unsupported-category",
      "L'extraction courante n'est pas une extraction Flight Controller.",
    );
  }
  if (extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
    throw new FlightControllerPublicationError(
      "unsupported-version",
      "Version d'extraction de specs non supportée.",
    );
  }
  return extraction;
}

export function toFlightControllerPublicationDraftProviderProduct({
  providerProduct,
  providerProductId,
}: Readonly<{
  providerProduct: FlightControllerPublicationSource["providerProduct"];
  providerProductId: string;
}>): PrepareFlightControllerPublicationDraftInput["providerProduct"] {
  const normalizedInputId = providerProductId.trim();
  const normalizedSourceId = providerProduct.id.trim();
  if (
    !normalizedInputId ||
    !normalizedSourceId ||
    normalizedInputId !== normalizedSourceId
  ) {
    throw new FlightControllerPublicationError(
      "invalid-database-data",
      "La source de publication Flight Controller est incohérente.",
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
