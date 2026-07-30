import type {
  FcEscStackPublicationRepository,
  PublishFcEscStackResult,
} from "./fc-esc-stack-publication-repository-types";
import {
  FcEscStackPublicationError,
  toFcEscStackPublicationError,
} from "./fc-esc-stack-publication-errors";
import type { FcEscStackPublicationDraft } from "./fc-esc-stack-publication-types";
import { prepareFcEscStackPublication } from "./prepare-fc-esc-stack-publication";

type FcEscStackPublicationClock = Readonly<{
  now(): Date;
}>;

export type PublishFcEscStackProviderProductInput = Readonly<{
  providerProductId: string;
  structuredSourceRevision?: number;
  draft: FcEscStackPublicationDraft;
}>;

export type PublishFcEscStackProviderProductResult = PublishFcEscStackResult;

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new FcEscStackPublicationError(
      "invalid-input",
      "L'identifiant du produit fournisseur est requis.",
    );
  }

  return normalized;
}

function assertMatchingProviderProductId({
  providerProductId,
  draft,
}: {
  providerProductId: string;
  draft: FcEscStackPublicationDraft;
}) {
  if (draft.providerProductId.trim() !== providerProductId) {
    throw new FcEscStackPublicationError(
      "invalid-input",
      "L'identifiant du brouillon ne correspond pas au produit fournisseur.",
    );
  }
}

export async function publishFcEscStackProviderProduct({
  repository,
  input,
  clock = { now: () => new Date() },
}: Readonly<{
  repository: FcEscStackPublicationRepository;
  input: PublishFcEscStackProviderProductInput;
  clock?: FcEscStackPublicationClock;
}>): Promise<PublishFcEscStackProviderProductResult> {
  try {
    const providerProductId = normalizeProviderProductId(
      input.providerProductId,
    );

    assertMatchingProviderProductId({
      providerProductId,
      draft: input.draft,
    });

    const preparation = prepareFcEscStackPublication({
      ...input.draft,
      providerProductId,
    });

    if (!preparation.readiness.ready) {
      throw new FcEscStackPublicationError(
        "draft-not-ready",
        "Le brouillon de stack FC/ESC n'est pas prêt pour publication.",
        {
          blockers: preparation.readiness.blockers,
        },
      );
    }

    return await repository.publish({
      providerProductId,
      structuredSourceRevision: input.structuredSourceRevision ?? 1,
      stack: preparation.readiness.publishable,
      publishedAt: clock.now(),
    });
  } catch (error) {
    throw toFcEscStackPublicationError(error);
  }
}
