import {
  ProviderProductPublicationError,
} from "../provider-product-publication/provider-product-publication-errors";
import type {
  ProviderProductPublication,
} from "../provider-product-publication/provider-product-publication-types";
import type {
  ComponentPublicationAdapter,
} from "./component-publication-adapter";
import {
  ComponentPublicationError,
  toSafeComponentPublicationRepositoryError,
} from "./component-publication-errors";
import type {
  ComponentPublicationClock,
  ComponentPublicationRepository,
  ComponentPublicationTransaction,
} from "./component-publication-types";

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new ComponentPublicationError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  return normalized;
}

function assertNoBlockingPublication(
  publication: ProviderProductPublication | null,
) {
  if (!publication) {
    return;
  }

  switch (publication.publicationStatus) {
    case "published":
      throw new ComponentPublicationError(
        "publication-already-published",
        "Le produit fournisseur est déjà publié.",
      );
    case "withdrawn":
      throw new ComponentPublicationError(
        "publication-withdrawn",
        "La republication d'une publication retirée n'est pas supportée.",
      );
    case "unpublished":
      if (publication.publicComponentId) {
        throw new ComponentPublicationError(
          "publication-already-linked",
          "Une liaison composant public existe déjà.",
        );
      }
      return;
  }

  throw new ComponentPublicationError(
    "invalid-publication-state",
    "État de publication fournisseur incohérent.",
  );
}

async function publishThroughFoundation<
  TTransaction extends ComponentPublicationTransaction,
>({
  transaction,
  providerProductId,
  publicComponentId,
  publishedAt,
  note,
}: {
  transaction: TTransaction;
  providerProductId: string;
  publicComponentId: string;
  publishedAt: Date;
  note: string | null;
}) {
  try {
    return await transaction.publishProviderProduct({
      providerProductId,
      publicComponentId,
      publishedAt,
      note,
    });
  } catch (error) {
    if (error instanceof ComponentPublicationError) {
      throw error;
    }

    if (error instanceof ProviderProductPublicationError) {
      throw new ComponentPublicationError(
        "publication-foundation-failed",
        "Publication du composant impossible.",
      );
    }

    throw new ComponentPublicationError(
      "publication-foundation-failed",
      "Publication du composant impossible.",
    );
  }
}

export async function publishProviderProductComponent<
  TTransaction extends ComponentPublicationTransaction,
  TInput extends {
    providerProductId: string;
    structuredSourceRevision?: number;
  },
  TSource,
  TPrepared,
  TSpecifications,
  TResult,
>({
  repository,
  adapter,
  input,
  clock = { now: () => new Date() },
}: {
  repository: ComponentPublicationRepository<TTransaction>;
  adapter: ComponentPublicationAdapter<
    TTransaction,
    TInput,
    TSource,
    TPrepared,
    TSpecifications,
    TResult
  >;
  input: TInput;
  clock?: ComponentPublicationClock;
}): Promise<TResult> {
  const providerProductId = normalizeProviderProductId(input.providerProductId);

  try {
    return await repository.withTransaction(async (transaction) => {
      const providerLocked = await transaction.lockProviderProductForPublication({
        providerProductId,
      });

      if (!providerLocked) {
        throw new ComponentPublicationError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        );
      }

      let structuredSpecSourceEventId: string | null = null;
      const attachStructuredSpecSourceEvent =
        transaction.attachStructuredSpecSourceEvent;

      if (input.structuredSourceRevision !== undefined) {
        if (
          !transaction.getStructuredSpecSourceEvent ||
          !attachStructuredSpecSourceEvent
        ) {
          throw new ComponentPublicationError(
            "repository-error",
            "Contrôle de révision de la source structurée indisponible.",
          );
        }

        const currentEvent =
          await transaction.getStructuredSpecSourceEvent({
            providerProductId,
            category: adapter.category,
          });

        if (currentEvent?.revision !== input.structuredSourceRevision) {
          throw new ComponentPublicationError(
            "stale-structured-source-revision",
            "Les données techniques ont changé. Recalculez l’aperçu avant de publier.",
          );
        }

        structuredSpecSourceEventId = currentEvent.id;
      }

      const source = await adapter.loadSource({
        transaction,
        providerProductId,
        input,
      });

      if (!source) {
        throw new ComponentPublicationError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        );
      }

      const existingPublication =
        await transaction.getPublicationByProviderProductId({
          providerProductId,
        });

      assertNoBlockingPublication(existingPublication);

      const prepared = await adapter.preparePublication({ source, input });
      const slug = adapter.getSlug(prepared).trim();

      if (!slug) {
        throw new ComponentPublicationError("invalid-input", "Slug invalide.");
      }

      const category = await adapter.getPublicCategory({ transaction });

      if (!category || category.slug !== adapter.category) {
        throw new ComponentPublicationError(
          "public-category-not-found",
          "Catégorie publique introuvable.",
        );
      }

      const slugConflict = await transaction.findPublicComponentSlugConflict({
        slug,
      });

      if (slugConflict) {
        throw new ComponentPublicationError(
          "slug-conflict",
          "Un composant public utilise déjà ce slug.",
        );
      }

      const createdAt = clock.now();
      const publicComponent = await adapter.createPublicComponent({
        transaction,
        input: adapter.toPublicComponentInsert({
          prepared,
          categoryId: category.id,
          now: createdAt,
        }),
      });
      if (transaction.publishComponentMarketOffers) {
        await transaction.publishComponentMarketOffers({
          providerProductId,
          publicComponentId: publicComponent.id,
          publishedAt: createdAt,
        });
      }

      const publicationResult = await publishThroughFoundation({
        transaction,
        providerProductId,
        publicComponentId: publicComponent.id,
        publishedAt: createdAt,
        note: adapter.getPublicationNote({ prepared, input }),
      });

      if (
        publicationResult.currentStatus !== "published" ||
        publicationResult.currentPublicComponentId !== publicComponent.id
      ) {
        throw new ComponentPublicationError(
          "publication-foundation-failed",
          "Publication du composant impossible.",
        );
      }

      if (structuredSpecSourceEventId !== null) {
        if (
          !attachStructuredSpecSourceEvent ||
          !(await attachStructuredSpecSourceEvent({
            publicationId: publicationResult.publicationId,
            providerProductId,
            structuredSpecSourceEventId,
          }))
        ) {
          throw new ComponentPublicationError(
            "repository-error",
            "Traçabilité de la révision publiée impossible.",
          );
        }
      }

      return adapter.toPublicResult({
        providerProductId,
        publicationId: publicationResult.publicationId,
        publicComponent,
        prepared,
        publicationChanged: publicationResult.changed,
      });
    });
  } catch (error) {
    throw toSafeComponentPublicationRepositoryError(
      error,
      "Transaction de publication impossible.",
    );
  }
}
