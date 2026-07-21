import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS,
  type ComponentPublicationWithdrawalReasonCode,
  type ComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalTransaction,
  type WithdrawPublishedComponentResult,
} from "../component-publication-withdrawal";

export const BATTERY_PUBLICATION_WITHDRAWAL_REASONS =
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS;

export type BatteryPublicationWithdrawalReasonCode =
  ComponentPublicationWithdrawalReasonCode;

export type WithdrawPublishedBatteryInput = {
  providerProductId: string;
  reasonCode: BatteryPublicationWithdrawalReasonCode;
};

export type WithdrawPublishedBatteryResult = Omit<
  WithdrawPublishedComponentResult,
  "category" | "reasonCode"
> & {
  category: "battery";
  reasonCode: BatteryPublicationWithdrawalReasonCode;
};

export type BatteryPublicationWithdrawalTransaction =
  ComponentPublicationWithdrawalTransaction;

export type BatteryPublicationWithdrawalRepository =
  ComponentPublicationWithdrawalRepository;

export type BatteryPublicationWithdrawalClock = {
  now(): Date;
};
