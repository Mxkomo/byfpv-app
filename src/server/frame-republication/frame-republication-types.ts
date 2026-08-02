import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type {
  FrameCommercialConfigurationResolution,
} from "../frame-commercial-configuration-resolution";
import type {
  FrameVariantAmbiguityAnalysis,
} from "../aliexpress-frame-ingestion/frame-variant-ambiguity";

export type FrameRepublicationErrorCode =
  | "invalid-input"
  | "confirmation-required"
  | "not-withdrawn"
  | "stale-publication"
  | "stale-component"
  | "stale-source"
  | "stale-resolution"
  | "stale-snapshot"
  | "ambiguous-frame"
  | "identity-conflict"
  | "unavailable";

export type FrameRepublicationProduct = Readonly<{
  id: string;
  title: string | null;
  reviewStatus: string;
  reviewedCategory: string | null;
  classificationCategory: string | null;
  classificationConfidence: string | null;
  classificationScore: number | null;
  classificationVersion: string | null;
  sourceSnapshotId: string | null;
}>;

export type FrameRepublicationPublication = Readonly<{
  id: string;
  providerProductId: string;
  publicComponentId: string | null;
  status: string;
  structuredSpecSourceEventId: string | null;
}>;

export type FrameRepublicationComponent = Readonly<{
  id: string;
  category: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: unknown;
  priceCents: number | null;
  catalogStatus: string;
  withdrawnAt: Date | null;
}>;

export type FrameRepublicationSource = Readonly<{
  id: string;
  category: string;
  revision: number;
  sourceSnapshotId: string | null;
  currentExtractionId: string | null;
  frameConfigurationResolutionEventId: string | null;
  currentEventId: string | null;
  currentEventSourceSnapshotId: string | null;
  specs: unknown;
  extraction: Readonly<{
    id: string;
    category: string;
    origin: string;
    extractorVersion: string;
    sourceSnapshotId: string | null;
    specs: unknown;
  }> | null;
}>;

export type FrameRepublicationSnapshot = Readonly<{
  product: FrameRepublicationProduct | null;
  publication: FrameRepublicationPublication | null;
  component: FrameRepublicationComponent | null;
  resolution: FrameCommercialConfigurationResolution | null;
  source: FrameRepublicationSource | null;
  publicationCount: number;
  activePublicationCount: number;
  otherActiveLinkedComponentCount: number;
}>;

export type FrameRepublicationPreparation = Readonly<{
  eligible: boolean;
  blockers: readonly string[];
  snapshot: FrameRepublicationSnapshot;
  analysis: FrameVariantAmbiguityAnalysis | null;
  specifications: FrameSpecifications | null;
}>;

export type RepublishFrameInput = Readonly<{
  providerProductId: string;
  expectedPublicationId: string;
  expectedPublicComponentId: string;
  expectedStructuredSourceRevision: number;
  expectedSourceSnapshotId: string;
  expectedFrameConfigurationResolutionRevision: number;
  publicName: string;
  publicSlug: string;
  confirmSpecifications: boolean;
  confirmIdentity: boolean;
  confirmRepublication: boolean;
  republishedAt: Date;
  createdBy: string;
}>;

export type FrameRepublicationResult = Readonly<{
  changed: boolean;
  publicationId: string;
  publicComponentId: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  eventId: string | null;
  canonicalPath: string;
  slug: string;
  specifications: FrameSpecifications;
}>;

export type FrameRepublicationTransaction = Readonly<{
  lockRepublicationState(input: {
    providerProductId: string;
    publicationId: string;
    publicComponentId: string;
  }): Promise<FrameRepublicationSnapshot>;
  lockSlugNamespaces(slugs: readonly string[]): Promise<void>;
  findComponentBySlug(slug: string): Promise<{ id: string } | null>;
  findAlias(slug: string): Promise<{ componentId: string } | null>;
  findEquivalentRepublicationEvent(input: {
    publicationId: string;
    providerProductId: string;
    publicComponentId: string;
    note: string;
  }): Promise<{ id: string } | null>;
  reactivate(input: {
    providerProductId: string;
    publicationId: string;
    publicComponentId: string;
    structuredSpecSourceEventId: string;
    oldSlug: string;
    newSlug: string;
    brand: string;
    model: string;
    specifications: FrameSpecifications;
    note: string;
    republishedAt: Date;
    createdBy: string;
  }): Promise<{ eventId: string }>;
}>;

export type FrameRepublicationRepository = Readonly<{
  getPreparationSnapshot(providerProductId: string): Promise<FrameRepublicationSnapshot>;
  withTransaction<T>(
    operation: (transaction: FrameRepublicationTransaction) => Promise<T>,
  ): Promise<T>;
}>;
