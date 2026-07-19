import type {
  ComponentPublicationWithdrawalReasonCode,
  ComponentPublicationWithdrawalRepository,
  ComponentPublicationWithdrawalTransaction,
  WithdrawPublishedComponentInput,
  WithdrawPublishedComponentResult,
} from "../component-publication-withdrawal";

export type FramePublicationWithdrawalReasonCode =
  ComponentPublicationWithdrawalReasonCode;

export type WithdrawPublishedFrameInput = WithdrawPublishedComponentInput;

export type WithdrawPublishedFrameResult = Omit<
  WithdrawPublishedComponentResult,
  "category" | "reasonCode"
> & {
  category: "frame";
  reasonCode: FramePublicationWithdrawalReasonCode;
};

export type FramePublicationWithdrawalTransaction =
  ComponentPublicationWithdrawalTransaction;

export type FramePublicationWithdrawalRepository =
  ComponentPublicationWithdrawalRepository;

export type FramePublicationWithdrawalClock = {
  now(): Date;
};
