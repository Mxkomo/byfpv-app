import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import {
  ProviderProductPublicationError,
} from "../provider-product-publication/provider-product-publication-errors";
import type {
  ProviderProductPublication,
} from "../provider-product-publication/provider-product-publication-types";
import { ComponentPublicationWithdrawalError } from "./component-publication-withdrawal-errors";
import {
  createComponentPublicationWithdrawalEventNote,
} from "./component-publication-withdrawal-note";
import { isComponentPublicationWithdrawalReasonCode } from "./component-publication-withdrawal-reasons";
import type {
  ComponentPublicationWithdrawalPublicComponent,
  ComponentPublicationWithdrawalRepository,
  ComponentPublicationWithdrawalTransaction,
  WithdrawPublishedComponentInput,
  WithdrawPublishedComponentResult,
} from "./component-publication-withdrawal-types";

type ComponentPublicationWithdrawalClock = {
  now(): Date;
};

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new ComponentPublicationWithdrawalError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  return normalized;
}

function normalizeReasonCode(reasonCode: string) {
  if (!isComponentPublicationWithdrawalReasonCode(reasonCode)) {
    throw new ComponentPublicationWithdrawalError(
      "invalid-input",
      "Motif de retrait invalide.",
    );
  }

  return reasonCode;
}

function assertExpectedComponent({
  component,
  expectedCategory,
}: {
  component: ComponentPublicationWithdrawalPublicComponent | null;
  expectedCategory: BuilderComponentRouteSlug;
}) {
  if (!component) {
    throw new ComponentPublicationWithdrawalError(
      "public-component-not-found",
      "Composant public introuvable.",
    );
  }

  if (component.categorySlug !== expectedCategory) {
    throw new ComponentPublicationWithdrawalError(
      "unsupported-category",
      "Catégorie du composant public incompatible.",
    );
  }

  return component;
}

function assertPublicationLinked(publication: ProviderProductPublication) {
  if (!publication.publicComponentId) {
    throw new ComponentPublicationWithdrawalError(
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
  component: ComponentPublicationWithdrawalPublicComponent;
}) {
  if (publication.withdrawnAt !== null) {
    throw new ComponentPublicationWithdrawalError(
      "invalid-publication-state",
      "Publication publiée avec date de retrait.",
    );
  }

  if (component.catalogStatus !== "active" || component.withdrawnAt !== null) {
    throw new ComponentPublicationWithdrawalError(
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
  component: ComponentPublicationWithdrawalPublicComponent;
}) {
  if (
    component.catalogStatus === "withdrawn" &&
    component.withdrawnAt !== null &&
    publication.withdrawnAt !== null &&
    component.withdrawnAt.getTime() === publication.withdrawnAt.getTime()
  ) {
    return publication.withdrawnAt;
  }

  throw new ComponentPublicationWithdrawalError(
    publication.withdrawnAt === null
      ? "invalid-publication-state"
      : "invalid-component-state",
    "État de retrait incohérent.",
  );
}

async function withdrawPublicationThroughFoundation({
  transaction,
  providerProductId,
  withdrawnAt,
  note,
}: {
  transaction: ComponentPublicationWithdrawalTransaction;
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
    if (error instanceof ComponentPublicationWithdrawalError) {
      throw error;
    }

    if (error instanceof ProviderProductPublicationError) {
      throw new ComponentPublicationWithdrawalError(
        "publication-foundation-failed",
        "Retrait de publication impossible.",
      );
    }

    throw new ComponentPublicationWithdrawalError(
      "publication-foundation-failed",
      "Retrait de publication impossible.",
    );
  }
}

export async function withdrawPublishedComponent({
  repository,
  input,
  expectedCategory,
  clock = { now: () => new Date() },
}: {
  repository: ComponentPublicationWithdrawalRepository;
  input: WithdrawPublishedComponentInput;
  expectedCategory: BuilderComponentRouteSlug;
  clock?: ComponentPublicationWithdrawalClock;
}): Promise<WithdrawPublishedComponentResult> {
  const providerProductId = normalizeProviderProductId(input.providerProductId);
  const reasonCode = normalizeReasonCode(input.reasonCode);
  const note = createComponentPublicationWithdrawalEventNote({
    reasonCode,
    note: input.note,
  });

  return repository.withTransaction(async (transaction) => {
    const providerLocked = await transaction.lockProviderProductForWithdrawal({
      providerProductId,
    });

    if (!providerLocked) {
      throw new ComponentPublicationWithdrawalError(
        "provider-product-not-found",
        "Produit fournisseur introuvable.",
      );
    }

    const publication = await transaction.getPublicationByProviderProductId({
      providerProductId,
    });

    if (!publication) {
      throw new ComponentPublicationWithdrawalError(
        "publication-not-found",
        "Publication fournisseur introuvable.",
      );
    }

    const publicComponentId = assertPublicationLinked(publication);
    const component = assertExpectedComponent({
      component: await transaction.getPublicComponentForWithdrawal({
        publicComponentId,
      }),
      expectedCategory,
    });

    if (publication.publicationStatus === "withdrawn") {
      const withdrawnAt = assertWithdrawnConsistentState({
        publication,
        component,
      });
      const historicalReasonCode = await transaction.getWithdrawalEventReason({
        publicationId: publication.id,
        providerProductId,
      });

      if (!historicalReasonCode) {
        throw new ComponentPublicationWithdrawalError(
          "invalid-publication-state",
          "Événement de retrait introuvable.",
        );
      }

      return {
        providerProductId,
        publicationId: publication.id,
        publicComponentId,
        category: expectedCategory,
        publicationStatus: "withdrawn",
        componentCatalogStatus: "withdrawn",
        reasonCode: historicalReasonCode,
        changed: false,
        withdrawnAt,
      };
    }

    if (publication.publicationStatus !== "published") {
      throw new ComponentPublicationWithdrawalError(
        "publication-not-published",
        "La publication n'est pas publiée.",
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
      throw new ComponentPublicationWithdrawalError(
        "publication-foundation-failed",
        "Retrait de publication impossible.",
      );
    }

    return {
      providerProductId,
      publicationId: result.publicationId,
      publicComponentId: withdrawnComponent.id,
      category: expectedCategory,
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode,
      changed: true,
      withdrawnAt,
    };
  });
}
