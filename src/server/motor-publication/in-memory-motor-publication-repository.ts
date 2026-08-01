import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationResult,
} from "../provider-product-publication";
import { MotorPublicationError } from "./motor-publication-errors";
import type {
  CreateMotorPublicationPublicComponentInput,
  MotorPublicationPublicCategory,
  MotorPublicationPublicComponent,
  MotorPublicationRepository,
  MotorPublicationSlugConflict,
  MotorPublicationSource,
  MotorPublicationTransaction,
} from "./motor-publication-types";

type FailureMode = "publication" | "event" | null;

type MemoryState = {
  sources: MotorPublicationSource[];
  categories: MotorPublicationPublicCategory[];
  components: MotorPublicationPublicComponent[];
  slugConflicts: MotorPublicationSlugConflict[];
  publications: ProviderProductPublication[];
  events: ProviderProductPublicationEvent[];
  nextComponentId: number;
  nextPublicationId: number;
  nextEventId: number;
};

function cloneSource(source: MotorPublicationSource): MotorPublicationSource {
  return {
    providerProduct: {
      ...source.providerProduct,
      classification: source.providerProduct.classification
        ? { ...source.providerProduct.classification }
        : null,
    },
    extraction: source.extraction
      ? source.extraction.category === "motor"
        ? {
            ...source.extraction,
            specifications: { ...source.extraction.specifications },
          }
        : { ...source.extraction }
      : null,
    structuredSource: source.structuredSource
      ? { ...source.structuredSource }
      : null,
  };
}

function cloneComponent(
  component: MotorPublicationPublicComponent,
): MotorPublicationPublicComponent {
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
    sources: state.sources.map(cloneSource),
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
  failureMode: FailureMode,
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
      throw new MotorPublicationError(
        "publication-foundation-failed",
        "Use publishProviderProduct in the motor publication memory repository.",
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
        throw new MotorPublicationError(
          "publication-foundation-failed",
          "Publication failure.",
        );
      }

      const source = state.sources.find(
        (candidate) => candidate.providerProduct.id === input.providerProductId,
      );
      const component = state.components.find(
        (candidate) => candidate.id === input.publicComponentId,
      );

      if (!source) {
        throw new MotorPublicationError(
          "provider-product-not-found",
          "Provider not found.",
        );
      }

      if (!component) {
        throw new MotorPublicationError(
          "public-component-insert-failed",
          "Component not found.",
        );
      }

      if (
        source.providerProduct.reviewStatus !== "approved" ||
        source.providerProduct.reviewedCategory !== "motor" ||
        component.categoryId !== "category-motor"
      ) {
        throw new MotorPublicationError(
          "publication-foundation-failed",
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
        throw new MotorPublicationError(
          "publication-foundation-failed",
          "Event failure.",
        );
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

export function createInMemoryMotorPublicationRepository({
  sources = [],
  categories = [{ id: "category-motor", slug: "motor" }],
  components = [],
  slugConflicts = [],
  publications = [],
  events = [],
  failAfterComponentCreate = null,
  foundationFailureError,
}: {
  sources?: readonly MotorPublicationSource[];
  categories?: readonly MotorPublicationPublicCategory[];
  components?: readonly MotorPublicationPublicComponent[];
  slugConflicts?: readonly MotorPublicationSlugConflict[];
  publications?: readonly ProviderProductPublication[];
  events?: readonly ProviderProductPublicationEvent[];
  failAfterComponentCreate?: FailureMode;
  foundationFailureError?: unknown;
} = {}) {
  let state: MemoryState = {
    sources: sources.map(cloneSource),
    categories: categories.map((category) => ({ ...category })),
    components: components.map(cloneComponent),
    slugConflicts: slugConflicts.map((conflict) => ({ ...conflict })),
    publications: publications.map(clonePublication),
    events: events.map(cloneEvent),
    nextComponentId: 1,
    nextPublicationId: 1,
    nextEventId: 1,
  };
  const transactions: MemoryState[] = [];
  const operationLog: string[] = [];

  const repository: MotorPublicationRepository = {
    async withTransaction(operation) {
      const transactionState = cloneState(state);
      transactions.push(transactionState);
      const publicationRepository = createPublicationRepository(
        transactionState,
        failAfterComponentCreate,
        operationLog,
      );
      const context: MotorPublicationTransaction = {
        publicationRepository,
        async lockProviderProductForPublication(input) {
          operationLog.push("lock-provider");
          return transactionState.sources.some(
            (source) => source.providerProduct.id === input.providerProductId,
          );
        },
        async getMotorPublicationSource(input) {
          operationLog.push("read-source");
          const source = transactionState.sources.find(
            (candidate) => candidate.providerProduct.id === input.providerProductId,
          );

          if (!source) {
            return null;
          }

          if (
            source.extraction &&
            source.extraction.extractorVersion !== input.extractorVersion
          ) {
            return {
              providerProduct: { ...source.providerProduct },
              extraction: null,
            };
          }

          return cloneSource(source);
        },
        getPublicationByProviderProductId(input) {
          return publicationRepository.getPublicationByProviderProductId(input);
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
        async createPublicComponent(
          input: CreateMotorPublicationPublicComponentInput,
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
            throw new MotorPublicationError(
              "slug-conflict",
              "Un composant public utilise déjà ce slug.",
            );
          }

          const component: MotorPublicationPublicComponent = {
            id: `component-${transactionState.nextComponentId}`,
            categoryId: input.categoryId,
            brand: input.brand,
            model: input.model,
            slug: input.slug,
            description: input.description,
            imageUrl: input.imageUrl,
            specifications: { ...input.specifications } as MotorSpecifications,
            priceCents: null,
            catalogStatus: "active",
            withdrawnAt: null,
          };
          transactionState.nextComponentId += 1;
          transactionState.components.push(component);

          return cloneComponent(component);
        },
        publishProviderProduct(input) {
          if (foundationFailureError !== undefined) {
            operationLog.push("publish");
            throw foundationFailureError;
          }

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
