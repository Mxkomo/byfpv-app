import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import type {
  ComponentPublicationAdapter,
} from "../component-publication";
import {
  publishProviderProductComponent,
} from "../component-publication";
import {
  prepareMotorPublicationDraft,
  validateReadyMotorDraftSpecifications,
  type MotorProviderProductPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import type { DraftField } from "../provider-publication-readiness";
import { evaluateMotorPublicationQuality } from "../motor-publication-quality/evaluate-motor-publication-quality";
import type { MotorPublicationQualityWarningCode } from "../motor-publication-quality/motor-publication-quality-types";
import {
  MotorPublicationError,
  toMotorPublicationError,
} from "./motor-publication-errors";
import {
  loadMotorPublicationSource,
  narrowMotorPublicationExtraction,
  toMotorPublicationDraftProviderProduct,
  resolveMotorPublicationConfirmedOverrides,
} from "./motor-publication-source";
import type {
  MotorPublicationRepository,
  MotorPublicationSource,
  MotorPublicationTransaction,
  PublishMotorProviderProductInput,
  PublishMotorProviderProductResult,
} from "./motor-publication-types";
import {
  analyzeMotorProviderVariants,
  isMotorVariantResolutionPublishable,
} from "../provider-product-variants/motor-variant-resolution";

type MotorPublicationClock = {
  now(): Date;
};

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

type PreparedMotorPublication = {
  identity: ReturnType<typeof mapDraftIdentity>;
  specifications: MotorSpecifications;
  acknowledgedWarningCodes: readonly MotorPublicationQualityWarningCode[];
};

const motorPublicationAdapter = {
  category: "motor",
  loadSource({ transaction, providerProductId }) {
    return loadMotorPublicationSource({
      reader: transaction,
      providerProductId,
    });
  },
  preparePublication({ source, input }) {
    const persistedVariantResolution =
      source.providerProduct.variantResolution ?? null;
    const inferredVariantResolution = analyzeMotorProviderVariants({
      category: "motor",
      title: source.providerProduct.title,
    });

    if (
      (persistedVariantResolution &&
        !isMotorVariantResolutionPublishable(
          persistedVariantResolution.status,
        )) ||
      (!persistedVariantResolution &&
        inferredVariantResolution.status === "ambiguous")
    ) {
      throw new MotorPublicationError(
        "ambiguous-provider-product",
        "Produit fournisseur ambigu : sélectionnez une variante technique avant publication.",
      );
    }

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

    const extraction = narrowMotorPublicationExtraction(source.extraction);
    const overrides = resolveMotorPublicationConfirmedOverrides({
      source,
      extraction,
      overrides: input.overrides,
      confirmations: input.humanConfirmations,
    });
    const providerProduct = toMotorPublicationDraftProviderProduct(
      source.providerProduct,
    );
    const draft = (() => {
      try {
        return prepareMotorPublicationDraft({
          providerProduct,
          extraction,
          overrides,
          confirmations: { identity: input.humanConfirmations?.identity ?? false },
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
    return transaction.getPublicCategoryBySlug({ slug: "motor" });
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
  getPublicationNote({ prepared, input }) {
    return createQualityWarningNote(
      prepared.acknowledgedWarningCodes,
      input.note,
    );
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
      category: "motor",
      slug: publicComponent.slug,
      publicationStatus: "published",
      componentCatalogStatus: publicComponent.catalogStatus,
      acknowledgedWarningCodes: prepared.acknowledgedWarningCodes,
      changed: publicationChanged,
    };
  },
} satisfies ComponentPublicationAdapter<
  MotorPublicationTransaction,
  PublishMotorProviderProductInput,
  MotorPublicationSource,
  PreparedMotorPublication,
  MotorSpecifications,
  PublishMotorProviderProductResult
>;

export async function publishMotorProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: MotorPublicationRepository;
  input: PublishMotorProviderProductInput;
  clock?: MotorPublicationClock;
}): Promise<PublishMotorProviderProductResult> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter: motorPublicationAdapter,
      input,
      clock,
    });
  } catch (error) {
    throw toMotorPublicationError(error);
  }
}
