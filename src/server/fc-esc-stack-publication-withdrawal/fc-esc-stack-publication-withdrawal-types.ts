import type {
  ComponentBundleCatalogStatus,
  ComponentBundleType,
} from "../../features/catalog/component-bundle";
import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS,
  type ComponentPublicationWithdrawalReasonCode,
} from "../component-publication-withdrawal/component-publication-withdrawal-types";
import type { ProviderProductPublicationStatus } from "../provider-product-publication/provider-product-publication-types";

export const FC_ESC_STACK_PUBLICATION_WITHDRAWAL_REASONS =
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS;

export type FcEscStackPublicationWithdrawalReasonCode =
  ComponentPublicationWithdrawalReasonCode;

export type WithdrawPublishedFcEscStackInput = Readonly<{
  providerProductId: string;
  reasonCode: FcEscStackPublicationWithdrawalReasonCode;
  note?: string | null;
}>;

export type WithdrawPublishedFcEscStackResult = Readonly<{
  providerProductId: string;
  publicationId: string;
  publicBundleId: string;
  bundleType: "fc-esc-stack";
  publicationStatus: "withdrawn";
  bundleCatalogStatus: "withdrawn";
  reasonCode: FcEscStackPublicationWithdrawalReasonCode;
  withdrawnAt: Date;
  changed: boolean;
}>;

export type FcEscStackPublicationWithdrawalPublication = Readonly<{
  id: string;
  providerProductId: string;
  publicComponentId: string | null;
  publicBundleId: string | null;
  publicationStatus: ProviderProductPublicationStatus;
  publishedAt: Date | null;
  withdrawnAt: Date | null;
}>;

export type FcEscStackPublicationWithdrawalBundle = Readonly<{
  id: string;
  bundleType: string;
  catalogStatus: ComponentBundleCatalogStatus;
  withdrawnAt: Date | null;
}>;

export type FcEscStackPublicationWithdrawalTransitionResult = Readonly<{
  providerProductId: string;
  publicationId: string;
  publicComponentId: null;
  publicBundleId: string;
  previousStatus: "published";
  currentStatus: "withdrawn";
  changed: true;
  eventId: string;
}>;

export type FcEscStackPublicationWithdrawalTransaction = Readonly<{
  lockProviderProductForWithdrawal(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<FcEscStackPublicationWithdrawalPublication | null>;
  getPublicBundleForWithdrawal(input: {
    publicBundleId: string;
  }): Promise<FcEscStackPublicationWithdrawalBundle | null>;
  markPublicBundleWithdrawn(input: {
    publicBundleId: string;
    withdrawnAt: Date;
  }): Promise<FcEscStackPublicationWithdrawalBundle>;
  withdrawProviderProductPublication(input: {
    providerProductId: string;
    publicationId: string;
    publicBundleId: string;
    withdrawnAt: Date;
    note: string;
  }): Promise<FcEscStackPublicationWithdrawalTransitionResult>;
  getWithdrawalEventReason(input: {
    publicationId: string;
    providerProductId: string;
    publicBundleId: string;
  }): Promise<FcEscStackPublicationWithdrawalReasonCode | null>;
}>;

export type FcEscStackPublicationWithdrawalRepository = Readonly<{
  withTransaction<T>(
    operation: (
      transaction: FcEscStackPublicationWithdrawalTransaction,
    ) => Promise<T>,
  ): Promise<T>;
}>;

export type FcEscStackPublicationWithdrawalClock = Readonly<{
  now(): Date;
}>;

export type FcEscStackPublicationWithdrawalPublicationRow = Readonly<{
  id: unknown;
  provider_product_id: unknown;
  public_component_id: unknown;
  public_bundle_id: unknown;
  publication_status: unknown;
  published_at: unknown;
  withdrawn_at: unknown;
}>;

export type FcEscStackPublicationWithdrawalBundleRow = Readonly<{
  id: unknown;
  bundle_type: unknown;
  catalog_status: unknown;
  withdrawn_at: unknown;
}>;

export type FcEscStackPublicationWithdrawalEventRow = Readonly<{
  note: unknown;
}>;

export type FcEscStackPublicationWithdrawalUpdatedBundle =
  FcEscStackPublicationWithdrawalBundle & Readonly<{
    bundleType: ComponentBundleType;
    catalogStatus: Extract<ComponentBundleCatalogStatus, "withdrawn">;
    withdrawnAt: Date;
  }>;
