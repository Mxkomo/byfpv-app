import { createBuilderComponentDetailPath } from "../../../[locale]/builder/builder-component-detail";
import {
  PropellerPublicationError,
  publishPropellerProviderProduct,
  type PropellerPublicationRepository,
} from "../../../../server/propeller-publication";
import {
  ProviderPublicationDraftError,
  ProviderPublicationReadinessError,
  loadPropellerPublicationReadinessDraftWithSource,
  type ProviderPublicationReadinessRepository,
} from "../../../../server/provider-publication-readiness";
import {
  evaluatePropellerPublicationQuality,
  PropellerPublicationQualityError,
  type PropellerPublicationQualityAssessment,
  type PropellerPublicationQualityIssueCode,
} from "../../../../server/propeller-publication-quality";
import {
  createPropellerPublicationDraftViewModel,
  parsePropellerPublicationActionIntent,
  parsePropellerPublicationConfirmation,
  parsePropellerPublicationDraftOverrides,
  parsePropellerPublicationQualityAcknowledgements,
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
  if (error instanceof PropellerPublicationQualityError) {
    return "Les confirmations qualité ne sont plus valides. Recalculez le brouillon.";
  }

  if (error instanceof PropellerPublicationError) {
    switch (error.code) {
      case "invalid-input":
        return "Les informations de publication ne sont pas valides.";
      case "not-found":
        return "Le produit fournisseur est introuvable.";
      case "publication-not-ready":
        return "Le brouillon doit être entièrement complété et confirmé avant publication.";
      case "publication-quality-blocked":
        return "La qualité du brouillon bloque la publication. Corrigez les points obligatoires.";
      case "publication-quality-warning-unacknowledged":
        return "Confirmez tous les points qualité avant publication.";
      case "invalid-quality-acknowledgement":
        return "Les confirmations qualité ne sont plus valides. Recalculez le brouillon.";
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

type PreparedDraftAction = {
  overrides: ReturnType<typeof parsePropellerPublicationDraftOverrides>;
  draft: PropellerPublicationDraftViewModel;
  qualityAssessment: PropellerPublicationQualityAssessment;
} & (
  | {
      ok: true;
    }
  | {
      ok: false;
      message: string;
    }
);

async function loadDraftViewModel({
  repository,
  providerProductId,
  formData,
  acknowledgementMode = "filter-stale",
}: {
  repository: ProviderPublicationReadinessRepository;
  providerProductId: string;
  formData: FormData;
  acknowledgementMode?: "filter-stale" | "strict";
}): Promise<PreparedDraftAction> {
  const overrides = parsePropellerPublicationDraftOverrides(formData);
  const { source, draft } = await loadPropellerPublicationReadinessDraftWithSource({
    repository,
    providerProductId,
    overrides,
  });
  const submittedAcknowledgements =
    parsePropellerPublicationQualityAcknowledgements(formData);
  const baseQualityAssessment = evaluatePropellerPublicationQuality({
    providerTitle: source.providerProduct.title,
    reviewedCategory: source.providerProduct.reviewedCategory,
    draft,
    extraction: source.extraction,
  });
  const applicableWarningCodes = new Set(
    baseQualityAssessment.warnings.map((warning) => warning.code),
  );
  const acknowledgedWarningCodes = submittedAcknowledgements.filter(
    (code): code is PropellerPublicationQualityIssueCode =>
      applicableWarningCodes.has(code as PropellerPublicationQualityIssueCode),
  );

  if (
    acknowledgementMode === "strict" &&
    acknowledgedWarningCodes.length !== submittedAcknowledgements.length
  ) {
    return {
      ok: false,
      overrides,
      qualityAssessment: baseQualityAssessment,
      draft: createPropellerPublicationDraftViewModel(
        draft,
        baseQualityAssessment,
      ),
      message:
        "Les confirmations qualité ne sont plus valides. Recalculez le brouillon.",
    };
  }

  const qualityAssessment = evaluatePropellerPublicationQuality({
    providerTitle: source.providerProduct.title,
    reviewedCategory: source.providerProduct.reviewedCategory,
    draft,
    extraction: source.extraction,
    acknowledgedWarningCodes,
  });

  return {
    ok: true,
    overrides,
    qualityAssessment,
    draft: createPropellerPublicationDraftViewModel(draft, qualityAssessment),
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
      const prepared = await loadDraftViewModel({
        repository: readinessRepository,
        providerProductId,
        formData,
      });

      return {
        status: "preview-success",
        draft: prepared.draft,
        message:
          "Brouillon recalculé. Aucune modification n'a été enregistrée.",
        publication: null,
      };
    } catch (error) {
      return errorState({
        previousState,
        message:
          error instanceof PropellerPublicationQualityError
            ? "Les confirmations qualité ne sont plus valides. Recalculez le brouillon."
            : draftErrorMessageFor(error),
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
    const prepared = await loadDraftViewModel({
      repository: readinessRepository,
      providerProductId,
      formData,
      acknowledgementMode: "strict",
    });
    currentDraft = prepared.draft;

    if (!prepared.ok) {
      return errorState({
        previousState,
        draft: currentDraft,
        message: prepared.message,
      });
    }

    const result = await publishPropellerProviderProduct({
      repository: publicationRepository,
      input: {
        providerProductId,
        overrides: prepared.overrides,
        acknowledgedQualityWarningCodes:
          prepared.draft.quality?.warnings
            .filter((warning) => warning.acknowledged)
            .map((warning) => warning.code) ?? [],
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
