import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ComponentPublicationAdapter } from "../component-publication";
import { publishProviderProductComponent } from "../component-publication";
import type { DraftField } from "../provider-publication-readiness/provider-publication-draft-types";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import type { GenericPublicationCategoryConfig } from "./generic-component-publication-config";
import {
  prepareGenericPublicationDraft,
  validateReadyGenericDraftSpecifications,
  type GenericProviderProductPublicationDraft,
} from "./generic-component-publication-draft";
import {
  evaluateGenericPublicationQuality,
  type GenericPublicationQualityWarningCode,
} from "./generic-component-publication-quality";
import {
  GenericPublicationError,
  toGenericPublicationError,
} from "./generic-component-publication-errors";
import {
  loadGenericPublicationSource,
  narrowGenericPublicationExtraction,
  toGenericPublicationDraftProviderProduct,
} from "./generic-component-publication-source";
import type {
  GenericPublicationRepository,
  GenericPublicationSource,
  GenericPublicationTransaction,
  PublishGenericProviderProductInput,
  PublishGenericProviderProductResult,
} from "./generic-component-publication-types";

type GenericPublicationClock = { now(): Date };

function requiredHumanString(
  field: DraftField<string>,
  fieldName: string,
  categoryDisplayName: string,
) {
  if (field.status !== "confirmed" || field.source !== "human") {
    throw new GenericPublicationError(
      "draft-not-ready",
      `${fieldName} must be confirmed by a human before publication.`,
      categoryDisplayName,
    );
  }

  return field.value;
}

function optionalHumanNullableString(field: DraftField<string | null>): string | null {
  return field.status === "confirmed" && field.source === "human" ? field.value : null;
}

function mapDraftIdentity<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  draft: GenericProviderProductPublicationDraft<TCategory, TSpecs>,
) {
  return {
    brand: requiredHumanString(draft.identity.brand, "brand", config.categoryDisplayName),
    model: requiredHumanString(draft.identity.model, "model", config.categoryDisplayName),
    slug: requiredHumanString(draft.identity.slug, "slug", config.categoryDisplayName),
    description: optionalHumanNullableString(draft.identity.description),
    imageUrl: optionalHumanNullableString(draft.identity.imageUrl),
  };
}

function mapDraftError(
  error: unknown,
  categoryDisplayName: string,
  category: string,
): never {
  if (error instanceof GenericPublicationError) {
    throw error;
  }

  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        throw new GenericPublicationError(
          "draft-not-ready",
          `Le brouillon de publication ${categoryDisplayName} est incomplet.`,
          categoryDisplayName,
        );
      case "unsupported-category":
        throw new GenericPublicationError(
          "unsupported-category",
          `Seuls les produits ${category} peuvent être publiés par ce service.`,
          categoryDisplayName,
        );
      case "unsupported-version":
        throw new GenericPublicationError(
          "invalid-database-data",
          "Version d'extraction de specs non supportée.",
          categoryDisplayName,
        );
    }
  }

  throw error;
}

function assertDraftReady<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  draft: GenericProviderProductPublicationDraft<TCategory, TSpecs>,
): TSpecs {
  if (draft.readiness.status !== "ready-for-publication-validation") {
    throw new GenericPublicationError(
      "draft-not-ready",
      `Le brouillon de publication ${config.categoryDisplayName} est incomplet.`,
      config.categoryDisplayName,
    );
  }

  try {
    return validateReadyGenericDraftSpecifications(config, draft);
  } catch (error) {
    return mapDraftError(error, config.categoryDisplayName, config.category);
  }
}

function createQualityWarningNote(codes: readonly GenericPublicationQualityWarningCode[]) {
  const normalizedCodes = [...new Set(codes)].sort();

  return normalizedCodes.length > 0
    ? `quality-warnings-acknowledged:${normalizedCodes.join(",")}`
    : null;
}

type PreparedGenericPublication<TSpecs> = {
  identity: ReturnType<typeof mapDraftIdentity>;
  specifications: TSpecs;
  acknowledgedWarningCodes: readonly GenericPublicationQualityWarningCode[];
};

export function createGenericPublicationAdapter<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
): ComponentPublicationAdapter<
  GenericPublicationTransaction<TCategory, TSpecs>,
  PublishGenericProviderProductInput<TSpecs>,
  GenericPublicationSource<TCategory, TSpecs>,
  PreparedGenericPublication<TSpecs>,
  TSpecs,
  PublishGenericProviderProductResult<TCategory>
> {
  return {
    category: config.category,
    loadSource({ transaction, providerProductId }) {
      return loadGenericPublicationSource(config, {
        reader: transaction,
        providerProductId,
      });
    },
    preparePublication({ source, input }) {
      const providerProduct = toGenericPublicationDraftProviderProduct(config, {
        providerProduct: source.providerProduct,
        providerProductId: input.providerProductId,
      });

      if (source.providerProduct.reviewStatus !== "approved") {
        throw new GenericPublicationError(
          "review-not-approved",
          "Le produit fournisseur doit être approuvé avant publication.",
          config.categoryDisplayName,
        );
      }

      const extraction = narrowGenericPublicationExtraction(config, source.extraction);
      const draft = (() => {
        try {
          return prepareGenericPublicationDraft(config, {
            providerProduct,
            extraction,
            overrides: input.overrides,
          });
        } catch (error) {
          return mapDraftError(error, config.categoryDisplayName, config.category);
        }
      })();
      const specifications = assertDraftReady(config, draft);
      const qualityAssessment = evaluateGenericPublicationQuality(config, {
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings: input.acknowledgedQualityWarnings ?? [],
      });

      if (qualityAssessment.blockers.length > 0) {
        throw new GenericPublicationError(
          "quality-blocked",
          "La qualité du brouillon bloque la publication.",
          config.categoryDisplayName,
        );
      }

      if (qualityAssessment.staleAcknowledgements.length > 0) {
        throw new GenericPublicationError(
          "stale-quality-acknowledgement",
          "Des acquittements qualité ne correspondent plus au brouillon courant.",
          config.categoryDisplayName,
        );
      }

      if (qualityAssessment.unacknowledgedWarnings.length > 0) {
        throw new GenericPublicationError(
          "quality-warning-unacknowledged",
          "Des avertissements qualité doivent être confirmés.",
          config.categoryDisplayName,
        );
      }

      if (!qualityAssessment.canProceedToPublicationValidation) {
        throw new GenericPublicationError(
          "draft-not-ready",
          `Le brouillon ${config.categoryDisplayName} n'est pas prêt pour validation de publication.`,
          config.categoryDisplayName,
        );
      }

      return {
        identity: mapDraftIdentity(config, draft),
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
      return transaction.getPublicCategoryBySlug({ slug: config.category });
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
    toPublicResult({ providerProductId, publicationId, publicComponent, prepared, publicationChanged }) {
      return {
        providerProductId,
        publicComponentId: publicComponent.id,
        publicationId,
        category: config.category,
        slug: publicComponent.slug,
        publicationStatus: "published",
        componentCatalogStatus: publicComponent.catalogStatus,
        acknowledgedWarningCodes: prepared.acknowledgedWarningCodes,
        changed: publicationChanged,
      };
    },
  };
}

export async function publishGenericProviderProduct<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  {
    repository,
    input,
    clock = { now: () => new Date() },
  }: {
    repository: GenericPublicationRepository<TCategory, TSpecs>;
    input: PublishGenericProviderProductInput<TSpecs>;
    clock?: GenericPublicationClock;
  },
): Promise<PublishGenericProviderProductResult<TCategory>> {
  try {
    return await publishProviderProductComponent({
      repository,
      adapter: createGenericPublicationAdapter(config),
      input,
      clock,
    });
  } catch (error) {
    throw toGenericPublicationError(config.categoryDisplayName, error);
  }
}
