import type { PropellerSpecifications } from "../../features/catalog/propeller-specifications";
import type {
  ComponentPublicationAdapter,
} from "../component-publication";
import {
  publishProviderProductComponent,
} from "../component-publication";
import {
  loadPropellerPublicationReadinessDraftWithSource,
  validateReadyPropellerDraftSpecifications,
  type DraftField,
} from "../provider-publication-readiness";
import {
  ProviderPublicationDraftError,
} from "../provider-publication-readiness/provider-publication-draft-errors";
import { ProviderPublicationReadinessError } from "../provider-publication-readiness";
import {
  evaluatePropellerPublicationQuality,
  PropellerPublicationQualityError,
  type PropellerPublicationQualityIssueCode,
} from "../propeller-publication-quality";
import {
  PropellerPublicationError,
  toPropellerPublicationError,
} from "./propeller-publication-errors";
import type {
  PropellerPublicationRepository,
  PropellerPublicationTransaction,
  PublishPropellerProviderProductInput,
  PublishPropellerProviderProductResult,
} from "./propeller-publication-types";

type PropellerPublicationClock = {
  now(): Date;
};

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

type PropellerPublicationSourceWithDraft = Awaited<
  ReturnType<typeof loadPropellerPublicationReadinessDraftWithSource>
>;

type PreparedPropellerPublication = {
  identity: ReturnType<typeof mapDraftIdentity>;
  specifications: PropellerSpecifications;
  acknowledgedWarningCodes: readonly PropellerPublicationQualityIssueCode[];
};

const propellerPublicationAdapter = {
  category: "propeller",
  loadSource({ transaction, providerProductId, input }) {
    return loadPropellerPublicationReadinessDraftWithSource({
      repository: transaction.readinessRepository,
      providerProductId,
      overrides: input.overrides,
    }).catch((error) => mapPublicationReadinessError(error));
  },
  preparePublication({ source, input }) {
    const specifications = assertDraftReady(source.draft);
    const qualityAssessment = (() => {
      try {
        return evaluatePropellerPublicationQuality({
          providerTitle: source.source.providerProduct.title,
          reviewedCategory: source.source.providerProduct.reviewedCategory,
          draft: source.draft,
          extraction: source.source.extraction,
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

    return {
      identity: mapDraftIdentity({ identity: source.draft.identity }),
      specifications,
      acknowledgedWarningCodes: qualityAssessment.acknowledgedWarningCodes,
    };
  },
  getSlug(prepared) {
    return prepared.identity.slug;
  },
  getPublicCategory({ transaction }) {
    return transaction.getPublicCategoryBySlug({ slug: "propeller" });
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
    return createQualityWarningNote(
      prepared.acknowledgedWarningCodes,
    );
  },
  toPublicResult({
    providerProductId,
    publicationId,
    publicComponent,
  }) {
    return {
      providerProductId,
      publicComponentId: publicComponent.id,
      publicComponentSlug: publicComponent.slug,
      publicationId,
      publicationStatus: "published",
    };
  },
} satisfies ComponentPublicationAdapter<
  PropellerPublicationTransaction,
  PublishPropellerProviderProductInput,
  PropellerPublicationSourceWithDraft,
  PreparedPropellerPublication,
  PropellerSpecifications,
  PublishPropellerProviderProductResult
>;

export async function publishPropellerProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: PropellerPublicationRepository;
  input: PublishPropellerProviderProductInput;
  clock?: PropellerPublicationClock;
}): Promise<PublishPropellerProviderProductResult> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter: propellerPublicationAdapter,
      input,
      clock,
    });
  } catch (error) {
    throw toPropellerPublicationError(error);
  }
}
