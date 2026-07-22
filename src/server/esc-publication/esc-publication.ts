import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { ComponentPublicationAdapter } from "../component-publication";
import { publishProviderProductComponent } from "../component-publication";
import {
  evaluateEscPublicationQuality,
  type EscPublicationQualityWarningCode,
} from "../esc-publication-quality";
import type { DraftField } from "../provider-publication-readiness";
import {
  prepareEscPublicationDraft,
  validateReadyEscDraftSpecifications,
  type EscProviderProductPublicationDraft,
} from "../provider-publication-readiness/esc-publication-draft";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import {
  EscPublicationError,
  toEscPublicationError,
} from "./esc-publication-errors";
import {
  loadEscPublicationSource,
  narrowEscPublicationExtraction,
  toEscPublicationDraftProviderProduct,
} from "./esc-publication-source";
import type {
  EscPublicationRepository,
  EscPublicationSource,
  EscPublicationTransaction,
  PublishEscProviderProductInput,
  PublishEscProviderProductResult,
} from "./esc-publication-types";

type EscPublicationClock = { now(): Date };

function requiredHumanString(field: DraftField<string>, fieldName: string) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new EscPublicationError(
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

function mapIdentity(draft: EscProviderProductPublicationDraft) {
  return {
    brand: requiredHumanString(draft.identity.brand, "brand"),
    model: requiredHumanString(draft.identity.model, "model"),
    slug: requiredHumanString(draft.identity.slug, "slug"),
    description: optionalHumanNullableString(draft.identity.description),
    imageUrl: optionalHumanNullableString(draft.identity.imageUrl),
  };
}

function mapDraftError(error: unknown): never {
  if (error instanceof EscPublicationError) throw error;
  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new EscPublicationError(
          "draft-not-ready",
          "Le brouillon de publication ESC est incomplet.",
        );
      case "unsupported-category":
        throw new EscPublicationError(
          "unsupported-category",
          "Seuls les produits esc peuvent être publiés par ce service.",
        );
      case "unsupported-version":
        throw new EscPublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
        );
    }
  }
  throw error;
}

function assertReady(draft: EscProviderProductPublicationDraft) {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new EscPublicationError(
      "draft-not-ready",
      "Le brouillon de publication ESC est incomplet.",
    );
  }
  try {
    return validateReadyEscDraftSpecifications(draft);
  } catch (error) {
    return mapDraftError(error);
  }
}

function qualityNote(codes: readonly EscPublicationQualityWarningCode[]) {
  const normalized = [...new Set(codes)].sort();
  return normalized.length
    ? `quality-warnings-acknowledged:${normalized.join(",")}`
    : null;
}

type PreparedEscPublication = {
  identity: ReturnType<typeof mapIdentity>;
  specifications: EscSpecifications;
  acknowledgedWarningCodes: readonly EscPublicationQualityWarningCode[];
};

const adapter = {
  category: "esc",
  loadSource({ transaction, providerProductId }) {
    return loadEscPublicationSource({ reader: transaction, providerProductId });
  },
  preparePublication({ source, input }) {
    const providerProduct = toEscPublicationDraftProviderProduct({
      providerProduct: source.providerProduct,
      providerProductId: input.providerProductId,
    });
    if (source.providerProduct.reviewStatus !== "approved") {
      throw new EscPublicationError(
        "review-not-approved",
        "Le produit fournisseur doit être approuvé avant publication.",
      );
    }
    const extraction = narrowEscPublicationExtraction(source.extraction);
    const draft = (() => {
      try {
        return prepareEscPublicationDraft({
          providerProduct,
          extraction,
          overrides: input.overrides,
        });
      } catch (error) {
        return mapDraftError(error);
      }
    })();
    const specifications = assertReady(draft);
    const quality = evaluateEscPublicationQuality({
      providerTitle: source.providerProduct.title,
      classification: source.providerProduct.classification,
      draft,
      extraction,
      acknowledgedWarnings: input.acknowledgedQualityWarnings ?? [],
    });
    if (quality.blockers.length) {
      throw new EscPublicationError(
        "quality-blocked",
        "La qualité du brouillon bloque la publication.",
      );
    }
    if (quality.staleAcknowledgements.length) {
      throw new EscPublicationError(
        "stale-quality-acknowledgement",
        "Des acquittements qualité ne correspondent plus au brouillon courant.",
      );
    }
    if (quality.unacknowledgedWarnings.length) {
      throw new EscPublicationError(
        "quality-warning-unacknowledged",
        "Des avertissements qualité doivent être confirmés.",
      );
    }
    if (!quality.canProceedToPublicationValidation) {
      throw new EscPublicationError(
        "draft-not-ready",
        "Le brouillon ESC n'est pas prêt pour validation de publication.",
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
    return transaction.getPublicCategoryBySlug({ slug: "esc" });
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
      category: "esc",
      slug: publicComponent.slug,
      publicationStatus: "published",
      componentCatalogStatus: publicComponent.catalogStatus,
      acknowledgedWarningCodes: prepared.acknowledgedWarningCodes,
      changed: publicationChanged,
    };
  },
} satisfies ComponentPublicationAdapter<
  EscPublicationTransaction,
  PublishEscProviderProductInput,
  EscPublicationSource,
  PreparedEscPublication,
  EscSpecifications,
  PublishEscProviderProductResult
>;

export async function publishEscProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: EscPublicationRepository;
  input: PublishEscProviderProductInput;
  clock?: EscPublicationClock;
}): Promise<PublishEscProviderProductResult> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter,
      input,
      clock,
    });
  } catch (error) {
    throw toEscPublicationError(error);
  }
}
