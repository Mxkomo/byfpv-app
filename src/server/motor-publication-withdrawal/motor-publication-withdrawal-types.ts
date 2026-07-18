import type {
  ComponentPublicationWithdrawalPublicComponent,
  ComponentPublicationWithdrawalReasonCode,
  ComponentPublicationWithdrawalRepository,
  ComponentPublicationWithdrawalTransaction,
  WithdrawPublishedComponentInput,
  WithdrawPublishedComponentResult,
} from "../component-publication-withdrawal";

export const MOTOR_PUBLICATION_WITHDRAWAL_REASONS = [
  "incorrect-data",
  "duplicate",
  "discontinued",
  "test-data",
  "other",
] as const;

export type MotorPublicationWithdrawalReasonCode =
  ComponentPublicationWithdrawalReasonCode;

export type WithdrawPublishedMotorInput = WithdrawPublishedComponentInput;

export type WithdrawPublishedMotorResult = Omit<
  WithdrawPublishedComponentResult,
  "category" | "reasonCode"
> & {
  category: "motor";
  reasonCode: MotorPublicationWithdrawalReasonCode;
};

export type MotorPublicationWithdrawalProviderProduct = {
  id: string;
};

export type MotorPublicationWithdrawalPublicComponent =
  ComponentPublicationWithdrawalPublicComponent;

export type MotorPublicationWithdrawalTransaction =
  ComponentPublicationWithdrawalTransaction;

export type MotorPublicationWithdrawalRepository =
  ComponentPublicationWithdrawalRepository;
