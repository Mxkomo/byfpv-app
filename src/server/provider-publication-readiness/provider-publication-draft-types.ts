import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ExtractedSpecConfidence, PropellerSpecs } from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";

export type ExtractedDraftField<T> = {
  status: "suggested";
  source: "extracted";
  value: T;
  confidence: ExtractedSpecConfidence;
  evidence: string;
  requiresHumanConfirmation: boolean;
  variantSensitive: boolean;
};

export type HumanDraftField<T> = {
  status: "confirmed";
  source: "human";
  value: T;
};

export type DerivedDraftField<T> = {
  status: "suggested";
  source: "derived";
  value: T;
  derivedFrom: readonly string[];
  requiresHumanConfirmation: boolean;
};

export type ProposedDraftField<T> = {
  status: "suggested";
  source: "proposed";
  value: T;
  requiresHumanConfirmation: true;
};

export type MissingDraftField = {
  status: "missing";
  source: "missing";
};

export type DraftField<T> =
  | ExtractedDraftField<T>
  | HumanDraftField<T>
  | DerivedDraftField<T>
  | ProposedDraftField<T>
  | MissingDraftField;

export type PropellerPublicationSpecificationOverrides = Partial<{
  diameter_inches: number;
  pitch_inches: number;
  blade_count: number;
  shaft_hole_mm: number;
  hub_thickness_mm: number;
  propeller_weight_grams: number;
  material: string;
  mount_type: string | null;
}>;

export type PropellerPublicationDraftOverrides = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: PropellerPublicationSpecificationOverrides;
};

export type PreparePropellerPublicationDraftInput = {
  providerProduct: {
    id: string;
    reviewStatus: ProviderProductReviewStatus;
    reviewedCategory: BuilderComponentRouteSlug | null;
    title: string | null;
    imageUrl: string | null;
  };
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: PropellerSpecs;
  } | null;
  overrides?: PropellerPublicationDraftOverrides;
};

export type PropellerProviderProductPublicationDraft = {
  providerProductId: string;
  reviewedCategory: "propeller";
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: {
    diameter_inches: DraftField<number>;
    pitch_inches: DraftField<number>;
    blade_count: DraftField<number>;
    shaft_hole_mm: DraftField<number>;
    hub_thickness_mm: DraftField<number>;
    propeller_weight_grams: DraftField<number>;
    material: DraftField<string>;
    mount_type: DraftField<string | null>;
  };
  price: {
    priceCents: null;
    source: "market-offer-not-global-price";
  };
  readiness: {
    status: "incomplete" | "ready-for-publication-validation";
    missingFields: readonly string[];
    fieldsRequiringHumanConfirmation: readonly string[];
    lowConfidenceFields: readonly string[];
    variantSensitiveFields: readonly string[];
    blockingIssues: readonly string[];
    slugUniquenessCheckRequired: boolean;
  };
};
