import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS,
  type ComponentPublicationWithdrawalReasonCode,
  type ComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalTransaction,
  type WithdrawPublishedComponentResult,
} from "../component-publication-withdrawal";

export const ESC_PUBLICATION_WITHDRAWAL_REASONS =
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS;

export type EscPublicationWithdrawalReasonCode =
  ComponentPublicationWithdrawalReasonCode;

export type WithdrawPublishedEscInput = {
  providerProductId: string;
  reasonCode: EscPublicationWithdrawalReasonCode;
};

export type WithdrawPublishedEscResult = Omit<
  WithdrawPublishedComponentResult,
  "category" | "reasonCode"
> & {
  category: "esc";
  reasonCode: EscPublicationWithdrawalReasonCode;
};

export type EscPublicationWithdrawalTransaction =
  ComponentPublicationWithdrawalTransaction;

export type EscPublicationWithdrawalRepository =
  ComponentPublicationWithdrawalRepository;

export type EscPublicationWithdrawalClock = {
  now(): Date;
};
