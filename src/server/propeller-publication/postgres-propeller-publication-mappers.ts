import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import type {
  ComponentPublicationProviderSource,
} from "../component-publication";
import type {
  PropellerSpecs,
} from "../product-spec-extraction/product-spec-types";
import {
  PropellerExtractionSpecsSchema,
} from "../product-spec-extraction/product-spec-schemas";
import type {
  ProviderPublicationReadinessSource,
} from "../provider-publication-readiness";
import { PropellerPublicationError } from "./propeller-publication-errors";

export function parsePropellerPublicationExtractionSpecifications(
  value: unknown,
): PropellerSpecs {
  const parsed = PropellerExtractionSpecsSchema.safeParse(value);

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
