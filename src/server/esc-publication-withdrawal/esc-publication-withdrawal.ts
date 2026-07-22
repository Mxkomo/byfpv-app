import { withdrawPublishedComponent } from "../component-publication-withdrawal";
import { toEscPublicationWithdrawalError } from "./esc-publication-withdrawal-errors";
import type {
  EscPublicationWithdrawalClock,
  EscPublicationWithdrawalRepository,
  WithdrawPublishedEscInput,
  WithdrawPublishedEscResult,
} from "./esc-publication-withdrawal-types";

export async function withdrawPublishedEsc({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: EscPublicationWithdrawalRepository;
  input: WithdrawPublishedEscInput;
  clock?: EscPublicationWithdrawalClock;
}): Promise<WithdrawPublishedEscResult> {
  try {
    const result = await withdrawPublishedComponent({
      repository,
      input: {
        providerProductId: input.providerProductId,
        reasonCode: input.reasonCode,
        note: null,
      },
      expectedCategory: "esc",
      clock,
    });

    return {
      ...result,
      category: "esc",
      reasonCode: result.reasonCode,
    };
  } catch (error) {
    throw toEscPublicationWithdrawalError(error);
  }
}
