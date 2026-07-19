import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type { ComponentPublicationAdapter } from "../component-publication";
import { publishProviderProductComponent } from "../component-publication";
import {
  evaluateFramePublicationQuality,
  type FramePublicationQualityWarningCode,
} from "../frame-publication-quality";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { DraftField } from "../provider-publication-readiness";
import {
  prepareFramePublicationDraft,
  validateReadyFrameDraftSpecifications,
  type FrameProviderProductPublicationDraft,
} from "../provider-publication-readiness/frame-publication-draft";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import {
  FramePublicationError,
  toFramePublicationError,
} from "./frame-publication-errors";
import type {
  FramePublicationExtractionSource,
  FramePublicationRepository,
  FramePublicationSource,
  FramePublicationTransaction,
  PublishFrameProviderProductInput,
  PublishFrameProviderProductResult,
} from "./frame-publication-types";

type FramePublicationClock = {
  now(): Date;
};

function requiredHumanString(field: DraftField<string>, fieldName: string) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new FramePublicationError(
      "draft-not-ready",
      `${fieldName} must be confirmed by a human before publication.`,
    );
  }

  return field.value;
}

function optionalHumanNullableString(
  field: DraftField<string | null>,
): string | null {
  if (field.status === "confirmed" && field.source === "human") {
    return field.value;
  }

  return null;
}

function mapDraftIdentity(draft: FrameProviderProductPublicationDraft) {
  return {
    brand: requiredHumanString(draft.identity.brand, "brand"),
    model: requiredHumanString(draft.identity.model, "model"),
    slug: requiredHumanString(draft.identity.slug, "slug"),
    description: optionalHumanNullableString(draft.identity.description),
    imageUrl: optionalHumanNullableString(draft.identity.imageUrl),
  };
}

function mapDraftError(error: unknown): never {
  if (error instanceof FramePublicationError) {
    throw error;
  }

  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new FramePublicationError(
          "draft-not-ready",
          "Le brouillon de publication frame est incomplet.",
        );
      case "unsupported-category":
        throw new FramePublicationError(
          "unsupported-category",
          "Seuls les produits frame peuvent être publiés par ce service.",
        );
      case "unsupported-version":
        throw new FramePublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
        );
    }
  }

  throw error;
}

function assertFrameExtraction(
  extraction: FramePublicationExtractionSource | null,
) {
  if (!extraction) {
    return null;
  }

  if (extraction.category !== "frame") {
    throw new FramePublicationError(
      "unsupported-category",
      "L'extraction courante n'est pas une extraction frame.",
    );
  }

  return extraction;
}

function assertDraftReady(
  draft: FrameProviderProductPublicationDraft,
): FrameSpecifications {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new FramePublicationError(
      "draft-not-ready",
      "Le brouillon de publication frame est incomplet.",
    );
  }

  try {
    return validateReadyFrameDraftSpecifications(draft);
  } catch (error) {
    return mapDraftError(error);
  }
}

function assertMatchingProviderProductIdentity({
  inputProviderProductId,
  sourceProviderProductId,
}: {
  inputProviderProductId: string;
  sourceProviderProductId: string;
}) {
  const normalizedInputId = inputProviderProductId.trim();
  const normalizedSourceId = sourceProviderProductId.trim();

  if (
    !normalizedInputId ||
    !normalizedSourceId ||
    normalizedInputId !== normalizedSourceId
  ) {
    throw new FramePublicationError(
      "invalid-database-data",
      "La source de publication frame est incohérente.",
    );
  }

  return normalizedSourceId;
}

function createQualityWarningNote(
  codes: readonly FramePublicationQualityWarningCode[],
) {
  const normalizedCodes = [...new Set(codes)].sort();

  return normalizedCodes.length > 0
    ? `quality-warnings-acknowledged:${normalizedCodes.join(",")}`
    : null;
}

type PreparedFramePublication = {
  identity: ReturnType<typeof mapDraftIdentity>;
  specifications: FrameSpecifications;
  acknowledgedWarningCodes: readonly FramePublicationQualityWarningCode[];
};

const framePublicationAdapter = {
  category: "frame",
  loadSource({ transaction, providerProductId }) {
    return transaction.getFramePublicationSource({
      providerProductId,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
  },
  preparePublication({ source, input }) {
    const providerProductId = assertMatchingProviderProductIdentity({
      inputProviderProductId: input.providerProductId,
      sourceProviderProductId: source.providerProduct.id,
    });

    if (source.providerProduct.reviewStatus !== "approved") {
      throw new FramePublicationError(
        "review-not-approved",
        "Le produit fournisseur doit être approuvé avant publication.",
      );
    }

    if (source.providerProduct.reviewedCategory !== "frame") {
      throw new FramePublicationError(
        "unsupported-category",
        "La catégorie revue doit être frame.",
      );
    }

    const extraction = assertFrameExtraction(source.extraction);
    const draft = (() => {
      try {
        return prepareFramePublicationDraft({
          providerProduct: {
            providerProductId,
            reviewStatus: source.providerProduct.reviewStatus,
            reviewedCategory: source.providerProduct.reviewedCategory,
            title: source.providerProduct.title,
            imageUrl: source.providerProduct.imageUrl,
            classification: source.providerProduct.classification,
          },
          extraction,
          overrides: input.overrides,
        });
      } catch (error) {
        return mapDraftError(error);
      }
    })();
    const specifications = assertDraftReady(draft);
    const qualityAssessment = evaluateFramePublicationQuality({
      providerTitle: source.providerProduct.title,
      reviewedCategory: source.providerProduct.reviewedCategory,
      classification: source.providerProduct.classification,
      draft,
      extraction,
      acknowledgedWarnings: input.acknowledgedQualityWarnings ?? [],
    });

    if (qualityAssessment.blockers.length > 0) {
      throw new FramePublicationError(
        "quality-blocked",
        "La qualité du brouillon bloque la publication.",
      );
    }

    if (qualityAssessment.staleAcknowledgements.length > 0) {
      throw new FramePublicationError(
        "stale-quality-acknowledgement",
        "Des acquittements qualité ne correspondent plus au brouillon courant.",
      );
    }

    if (qualityAssessment.unacknowledgedWarnings.length > 0) {
      throw new FramePublicationError(
        "quality-warning-unacknowledged",
        "Des avertissements qualité doivent être confirmés.",
      );
    }

    if (!qualityAssessment.canProceedToPublicationValidation) {
      throw new FramePublicationError(
        "draft-not-ready",
        "Le brouillon frame n'est pas prêt pour validation de publication.",
      );
    }

    return {
      identity: mapDraftIdentity(draft),
      specifications,
      acknowledgedWarningCodes: qualityAssessment.acknowledgedWarnings.map(
        (warning) => warning.code,
      ),
    };
  },
  getSlug(prepared) {
    return prepared.identity.slug;
  },
  getPublicCategory({ transaction }) {
    return transaction.getPublicCategoryBySlug({ slug: "frame" });
  },
  toPublicComponentInsert({ prepared, categoryId, now }) {
    return {
      categoryId,
      brand: prepared.identity.brand,
      model: prepared.identity.model,
      slug: prepared.identity.slug,
      description: prepared.identity.description,
      imageUrl: prepared.identity.imageUrl,
      specifications: prepared.specifications,
      priceCents: null,
      catalogStatus: "active",
      withdrawnAt: null,
      createdAt: now,
    };
  },
  createPublicComponent({ transaction, input }) {
    return transaction.createPublicComponent(input);
  },
  getPublicationNote({ prepared }) {
    return createQualityWarningNote(prepared.acknowledgedWarningCodes);
  },
  toPublicResult({
    providerProductId,
    publicationId,
    publicComponent,
    prepared,
    publicationChanged,
  }) {
    return {
      providerProductId,
      publicComponentId: publicComponent.id,
      publicationId,
      category: "frame",
      slug: publicComponent.slug,
      publicationStatus: "published",
      componentCatalogStatus: publicComponent.catalogStatus,
      acknowledgedWarningCodes: prepared.acknowledgedWarningCodes,
      changed: publicationChanged,
    };
  },
} satisfies ComponentPublicationAdapter<
  FramePublicationTransaction,
  PublishFrameProviderProductInput,
  FramePublicationSource,
  PreparedFramePublication,
  FrameSpecifications,
  PublishFrameProviderProductResult
>;

export async function publishFrameProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: FramePublicationRepository;
  input: PublishFrameProviderProductInput;
  clock?: FramePublicationClock;
}): Promise<PublishFrameProviderProductResult> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter: framePublicationAdapter,
      input,
      clock,
    });
  } catch (error) {
    throw toFramePublicationError(error);
  }
}
