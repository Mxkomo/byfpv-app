import type { PropellerSpecifications } from "../../features/catalog/propeller-specifications";
import { createInMemoryProviderPublicationReadinessRepository } from "../provider-publication-readiness";
import type {
  InMemoryProviderPublicationReadinessSource,
} from "../provider-publication-readiness";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationResult,
} from "../provider-product-publication";
import { PropellerPublicationError } from "./propeller-publication-errors";
import type {
  CreatePropellerPublicationPublicComponentInput,
  PropellerPublicationPublicCategory,
  PropellerPublicationPublicComponent,
  PropellerPublicationRepository,
  PropellerPublicationSlugConflict,
  PropellerPublicationTransaction,
} from "./propeller-publication-types";

type MemoryState = {
  readinessSources: InMemoryProviderPublicationReadinessSource[];
  categories: PropellerPublicationPublicCategory[];
  components: PropellerPublicationPublicComponent[];
  slugConflicts: PropellerPublicationSlugConflict[];
  publications: ProviderProductPublication[];
  events: ProviderProductPublicationEvent[];
  nextComponentId: number;
  nextPublicationId: number;
  nextEventId: number;
};

function cloneComponent(
  component: PropellerPublicationPublicComponent,
): PropellerPublicationPublicComponent {
  return {
    ...component,
    specifications: { ...component.specifications },
  };
}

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

function cloneEvent(event: ProviderProductPublicationEvent) {
  return {
    ...event,
    createdAt: new Date(event.createdAt),
  };
}

function cloneState(state: MemoryState): MemoryState {
  return {
    readinessSources: state.readinessSources.map((source) => ({
      providerProduct: { ...source.providerProduct },
      extractions: source.extractions?.map((extraction) =>
        extraction.category === "propeller"
          ? {
              ...extraction,
              specifications: { ...extraction.specifications },
            }
          : { ...extraction },
      ),
    })),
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

function createPublicationRepository(
  state: MemoryState,
  failureMode: "publication" | "event" | null,
  operationLog: string[],
) {
  return {
    async getPublicationByProviderProductId(input: { providerProductId: string }) {
      operationLog.push("read-publication");
      return (
        state.publications.find(
          (publication) => publication.providerProductId === input.providerProductId,
        ) ?? null
      );
    },
    async getPublicationById(input: { publicationId: string }) {
      return (
        state.publications.find(
          (publication) => publication.id === input.publicationId,
        ) ?? null
      );
    },
    async getPublicationHistory(input: { publicationId: string }) {
      return state.events.filter((event) => event.publicationId === input.publicationId);
    },
    async changePublicationStatus(): Promise<ProviderProductPublicationResult> {
      throw new PropellerPublicationError(
        "repository-error",
        "Use publishProviderProduct in the propeller publication memory repository.",
      );
    },
    async publish(input: {
      providerProductId: string;
      publicComponentId: string;
      publishedAt: Date;
      note: string | null;
    }): Promise<ProviderProductPublicationResult> {
      operationLog.push("publish");
      if (failureMode === "publication") {
        throw new PropellerPublicationError(
          "repository-error",
          "Publication failure.",
        );
      }

      const source = state.readinessSources.find(
        (candidate) => candidate.providerProduct.id === input.providerProductId,
      );
      const component = state.components.find(
        (candidate) => candidate.id === input.publicComponentId,
      );

      if (!source) {
        throw new PropellerPublicationError("not-found", "Provider not found.");
      }

      if (!component) {
        throw new PropellerPublicationError(
          "repository-error",
          "Component not found.",
        );
      }

      if (
        source.providerProduct.reviewStatus !== "approved" ||
        source.providerProduct.reviewedCategory !== "propeller"
      ) {
        throw new PropellerPublicationError(
          "invalid-input",
          "Provider is not publishable.",
        );
      }

      let publication = state.publications.find(
        (candidate) => candidate.providerProductId === input.providerProductId,
      );
      const previousStatus = publication?.publicationStatus ?? null;
      const previousPublicComponentId = publication?.publicComponentId ?? null;

      if (!publication) {
        publication = {
          id: `publication-${state.nextPublicationId}`,
          providerProductId: input.providerProductId,
          publicComponentId: input.publicComponentId,
          publicationStatus: "published",
          createdAt: input.publishedAt,
          updatedAt: input.publishedAt,
          publishedAt: input.publishedAt,
          withdrawnAt: null,
        };
        state.nextPublicationId += 1;
        state.publications.push(publication);
      } else {
        publication.publicComponentId = input.publicComponentId;
        publication.publicationStatus = "published";
        publication.updatedAt = input.publishedAt;
        publication.publishedAt = input.publishedAt;
        publication.withdrawnAt = null;
      }

      if (failureMode === "event") {
        throw new PropellerPublicationError("repository-error", "Event failure.");
      }

      const eventId = `publication-event-${state.nextEventId}`;
      state.nextEventId += 1;
      state.events.push({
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
}

export function createInMemoryPropellerPublicationRepository({
  readinessSources = [],
  categories = [{ id: "category-propeller", slug: "propeller" }],
  components = [],
  slugConflicts = [],
  publications = [],
  events = [],
  failAfterComponentCreate = null,
}: {
  readinessSources?: InMemoryProviderPublicationReadinessSource[];
  categories?: PropellerPublicationPublicCategory[];
  components?: PropellerPublicationPublicComponent[];
  slugConflicts?: PropellerPublicationSlugConflict[];
  publications?: ProviderProductPublication[];
  events?: ProviderProductPublicationEvent[];
  failAfterComponentCreate?: "publication" | "event" | null;
} = {}) {
  let state: MemoryState = {
    readinessSources,
    categories,
    components,
    slugConflicts,
    publications,
    events,
    nextComponentId: 1,
    nextPublicationId: 1,
    nextEventId: 1,
  };
  const transactions: MemoryState[] = [];
  const operationLog: string[] = [];

  const repository: PropellerPublicationRepository = {
    async withTransaction(operation) {
      const transactionState = cloneState(state);
      transactions.push(transactionState);
      const readinessStore = createInMemoryProviderPublicationReadinessRepository({
        sources: transactionState.readinessSources,
      });
      const publicationRepository = createPublicationRepository(
        transactionState,
        failAfterComponentCreate,
        operationLog,
      );
      const context: PropellerPublicationTransaction = {
        readinessRepository: readinessStore.repository,
        publicationRepository,
        async lockProviderProductForPublication(input) {
          operationLog.push("lock-provider");
          return transactionState.readinessSources.some(
            (source) => source.providerProduct.id === input.providerProductId,
          );
        },
        getPublicationByProviderProductId(input) {
          return publicationRepository.getPublicationByProviderProductId(input);
        },
        async getPublicCategoryBySlug(input) {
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

          if (component) {
            return { id: component.id, slug: component.slug };
          }

          return null;
        },
        async createPublicComponent(
          input: CreatePropellerPublicationPublicComponentInput,
        ) {
          operationLog.push("create-component");
          if (
            transactionState.slugConflicts.some(
              (conflict) => conflict.slug === input.slug,
            ) ||
            transactionState.components.some(
              (component) => component.slug === input.slug,
            )
          ) {
            throw new PropellerPublicationError(
              "slug-conflict",
              "Un composant public utilise déjà ce slug.",
            );
          }

          const component: PropellerPublicationPublicComponent = {
            id: `component-${transactionState.nextComponentId}`,
            categoryId: input.categoryId,
            brand: input.brand,
            model: input.model,
            slug: input.slug,
            description: input.description,
            imageUrl: input.imageUrl,
            specifications: { ...input.specifications } as PropellerSpecifications,
            priceCents: null,
            catalogStatus: "active",
            withdrawnAt: null,
          };
          transactionState.nextComponentId += 1;
          transactionState.components.push(component);

          return cloneComponent(component);
        },
        publishProviderProduct(input) {
          return publicationRepository.publish(input);
        },
      };

      try {
        const result = await operation(context);
        state = transactionState;
        return result;
      } catch (error) {
        throw error;
      }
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
    get transactions() {
      return transactions.map(cloneState);
    },
    get operationLog() {
      return [...operationLog];
    },
  };
}
