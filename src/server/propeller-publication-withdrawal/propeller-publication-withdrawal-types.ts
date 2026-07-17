import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { PublicComponentCatalogStatus } from "../../features/catalog/component-catalog-status";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";

export const PROPELLER_PUBLICATION_WITHDRAWAL_REASONS = [
  "incorrect-data",
  "duplicate",
  "discontinued",
  "test-data",
  "other",
] as const;

export type PropellerPublicationWithdrawalReasonCode =
  (typeof PROPELLER_PUBLICATION_WITHDRAWAL_REASONS)[number];

export type WithdrawPublishedPropellerInput = {
  providerProductId: string;
  reasonCode: PropellerPublicationWithdrawalReasonCode;
};

export type WithdrawPublishedPropellerResult = {
  providerProductId: string;
  publicationId: string;
  publicComponentId: string;
  publicationStatus: "withdrawn";
  catalogStatus: "withdrawn";
  changed: boolean;
};

export type PropellerPublicationWithdrawalPublicComponent = {
  id: string;
  categorySlug: BuilderComponentRouteSlug;
  catalogStatus: PublicComponentCatalogStatus;
  withdrawnAt: Date | null;
};

export type PropellerPublicationWithdrawalTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForWithdrawal(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicComponentForWithdrawal(input: {
    publicComponentId: string;
  }): Promise<PropellerPublicationWithdrawalPublicComponent | null>;
  markPublicComponentWithdrawn(input: {
    publicComponentId: string;
    withdrawnAt: Date;
  }): Promise<PropellerPublicationWithdrawalPublicComponent>;
  withdrawProviderProductPublication(input: {
    providerProductId: string;
    withdrawnAt: Date;
    note: string;
  }): Promise<ProviderProductPublicationResult>;
};

export type PropellerPublicationWithdrawalRepository = {
  withTransaction<T>(
    operation: (
      transaction: PropellerPublicationWithdrawalTransaction,
    ) => Promise<T>,
  ): Promise<T>;
};
