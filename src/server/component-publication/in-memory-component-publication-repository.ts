import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication/provider-product-publication-types";
import type {
  ComponentPublicationPublicCategory,
  ComponentPublicationPublicComponent,
  ComponentPublicationPublicComponentInsert,
  ComponentPublicationRepository,
  ComponentPublicationSlugConflict,
  ComponentPublicationTransaction,
} from "./component-publication-types";
import { ComponentPublicationError } from "./component-publication-errors";

export type ComponentPublicationMemoryTransaction<
  TSource,
  TSpecifications,
> = ComponentPublicationTransaction & {
  getPublicationSource(input: {
    providerProductId: string;
  }): Promise<TSource | null>;
  getPublicCategoryBySlug(input: {
    slug: BuilderComponentRouteSlug;
  }): Promise<ComponentPublicationPublicCategory | null>;
  createPublicComponent(
    input: ComponentPublicationPublicComponentInsert<TSpecifications>,
  ): Promise<ComponentPublicationPublicComponent<TSpecifications>>;
};

type FailureMode = "component" | "publication" | "event" | "repository" | null;

type MemoryState<TSource, TSpecifications> = {
  sources: TSource[];
  sourceId: (source: TSource) => string;
  categories: ComponentPublicationPublicCategory[];
  components: ComponentPublicationPublicComponent<TSpecifications>[];
  slugConflicts: ComponentPublicationSlugConflict[];
  publications: ProviderProductPublication[];
  events: ProviderProductPublicationEvent[];
  nextComponentId: number;
  nextPublicationId: number;
  nextEventId: number;
};

function cloneDate(date: Date | null) {
  return date ? new Date(date) : null;
}

function clonePublication(publication: ProviderProductPublication) {
  return {
    ...publication,
    createdAt: new Date(publication.createdAt),
    updatedAt: new Date(publication.updatedAt),
    publishedAt: cloneDate(publication.publishedAt),
    withdrawnAt: cloneDate(publication.withdrawnAt),
  };
}

function cloneEvent(event: ProviderProductPublicationEvent) {
  return { ...event, createdAt: new Date(event.createdAt) };
}

function cloneComponent<TSpecifications>(
  component: ComponentPublicationPublicComponent<TSpecifications>,
) {
  return {
    ...component,
    specifications:
      typeof component.specifications === "object" &&
      component.specifications !== null
        ? { ...component.specifications }
        : component.specifications,
  };
}

function cloneState<TSource, TSpecifications>(
  state: MemoryState<TSource, TSpecifications>,
): MemoryState<TSource, TSpecifications> {
  return {
    sources: state.sources.map((source) =>
      typeof source === "object" && source !== null ? { ...source } : source,
    ) as TSource[],
    sourceId: state.sourceId,
    categories: state.categories.map((category) => ({ ...category })),
    components: state.components.map(cloneComponent),
    slugConflicts: state.slugConflicts.map((conflict) => ({ ...conflict })),
    publications: state.publications.map(clonePublication),
    events: state.events.map(cloneEvent),
    nextComponentId: state.nextComponentId,
    nextPublicationId: state.nextPublicationId,
    nextEventId: state.nextEventId,
  };
}

export function createInMemoryComponentPublicationRepository<
  TSource,
  TSpecifications,
>({
  sources = [],
  sourceId,
  categories = [],
  components = [],
  slugConflicts = [],
  publications = [],
  events = [],
  failAfterComponentCreate = null,
}: {
  sources?: readonly TSource[];
  sourceId: (source: TSource) => string;
  categories?: readonly ComponentPublicationPublicCategory[];
  components?: readonly ComponentPublicationPublicComponent<TSpecifications>[];
  slugConflicts?: readonly ComponentPublicationSlugConflict[];
  publications?: readonly ProviderProductPublication[];
  events?: readonly ProviderProductPublicationEvent[];
  failAfterComponentCreate?: FailureMode;
}) {
  let state: MemoryState<TSource, TSpecifications> = {
    sources: sources.map((source) =>
      typeof source === "object" && source !== null ? { ...source } : source,
    ) as TSource[],
    sourceId,
    categories: categories.map((category) => ({ ...category })),
    components: components.map(cloneComponent),
    slugConflicts: slugConflicts.map((conflict) => ({ ...conflict })),
    publications: publications.map(clonePublication),
    events: events.map(cloneEvent),
    nextComponentId: 1,
    nextPublicationId: 1,
    nextEventId: 1,
  };
  const operationLog: string[] = [];

  const repository: ComponentPublicationRepository<
    ComponentPublicationMemoryTransaction<TSource, TSpecifications>
  > = {
    async withTransaction(operation) {
      if (failAfterComponentCreate === "repository") {
        throw new ComponentPublicationError(
          "repository-error",
          "Transaction de publication impossible.",
        );
      }

      const transactionState = cloneState(state);
      const transaction: ComponentPublicationMemoryTransaction<
        TSource,
        TSpecifications
      > = {
        publicationRepository: {
          async getPublicationByProviderProductId(input) {
            operationLog.push("read-publication");
            return (
              transactionState.publications.find(
                (publication) =>
                  publication.providerProductId === input.providerProductId,
              ) ?? null
            );
          },
          async getPublicationById(input) {
            return (
              transactionState.publications.find(
                (publication) => publication.id === input.publicationId,
              ) ?? null
            );
          },
          async getPublicationHistory(input) {
            return transactionState.events.filter(
              (event) => event.publicationId === input.publicationId,
            );
          },
          async changePublicationStatus() {
            throw new ComponentPublicationError(
              "publication-foundation-failed",
              "Use publishProviderProduct in component publication memory repository.",
            );
          },
        },
        async lockProviderProductForPublication(input) {
          operationLog.push("lock-provider");
          return transactionState.sources.some(
            (source) => transactionState.sourceId(source) === input.providerProductId,
          );
        },
        async getPublicationSource(input) {
          operationLog.push("read-source");
          return (
            transactionState.sources.find(
              (source) => transactionState.sourceId(source) === input.providerProductId,
            ) ?? null
          );
        },
        async getPublicationByProviderProductId(input) {
          return this.publicationRepository.getPublicationByProviderProductId(input);
        },
        async getPublicCategoryBySlug(input) {
          operationLog.push("read-category");
          return (
            transactionState.categories.find(
              (category) => category.slug === input.slug,
            ) ?? null
          );
        },
        async findPublicComponentSlugConflict(input) {
          operationLog.push("slug-check");
          const explicitConflict = transactionState.slugConflicts.find(
            (conflict) => conflict.slug === input.slug,
          );

          if (explicitConflict) {
            return { ...explicitConflict };
          }

          const component = transactionState.components.find(
            (candidate) => candidate.slug === input.slug,
          );

          return component ? { id: component.id, slug: component.slug } : null;
        },
        async createPublicComponent(input) {
          operationLog.push("create-component");

          if (
            transactionState.slugConflicts.some(
              (conflict) => conflict.slug === input.slug,
            ) ||
            transactionState.components.some(
              (component) => component.slug === input.slug,
            )
          ) {
            throw new ComponentPublicationError(
              "slug-conflict",
              "Un composant public utilise déjà ce slug.",
            );
          }

          const component: ComponentPublicationPublicComponent<TSpecifications> = {
            id: `component-${transactionState.nextComponentId}`,
            categoryId: input.categoryId,
            brand: input.brand,
            model: input.model,
            slug: input.slug,
            description: input.description,
            imageUrl: input.imageUrl,
            specifications:
              typeof input.specifications === "object" &&
              input.specifications !== null
                ? { ...input.specifications }
                : input.specifications,
            priceCents: null,
            catalogStatus: "active",
            withdrawnAt: null,
          };
          transactionState.nextComponentId += 1;
          transactionState.components.push(component);

          if (failAfterComponentCreate === "component") {
            throw new ComponentPublicationError(
              "public-component-insert-failed",
              "Création du composant public impossible.",
            );
          }

          return cloneComponent(component);
        },
        async publishProviderProduct(input) {
          operationLog.push("publish");

          if (failAfterComponentCreate === "publication") {
            throw new Error("postgres://user:secret@remote.example/db SQL failed");
          }

          let publication = transactionState.publications.find(
            (candidate) =>
              candidate.providerProductId === input.providerProductId,
          );
          const previousStatus = publication?.publicationStatus ?? null;
          const previousPublicComponentId = publication?.publicComponentId ?? null;

          if (!publication) {
            publication = {
              id: `publication-${transactionState.nextPublicationId}`,
              providerProductId: input.providerProductId,
              publicComponentId: input.publicComponentId,
              publicationStatus: "published",
              createdAt: input.publishedAt,
              updatedAt: input.publishedAt,
              publishedAt: input.publishedAt,
              withdrawnAt: null,
            };
            transactionState.nextPublicationId += 1;
            transactionState.publications.push(publication);
          } else {
            publication.publicComponentId = input.publicComponentId;
            publication.publicationStatus = "published";
            publication.updatedAt = input.publishedAt;
            publication.publishedAt = input.publishedAt;
            publication.withdrawnAt = null;
          }

          if (failAfterComponentCreate === "event") {
            throw new Error("postgres://user:secret@remote.example/db SQL failed");
          }

          const eventId = `publication-event-${transactionState.nextEventId}`;
          transactionState.nextEventId += 1;
          transactionState.events.push({
            id: eventId,
            publicationId: publication.id,
            providerProductId: input.providerProductId,
            previousStatus,
            nextStatus: "published",
            previousPublicComponentId,
            nextPublicComponentId: input.publicComponentId,
            note: input.note,
            createdAt: input.publishedAt,
          });

          return {
            providerProductId: input.providerProductId,
            publicationId: publication.id,
            previousStatus,
            currentStatus: "published",
            previousPublicComponentId,
            currentPublicComponentId: input.publicComponentId,
            changed: true,
            eventId,
          };
        },
      };

      const result = await operation(transaction);
      state = transactionState;

      return result;
    },
  };

  return {
    repository,
    get components() {
      return state.components.map(cloneComponent);
    },
    get publications() {
      return state.publications.map(clonePublication);
    },
    get events() {
      return state.events.map(cloneEvent);
    },
    get operationLog() {
      return [...operationLog];
    },
  };
}
