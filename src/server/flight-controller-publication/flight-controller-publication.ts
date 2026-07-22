import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type { ComponentPublicationAdapter } from "../component-publication";
import { publishProviderProductComponent } from "../component-publication";
import {
  evaluateFlightControllerPublicationQuality,
  type FlightControllerPublicationQualityWarningCode,
} from "../flight-controller-publication-quality";
import type { DraftField } from "../provider-publication-readiness";
import {
  prepareFlightControllerPublicationDraft,
  validateReadyFlightControllerDraftSpecifications,
  type FlightControllerProviderProductPublicationDraft,
} from "../provider-publication-readiness/flight-controller-publication-draft";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import {
  FlightControllerPublicationError,
  toFlightControllerPublicationError,
} from "./flight-controller-publication-errors";
import {
  loadFlightControllerPublicationSource,
  narrowFlightControllerPublicationExtraction,
  toFlightControllerPublicationDraftProviderProduct,
} from "./flight-controller-publication-source";
import type {
  FlightControllerPublicationRepository,
  FlightControllerPublicationSource,
  FlightControllerPublicationTransaction,
  PublishFlightControllerProviderProductInput,
  PublishFlightControllerProviderProductResult,
} from "./flight-controller-publication-types";

type FlightControllerPublicationClock = { now(): Date };

function requiredHumanString(field: DraftField<string>, fieldName: string) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new FlightControllerPublicationError(
      "draft-not-ready",
      `${fieldName} must be confirmed by a human before publication.`,
    );
  }
  return field.value;
}

function optionalHumanNullableString(field: DraftField<string | null>) {
  return field.status === "confirmed" && field.source === "human"
    ? field.value
    : null;
}

function mapIdentity(draft: FlightControllerProviderProductPublicationDraft) {
  return {
    brand: requiredHumanString(draft.identity.brand, "brand"),
    model: requiredHumanString(draft.identity.model, "model"),
    slug: requiredHumanString(draft.identity.slug, "slug"),
    description: optionalHumanNullableString(draft.identity.description),
    imageUrl: optionalHumanNullableString(draft.identity.imageUrl),
  };
}

function mapDraftError(error: unknown): never {
  if (error instanceof FlightControllerPublicationError) throw error;
  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new FlightControllerPublicationError(
          "draft-not-ready",
          "Le brouillon du contrôleur de vol est incomplet.",
        );
      case "unsupported-category":
        throw new FlightControllerPublicationError(
          "unsupported-category",
          "Seuls les produits flight-controller peuvent être publiés par ce service.",
        );
      case "unsupported-version":
        throw new FlightControllerPublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
        );
    }
  }
  throw error;
}

function assertReady(draft: FlightControllerProviderProductPublicationDraft) {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new FlightControllerPublicationError(
      "draft-not-ready",
      "Le brouillon du contrôleur de vol est incomplet.",
    );
  }
  try {
    return validateReadyFlightControllerDraftSpecifications(draft);
  } catch (error) {
    return mapDraftError(error);
  }
}

function qualityNote(
  codes: readonly FlightControllerPublicationQualityWarningCode[],
) {
  const normalized = [...new Set(codes)].sort();
  return normalized.length
    ? `quality-warnings-acknowledged:${normalized.join(",")}`
    : null;
}

type PreparedFlightControllerPublication = {
  identity: ReturnType<typeof mapIdentity>;
  specifications: FlightControllerSpecifications;
  acknowledgedWarningCodes: readonly FlightControllerPublicationQualityWarningCode[];
};

const adapter = {
  category: "flight-controller",
  loadSource({ transaction, providerProductId }) {
    return loadFlightControllerPublicationSource({
      reader: transaction,
      providerProductId,
    });
  },
  preparePublication({ source, input }) {
    const providerProduct = toFlightControllerPublicationDraftProviderProduct({
      providerProduct: source.providerProduct,
      providerProductId: input.providerProductId,
    });
    if (source.providerProduct.reviewStatus !== "approved") {
      throw new FlightControllerPublicationError(
        "review-not-approved",
        "Le produit fournisseur doit être approuvé avant publication.",
      );
    }
    const extraction = narrowFlightControllerPublicationExtraction(
      source.extraction,
    );
    const draft = (() => {
      try {
        return prepareFlightControllerPublicationDraft({
          providerProduct,
          extraction,
          overrides: input.overrides,
        });
      } catch (error) {
        return mapDraftError(error);
      }
    })();
    const specifications = assertReady(draft);
    const quality = evaluateFlightControllerPublicationQuality({
      providerTitle: source.providerProduct.title,
      classification: source.providerProduct.classification,
      draft,
      extraction,
      acknowledgedWarnings: input.acknowledgedQualityWarnings ?? [],
    });
    if (quality.blockers.length) {
      throw new FlightControllerPublicationError(
        "quality-blocked",
        "La qualité du brouillon bloque la publication.",
      );
    }
    if (quality.staleAcknowledgements.length) {
      throw new FlightControllerPublicationError(
        "stale-quality-acknowledgement",
        "Des acquittements qualité ne correspondent plus au brouillon courant.",
      );
    }
    if (quality.unacknowledgedWarnings.length) {
      throw new FlightControllerPublicationError(
        "quality-warning-unacknowledged",
        "Des avertissements qualité doivent être confirmés.",
      );
    }
    if (!quality.canProceedToPublicationValidation) {
      throw new FlightControllerPublicationError(
        "draft-not-ready",
        "Le brouillon du contrôleur de vol n'est pas prêt.",
      );
    }
    return {
      identity: mapIdentity(draft),
      specifications,
      acknowledgedWarningCodes: quality.acknowledgedWarnings.map(
        (warning) => warning.code,
      ),
    };
  },
  getSlug(prepared) {
    return prepared.identity.slug;
  },
  getPublicCategory({ transaction }) {
    return transaction.getPublicCategoryBySlug({ slug: "flight-controller" });
  },
  toPublicComponentInsert({ prepared, categoryId, now }) {
    return {
      categoryId,
      ...prepared.identity,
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
    return qualityNote(prepared.acknowledgedWarningCodes);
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
      category: "flight-controller",
      slug: publicComponent.slug,
      publicationStatus: "published",
      componentCatalogStatus: publicComponent.catalogStatus,
      acknowledgedWarningCodes: prepared.acknowledgedWarningCodes,
      changed: publicationChanged,
    };
  },
} satisfies ComponentPublicationAdapter<
  FlightControllerPublicationTransaction,
  PublishFlightControllerProviderProductInput,
  FlightControllerPublicationSource,
  PreparedFlightControllerPublication,
  FlightControllerSpecifications,
  PublishFlightControllerProviderProductResult
>;

export async function publishFlightControllerProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: FlightControllerPublicationRepository;
  input: PublishFlightControllerProviderProductInput;
  clock?: FlightControllerPublicationClock;
}): Promise<PublishFlightControllerProviderProductResult> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter,
      input,
      clock,
    });
  } catch (error) {
    throw toFlightControllerPublicationError(error);
  }
}
