import {
  createInMemoryComponentPublicationWithdrawalRepository,
} from "../component-publication-withdrawal";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationProviderProduct,
} from "../provider-product-publication";
import { toPropellerPublicationWithdrawalError } from "./propeller-publication-withdrawal-errors";
import type {
  PropellerPublicationWithdrawalPublicComponent,
  PropellerPublicationWithdrawalRepository,
} from "./propeller-publication-withdrawal-types";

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
  const memory = createInMemoryComponentPublicationWithdrawalRepository({
    providerProducts,
    components,
    publications,
    events,
    fail: failAfterComponentWithdrawal ? "component-update" : null,
  });

  const repository: PropellerPublicationWithdrawalRepository = {
    async withTransaction(operation) {
      try {
        return await memory.repository.withTransaction(operation);
      } catch (error) {
        throw toPropellerPublicationWithdrawalError(error);
      }
    },
  };

  return {
    repository,
    get components() {
      return memory.components;
    },
    get publications() {
      return memory.publications;
    },
    get events() {
      return memory.events;
    },
    get operationLog() {
      return memory.operationLog;
    },
  };
}
