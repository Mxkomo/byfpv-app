import {
  withdrawPublishedComponent,
} from "../component-publication-withdrawal";
import {
  toFramePublicationWithdrawalError,
} from "./frame-publication-withdrawal-errors";
import type {
  FramePublicationWithdrawalClock,
  FramePublicationWithdrawalRepository,
  WithdrawPublishedFrameInput,
  WithdrawPublishedFrameResult,
} from "./frame-publication-withdrawal-types";

export async function withdrawPublishedFrame({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: FramePublicationWithdrawalRepository;
  input: WithdrawPublishedFrameInput;
  clock?: FramePublicationWithdrawalClock;
}): Promise<WithdrawPublishedFrameResult> {
  try {
    const result = await withdrawPublishedComponent({
      repository,
      input,
      expectedCategory: "frame",
      clock,
    });

    return {
      ...result,
      category: "frame",
      reasonCode: result.reasonCode,
    };
  } catch (error) {
    throw toFramePublicationWithdrawalError(error);
  }
}
