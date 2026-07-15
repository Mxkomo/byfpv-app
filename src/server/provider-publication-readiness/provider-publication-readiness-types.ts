import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type { PropellerSpecs } from "../product-spec-extraction/product-spec-types";

export type PropellerReadinessExtractionSource = {
  extractorVersion: string;
  category: "propeller";
  specifications: PropellerSpecs;
};

export type UnsupportedReadinessExtractionSource = {
  extractorVersion: string;
  category: Exclude<BuilderComponentRouteSlug, "propeller">;
};

export type ProviderPublicationReadinessExtractionSource =
  | PropellerReadinessExtractionSource
  | UnsupportedReadinessExtractionSource;

export type ProviderPublicationReadinessSource = {
  providerProduct: {
    id: string;
    reviewStatus: ProviderProductReviewStatus;
    reviewedCategory: BuilderComponentRouteSlug | null;
    title: string | null;
    imageUrl: string | null;
  };
  extraction: ProviderPublicationReadinessExtractionSource | null;
};

export type ProviderPublicationReadinessRepository = {
  getPropellerReadinessSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<ProviderPublicationReadinessSource | null>;
};
