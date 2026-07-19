import { z } from "zod";
import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import type {
  ComponentPublicationProviderSource,
} from "../component-publication";
import type {
  PropellerSpecs,
} from "../product-spec-extraction/product-spec-types";
import type {
  ProviderPublicationReadinessSource,
} from "../provider-publication-readiness";
import { PropellerPublicationError } from "./propeller-publication-errors";

const ConfidenceSchema = z.enum(["high", "medium", "low"]);
const ExtractedNumberSpecSchema = z
  .object({
    value: z.number(),
    confidence: ConfidenceSchema,
    evidence: z.string(),
  })
  .strict();
const PropellerSpecsSchema = z
  .object({
    diameterIn: ExtractedNumberSpecSchema.optional(),
    pitchIn: ExtractedNumberSpecSchema.optional(),
    bladeCount: ExtractedNumberSpecSchema.optional(),
  })
  .strict();

export function parsePropellerPublicationExtractionSpecifications(
  value: unknown,
): PropellerSpecs {
  const parsed = PropellerSpecsSchema.safeParse(value);

  if (!parsed.success) {
    throw new PropellerPublicationError(
      "invalid-database-data",
      "Specs propeller PostgreSQL de readiness de publication incohérentes.",
    );
  }

  return parsed.data;
}

export function parsePropellerPublicationPublicSpecifications(value: unknown) {
  const parsed = PropellerSpecificationsSchema.safeParse(value);

  if (!parsed.success) {
    throw new PropellerPublicationError(
      "invalid-database-data",
      "Spécifications du composant public propeller incohérentes.",
    );
  }

  return parsed.data;
}

export function toPropellerPublicationReadinessSource(
  source: ComponentPublicationProviderSource,
): ProviderPublicationReadinessSource {
  const providerProduct = {
    id: source.providerProduct.id,
    reviewStatus: source.providerProduct.reviewStatus,
    reviewedCategory: source.providerProduct.reviewedCategory,
    title: source.providerProduct.title,
    imageUrl: source.providerProduct.imageUrl,
  };

  if (!source.extraction) {
    return { providerProduct, extraction: null };
  }

  if (source.extraction.category !== "propeller") {
    return {
      providerProduct,
      extraction: {
        extractorVersion: source.extraction.extractorVersion,
        category: source.extraction.category,
      },
    };
  }

  return {
    providerProduct,
    extraction: {
      extractorVersion: source.extraction.extractorVersion,
      category: "propeller",
      specifications: parsePropellerPublicationExtractionSpecifications(
        source.extraction.specifications,
      ),
    },
  };
}
