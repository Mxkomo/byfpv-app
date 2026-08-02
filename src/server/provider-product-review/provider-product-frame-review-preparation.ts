import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import {
  analyzeFrameProviderVariantAmbiguity,
  type FrameVariantAmbiguityAnalysis,
} from "../aliexpress-frame-ingestion/frame-variant-ambiguity";
import type { ProviderProductReviewClassification } from "./provider-product-review-types";
import { FrameExtractionSpecsSchema } from "../product-spec-extraction/product-spec-schemas";
import type { FrameSpecs } from "../product-spec-extraction/product-spec-types";
import {
  evaluateFrameCommercialConfigurationResolutionFreshness,
  unresolvedFrameVariantAmbiguities,
  type FrameCommercialConfigurationResolution,
} from "../frame-commercial-configuration-resolution";

export const FRAME_REVIEW_MANUAL_SOURCE_ORIGIN =
  "review-manual-spec-edit" as const;
export const FRAME_REVIEW_STALE_SOURCE_MESSAGE =
  "La source structurée Frame ne correspond plus aux données fournisseur courantes. Rechargez et reconfirmez les spécifications." as const;
export const FRAME_REVIEW_CONFIGURATION_RESOLUTION_MESSAGE =
  "Résolvez et confirmez la configuration commerciale Frame détectée." as const;
export const FRAME_REVIEW_CONFIGURATION_SOURCE_LINK_MESSAGE =
  "La source structurée Frame doit être reconfirmée avec la résolution commerciale courante." as const;

export type FrameReviewStructuredDraft = Partial<FrameSpecifications>;

function canonicalPattern(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[×*]/g, "x")
    .replace(/\s+/g, "");
  const match = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(normalized);

  if (!match) return null;

  const width = Number(match[1]);
  const height = Number(match[2]);

  if (!(width > 0) || !(height > 0)) return null;

  return `${width}x${height}`;
}

export function normalizeFrameReviewPatternList(values: readonly string[]) {
  const normalized = values.map(canonicalPattern);

  if (normalized.some((value) => value === null)) return null;

  return [...new Set(normalized as string[])].sort((left, right) =>
    left.localeCompare(right, "fr", { numeric: true }),
  );
}

export function normalizeFrameReviewNumberList(values: readonly number[]) {
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    return null;
  }

  return [...new Set(values)].sort((left, right) => left - right);
}

export function parseFrameAutomaticExtraction(value: unknown): FrameSpecs | null {
  const parsed = FrameExtractionSpecsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function frameReviewDraftFromExtraction(
  specifications: FrameSpecs | null,
): FrameReviewStructuredDraft {
  if (!specifications) return {};

  return {
    ...(specifications.wheelbaseMm
      ? { wheelbase_mm: specifications.wheelbaseMm.value }
      : {}),
    ...(specifications.supportedPropSizeIn
      ? { max_prop_size_inches: specifications.supportedPropSizeIn.value }
      : {}),
    ...(specifications.motorMountPatternsMm
      ? {
          motor_mount_patterns_mm:
            specifications.motorMountPatternsMm.value,
        }
      : {}),
    ...(specifications.stackMountPatternsMm
      ? {
          stack_mount_patterns_mm:
            specifications.stackMountPatternsMm.value,
        }
      : {}),
    ...(specifications.cameraWidthsMm
      ? { camera_widths_mm: specifications.cameraWidthsMm.value }
      : {}),
    ...(specifications.frameWeightGrams
      ? { frame_weight_grams: specifications.frameWeightGrams.value }
      : {}),
    ...(specifications.frameFormat
      ? { frame_format: specifications.frameFormat.value }
      : {}),
  };
}

export function analyzeFrameReviewVariants(input: Readonly<{
  title: string | null;
  classification: ProviderProductReviewClassification;
}>): FrameVariantAmbiguityAnalysis {
  return analyzeFrameProviderVariantAmbiguity({
    title: input.title,
    classification: {
      category: input.classification.category === "frame" ? "frame" : "unknown",
      confidence:
        input.classification.confidence === "high" ||
        input.classification.confidence === "medium"
          ? input.classification.confidence
          : "low",
      score: input.classification.score ?? 0,
      reasons: [],
    },
  });
}

export function getFrameReviewApprovalBlockers(input: Readonly<{
  providerProductId?: string;
  classificationCategory: string | null;
  productSourceSnapshotId: string | null;
  structuredSource: Readonly<{
    category: string;
    sourceSnapshotId: string | null;
    currentExtractionId: string | null;
    frameConfigurationResolutionEventId?: string | null;
  }> | null;
  canonicalExtraction: Readonly<{
    id: string;
    category: string;
    extractionOrigin?: "automatic" | "structured-source";
  }> | null;
  publicationExists: boolean;
  variantAnalysis: FrameVariantAmbiguityAnalysis;
  commercialResolution?: FrameCommercialConfigurationResolution | null;
}>) {
  const blockers: string[] = [];
  const commercialFreshness =
    evaluateFrameCommercialConfigurationResolutionFreshness({
      providerProductId:
        input.providerProductId ??
        input.commercialResolution?.providerProductId ??
        "",
      sourceSnapshotId: input.productSourceSnapshotId,
      analysis: input.variantAnalysis,
      resolution: input.commercialResolution ?? null,
    });
  const unresolvedAmbiguities = unresolvedFrameVariantAmbiguities({
    analysis: input.variantAnalysis,
    resolutionFresh: commercialFreshness.fresh,
  });

  if (input.classificationCategory !== "frame") {
    blockers.push("La classification courante n’est pas Frame.");
  }
  if (unresolvedAmbiguities.length > 0) {
    blockers.push("Une variante technique fournisseur reste ambiguë.");
  }
  if (
    input.variantAnalysis.ambiguities.includes(
      "multiple-commercial-frame-configurations",
    ) &&
    !commercialFreshness.fresh
  ) {
    blockers.push(FRAME_REVIEW_CONFIGURATION_RESOLUTION_MESSAGE);
  }
  if (!input.structuredSource || input.structuredSource.category !== "frame") {
    blockers.push("Créez et confirmez la source structurée Frame complète.");
  } else {
    if (
      commercialFreshness.fresh &&
      input.structuredSource.frameConfigurationResolutionEventId !==
        input.commercialResolution?.currentEvent.id
    ) {
      blockers.push(FRAME_REVIEW_CONFIGURATION_SOURCE_LINK_MESSAGE);
    }
    if (
      !input.productSourceSnapshotId ||
      !input.structuredSource.sourceSnapshotId ||
      input.structuredSource.sourceSnapshotId !== input.productSourceSnapshotId
    ) {
      blockers.push(
        FRAME_REVIEW_STALE_SOURCE_MESSAGE,
      );
    }

    if (
      !input.structuredSource.currentExtractionId ||
      !input.canonicalExtraction ||
      input.canonicalExtraction.id !==
        input.structuredSource.currentExtractionId
    ) {
      blockers.push("L’extraction canonique Frame est introuvable.");
    } else if (input.canonicalExtraction.category !== "frame") {
      blockers.push("L’extraction canonique appartient à une autre catégorie.");
    } else if (
      input.canonicalExtraction.extractionOrigin !== "structured-source"
    ) {
      blockers.push(
        "L’extraction courante n’est pas issue de la source structurée Frame.",
      );
    }
  }
  if (input.publicationExists) {
    blockers.push("Une publication existe déjà pour ce produit fournisseur.");
  }

  return Object.freeze(blockers);
}
