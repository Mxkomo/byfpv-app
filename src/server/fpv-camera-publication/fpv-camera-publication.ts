import type { FpvCameraSpecifications } from "../../features/catalog/fpv-camera-specifications";
import {
  evaluateFpvCameraPublicationQuality,
  type FpvCameraPublicationQualityWarningCode,
} from "../fpv-camera-publication-quality";
import type { ComponentPublicationAdapter } from "../component-publication";
import { publishProviderProductComponent } from "../component-publication";
import type { DraftField } from "../provider-publication-readiness";
import {
  prepareFpvCameraPublicationDraft,
  validateReadyFpvCameraDraftSpecifications,
  type FpvCameraProviderProductPublicationDraft,
} from "../provider-publication-readiness/fpv-camera-publication-draft";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import {
  FpvCameraPublicationError,
  toFpvCameraPublicationError,
} from "./fpv-camera-publication-errors";
import {
  loadFpvCameraPublicationSource,
  narrowFpvCameraPublicationExtraction,
  toFpvCameraPublicationDraftProviderProduct,
} from "./fpv-camera-publication-source";
import type {
  FpvCameraPublicationRepository,
  FpvCameraPublicationSource,
  FpvCameraPublicationTransaction,
  PublishFpvCameraProviderProductInput,
  PublishFpvCameraProviderProductResult,
} from "./fpv-camera-publication-types";

type FpvCameraPublicationClock = {
  now(): Date;
};

function requiredHumanString(field: DraftField<string>, fieldName: string) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new FpvCameraPublicationError(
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

function mapDraftIdentity(draft: FpvCameraProviderProductPublicationDraft) {
  return {
    brand: requiredHumanString(draft.identity.brand, "brand"),
    model: requiredHumanString(draft.identity.model, "model"),
    slug: requiredHumanString(draft.identity.slug, "slug"),
    description: optionalHumanNullableString(draft.identity.description),
    imageUrl: optionalHumanNullableString(draft.identity.imageUrl),
  };
}

function mapDraftError(error: unknown): never {
  if (error instanceof FpvCameraPublicationError) {
    throw error;
  }

  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new FpvCameraPublicationError(
          "draft-not-ready",
          "Le brouillon de publication caméra FPV est incomplet.",
        );
      case "unsupported-category":
        throw new FpvCameraPublicationError(
          "unsupported-category",
          "Seuls les produits fpv-camera peuvent être publiés par ce service.",
        );
      case "unsupported-version":
        throw new FpvCameraPublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
        );
    }
  }

  throw error;
}

function assertDraftReady(
  draft: FpvCameraProviderProductPublicationDraft,
): FpvCameraSpecifications {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new FpvCameraPublicationError(
      "draft-not-ready",
      "Le brouillon de publication caméra FPV est incomplet.",
    );
  }

  try {
    return validateReadyFpvCameraDraftSpecifications(draft);
  } catch (error) {
    return mapDraftError(error);
  }
}

function createQualityWarningNote(
  codes: readonly FpvCameraPublicationQualityWarningCode[],
) {
  const normalizedCodes = [...new Set(codes)].sort();

  return normalizedCodes.length > 0
    ? `quality-warnings-acknowledged:${normalizedCodes.join(",")}`
    : null;
}

type PreparedFpvCameraPublication = {
  identity: ReturnType<typeof mapDraftIdentity>;
  specifications: FpvCameraSpecifications;
  acknowledgedWarningCodes: readonly FpvCameraPublicationQualityWarningCode[];
};

const fpvCameraPublicationAdapter = {
  category: "fpv-camera",
  loadSource({ transaction, providerProductId }) {
    return loadFpvCameraPublicationSource({
      reader: transaction,
      providerProductId,
    });
  },
  preparePublication({ source, input }) {
    const providerProduct = toFpvCameraPublicationDraftProviderProduct({
      providerProduct: source.providerProduct,
      providerProductId: input.providerProductId,
    });

    if (source.providerProduct.reviewStatus !== "approved") {
      throw new FpvCameraPublicationError(
        "review-not-approved",
        "Le produit fournisseur doit être approuvé avant publication.",
      );
    }

    const extraction = narrowFpvCameraPublicationExtraction(source.extraction);
    const draft = (() => {
      try {
        return prepareFpvCameraPublicationDraft({
          providerProduct,
          extraction,
          overrides: input.overrides,
        });
      } catch (error) {
        return mapDraftError(error);
      }
    })();
    const specifications = assertDraftReady(draft);
    const qualityAssessment = evaluateFpvCameraPublicationQuality({
      providerTitle: source.providerProduct.title,
      classification: source.providerProduct.classification,
      draft,
      extraction,
      acknowledgedWarnings: input.acknowledgedQualityWarnings ?? [],
    });

    if (qualityAssessment.blockers.length > 0) {
      throw new FpvCameraPublicationError(
        "quality-blocked",
        "La qualité du brouillon bloque la publication.",
      );
    }

    if (qualityAssessment.staleAcknowledgements.length > 0) {
      throw new FpvCameraPublicationError(
        "stale-quality-acknowledgement",
        "Des acquittements qualité ne correspondent plus au brouillon courant.",
      );
    }

    if (qualityAssessment.unacknowledgedWarnings.length > 0) {
      throw new FpvCameraPublicationError(
        "quality-warning-unacknowledged",
        "Des avertissements qualité doivent être confirmés.",
      );
    }

    if (!qualityAssessment.canProceedToPublicationValidation) {
      throw new FpvCameraPublicationError(
        "draft-not-ready",
        "Le brouillon caméra FPV n'est pas prêt pour validation de publication.",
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
    return transaction.getPublicCategoryBySlug({ slug: "fpv-camera" });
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
      category: "fpv-camera",
      slug: publicComponent.slug,
      publicationStatus: "published",
      componentCatalogStatus: publicComponent.catalogStatus,
      acknowledgedWarningCodes: prepared.acknowledgedWarningCodes,
      changed: publicationChanged,
    };
  },
} satisfies ComponentPublicationAdapter<
  FpvCameraPublicationTransaction,
  PublishFpvCameraProviderProductInput,
  FpvCameraPublicationSource,
  PreparedFpvCameraPublication,
  FpvCameraSpecifications,
  PublishFpvCameraProviderProductResult
>;

export async function publishFpvCameraProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: FpvCameraPublicationRepository;
  input: PublishFpvCameraProviderProductInput;
  clock?: FpvCameraPublicationClock;
}): Promise<PublishFpvCameraProviderProductResult> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter: fpvCameraPublicationAdapter,
      input,
      clock,
    });
  } catch (error) {
    throw toFpvCameraPublicationError(error);
  }
}
