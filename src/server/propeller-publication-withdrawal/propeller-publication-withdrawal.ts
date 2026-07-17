import { PropellerPublicationWithdrawalError } from "./propeller-publication-withdrawal-errors";
import { isPropellerPublicationWithdrawalReasonCode } from "./propeller-publication-withdrawal-reasons";
import {
  type PropellerPublicationWithdrawalReasonCode,
  type PropellerPublicationWithdrawalRepository,
  type PropellerPublicationWithdrawalPublicComponent,
  type WithdrawPublishedPropellerInput,
  type WithdrawPublishedPropellerResult,
} from "./propeller-publication-withdrawal-types";

type PropellerPublicationWithdrawalClock = {
  now(): Date;
};

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new PropellerPublicationWithdrawalError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  return normalized;
}

function normalizeReasonCode(reasonCode: string) {
  if (!isPropellerPublicationWithdrawalReasonCode(reasonCode)) {
    throw new PropellerPublicationWithdrawalError(
      "invalid-withdrawal-reason",
      "Motif de retrait invalide.",
    );
  }

  return reasonCode;
}

function assertWithdrawableComponent(
  component: PropellerPublicationWithdrawalPublicComponent | null,
) {
  if (!component) {
    throw new PropellerPublicationWithdrawalError(
      "public-component-not-found",
      "Composant public introuvable.",
    );
  }

  if (component.categorySlug !== "propeller") {
    throw new PropellerPublicationWithdrawalError(
      "public-component-not-propeller",
      "Le composant public n'est pas une hélice.",
    );
  }

  return component;
}

function withdrawalNote(reasonCode: PropellerPublicationWithdrawalReasonCode) {
  return `withdrawal-reason:${reasonCode}`;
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
  const providerProductId = normalizeProviderProductId(input.providerProductId);
  const reasonCode = normalizeReasonCode(input.reasonCode);

  return repository.withTransaction(async (transaction) => {
    const providerLocked = await transaction.lockProviderProductForWithdrawal({
      providerProductId,
    });

    if (!providerLocked) {
      throw new PropellerPublicationWithdrawalError(
        "not-found",
        "Produit fournisseur introuvable.",
      );
    }

    const publication = await transaction.getPublicationByProviderProductId({
      providerProductId,
    });

    if (!publication) {
      throw new PropellerPublicationWithdrawalError(
        "publication-not-found",
        "Publication fournisseur introuvable.",
      );
    }

    if (!publication.publicComponentId) {
      throw new PropellerPublicationWithdrawalError(
        "publication-component-link-missing",
        "Liaison composant public manquante.",
      );
    }

    const component = assertWithdrawableComponent(
      await transaction.getPublicComponentForWithdrawal({
        publicComponentId: publication.publicComponentId,
      }),
    );

    if (publication.publicationStatus === "withdrawn") {
      if (component.catalogStatus === "withdrawn") {
        return {
          providerProductId,
          publicationId: publication.id,
          publicComponentId: publication.publicComponentId,
          publicationStatus: "withdrawn",
          catalogStatus: "withdrawn",
          changed: false,
        };
      }

      throw new PropellerPublicationWithdrawalError(
        "publication-withdrawal-state-inconsistent",
        "Publication retirée avec composant actif.",
      );
    }

    if (publication.publicationStatus !== "published") {
      throw new PropellerPublicationWithdrawalError(
        "publication-not-published",
        "La publication n'est pas publiée.",
      );
    }

    if (component.catalogStatus === "withdrawn") {
      throw new PropellerPublicationWithdrawalError(
        "public-component-already-withdrawn-inconsistent",
        "Composant déjà retiré alors que la publication est publiée.",
      );
    }

    const withdrawnAt = clock.now();
    const withdrawnComponent = await transaction.markPublicComponentWithdrawn({
      publicComponentId: component.id,
      withdrawnAt,
    });
    const result = await transaction.withdrawProviderProductPublication({
      providerProductId,
      withdrawnAt,
      note: withdrawalNote(reasonCode),
    });

    if (
      result.currentStatus !== "withdrawn" ||
      result.currentPublicComponentId !== component.id
    ) {
      throw new PropellerPublicationWithdrawalError(
        "repository-error",
        "Retrait de publication impossible.",
      );
    }

    return {
      providerProductId,
      publicationId: result.publicationId,
      publicComponentId: withdrawnComponent.id,
      publicationStatus: "withdrawn",
      catalogStatus: "withdrawn",
      changed: result.changed,
    };
  });
}
