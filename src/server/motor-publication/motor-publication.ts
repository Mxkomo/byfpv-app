import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  prepareMotorPublicationDraft,
  validateReadyMotorDraftSpecifications,
  type MotorProviderProductPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import type { DraftField } from "../provider-publication-readiness";
import type { ProviderProductPublication } from "../provider-product-publication";
import { ProviderProductPublicationError } from "../provider-product-publication/provider-product-publication-errors";
import { evaluateMotorPublicationQuality } from "../motor-publication-quality/evaluate-motor-publication-quality";
import type { MotorPublicationQualityWarningCode } from "../motor-publication-quality/motor-publication-quality-types";
import { MotorPublicationError } from "./motor-publication-errors";
import type {
  MotorPublicationExtractionSource,
  MotorPublicationRepository,
  PublishMotorProviderProductInput,
  PublishMotorProviderProductResult,
} from "./motor-publication-types";

type MotorPublicationClock = {
  now(): Date;
};

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new MotorPublicationError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  return normalized;
}

function requiredHumanString(field: DraftField<string>, fieldName: string) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new MotorPublicationError(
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

function mapDraftIdentity(draft: MotorProviderProductPublicationDraft) {
  return {
    brand: requiredHumanString(draft.identity.brand, "brand"),
    model: requiredHumanString(draft.identity.model, "model"),
    slug: requiredHumanString(draft.identity.slug, "slug"),
    description: optionalHumanNullableString(draft.identity.description),
    imageUrl: optionalHumanNullableString(draft.identity.imageUrl),
  };
}

function mapDraftError(error: unknown): never {
  if (error instanceof MotorPublicationError) {
    throw error;
  }

  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new MotorPublicationError(
          "draft-not-ready",
          "Le brouillon de publication moteur est incomplet.",
        );
      case "unsupported-category":
        throw new MotorPublicationError(
          "unsupported-category",
          "Seuls les produits moteur peuvent être publiés par ce service.",
        );
      case "unsupported-version":
        throw new MotorPublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
        );
    }
  }

  throw error;
}

function assertNoBlockingPublication(
  publication: ProviderProductPublication | null,
) {
  if (!publication) {
    return;
  }

  switch (publication.publicationStatus) {
    case "published":
      throw new MotorPublicationError(
        "publication-already-published",
        "Le produit fournisseur est déjà publié.",
      );
    case "withdrawn":
      throw new MotorPublicationError(
        "publication-withdrawn",
        "La republication d'une publication retirée n'est pas supportée.",
      );
    case "unpublished":
      if (publication.publicComponentId) {
        throw new MotorPublicationError(
          "publication-already-linked",
          "Une liaison composant public existe déjà.",
        );
      }
      return;
  }

  throw new MotorPublicationError(
    "invalid-publication-state",
    "État de publication fournisseur incohérent.",
  );
}

function assertMotorExtraction(
  extraction: MotorPublicationExtractionSource | null,
) {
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

function assertDraftReady(
  draft: MotorProviderProductPublicationDraft,
): MotorSpecifications {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new MotorPublicationError(
      "draft-not-ready",
      "Le brouillon de publication moteur est incomplet.",
    );
  }

  try {
    return validateReadyMotorDraftSpecifications(draft);
  } catch (error) {
    return mapDraftError(error);
  }
}

function createQualityWarningNote(
  codes: readonly MotorPublicationQualityWarningCode[],
  note: string | null | undefined,
) {
  const qualityNote =
    codes.length > 0
      ? `quality-warnings-acknowledged:${codes.join(",")}`
      : null;
  const normalizedNote = note?.trim() || null;

  if (qualityNote && normalizedNote) {
    return `${qualityNote};${normalizedNote}`;
  }

  return qualityNote ?? normalizedNote;
}

function toMotorPublicationFoundationError(error: unknown): MotorPublicationError {
  if (error instanceof MotorPublicationError) {
    return error;
  }

  if (error instanceof ProviderProductPublicationError) {
    return new MotorPublicationError(
      "publication-foundation-failed",
      "Publication moteur impossible.",
    );
  }

  return new MotorPublicationError(
    "publication-foundation-failed",
    "Publication moteur impossible.",
  );
}

export async function publishMotorProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: MotorPublicationRepository;
  input: PublishMotorProviderProductInput;
  clock?: MotorPublicationClock;
}): Promise<PublishMotorProviderProductResult> {
  const providerProductId = normalizeProviderProductId(input.providerProductId);

  return repository.withTransaction(async (transaction) => {
    const providerLocked = await transaction.lockProviderProductForPublication({
      providerProductId,
    });

    if (!providerLocked) {
      throw new MotorPublicationError(
        "provider-product-not-found",
        "Produit fournisseur introuvable.",
      );
    }

    const source = await transaction.getMotorPublicationSource({
      providerProductId,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    if (!source) {
      throw new MotorPublicationError(
        "provider-product-not-found",
        "Produit fournisseur introuvable.",
      );
    }

    const existingPublication =
      await transaction.getPublicationByProviderProductId({
        providerProductId,
      });

    assertNoBlockingPublication(existingPublication);

    if (source.providerProduct.reviewStatus !== "approved") {
      throw new MotorPublicationError(
        "review-not-approved",
        "Le produit fournisseur doit être approuvé avant publication.",
      );
    }

    if (source.providerProduct.reviewedCategory !== "motor") {
      throw new MotorPublicationError(
        "unsupported-category",
        "La catégorie revue doit être motor.",
      );
    }

    const extraction = assertMotorExtraction(source.extraction);
    const draft = (() => {
      try {
        return prepareMotorPublicationDraft({
          providerProduct: {
            providerProductId: source.providerProduct.id,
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
    const qualityAssessment = evaluateMotorPublicationQuality({
      providerTitle: source.providerProduct.title,
      classification: source.providerProduct.classification,
      draft,
      extraction,
      acknowledgedWarnings: input.acknowledgedQualityWarnings ?? [],
    });

    if (qualityAssessment.blockers.length > 0) {
      throw new MotorPublicationError(
        "quality-blocked",
        "La qualité du brouillon bloque la publication.",
      );
    }

    if (qualityAssessment.unacknowledgedWarnings.length > 0) {
      throw new MotorPublicationError(
        "quality-warning-unacknowledged",
        "Des avertissements qualité doivent être confirmés.",
      );
    }

    if (qualityAssessment.staleAcknowledgements.length > 0) {
      throw new MotorPublicationError(
        "stale-quality-acknowledgement",
        "Des acquittements qualité ne correspondent plus au brouillon courant.",
      );
    }

    if (!qualityAssessment.canProceedToPublicationValidation) {
      throw new MotorPublicationError(
        "draft-not-ready",
        "Le brouillon moteur n'est pas prêt pour validation de publication.",
      );
    }

    const identity = mapDraftIdentity(draft);
    const category = await transaction.getPublicCategoryBySlug({ slug: "motor" });

    if (!category) {
      throw new MotorPublicationError(
        "public-category-not-found",
        "Catégorie publique motor introuvable.",
      );
    }

    const slugConflict = await transaction.findPublicComponentSlugConflict({
      slug: identity.slug,
    });

    if (slugConflict) {
      throw new MotorPublicationError(
        "slug-conflict",
        "Un composant public utilise déjà ce slug.",
      );
    }

    const createdAt = clock.now();
    const component = await transaction.createPublicComponent({
      categoryId: category.id,
      brand: identity.brand,
      model: identity.model,
      slug: identity.slug,
      description: identity.description,
      imageUrl: identity.imageUrl,
      specifications,
      priceCents: null,
      catalogStatus: "active",
      withdrawnAt: null,
      createdAt,
    });
    const acknowledgedWarningCodes = qualityAssessment.acknowledgedWarnings.map(
      (warning) => warning.code,
    );
    const publicationResult = await (async () => {
      try {
        return await transaction.publishProviderProduct({
          providerProductId,
          publicComponentId: component.id,
          publishedAt: createdAt,
          note: createQualityWarningNote(acknowledgedWarningCodes, input.note),
        });
      } catch (error) {
        throw toMotorPublicationFoundationError(error);
      }
    })();

    if (
      publicationResult.currentStatus !== "published" ||
      publicationResult.currentPublicComponentId !== component.id
    ) {
      throw new MotorPublicationError(
        "publication-foundation-failed",
        "Publication moteur impossible.",
      );
    }

    return {
      providerProductId,
      publicComponentId: component.id,
      publicationId: publicationResult.publicationId,
      category: "motor",
      slug: component.slug,
      publicationStatus: "published",
      componentCatalogStatus: component.catalogStatus,
      acknowledgedWarningCodes,
      changed: publicationResult.changed,
    };
  });
}
