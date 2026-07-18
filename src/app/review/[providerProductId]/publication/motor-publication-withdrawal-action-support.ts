import "server-only";

import { revalidatePath } from "next/cache";
import { createBuilderComponentDetailPath } from "../../../builder/builder-component-detail";
import {
  MotorPublicationWithdrawalError,
} from "@/server/motor-publication-withdrawal";
import {
  MotorPublicationWithdrawalFormError,
  type MotorPublicationWithdrawalActionState,
} from "./motor-publication-withdrawal-ui";

type MotorWithdrawalRuntime = {
  publicationReadModel: {
    getPublicationUiState(input: { providerProductId: string }): Promise<{
      kind: string;
      publicComponentId?: string | null;
      publicComponentCategorySlug?: string | null;
      publicComponentSlug?: string | null;
    }>;
  };
};

export function revalidateMotorWithdrawalPaths({
  providerProductId,
  publicComponentHref,
}: {
  providerProductId: string;
  publicComponentHref: string | null;
}) {
  revalidatePath("/components");
  revalidatePath("/builder/catalog");
  revalidatePath("/builder/select/motor");
  revalidatePath(`/review/${providerProductId}`);
  revalidatePath(`/review/${providerProductId}/publication`);

  if (publicComponentHref) {
    revalidatePath(publicComponentHref);
  }
}

export async function resolveServerMotorPublicComponentHref({
  runtime,
  providerProductId,
  publicComponentId,
}: {
  runtime: MotorWithdrawalRuntime;
  providerProductId: string;
  publicComponentId: string;
}) {
  try {
    const publicationState = await runtime.publicationReadModel.getPublicationUiState({
      providerProductId,
    });

    if (
      publicationState.kind !== "publication" ||
      publicationState.publicComponentId !== publicComponentId ||
      publicationState.publicComponentCategorySlug !== "motor" ||
      !publicationState.publicComponentSlug
    ) {
      return null;
    }

    return createBuilderComponentDetailPath(
      "motor",
      publicationState.publicComponentSlug,
    );
  } catch {
    return null;
  }
}

export function motorWithdrawalMessageFor(error: unknown) {
  if (error instanceof MotorPublicationWithdrawalFormError) {
    return error.message;
  }

  if (error instanceof MotorPublicationWithdrawalError) {
    switch (error.code) {
      case "invalid-input":
        return "Le formulaire de retrait est invalide.";
      case "provider-product-not-found":
        return "Le produit fournisseur est introuvable.";
      case "publication-not-found":
      case "publication-not-linked":
        return "La publication moteur est introuvable ou incomplète.";
      case "unsupported-category":
        return "Le composant publié n'est pas un moteur.";
      case "publication-not-published":
        return "Cette publication moteur ne peut pas être retirée dans son état actuel.";
      case "invalid-publication-state":
      case "invalid-component-state":
        return "L'état de publication est incohérent. Aucune modification n'a été effectuée.";
      case "public-component-not-found":
        return "Le composant public lié est introuvable.";
      case "repository-error":
      case "publication-foundation-failed":
      case "invalid-database-data":
        return "Le retrait du moteur est temporairement indisponible.";
    }
  }

  return "Le retrait du moteur est temporairement indisponible.";
}

export function motorWithdrawalErrorState({
  previousState,
  message,
}: {
  previousState: MotorPublicationWithdrawalActionState;
  message: string;
}): MotorPublicationWithdrawalActionState {
  return {
    ...previousState,
    status: "error",
    message,
  };
}
