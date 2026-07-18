import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { PublicComponentCatalogStatus } from "../../features/catalog/component-catalog-status";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication/provider-product-publication-types";

export const MOTOR_PUBLICATION_WITHDRAWAL_REASONS = [
  "incorrect-data",
  "duplicate",
  "discontinued",
  "test-data",
  "other",
] as const;

export type MotorPublicationWithdrawalReasonCode =
  (typeof MOTOR_PUBLICATION_WITHDRAWAL_REASONS)[number];

export type WithdrawPublishedMotorInput = {
  providerProductId: string;
  reasonCode: MotorPublicationWithdrawalReasonCode;
  note?: string | null;
};

export type WithdrawPublishedMotorResult = {
  providerProductId: string;
  publicationId: string;
  publicComponentId: string;
  category: "motor";
  publicationStatus: "withdrawn";
  componentCatalogStatus: "withdrawn";
  reasonCode: MotorPublicationWithdrawalReasonCode;
  changed: boolean;
  withdrawnAt: Date;
};

export type MotorPublicationWithdrawalProviderProduct = {
  id: string;
};

export type MotorPublicationWithdrawalPublicComponent = {
  id: string;
  categorySlug: BuilderComponentRouteSlug;
  catalogStatus: PublicComponentCatalogStatus;
  withdrawnAt: Date | null;
};

export type MotorPublicationWithdrawalTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForWithdrawal(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicComponentForWithdrawal(input: {
    publicComponentId: string;
  }): Promise<MotorPublicationWithdrawalPublicComponent | null>;
  markPublicComponentWithdrawn(input: {
    publicComponentId: string;
    withdrawnAt: Date;
  }): Promise<MotorPublicationWithdrawalPublicComponent>;
  getLatestWithdrawalEventReason(input: {
    publicationId: string;
    providerProductId: string;
  }): Promise<MotorPublicationWithdrawalReasonCode | null>;
  withdrawProviderProductPublication(input: {
    providerProductId: string;
    withdrawnAt: Date;
    note: string;
  }): Promise<ProviderProductPublicationResult>;
};

export type MotorPublicationWithdrawalRepository = {
  withTransaction<T>(
    operation: (
      transaction: MotorPublicationWithdrawalTransaction,
    ) => Promise<T>,
  ): Promise<T>;
};
