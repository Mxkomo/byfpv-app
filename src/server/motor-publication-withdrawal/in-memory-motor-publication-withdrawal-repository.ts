import {
  createInMemoryComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalFailureMode,
} from "../component-publication-withdrawal";
import { toMotorPublicationWithdrawalError } from "./motor-publication-withdrawal-errors";
import type {
  MotorPublicationWithdrawalPublicComponent,
  MotorPublicationWithdrawalRepository,
} from "./motor-publication-withdrawal-types";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationProviderProduct,
} from "../provider-product-publication/provider-product-publication-types";

export function createInMemoryMotorPublicationWithdrawalRepository({
  providerProducts,
  components,
  publications,
  events,
  fail = null,
}: {
  providerProducts?: ProviderProductPublicationProviderProduct[];
  components?: MotorPublicationWithdrawalPublicComponent[];
  publications?: ProviderProductPublication[];
  events?: ProviderProductPublicationEvent[];
  fail?: ComponentPublicationWithdrawalFailureMode;
} = {}) {
  const memory = createInMemoryComponentPublicationWithdrawalRepository({
    providerProducts,
    components,
    publications,
    events,
    fail,
  });

  const repository: MotorPublicationWithdrawalRepository = {
    async withTransaction(operation) {
      try {
        return await memory.repository.withTransaction(operation);
      } catch (error) {
        throw toMotorPublicationWithdrawalError(error);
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
