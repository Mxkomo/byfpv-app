import { createBuilderComponentDetailPath } from "../../../builder/builder-component-detail";
import {
  PropellerPublicationError,
  publishPropellerProviderProduct,
  type PropellerPublicationRepository,
} from "../../../../server/propeller-publication";
import {
  ProviderPublicationDraftError,
  ProviderPublicationReadinessError,
  loadPropellerPublicationReadinessDraft,
  type ProviderPublicationReadinessRepository,
} from "../../../../server/provider-publication-readiness";
import {
  createPropellerPublicationDraftViewModel,
  parsePropellerPublicationActionIntent,
  parsePropellerPublicationConfirmation,
  parsePropellerPublicationDraftOverrides,
  type PropellerPublicationDraftActionState,
  type PropellerPublicationDraftViewModel,
} from "./provider-publication-draft-ui";

function draftErrorMessageFor(error: unknown) {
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

export function publicationErrorMessageFor(error: unknown) {
  if (error instanceof PropellerPublicationError) {
    switch (error.code) {
      case "invalid-input":
        return "Les informations de publication ne sont pas valides.";
      case "not-found":
        return "Le produit fournisseur est introuvable.";
      case "publication-not-ready":
        return "Le brouillon doit être entièrement complété et confirmé avant publication.";
      case "public-category-not-found":
        return "La catégorie publique hélice est introuvable.";
      case "slug-conflict":
        return "Ce slug est déjà utilisé. Choisissez un autre slug.";
      case "already-published":
        return "Ce produit fournisseur est déjà publié.";
      case "withdrawn-republication-not-supported":
        return "Une publication retirée ne peut pas être republiée depuis cette interface.";
      case "existing-component-link":
        return "Une liaison avec un composant public existe déjà.";
      case "repository-error":
      case "invalid-database-data":
        return "Publication impossible pour le moment.";
    }
  }

  return draftErrorMessageFor(error);
}

function errorState({
  previousState,
  draft,
  message,
}: {
  previousState: PropellerPublicationDraftActionState;
  draft?: PropellerPublicationDraftViewModel | null;
  message: string;
}): PropellerPublicationDraftActionState {
  return {
    status: "error",
    draft: draft ?? previousState.draft,
    message,
    publication: null,
  };
}

async function loadDraftViewModel({
  repository,
  providerProductId,
  formData,
}: {
  repository: ProviderPublicationReadinessRepository;
  providerProductId: string;
  formData: FormData;
}) {
  const overrides = parsePropellerPublicationDraftOverrides(formData);
  const draft = await loadPropellerPublicationReadinessDraft({
    repository,
    providerProductId,
    overrides,
  });

  return {
    overrides,
    draft: createPropellerPublicationDraftViewModel(draft),
  };
}

export async function submitPropellerPublicationDraft({
  readinessRepository,
  publicationRepository,
  providerProductId,
  previousState,
  formData,
  reviewFeatureEnabled = true,
  publicationFeatureEnabled = true,
}: {
  readinessRepository: ProviderPublicationReadinessRepository;
  publicationRepository: PropellerPublicationRepository;
  providerProductId: string;
  previousState: PropellerPublicationDraftActionState;
  formData: FormData;
  reviewFeatureEnabled?: boolean;
  publicationFeatureEnabled?: boolean;
}): Promise<PropellerPublicationDraftActionState> {
  if (!reviewFeatureEnabled) {
    return errorState({
      previousState,
      message: "Interface de revue fournisseur désactivée.",
    });
  }

  let intent: "preview" | "publish";

  try {
    intent = parsePropellerPublicationActionIntent(formData);
  } catch (error) {
    return errorState({
      previousState,
      message: draftErrorMessageFor(error),
    });
  }

  if (intent === "preview") {
    try {
      const { draft } = await loadDraftViewModel({
        repository: readinessRepository,
        providerProductId,
        formData,
      });

      return {
        status: "preview-success",
        draft,
        message:
          "Brouillon recalculé. Aucune modification n'a été enregistrée.",
        publication: null,
      };
    } catch (error) {
      return errorState({
        previousState,
        message: draftErrorMessageFor(error),
      });
    }
  }

  if (!publicationFeatureEnabled) {
    return errorState({
      previousState,
      message: "Publication fournisseur désactivée.",
    });
  }

  if (!parsePropellerPublicationConfirmation(formData)) {
    return errorState({
      previousState,
      message:
        "Confirmez explicitement la création et la publication du composant.",
    });
  }

  let currentDraft = previousState.draft;

  try {
    const { overrides, draft } = await loadDraftViewModel({
      repository: readinessRepository,
      providerProductId,
      formData,
    });
    currentDraft = draft;
    const result = await publishPropellerProviderProduct({
      repository: publicationRepository,
      input: {
        providerProductId,
        overrides,
      },
    });

    return {
      status: "published",
      draft: currentDraft,
      message: "Composant publié dans le catalogue public.",
      publication: {
        ...result,
        publicComponentHref: createBuilderComponentDetailPath(
          "propeller",
          result.publicComponentSlug,
        ),
      },
    };
  } catch (error) {
    return errorState({
      previousState,
      draft: currentDraft,
      message: publicationErrorMessageFor(error),
    });
  }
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
  const previewFormData = new FormData();

  for (const [key, value] of formData.entries()) {
    previewFormData.append(key, value);
  }

  if (!previewFormData.has("intent")) {
    previewFormData.set("intent", "preview");
  }

  return submitPropellerPublicationDraft({
    readinessRepository: repository,
    publicationRepository: {
      async withTransaction() {
        throw new Error("Preview must not publish.");
      },
    },
    providerProductId,
    previousState: {
      status: "idle",
      draft: null,
      message: null,
      publication: null,
    },
    formData: previewFormData,
    reviewFeatureEnabled: featureEnabled,
    publicationFeatureEnabled: false,
  });
}
