import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import {
  evaluateBatteryPublicationQuality,
  type BatteryPublicationQualityWarningCode,
} from "../battery-publication-quality";
import type { ComponentPublicationAdapter } from "../component-publication";
import { publishProviderProductComponent } from "../component-publication";
import type { DraftField } from "../provider-publication-readiness";
import {
  prepareBatteryPublicationDraft,
  validateReadyBatteryDraftSpecifications,
  type BatteryProviderProductPublicationDraft,
} from "../provider-publication-readiness/battery-publication-draft";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import {
  BatteryPublicationError,
  toBatteryPublicationError,
} from "./battery-publication-errors";
import {
  loadBatteryPublicationSource,
  narrowBatteryPublicationExtraction,
  toBatteryPublicationDraftProviderProduct,
} from "./battery-publication-source";
import type {
  BatteryPublicationRepository,
  BatteryPublicationSource,
  BatteryPublicationTransaction,
  PublishBatteryProviderProductInput,
  PublishBatteryProviderProductResult,
} from "./battery-publication-types";

type BatteryPublicationClock = {
  now(): Date;
};

function requiredHumanString(field: DraftField<string>, fieldName: string) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new BatteryPublicationError(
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

function mapDraftIdentity(draft: BatteryProviderProductPublicationDraft) {
  return {
    brand: requiredHumanString(draft.identity.brand, "brand"),
    model: requiredHumanString(draft.identity.model, "model"),
    slug: requiredHumanString(draft.identity.slug, "slug"),
    description: optionalHumanNullableString(draft.identity.description),
    imageUrl: optionalHumanNullableString(draft.identity.imageUrl),
  };
}

function mapDraftError(error: unknown): never {
  if (error instanceof BatteryPublicationError) {
    throw error;
  }

  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new BatteryPublicationError(
          "draft-not-ready",
          "Le brouillon de publication batterie est incomplet.",
        );
      case "unsupported-category":
        throw new BatteryPublicationError(
          "unsupported-category",
          "Seuls les produits battery peuvent être publiés par ce service.",
        );
      case "unsupported-version":
        throw new BatteryPublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
        );
    }
  }

  throw error;
}

function assertDraftReady(
  draft: BatteryProviderProductPublicationDraft,
): BatterySpecifications {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new BatteryPublicationError(
      "draft-not-ready",
      "Le brouillon de publication batterie est incomplet.",
    );
  }

  try {
    return validateReadyBatteryDraftSpecifications(draft);
  } catch (error) {
    return mapDraftError(error);
  }
}

function createQualityWarningNote(
  codes: readonly BatteryPublicationQualityWarningCode[],
) {
  const normalizedCodes = [...new Set(codes)].sort();

  return normalizedCodes.length > 0
    ? `quality-warnings-acknowledged:${normalizedCodes.join(",")}`
    : null;
}

type PreparedBatteryPublication = {
  identity: ReturnType<typeof mapDraftIdentity>;
  specifications: BatterySpecifications;
  acknowledgedWarningCodes: readonly BatteryPublicationQualityWarningCode[];
};

const batteryPublicationAdapter = {
  category: "battery",
  loadSource({ transaction, providerProductId }) {
    return loadBatteryPublicationSource({
      reader: transaction,
      providerProductId,
    });
  },
  preparePublication({ source, input }) {
    const providerProduct = toBatteryPublicationDraftProviderProduct({
      providerProduct: source.providerProduct,
      providerProductId: input.providerProductId,
    });

    if (source.providerProduct.reviewStatus !== "approved") {
      throw new BatteryPublicationError(
        "review-not-approved",
        "Le produit fournisseur doit être approuvé avant publication.",
      );
    }

    const extraction = narrowBatteryPublicationExtraction(source.extraction);
    const draft = (() => {
      try {
        return prepareBatteryPublicationDraft({
          providerProduct,
          extraction,
          overrides: input.overrides,
        });
      } catch (error) {
        return mapDraftError(error);
      }
    })();
    const specifications = assertDraftReady(draft);
    const qualityAssessment = evaluateBatteryPublicationQuality({
      providerTitle: source.providerProduct.title,
      classification: source.providerProduct.classification,
      draft,
      extraction,
      acknowledgedWarnings: input.acknowledgedQualityWarnings ?? [],
    });

    if (qualityAssessment.blockers.length > 0) {
      throw new BatteryPublicationError(
        "quality-blocked",
        "La qualité du brouillon bloque la publication.",
      );
    }

    if (qualityAssessment.staleAcknowledgements.length > 0) {
      throw new BatteryPublicationError(
        "stale-quality-acknowledgement",
        "Des acquittements qualité ne correspondent plus au brouillon courant.",
      );
    }

    if (qualityAssessment.unacknowledgedWarnings.length > 0) {
      throw new BatteryPublicationError(
        "quality-warning-unacknowledged",
        "Des avertissements qualité doivent être confirmés.",
      );
    }

    if (!qualityAssessment.canProceedToPublicationValidation) {
      throw new BatteryPublicationError(
        "draft-not-ready",
        "Le brouillon batterie n'est pas prêt pour validation de publication.",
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
    return transaction.getPublicCategoryBySlug({ slug: "battery" });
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
      category: "battery",
      slug: publicComponent.slug,
      publicationStatus: "published",
      componentCatalogStatus: publicComponent.catalogStatus,
      acknowledgedWarningCodes: prepared.acknowledgedWarningCodes,
      changed: publicationChanged,
    };
  },
} satisfies ComponentPublicationAdapter<
  BatteryPublicationTransaction,
  PublishBatteryProviderProductInput,
  BatteryPublicationSource,
  PreparedBatteryPublication,
  BatterySpecifications,
  PublishBatteryProviderProductResult
>;

export async function publishBatteryProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: BatteryPublicationRepository;
  input: PublishBatteryProviderProductInput;
  clock?: BatteryPublicationClock;
}): Promise<PublishBatteryProviderProductResult> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter: batteryPublicationAdapter,
      input,
      clock,
    });
  } catch (error) {
    throw toBatteryPublicationError(error);
  }
}
