import {
  withdrawPublishedComponent,
} from "../component-publication-withdrawal";
import {
  PropellerPublicationWithdrawalError,
  toPropellerPublicationWithdrawalError,
} from "./propeller-publication-withdrawal-errors";
import { isPropellerPublicationWithdrawalReasonCode } from "./propeller-publication-withdrawal-reasons";
import type {
  PropellerPublicationWithdrawalRepository,
  WithdrawPublishedPropellerInput,
  WithdrawPublishedPropellerResult,
} from "./propeller-publication-withdrawal-types";

type PropellerPublicationWithdrawalClock = {
  now(): Date;
};

function normalizeReasonCode(reasonCode: string) {
  if (!isPropellerPublicationWithdrawalReasonCode(reasonCode)) {
    throw new PropellerPublicationWithdrawalError(
      "invalid-withdrawal-reason",
      "Motif de retrait invalide.",
    );
  }

  return reasonCode;
}

export async function withdrawPublishedPropeller({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: PropellerPublicationWithdrawalRepository;
  input: WithdrawPublishedPropellerInput;
  clock?: PropellerPublicationWithdrawalClock;
}): Promise<WithdrawPublishedPropellerResult> {
  try {
    const result = await withdrawPublishedComponent({
      repository,
      input: {
        providerProductId: input.providerProductId,
        reasonCode: normalizeReasonCode(input.reasonCode),
      },
      expectedCategory: "propeller",
      clock,
    });

    return {
      providerProductId: result.providerProductId,
      publicationId: result.publicationId,
      publicComponentId: result.publicComponentId,
      publicationStatus: "withdrawn",
      catalogStatus: "withdrawn",
      changed: result.changed,
    };
  } catch (error) {
    throw toPropellerPublicationWithdrawalError(error);
  }
}
