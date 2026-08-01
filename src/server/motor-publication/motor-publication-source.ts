import type { Sql } from "postgres";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceReader,
} from "../component-publication/postgres-component-publication-source-reader";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  PrepareMotorPublicationDraftInput,
  MotorPublicationDraftOverrides,
} from "../provider-publication-readiness/motor-publication-draft";
import { createMotorVariantCandidateKey } from "../provider-product-variants/provider-product-variant-review-resolution";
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

export const MOTOR_PUBLICATION_STALE_TECHNICAL_REFERENCE_MESSAGE =
  "La source structurée ou la variante a changé depuis son affichage. Recalculez la preview et vérifiez de nouveau les spécifications.";

export function createMotorPublicationVariantResolutionKey(
  resolution: MotorPublicationSource["providerProduct"]["variantResolution"],
) {
  if (!resolution) return "variant-resolution:unavailable";
  if (resolution.resolvedVariantId) {
    return `provider-variant:${resolution.resolvedVariantId}`;
  }
  if (resolution.resolvedCandidate) {
    return createMotorVariantCandidateKey(resolution.resolvedCandidate);
  }
  return `variant-resolution:${resolution.status}`;
}

function serverSpecificationOverrides(
  extraction: PrepareMotorPublicationDraftInput["extraction"],
) {
  if (!extraction) return undefined;
  return Object.fromEntries(
    [
      ["stator_width_mm", extraction.specifications.statorDiameterMm?.value],
      ["stator_height_mm", extraction.specifications.statorHeightMm?.value],
      ["kv", extraction.specifications.kv?.value],
      ["mount_pattern_mm", extraction.specifications.mountPatternMm?.value],
      ["propeller_mount_type", extraction.specifications.propellerMountType?.value],
      ["shaft_diameter_mm", extraction.specifications.shaftDiameterMm?.value],
      ["motor_weight_grams", extraction.specifications.motorWeightGrams?.value],
      ["min_battery_cells", extraction.specifications.inputCellMin?.value],
      ["max_battery_cells", extraction.specifications.inputCellMax?.value],
    ].filter(([, value]) => value !== undefined),
  );
}

export function resolveMotorPublicationConfirmedOverrides({
  source,
  extraction,
  overrides,
  confirmations,
}: {
  source: MotorPublicationSource;
  extraction: PrepareMotorPublicationDraftInput["extraction"];
  overrides: MotorPublicationDraftOverrides;
  confirmations: import("./motor-publication-types").PublishMotorProviderProductInput["humanConfirmations"];
}) {
  const identityOverrides = { ...overrides };
  delete identityOverrides.specifications;

  if (!confirmations?.specifications) {
    return identityOverrides;
  }

  if (
    source.structuredSource?.revision !==
      confirmations.technicalReference.structuredSourceRevision ||
    createMotorPublicationVariantResolutionKey(
      source.providerProduct.variantResolution,
    ) !== confirmations.technicalReference.variantResolutionKey
  ) {
    throw new MotorPublicationError(
      "draft-not-ready",
      MOTOR_PUBLICATION_STALE_TECHNICAL_REFERENCE_MESSAGE,
    );
  }

  return {
    ...identityOverrides,
    specifications: serverSpecificationOverrides(extraction),
  };
}
