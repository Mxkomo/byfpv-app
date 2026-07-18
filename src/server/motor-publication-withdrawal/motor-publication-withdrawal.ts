import {
  ProviderProductPublicationError,
} from "../provider-product-publication/provider-product-publication-errors";
import type {
  ProviderProductPublication,
} from "../provider-product-publication/provider-product-publication-types";
import { MotorPublicationWithdrawalError } from "./motor-publication-withdrawal-errors";
import {
  createMotorPublicationWithdrawalEventNote,
} from "./motor-publication-withdrawal-note";
import { isMotorPublicationWithdrawalReasonCode } from "./motor-publication-withdrawal-reasons";
import type {
  MotorPublicationWithdrawalPublicComponent,
  MotorPublicationWithdrawalRepository,
  MotorPublicationWithdrawalTransaction,
  WithdrawPublishedMotorInput,
  WithdrawPublishedMotorResult,
} from "./motor-publication-withdrawal-types";

type MotorPublicationWithdrawalClock = {
  now(): Date;
};

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new MotorPublicationWithdrawalError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  return normalized;
}

function normalizeReasonCode(reasonCode: string) {
  if (!isMotorPublicationWithdrawalReasonCode(reasonCode)) {
    throw new MotorPublicationWithdrawalError(
      "invalid-input",
      "Motif de retrait moteur invalide.",
    );
  }

  return reasonCode;
}

function assertMotorComponent(
  component: MotorPublicationWithdrawalPublicComponent | null,
) {
  if (!component) {
    throw new MotorPublicationWithdrawalError(
      "public-component-not-found",
      "Composant public introuvable.",
    );
  }

  if (component.categorySlug !== "motor") {
    throw new MotorPublicationWithdrawalError(
      "unsupported-category",
      "Le composant public n'est pas un moteur.",
    );
  }

  return component;
}

function assertPublicationLinked(publication: ProviderProductPublication) {
  if (!publication.publicComponentId) {
    throw new MotorPublicationWithdrawalError(
      "publication-not-linked",
      "Publication fournisseur non liée à un composant public.",
    );
  }

  return publication.publicComponentId;
}

function assertPublishedActiveState({
  publication,
  component,
}: {
  publication: ProviderProductPublication;
  component: MotorPublicationWithdrawalPublicComponent;
}) {
  if (publication.withdrawnAt !== null) {
    throw new MotorPublicationWithdrawalError(
      "invalid-publication-state",
      "Publication publiée avec date de retrait.",
    );
  }

  if (component.catalogStatus !== "active" || component.withdrawnAt !== null) {
    throw new MotorPublicationWithdrawalError(
      "invalid-component-state",
      "Composant public actif incohérent.",
    );
  }
}

function assertWithdrawnConsistentState({
  publication,
  component,
}: {
  publication: ProviderProductPublication;
  component: MotorPublicationWithdrawalPublicComponent;
}) {
  if (
    component.catalogStatus === "withdrawn" &&
    component.withdrawnAt !== null &&
    publication.withdrawnAt !== null &&
    component.withdrawnAt.getTime() === publication.withdrawnAt.getTime()
  ) {
    return publication.withdrawnAt;
  }

  throw new MotorPublicationWithdrawalError(
    publication.withdrawnAt === null
      ? "invalid-publication-state"
      : "invalid-component-state",
    "État de retrait moteur incohérent.",
  );
}

async function withdrawPublicationThroughFoundation({
  transaction,
  providerProductId,
  withdrawnAt,
  note,
}: {
  transaction: MotorPublicationWithdrawalTransaction;
  providerProductId: string;
  withdrawnAt: Date;
  note: string;
}) {
  try {
    return await transaction.withdrawProviderProductPublication({
      providerProductId,
      withdrawnAt,
      note,
    });
  } catch (error) {
    if (error instanceof MotorPublicationWithdrawalError) {
      throw error;
    }

    if (error instanceof ProviderProductPublicationError) {
      throw new MotorPublicationWithdrawalError(
        "publication-foundation-failed",
        "Retrait de publication moteur impossible.",
      );
    }

    throw new MotorPublicationWithdrawalError(
      "publication-foundation-failed",
      "Retrait de publication moteur impossible.",
    );
  }
}

export async function withdrawPublishedMotor({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: MotorPublicationWithdrawalRepository;
  input: WithdrawPublishedMotorInput;
  clock?: MotorPublicationWithdrawalClock;
}): Promise<WithdrawPublishedMotorResult> {
  const providerProductId = normalizeProviderProductId(input.providerProductId);
  const reasonCode = normalizeReasonCode(input.reasonCode);
  const note = createMotorPublicationWithdrawalEventNote({
    reasonCode,
    note: input.note,
  });

  return repository.withTransaction(async (transaction) => {
    const providerLocked = await transaction.lockProviderProductForWithdrawal({
      providerProductId,
    });

    if (!providerLocked) {
      throw new MotorPublicationWithdrawalError(
        "provider-product-not-found",
        "Produit fournisseur introuvable.",
      );
    }

    const publication = await transaction.getPublicationByProviderProductId({
      providerProductId,
    });

    if (!publication) {
      throw new MotorPublicationWithdrawalError(
        "publication-not-found",
        "Publication fournisseur introuvable.",
      );
    }

    const publicComponentId = assertPublicationLinked(publication);
    const component = assertMotorComponent(
      await transaction.getPublicComponentForWithdrawal({ publicComponentId }),
    );

    if (publication.publicationStatus === "withdrawn") {
      const withdrawnAt = assertWithdrawnConsistentState({
        publication,
        component,
      });
      const historicalReasonCode =
        await transaction.getLatestWithdrawalEventReason({
          publicationId: publication.id,
          providerProductId,
        });

      if (!historicalReasonCode) {
        throw new MotorPublicationWithdrawalError(
          "invalid-publication-state",
          "Événement de retrait moteur introuvable.",
        );
      }

      return {
        providerProductId,
        publicationId: publication.id,
        publicComponentId,
        category: "motor",
        publicationStatus: "withdrawn",
        componentCatalogStatus: "withdrawn",
        reasonCode: historicalReasonCode,
        changed: false,
        withdrawnAt,
      };
    }

    if (publication.publicationStatus !== "published") {
      throw new MotorPublicationWithdrawalError(
        "publication-not-published",
        "La publication moteur n'est pas publiée.",
      );
    }

    assertPublishedActiveState({ publication, component });

    const withdrawnAt = clock.now();
    const withdrawnComponent = await transaction.markPublicComponentWithdrawn({
      publicComponentId,
      withdrawnAt,
    });
    const result = await withdrawPublicationThroughFoundation({
      transaction,
      providerProductId,
      withdrawnAt,
      note,
    });

    if (
      result.currentStatus !== "withdrawn" ||
      result.currentPublicComponentId !== withdrawnComponent.id ||
      !result.changed
    ) {
      throw new MotorPublicationWithdrawalError(
        "publication-foundation-failed",
        "Retrait de publication moteur impossible.",
      );
    }

    return {
      providerProductId,
      publicationId: result.publicationId,
      publicComponentId: withdrawnComponent.id,
      category: "motor",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode,
      changed: true,
      withdrawnAt,
    };
  });
}
