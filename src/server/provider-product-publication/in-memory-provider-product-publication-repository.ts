import { ProviderProductPublicationError } from "./provider-product-publication-errors";
import type {
  ChangeProviderProductPublicationRepositoryInput,
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationProviderProduct,
  ProviderProductPublicationPublicComponent,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "./provider-product-publication-types";

function clonePublication(
  publication: ProviderProductPublication,
): ProviderProductPublication {
  return {
    ...publication,
    createdAt: new Date(publication.createdAt),
    updatedAt: new Date(publication.updatedAt),
    publishedAt: publication.publishedAt
      ? new Date(publication.publishedAt)
      : null,
    withdrawnAt: publication.withdrawnAt
      ? new Date(publication.withdrawnAt)
      : null,
  };
}

function cloneEvent(
  event: ProviderProductPublicationEvent,
): ProviderProductPublicationEvent {
  return {
    ...event,
    createdAt: new Date(event.createdAt),
  };
}

function cloneProviderProduct(
  product: ProviderProductPublicationProviderProduct,
): ProviderProductPublicationProviderProduct {
  return { ...product };
}

function clonePublicComponent(
  component: ProviderProductPublicationPublicComponent,
): ProviderProductPublicationPublicComponent {
  return { ...component };
}

function getLinkValue({
  input,
  existing,
}: {
  input: ChangeProviderProductPublicationRepositoryInput;
  existing: ProviderProductPublication | null;
}) {
  switch (input.publicComponentLinkChange.mode) {
    case "replace":
      return input.publicComponentLinkChange.value;
    case "clear":
      return null;
    case "preserve":
      return existing?.publicComponentId ?? null;
  }
}

function getNextStateDates({
  existing,
  input,
}: {
  existing: ProviderProductPublication | null;
  input: ChangeProviderProductPublicationRepositoryInput;
}) {
  switch (input.nextStatus) {
    case "unpublished":
      return {
        publishedAt: null,
        withdrawnAt: null,
      };
    case "published":
      return {
        publishedAt: input.changedAt,
        withdrawnAt: null,
      };
    case "withdrawn":
      return {
        publishedAt: existing?.publishedAt ?? null,
        withdrawnAt: input.changedAt,
      };
  }
}

export function createInMemoryProviderProductPublicationRepository({
  providerProducts = [],
  publicComponents = [],
  publications = [],
  events = [],
  failWithUnknownRepositoryError = false,
}: {
  providerProducts?: ProviderProductPublicationProviderProduct[];
  publicComponents?: ProviderProductPublicationPublicComponent[];
  publications?: ProviderProductPublication[];
  events?: ProviderProductPublicationEvent[];
  failWithUnknownRepositoryError?: boolean;
} = {}) {
  let nextPublicationId = 1;
  let nextEventId = 1;
  let shouldFailWithUnknownRepositoryError = failWithUnknownRepositoryError;
  const providerProductStore = new Map(
    providerProducts.map((product) => [product.id, cloneProviderProduct(product)]),
  );
  const publicComponentStore = new Map(
    publicComponents.map((component) => [
      component.id,
      clonePublicComponent(component),
    ]),
  );
  const publicationStore = new Map(
    publications.map((publication) => [
      publication.providerProductId,
      clonePublication(publication),
    ]),
  );
  const eventStore = events.map(cloneEvent);

  function assertRepositoryAvailable() {
    if (shouldFailWithUnknownRepositoryError) {
      throw new Error("raw publication repository failure");
    }
  }

  function createPublicationId() {
    const id = `publication-${nextPublicationId}`;
    nextPublicationId += 1;
    return id;
  }

  function createEventId() {
    const id = `publication-event-${nextEventId}`;
    nextEventId += 1;
    return id;
  }

  function getPublicationByIdValue(publicationId: string) {
    return Array.from(publicationStore.values()).find(
      (publication) => publication.id === publicationId,
    );
  }

  function assertCanUsePublicComponent(publicComponentId: string | null) {
    if (publicComponentId && !publicComponentStore.has(publicComponentId)) {
      throw new ProviderProductPublicationError(
        "not-found",
        "Composant public introuvable.",
      );
    }
  }

  function assertCanPublish({
    product,
    publicComponentId,
  }: {
    product: ProviderProductPublicationProviderProduct;
    publicComponentId: string | null;
  }) {
    if (product.reviewStatus !== "approved") {
      throw new ProviderProductPublicationError(
        "invalid-input",
        "Le produit fournisseur doit être approuvé avant publication.",
      );
    }

    if (!product.reviewedCategory) {
      throw new ProviderProductPublicationError(
        "invalid-input",
        "La catégorie revue est requise avant publication.",
      );
    }

    if (!publicComponentId) {
      throw new ProviderProductPublicationError(
        "invalid-input",
        "Un composant public est requis pour publier.",
      );
    }

    const component = publicComponentStore.get(publicComponentId);

    if (!component) {
      throw new ProviderProductPublicationError(
        "not-found",
        "Composant public introuvable.",
      );
    }

    if (component.categorySlug !== product.reviewedCategory) {
      throw new ProviderProductPublicationError(
        "invalid-input",
        "La catégorie du composant public ne correspond pas à la catégorie revue.",
      );
    }
  }

  function buildChangedPublication({
    existing,
    input,
    publicComponentId,
  }: {
    existing: ProviderProductPublication | null;
    input: ChangeProviderProductPublicationRepositoryInput;
    publicComponentId: string | null;
  }): ProviderProductPublication {
    const dates = getNextStateDates({ existing, input });

    return {
      id: existing?.id ?? createPublicationId(),
      providerProductId: input.providerProductId,
      publicComponentId,
      publicationStatus: input.nextStatus,
      createdAt: existing?.createdAt ?? input.changedAt,
      updatedAt: input.changedAt,
      publishedAt: dates.publishedAt,
      withdrawnAt: dates.withdrawnAt,
    };
  }

  const repository: ProviderProductPublicationRepository = {
    async getPublicationByProviderProductId(input) {
      assertRepositoryAvailable();

      const publication = publicationStore.get(input.providerProductId);

      return publication ? clonePublication(publication) : null;
    },

    async getPublicationById(input) {
      assertRepositoryAvailable();

      const publication = getPublicationByIdValue(input.publicationId);

      return publication ? clonePublication(publication) : null;
    },

    async getPublicationHistory(input) {
      assertRepositoryAvailable();

      return eventStore
        .filter((event) => event.publicationId === input.publicationId)
        .sort((left, right) => {
          const createdComparison =
            left.createdAt.getTime() - right.createdAt.getTime();

          if (createdComparison !== 0) {
            return createdComparison;
          }

          return left.id.localeCompare(right.id);
        })
        .map(cloneEvent);
    },

    async changePublicationStatus(input) {
      try {
        assertRepositoryAvailable();

        const product = providerProductStore.get(input.providerProductId);

        if (!product) {
          throw new ProviderProductPublicationError(
            "not-found",
            "Produit fournisseur introuvable.",
          );
        }

        if (
          input.nextStatus !== "unpublished" &&
          input.publicComponentLinkChange.mode === "clear"
        ) {
          throw new ProviderProductPublicationError(
            "invalid-input",
            "La liaison composant ne peut être supprimée que pour unpublished.",
          );
        }

        const existing = publicationStore.get(input.providerProductId) ?? null;
        const nextPublicComponentId = getLinkValue({ input, existing });

        assertCanUsePublicComponent(nextPublicComponentId);

        if (input.nextStatus === "published") {
          assertCanPublish({
            product,
            publicComponentId: nextPublicComponentId,
          });
        }

        if (
          existing &&
          existing.publicationStatus === input.nextStatus &&
          existing.publicComponentId === nextPublicComponentId
        ) {
          return {
            providerProductId: input.providerProductId,
            publicationId: existing.id,
            previousStatus: existing.publicationStatus,
            currentStatus: existing.publicationStatus,
            previousPublicComponentId: existing.publicComponentId,
            currentPublicComponentId: existing.publicComponentId,
            changed: false,
            eventId: null,
          };
        }

        const changedPublication = buildChangedPublication({
          existing,
          input,
          publicComponentId: nextPublicComponentId,
        });
        const event: ProviderProductPublicationEvent = {
          id: createEventId(),
          publicationId: changedPublication.id,
          providerProductId: input.providerProductId,
          previousStatus: existing?.publicationStatus ?? null,
          nextStatus: input.nextStatus,
          previousPublicComponentId: existing?.publicComponentId ?? null,
          nextPublicComponentId,
          note: input.note,
          createdAt: input.changedAt,
        };

        publicationStore.set(
          input.providerProductId,
          clonePublication(changedPublication),
        );
        eventStore.push(cloneEvent(event));

        return {
          providerProductId: input.providerProductId,
          publicationId: changedPublication.id,
          previousStatus: existing?.publicationStatus ?? null,
          currentStatus: changedPublication.publicationStatus,
          previousPublicComponentId: existing?.publicComponentId ?? null,
          currentPublicComponentId: changedPublication.publicComponentId,
          changed: true,
          eventId: event.id,
        } satisfies ProviderProductPublicationResult;
      } catch (error) {
        if (error instanceof ProviderProductPublicationError) {
          throw error;
        }

        throw new ProviderProductPublicationError(
          "repository-error",
          "Mutation de publication fournisseur impossible.",
        );
      }
    },
  };

  return {
    repository,
    failWithUnknownRepositoryError() {
      shouldFailWithUnknownRepositoryError = true;
    },
    get providerProducts() {
      return Array.from(providerProductStore.values()).map(cloneProviderProduct);
    },
    get publicComponents() {
      return Array.from(publicComponentStore.values()).map(clonePublicComponent);
    },
    get publications() {
      return Array.from(publicationStore.values()).map(clonePublication);
    },
    get events() {
      return eventStore.map(cloneEvent);
    },
  };
}
