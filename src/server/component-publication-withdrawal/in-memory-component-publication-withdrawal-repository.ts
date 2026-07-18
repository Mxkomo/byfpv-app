import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationProviderProduct,
} from "../provider-product-publication/provider-product-publication-types";
import { createInMemoryProviderProductPublicationRepository } from "../provider-product-publication/in-memory-provider-product-publication-repository";
import { ComponentPublicationWithdrawalError } from "./component-publication-withdrawal-errors";
import {
  parseComponentPublicationWithdrawalEventReason,
} from "./component-publication-withdrawal-note";
import type {
  ComponentPublicationWithdrawalPublicComponent,
  ComponentPublicationWithdrawalRepository,
  ComponentPublicationWithdrawalTransaction,
} from "./component-publication-withdrawal-types";

export type ComponentPublicationWithdrawalFailureMode =
  | "component-update"
  | "foundation"
  | "concurrent-component-update"
  | null;

function clonePublication(publication: ProviderProductPublication) {
  return {
    ...publication,
    createdAt: new Date(publication.createdAt),
    updatedAt: new Date(publication.updatedAt),
    publishedAt: publication.publishedAt ? new Date(publication.publishedAt) : null,
    withdrawnAt: publication.withdrawnAt ? new Date(publication.withdrawnAt) : null,
  };
}

function cloneComponent(component: ComponentPublicationWithdrawalPublicComponent) {
  return {
    ...component,
    withdrawnAt: component.withdrawnAt ? new Date(component.withdrawnAt) : null,
  };
}

function cloneEvent(event: ProviderProductPublicationEvent) {
  return { ...event, createdAt: new Date(event.createdAt) };
}

export function createInMemoryComponentPublicationWithdrawalRepository({
  providerProducts = [{ id: "provider-product-1", reviewStatus: "approved", reviewedCategory: "motor" }],
  components = [],
  publications = [],
  events = [],
  fail = null,
}: {
  providerProducts?: ProviderProductPublicationProviderProduct[];
  components?: ComponentPublicationWithdrawalPublicComponent[];
  publications?: ProviderProductPublication[];
  events?: ProviderProductPublicationEvent[];
  fail?: ComponentPublicationWithdrawalFailureMode;
} = {}) {
  let state = {
    providerProducts: providerProducts.map((product) => ({ ...product })),
    components: components.map(cloneComponent),
    publications: publications.map(clonePublication),
    events: events.map(cloneEvent),
  };
  const operationLog: string[] = [];

  const repository: ComponentPublicationWithdrawalRepository = {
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

      const context: ComponentPublicationWithdrawalTransaction = {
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

          if (fail === "concurrent-component-update") {
            throw new ComponentPublicationWithdrawalError(
              "invalid-component-state",
              "Retrait concurrent du composant public.",
            );
          }

          const component = transactionState.components.find(
            (candidate) => candidate.id === input.publicComponentId,
          );

          if (!component) {
            throw new ComponentPublicationWithdrawalError(
              "public-component-not-found",
              "Composant public introuvable.",
            );
          }

          if (component.catalogStatus !== "active" || component.withdrawnAt !== null) {
            throw new ComponentPublicationWithdrawalError(
              "invalid-component-state",
              "Composant public non actif.",
            );
          }

          component.catalogStatus = "withdrawn";
          component.withdrawnAt = input.withdrawnAt;

          if (fail === "component-update") {
            throw new ComponentPublicationWithdrawalError(
              "repository-error",
              "Retrait du composant public impossible.",
            );
          }

          return cloneComponent(component);
        },
        async getWithdrawalEventReason(input) {
          const withdrawalEvents = transactionState.events
            .filter(
              (event) =>
                event.publicationId === input.publicationId &&
                event.providerProductId === input.providerProductId &&
                event.nextStatus === "withdrawn",
            )
            .sort((left, right) => {
              const byCreatedAt =
                right.createdAt.getTime() - left.createdAt.getTime();

              if (byCreatedAt !== 0) {
                return byCreatedAt;
              }

              return right.id.localeCompare(left.id);
            });

          if (withdrawalEvents.length === 0) {
            return null;
          }

          if (withdrawalEvents.length > 1) {
            throw new ComponentPublicationWithdrawalError(
              "invalid-publication-state",
              "Historique de retrait incohérent.",
            );
          }

          return parseComponentPublicationWithdrawalEventReason(
            withdrawalEvents[0]?.note ?? null,
          );
        },
        async withdrawProviderProductPublication(input) {
          operationLog.push("withdraw-publication");

          if (fail === "foundation") {
            throw new Error(
              "postgres://user:secret@remote.example/db SQL update failed",
            );
          }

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
