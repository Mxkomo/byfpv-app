import { ProviderPublicationDraftError } from "../../../../server/provider-publication-readiness";
import { ProviderPublicationReadinessError } from "../../../../server/provider-publication-readiness";
import {
  loadPropellerPublicationReadinessDraft,
  type ProviderPublicationReadinessRepository,
} from "../../../../server/provider-publication-readiness";
import {
  createPropellerPublicationDraftViewModel,
  parsePropellerPublicationDraftOverrides,
  type PropellerPublicationDraftActionState,
} from "./provider-publication-draft-ui";

function errorMessageFor(error: unknown) {
  if (error instanceof ProviderPublicationReadinessError) {
    switch (error.code) {
      case "invalid-input":
        return "Identifiant fournisseur invalide.";
      case "not-found":
        return "Produit fournisseur introuvable.";
      case "invalid-database-data":
        return "Les données de readiness en base sont incohérentes.";
      case "repository-error":
        return "Lecture du brouillon impossible.";
    }
  }

  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        return "Les valeurs du formulaire ne sont pas valides.";
      case "unsupported-category":
        return "Seuls les produits approuvés en catégorie hélice sont supportés.";
      case "unsupported-version":
        return "La version d'extraction de specs n'est pas supportée.";
    }
  }

  if (error instanceof Error) {
    return "Les valeurs du formulaire ne sont pas valides.";
  }

  return "Recalcul du brouillon impossible.";
}

export async function previewPropellerPublicationDraft({
  repository,
  providerProductId,
  formData,
  featureEnabled = true,
}: {
  repository: ProviderPublicationReadinessRepository;
  providerProductId: string;
  formData: FormData;
  featureEnabled?: boolean;
}): Promise<PropellerPublicationDraftActionState> {
  if (!featureEnabled) {
    return {
      status: "error",
      draft: null,
      message: "Interface de revue fournisseur désactivée.",
    };
  }

  try {
    const overrides = parsePropellerPublicationDraftOverrides(formData);
    const draft = await loadPropellerPublicationReadinessDraft({
      repository,
      providerProductId,
      overrides,
    });

    return {
      status: "success",
      draft: createPropellerPublicationDraftViewModel(draft),
      message:
        "Brouillon recalculé. Aucune modification n'a été enregistrée.",
    };
  } catch (error) {
    return {
      status: "error",
      draft: null,
      message: errorMessageFor(error),
    };
  }
}
