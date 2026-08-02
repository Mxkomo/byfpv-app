import type {
  FrameCommercialConfiguration,
  FrameVariantAmbiguityAnalysis,
} from "../aliexpress-frame-ingestion/frame-variant-ambiguity";

export type FrameCommercialConfigurationResolutionEvent = Readonly<{
  id: string;
  providerProductId: string;
  revision: number;
  selectedConfiguration: FrameCommercialConfiguration;
  detectedConfigurations: readonly FrameCommercialConfiguration[];
  sourceSnapshotId: string;
  analyzerVersion: string;
  createdBy: string;
  createdAt: Date;
}>;

export type FrameCommercialConfigurationResolution = Readonly<{
  providerProductId: string;
  revision: number;
  selectedConfiguration: FrameCommercialConfiguration;
  detectedConfigurations: readonly FrameCommercialConfiguration[];
  sourceSnapshotId: string;
  analyzerVersion: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  currentEvent: FrameCommercialConfigurationResolutionEvent;
}>;

export type SaveFrameCommercialConfigurationResolutionInput = Readonly<{
  providerProductId: string;
  selectedConfiguration: FrameCommercialConfiguration;
  expectedSourceSnapshotId: string;
  expectedResolutionRevision: number | null;
  createdBy: string;
  resolvedAt: Date;
}>;

export type SaveFrameCommercialConfigurationResolutionResult = Readonly<{
  changed: boolean;
  resolution: FrameCommercialConfigurationResolution;
}>;

export type FrameCommercialConfigurationResolutionRepository = Readonly<{
  getCurrentResolution(
    providerProductId: string,
  ): Promise<FrameCommercialConfigurationResolution | null>;
  saveResolution(
    input: SaveFrameCommercialConfigurationResolutionInput,
  ): Promise<SaveFrameCommercialConfigurationResolutionResult>;
}>;

export type FrameCommercialConfigurationResolutionFreshnessInput = Readonly<{
  providerProductId: string;
  sourceSnapshotId: string | null;
  analysis: FrameVariantAmbiguityAnalysis;
  resolution: FrameCommercialConfigurationResolution | null;
}>;
