import {
  createComponentPublicationWithdrawalEventNote,
  isComponentPublicationWithdrawalReasonCode,
} from "../component-publication-withdrawal";
import { FcEscStackPublicationWithdrawalError } from "./fc-esc-stack-publication-withdrawal-errors";
import type {
  FcEscStackPublicationWithdrawalBundle,
  FcEscStackPublicationWithdrawalClock,
  FcEscStackPublicationWithdrawalPublication,
  FcEscStackPublicationWithdrawalReasonCode,
  FcEscStackPublicationWithdrawalRepository,
  WithdrawPublishedFcEscStackInput,
  WithdrawPublishedFcEscStackResult,
} from "./fc-esc-stack-publication-withdrawal-types";

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new FcEscStackPublicationWithdrawalError(
      "invalid-input",
      "L'identifiant du produit fournisseur est requis.",
    );
  }

  return normalized;
}

function normalizeReasonCode(reasonCode: string) {
  if (!isComponentPublicationWithdrawalReasonCode(reasonCode)) {
    throw new FcEscStackPublicationWithdrawalError(
      "invalid-input",
      "Motif de retrait invalide.",
    );
  }

  return reasonCode;
}

function createWithdrawalEventNote({
  reasonCode,
  note,
}: {
  reasonCode: FcEscStackPublicationWithdrawalReasonCode;
  note: string | null | undefined;
}) {
  try {
    return createComponentPublicationWithdrawalEventNote({ reasonCode, note });
  } catch {
    throw new FcEscStackPublicationWithdrawalError(
      "invalid-input",
      "Note de retrait invalide.",
    );
  }
}

function getPublicBundleId(
  publication: FcEscStackPublicationWithdrawalPublication,
) {
  if (
    publication.publicComponentId !== null ||
    publication.publicBundleId === null
  ) {
    throw new FcEscStackPublicationWithdrawalError(
      "publication-target-conflict",
      "La publication fournisseur ne cible pas une stack publique.",
    );
  }

  return publication.publicBundleId;
}

function assertExpectedBundle(
  bundle: FcEscStackPublicationWithdrawalBundle | null,
) {
  if (!bundle) {
    throw new FcEscStackPublicationWithdrawalError(
      "public-bundle-not-found",
      "Stack publique introuvable.",
    );
  }

  if (bundle.bundleType !== "fc-esc-stack") {
    throw new FcEscStackPublicationWithdrawalError(
      "unsupported-bundle-type",
      "Le bundle public n'est pas une stack FC/ESC.",
    );
  }

  return bundle;
}

function assertPublishedState({
  publication,
  bundle,
}: {
  publication: FcEscStackPublicationWithdrawalPublication;
  bundle: FcEscStackPublicationWithdrawalBundle;
}) {
  if (publication.publishedAt === null || publication.withdrawnAt !== null) {
    throw new FcEscStackPublicationWithdrawalError(
      "invalid-publication-state",
      "État de publication de la stack incohérent.",
    );
  }

  if (bundle.catalogStatus !== "active" || bundle.withdrawnAt !== null) {
    throw new FcEscStackPublicationWithdrawalError(
      "invalid-bundle-state",
      "État de la stack publique incohérent.",
    );
  }
}

function getHistoricalWithdrawalDate({
  publication,
  bundle,
}: {
  publication: FcEscStackPublicationWithdrawalPublication;
  bundle: FcEscStackPublicationWithdrawalBundle;
}) {
  if (
    publication.withdrawnAt === null ||
    bundle.catalogStatus !== "withdrawn" ||
    bundle.withdrawnAt === null ||
    publication.withdrawnAt.getTime() !== bundle.withdrawnAt.getTime()
  ) {
    throw new FcEscStackPublicationWithdrawalError(
      publication.withdrawnAt === null
        ? "invalid-publication-state"
        : "invalid-bundle-state",
      "État de retrait de la stack incohérent.",
    );
  }

  return publication.withdrawnAt;
}

export async function withdrawPublishedFcEscStack({
  repository,
  input,
  clock = { now: () => new Date() },
}: Readonly<{
  repository: FcEscStackPublicationWithdrawalRepository;
  input: WithdrawPublishedFcEscStackInput;
  clock?: FcEscStackPublicationWithdrawalClock;
}>): Promise<WithdrawPublishedFcEscStackResult> {
  try {
    const providerProductId = normalizeProviderProductId(
      input.providerProductId,
    );
    const reasonCode = normalizeReasonCode(input.reasonCode);
    const note = createWithdrawalEventNote({
      reasonCode,
      note: input.note,
    });

    return await repository.withTransaction(async (transaction) => {
      const providerLocked =
        await transaction.lockProviderProductForWithdrawal({
          providerProductId,
        });

      if (!providerLocked) {
        throw new FcEscStackPublicationWithdrawalError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        );
      }

      const publication =
        await transaction.getPublicationByProviderProductId({
          providerProductId,
        });

      if (!publication) {
        throw new FcEscStackPublicationWithdrawalError(
          "publication-not-found",
          "Publication fournisseur introuvable.",
        );
      }

      const publicBundleId = getPublicBundleId(publication);
      const bundle = assertExpectedBundle(
        await transaction.getPublicBundleForWithdrawal({ publicBundleId }),
      );

      if (publication.publicationStatus === "withdrawn") {
        const withdrawnAt = getHistoricalWithdrawalDate({
          publication,
          bundle,
        });
        const historicalReasonCode =
          await transaction.getWithdrawalEventReason({
            publicationId: publication.id,
            providerProductId,
            publicBundleId,
          });

        if (!historicalReasonCode) {
          throw new FcEscStackPublicationWithdrawalError(
            "invalid-publication-state",
            "Événement de retrait de la stack introuvable.",
          );
        }

        return {
          providerProductId,
          publicationId: publication.id,
          publicBundleId,
          bundleType: "fc-esc-stack",
          publicationStatus: "withdrawn",
          bundleCatalogStatus: "withdrawn",
          reasonCode: historicalReasonCode,
          withdrawnAt,
          changed: false,
        };
      }

      if (publication.publicationStatus !== "published") {
        throw new FcEscStackPublicationWithdrawalError(
          "publication-not-published",
          "La publication de la stack n'est pas publiée.",
        );
      }

      assertPublishedState({ publication, bundle });

      const withdrawnAt = clock.now();
      const withdrawnBundle = await transaction.markPublicBundleWithdrawn({
        publicBundleId,
        withdrawnAt,
      });
      const transition =
        await transaction.withdrawProviderProductPublication({
          providerProductId,
          publicationId: publication.id,
          publicBundleId,
          withdrawnAt,
          note,
        });

      if (
        withdrawnBundle.id !== publicBundleId ||
        withdrawnBundle.bundleType !== "fc-esc-stack" ||
        withdrawnBundle.catalogStatus !== "withdrawn" ||
        withdrawnBundle.withdrawnAt?.getTime() !== withdrawnAt.getTime() ||
        transition.providerProductId !== providerProductId ||
        transition.publicationId !== publication.id ||
        transition.publicBundleId !== publicBundleId ||
        transition.publicComponentId !== null ||
        transition.previousStatus !== "published" ||
        transition.currentStatus !== "withdrawn" ||
        !transition.changed
      ) {
        throw new FcEscStackPublicationWithdrawalError(
          "publication-foundation-failed",
          "Retrait de la publication de la stack impossible.",
        );
      }

      return {
        providerProductId,
        publicationId: publication.id,
        publicBundleId,
        bundleType: "fc-esc-stack",
        publicationStatus: "withdrawn",
        bundleCatalogStatus: "withdrawn",
        reasonCode,
        withdrawnAt,
        changed: true,
      };
    });
  } catch (error) {
    if (error instanceof FcEscStackPublicationWithdrawalError) {
      throw error;
    }

    throw new FcEscStackPublicationWithdrawalError(
      "repository-error",
      "Retrait de la stack FC/ESC impossible.",
    );
  }
}
