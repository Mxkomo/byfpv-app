import type {
  ComponentPublicationWithdrawalPublicComponent,
  ComponentPublicationWithdrawalReasonCode,
  ComponentPublicationWithdrawalRepository,
  ComponentPublicationWithdrawalTransaction,
} from "../component-publication-withdrawal";

export const PROPELLER_PUBLICATION_WITHDRAWAL_REASONS = [
  "incorrect-data",
  "duplicate",
  "discontinued",
  "test-data",
  "other",
] as const;

export type PropellerPublicationWithdrawalReasonCode =
  ComponentPublicationWithdrawalReasonCode;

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

export type PropellerPublicationWithdrawalPublicComponent =
  ComponentPublicationWithdrawalPublicComponent;

export type PropellerPublicationWithdrawalTransaction =
  ComponentPublicationWithdrawalTransaction;

export type PropellerPublicationWithdrawalRepository =
  ComponentPublicationWithdrawalRepository;
