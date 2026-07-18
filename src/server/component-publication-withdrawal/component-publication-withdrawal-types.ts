import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { PublicComponentCatalogStatus } from "../../features/catalog/component-catalog-status";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication/provider-product-publication-types";

export const COMPONENT_PUBLICATION_WITHDRAWAL_REASONS = [
  "incorrect-data",
  "duplicate",
  "discontinued",
  "test-data",
  "other",
] as const;

export type ComponentPublicationWithdrawalReasonCode =
  (typeof COMPONENT_PUBLICATION_WITHDRAWAL_REASONS)[number];

export type WithdrawPublishedComponentInput = {
  providerProductId: string;
  reasonCode: ComponentPublicationWithdrawalReasonCode;
  note?: string | null;
};

export type WithdrawPublishedComponentResult = {
  providerProductId: string;
  publicationId: string;
  publicComponentId: string;
  category: BuilderComponentRouteSlug;
  publicationStatus: "withdrawn";
  componentCatalogStatus: "withdrawn";
  reasonCode: ComponentPublicationWithdrawalReasonCode;
  changed: boolean;
  withdrawnAt: Date;
};

export type ComponentPublicationWithdrawalPublicComponent = {
  id: string;
  categorySlug: BuilderComponentRouteSlug;
  catalogStatus: PublicComponentCatalogStatus;
  withdrawnAt: Date | null;
};

export type ComponentPublicationWithdrawalTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForWithdrawal(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicComponentForWithdrawal(input: {
    publicComponentId: string;
  }): Promise<ComponentPublicationWithdrawalPublicComponent | null>;
  markPublicComponentWithdrawn(input: {
    publicComponentId: string;
    withdrawnAt: Date;
  }): Promise<ComponentPublicationWithdrawalPublicComponent>;
  getWithdrawalEventReason(input: {
    publicationId: string;
    providerProductId: string;
  }): Promise<ComponentPublicationWithdrawalReasonCode | null>;
  withdrawProviderProductPublication(input: {
    providerProductId: string;
    withdrawnAt: Date;
    note: string;
  }): Promise<ProviderProductPublicationResult>;
};

export type ComponentPublicationWithdrawalRepository = {
  withTransaction<T>(
    operation: (
      transaction: ComponentPublicationWithdrawalTransaction,
    ) => Promise<T>,
  ): Promise<T>;
};
