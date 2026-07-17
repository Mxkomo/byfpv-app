import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationProviderProduct,
} from "../provider-product-publication";
import { createInMemoryProviderProductPublicationRepository } from "../provider-product-publication/in-memory-provider-product-publication-repository";
import { PropellerPublicationWithdrawalError } from "./propeller-publication-withdrawal-errors";
import type {
  PropellerPublicationWithdrawalPublicComponent,
  PropellerPublicationWithdrawalRepository,
  PropellerPublicationWithdrawalTransaction,
} from "./propeller-publication-withdrawal-types";

function clonePublication(publication: ProviderProductPublication) {
  return {
    ...publication,
    createdAt: new Date(publication.createdAt),
    updatedAt: new Date(publication.updatedAt),
    publishedAt: publication.publishedAt ? new Date(publication.publishedAt) : null,
    withdrawnAt: publication.withdrawnAt ? new Date(publication.withdrawnAt) : null,
  };
}

function cloneComponent(component: PropellerPublicationWithdrawalPublicComponent) {
  return {
    ...component,
    withdrawnAt: component.withdrawnAt ? new Date(component.withdrawnAt) : null,
  };
}

function cloneEvent(event: ProviderProductPublicationEvent) {
  return { ...event, createdAt: new Date(event.createdAt) };
}

export function createInMemoryPropellerPublicationWithdrawalRepository({
  providerProducts = [
    {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
    },
  ],
  components = [],
  publications = [],
  events = [],
  failAfterComponentWithdrawal = false,
}: {
  providerProducts?: ProviderProductPublicationProviderProduct[];
  components?: PropellerPublicationWithdrawalPublicComponent[];
  publications?: ProviderProductPublication[];
  events?: ProviderProductPublicationEvent[];
  failAfterComponentWithdrawal?: boolean;
} = {}) {
  let state = {
    providerProducts: providerProducts.map((product) => ({ ...product })),
    components: components.map(cloneComponent),
    publications: publications.map(clonePublication),
    events: events.map(cloneEvent),
  };
  const operationLog: string[] = [];

  const repository: PropellerPublicationWithdrawalRepository = {
    async withTransaction(operation) {
      const transactionState = {
        providerProducts: state.providerProducts.map((product) => ({ ...product })),
        components: state.components.map(cloneComponent),
        publications: state.publications.map(clonePublication),
        events: state.events.map(cloneEvent),
      };
      const publicationStore = createInMemoryProviderProductPublicationRepository({
        providerProducts: transactionState.providerProducts,
        publicComponents: transactionState.components.map((component) => ({
          id: component.id,
          categorySlug: component.categorySlug,
        })),
        publications: transactionState.publications,
        events: transactionState.events,
      });

      const context: PropellerPublicationWithdrawalTransaction = {
        publicationRepository: publicationStore.repository,
        async lockProviderProductForWithdrawal(input) {
          operationLog.push("lock-provider");
          return transactionState.providerProducts.some(
            (product) => product.id === input.providerProductId,
          );
        },
        async getPublicationByProviderProductId(input) {
          operationLog.push("read-publication");
          return publicationStore.repository.getPublicationByProviderProductId(input);
        },
        async getPublicComponentForWithdrawal(input) {
          operationLog.push("lock-component");
          return (
            transactionState.components.find(
              (component) => component.id === input.publicComponentId,
            ) ?? null
          );
        },
        async markPublicComponentWithdrawn(input) {
          operationLog.push("withdraw-component");
          const component = transactionState.components.find(
            (candidate) => candidate.id === input.publicComponentId,
          );

          if (!component) {
            throw new PropellerPublicationWithdrawalError(
              "public-component-not-found",
              "Composant public introuvable.",
            );
          }

          component.catalogStatus = "withdrawn";
          component.withdrawnAt = input.withdrawnAt;

          if (failAfterComponentWithdrawal) {
            throw new PropellerPublicationWithdrawalError(
              "repository-error",
              "Retrait de publication impossible.",
            );
          }

          return cloneComponent(component);
        },
        withdrawProviderProductPublication(input) {
          operationLog.push("withdraw-publication");
          return publicationStore.repository.changePublicationStatus({
            providerProductId: input.providerProductId,
            nextStatus: "withdrawn",
            publicComponentLinkChange: { mode: "preserve" },
            note: input.note,
            changedAt: input.withdrawnAt,
          });
        },
      };

      const result = await operation(context);
      state = {
        providerProducts: transactionState.providerProducts,
        components: transactionState.components,
        publications: publicationStore.publications,
        events: publicationStore.events,
      };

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
