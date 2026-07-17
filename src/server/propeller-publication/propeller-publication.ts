import type { PropellerSpecifications } from "../../features/catalog/propeller-specifications";
import {
  loadPropellerPublicationReadinessDraftWithSource,
  validateReadyPropellerDraftSpecifications,
  type DraftField,
} from "../provider-publication-readiness";
import {
  ProviderPublicationDraftError,
} from "../provider-publication-readiness/provider-publication-draft-errors";
import { ProviderPublicationReadinessError } from "../provider-publication-readiness";
import type { ProviderProductPublication } from "../provider-product-publication";
import {
  evaluatePropellerPublicationQuality,
  PropellerPublicationQualityError,
  type PropellerPublicationQualityIssueCode,
} from "../propeller-publication-quality";
import { PropellerPublicationError } from "./propeller-publication-errors";
import type {
  PropellerPublicationRepository,
  PublishPropellerProviderProductInput,
  PublishPropellerProviderProductResult,
} from "./propeller-publication-types";

type PropellerPublicationClock = {
  now(): Date;
};

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new PropellerPublicationError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  return normalized;
}

function requiredHumanString(field: DraftField<string>, fieldName: string) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new PropellerPublicationError(
      "publication-not-ready",
      `${fieldName} must be confirmed by a human before publication.`,
    );
  }

  return field.value;
}

function optionalHumanNullableString(
  field: DraftField<string | null>,
): string | null {
  if (field.status === "missing") {
    return null;
  }

  if (field.status === "confirmed" && field.source === "human") {
    return field.value;
  }

  return null;
}

function mapDraftIdentity({
  identity,
}: {
  identity: Awaited<ReturnType<typeof loadPropellerPublicationReadinessDraftWithSource>>["draft"]["identity"];
}) {
  return {
    brand: requiredHumanString(identity.brand, "brand"),
    model: requiredHumanString(identity.model, "model"),
    slug: requiredHumanString(identity.slug, "slug"),
    description: optionalHumanNullableString(identity.description),
    imageUrl: optionalHumanNullableString(identity.imageUrl),
  };
}

function mapPublicationReadinessError(error: unknown): never {
  if (error instanceof PropellerPublicationError) {
    throw error;
  }

  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new PropellerPublicationError(
          "publication-not-ready",
          "Le brouillon de publication propeller est incomplet.",
        );
      case "unsupported-category":
        throw new PropellerPublicationError(
          "invalid-input",
          "Seuls les produits propeller peuvent être publiés par ce service.",
        );
      case "unsupported-version":
        throw new PropellerPublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
        );
    }
  }

  if (error instanceof ProviderPublicationReadinessError) {
    switch (error.code) {
      case "invalid-input":
        throw new PropellerPublicationError(
          "invalid-input",
          "Entrée de publication propeller invalide.",
        );
      case "not-found":
        throw new PropellerPublicationError(
          "not-found",
          "Produit fournisseur introuvable.",
        );
      case "invalid-database-data":
        throw new PropellerPublicationError(
          "invalid-database-data",
          "Données de publication propeller incohérentes.",
        );
      case "repository-error":
        throw new PropellerPublicationError(
          "repository-error",
          "Lecture de publication propeller impossible.",
        );
    }
  }

  if (error instanceof PropellerPublicationQualityError) {
    throw new PropellerPublicationError(
      "invalid-quality-acknowledgement",
      "Acquittement qualité invalide.",
    );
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
      throw new PropellerPublicationError(
        "already-published",
        "Le produit fournisseur est déjà publié.",
      );
    case "withdrawn":
      throw new PropellerPublicationError(
        "withdrawn-republication-not-supported",
        "La republication d'une publication retirée n'est pas supportée.",
      );
    case "unpublished":
      if (publication.publicComponentId) {
        throw new PropellerPublicationError(
          "existing-component-link",
          "Une liaison composant public existe déjà.",
        );
      }
      return;
  }
}

function assertDraftReady(
  draft: Awaited<ReturnType<typeof loadPropellerPublicationReadinessDraftWithSource>>["draft"],
): PropellerSpecifications {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new PropellerPublicationError(
      "publication-not-ready",
      "Le brouillon de publication propeller est incomplet.",
    );
  }

  try {
    return validateReadyPropellerDraftSpecifications(draft);
  } catch (error) {
    return mapPublicationReadinessError(error);
  }
}

function createQualityWarningNote(
  codes: readonly PropellerPublicationQualityIssueCode[],
) {
  return codes.length > 0
    ? `quality-warnings-acknowledged:${codes.join(",")}`
    : null;
}

export async function publishPropellerProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: PropellerPublicationRepository;
  input: PublishPropellerProviderProductInput;
  clock?: PropellerPublicationClock;
}): Promise<PublishPropellerProviderProductResult> {
  const providerProductId = normalizeProviderProductId(input.providerProductId);

  return repository.withTransaction(async (transaction) => {
    const providerLocked = await transaction.lockProviderProductForPublication({
      providerProductId,
    });

    if (!providerLocked) {
      throw new PropellerPublicationError(
        "not-found",
        "Produit fournisseur introuvable.",
      );
    }

    const existingPublication =
      await transaction.getPublicationByProviderProductId({
        providerProductId,
      });

    assertNoBlockingPublication(existingPublication);

    const { source, draft } = await loadPropellerPublicationReadinessDraftWithSource({
      repository: transaction.readinessRepository,
      providerProductId,
      overrides: input.overrides,
    }).catch((error) => mapPublicationReadinessError(error));
    const specifications = assertDraftReady(draft);
    const qualityAssessment = (() => {
      try {
        return evaluatePropellerPublicationQuality({
          providerTitle: source.providerProduct.title,
          reviewedCategory: source.providerProduct.reviewedCategory,
          draft,
          extraction: source.extraction,
          acknowledgedWarningCodes: input.acknowledgedQualityWarningCodes ?? [],
        });
      } catch (error) {
        return mapPublicationReadinessError(error);
      }
    })();

    if (qualityAssessment.blockers.length > 0) {
      throw new PropellerPublicationError(
        "publication-quality-blocked",
        "La qualité du brouillon bloque la publication.",
      );
    }

    if (qualityAssessment.missingAcknowledgementCodes.length > 0) {
      throw new PropellerPublicationError(
        "publication-quality-warning-unacknowledged",
        "Des avertissements qualité doivent être confirmés.",
      );
    }

    const identity = mapDraftIdentity({ identity: draft.identity });
    const category = await transaction.getPublicCategoryBySlug({
      slug: "propeller",
    });

    if (!category) {
      throw new PropellerPublicationError(
        "public-category-not-found",
        "Catégorie publique propeller introuvable.",
      );
    }

    const slugConflict = await transaction.findPublicComponentSlugConflict({
      slug: identity.slug,
    });

    if (slugConflict) {
      throw new PropellerPublicationError(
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
      createdAt,
    });
    const publicationResult = await transaction.publishProviderProduct({
      providerProductId,
      publicComponentId: component.id,
      publishedAt: createdAt,
      note: createQualityWarningNote(
        qualityAssessment.acknowledgedWarningCodes,
      ),
    });

    if (
      publicationResult.currentStatus !== "published" ||
      !publicationResult.currentPublicComponentId
    ) {
      throw new PropellerPublicationError(
        "repository-error",
        "Publication propeller impossible.",
      );
    }

    return {
      providerProductId,
      publicComponentId: component.id,
      publicComponentSlug: component.slug,
      publicationId: publicationResult.publicationId,
      publicationStatus: "published",
    };
  });
}
