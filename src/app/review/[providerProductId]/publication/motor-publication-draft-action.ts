import { createBuilderComponentDetailPath } from "../../../builder/builder-component-detail";
import {
  MotorPublicationError,
  publishMotorProviderProduct,
  type MotorPublicationRepository,
} from "../../../../server/motor-publication";
import { evaluateMotorPublicationQuality } from "../../../../server/motor-publication-quality/evaluate-motor-publication-quality";
import type {
  MotorPublicationQualityAcknowledgement,
} from "../../../../server/motor-publication-quality/motor-publication-quality-types";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../../../../server/product-spec-extraction/product-spec-extractor";
import {
  prepareMotorPublicationDraft,
  type MotorPublicationDraftOverrides,
} from "../../../../server/provider-publication-readiness/motor-publication-draft";
import {
  ProviderPublicationDraftError,
  ProviderPublicationReadinessError,
} from "../../../../server/provider-publication-readiness";
import {
  createMotorPublicationDraftViewModel,
  parseMotorPublicationActionIntent,
  parseMotorPublicationConfirmation,
  parseMotorPublicationDraftOverrides,
  parseMotorPublicationQualityAcknowledgements,
  type MotorPublicationDraftFieldViewModel,
  type MotorPublicationDraftActionState,
  type MotorPublicationDraftViewModel,
} from "./motor-publication-draft-ui";

export type MotorPublicationDraftLoadFailure =
  | "not-found"
  | "unsupported-category"
  | "unavailable";

function motorDraftErrorMessageFor(error: unknown) {
  if (error instanceof ProviderPublicationDraftError) {
    switch (error.code) {
      case "invalid-input":
        return "Les valeurs du formulaire moteur ne sont pas valides.";
      case "unsupported-category":
        return "Seuls les produits approuvés en catégorie moteur sont supportés.";
      case "unsupported-version":
        return "La version d'extraction de specs n'est pas supportée.";
    }
  }

  if (error instanceof Error) {
    return "Les valeurs du formulaire moteur ne sont pas valides.";
  }

  return "Recalcul du brouillon moteur impossible.";
}

export function motorPublicationErrorMessageFor(error: unknown) {
  if (error instanceof MotorPublicationError) {
    switch (error.code) {
      case "invalid-input":
        return "Les informations de publication ne sont pas valides.";
      case "provider-product-not-found":
        return "Le produit fournisseur est introuvable.";
      case "review-not-approved":
        return "Le produit fournisseur doit être approuvé avant publication.";
      case "unsupported-category":
        return "Seuls les produits approuvés en catégorie moteur sont supportés.";
      case "draft-not-ready":
        return "Le brouillon moteur doit être entièrement complété et confirmé avant publication.";
      case "quality-blocked":
        return "La qualité du brouillon bloque la publication. Corrigez les points obligatoires.";
      case "quality-warning-unacknowledged":
        return "Confirmez tous les points qualité avant publication.";
      case "stale-quality-acknowledgement":
        return "Les confirmations qualité ne correspondent plus au brouillon courant. Recalculez le brouillon.";
      case "public-category-not-found":
        return "La catégorie publique moteur est introuvable.";
      case "slug-conflict":
        return "Ce slug est déjà utilisé. Choisissez un autre slug.";
      case "publication-already-linked":
        return "Une liaison avec un composant public existe déjà.";
      case "publication-already-published":
        return "Ce produit fournisseur est déjà publié.";
      case "publication-withdrawn":
        return "Une publication retirée ne peut pas être republiée depuis cette interface.";
      case "invalid-publication-state":
      case "public-component-insert-failed":
      case "publication-foundation-failed":
      case "repository-error":
      case "invalid-database-data":
        return "Publication moteur impossible pour le moment.";
    }
  }

  return motorDraftErrorMessageFor(error);
}

export function motorPublicationDraftLoadFailureFor(
  error: unknown,
): MotorPublicationDraftLoadFailure {
  if (
    error instanceof ProviderPublicationDraftError &&
    error.code === "unsupported-category"
  ) {
    return "unsupported-category";
  }

  if (
    error instanceof ProviderPublicationReadinessError &&
    error.code === "not-found"
  ) {
    return "not-found";
  }

  if (
    error instanceof MotorPublicationError &&
    error.code === "provider-product-not-found"
  ) {
    return "not-found";
  }

  return "unavailable";
}

export function motorPublicationDraftLoadFailureMessageFor(
  failure: MotorPublicationDraftLoadFailure,
) {
  return failure === "unavailable"
    ? "Le brouillon moteur est temporairement indisponible."
    : "Cette page supporte uniquement les produits approuvés avec la catégorie validée hélice ou moteur.";
}

function preserveSubmittedValuesInField(
  field: MotorPublicationDraftFieldViewModel,
  formData: Pick<FormData, "get">,
): MotorPublicationDraftFieldViewModel {
  const submitted = formData.get(field.name);

  if (typeof submitted !== "string") {
    return field;
  }

  return {
    ...field,
    value: submitted,
  };
}

function preserveSubmittedValuesInDraft({
  draft,
  formData,
}: {
  draft: MotorPublicationDraftViewModel | null;
  formData: Pick<FormData, "get">;
}) {
  if (!draft) {
    return null;
  }

  return {
    ...draft,
    identityFields: draft.identityFields.map((field) =>
      preserveSubmittedValuesInField(field, formData),
    ),
    specificationFields: draft.specificationFields.map((field) =>
      preserveSubmittedValuesInField(field, formData),
    ),
  };
}

function errorState({
  previousState,
  draft,
  message,
}: {
  previousState: MotorPublicationDraftActionState;
  draft?: MotorPublicationDraftViewModel | null;
  message: string;
}): MotorPublicationDraftActionState {
  return {
    status: "error",
    draft: draft ?? previousState.draft,
    message,
    publication: null,
  };
}

type PreparedMotorDraftAction = {
  overrides: MotorPublicationDraftOverrides;
  draft: MotorPublicationDraftViewModel;
  acknowledgedWarnings: readonly MotorPublicationQualityAcknowledgement[];
} & (
  | {
      ok: true;
    }
  | {
      ok: false;
      message: string;
    }
);

export async function loadMotorPublicationDraftViewModel({
  repository,
  providerProductId,
  overrides,
  acknowledgedWarnings = [],
  acknowledgementMode = "filter-stale",
}: {
  repository: MotorPublicationRepository;
  providerProductId: string;
  overrides?: MotorPublicationDraftOverrides;
  acknowledgedWarnings?: readonly MotorPublicationQualityAcknowledgement[];
  acknowledgementMode?: "filter-stale" | "strict";
}): Promise<PreparedMotorDraftAction> {
  return repository.withTransaction(async (transaction) => {
    const source = await transaction.getMotorPublicationSource({
      providerProductId,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    if (!source) {
      throw new MotorPublicationError(
        "provider-product-not-found",
        "Produit fournisseur introuvable.",
      );
    }

    if (source.extraction?.category !== undefined && source.extraction.category !== "motor") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "Only motor publication drafts are supported.",
      );
    }

    const draft = prepareMotorPublicationDraft({
      providerProduct: {
        providerProductId: source.providerProduct.id,
        reviewStatus: source.providerProduct.reviewStatus,
        reviewedCategory: source.providerProduct.reviewedCategory,
        title: source.providerProduct.title,
        imageUrl: source.providerProduct.imageUrl,
        classification: source.providerProduct.classification,
      },
      extraction: source.extraction,
      overrides,
    });
    const baseQualityAssessment = evaluateMotorPublicationQuality({
      providerTitle: source.providerProduct.title,
      classification: source.providerProduct.classification,
      draft,
      extraction: source.extraction,
    });
    const currentAcknowledgements = acknowledgedWarnings.filter((acknowledgement) =>
      baseQualityAssessment.warnings.some(
        (warning) =>
          warning.code === acknowledgement.code &&
          warning.fingerprint === acknowledgement.fingerprint,
      ),
    );

    if (
      acknowledgementMode === "strict" &&
      currentAcknowledgements.length !== acknowledgedWarnings.length
    ) {
      return {
        ok: false,
        overrides: overrides ?? {},
        acknowledgedWarnings: [],
        draft: createMotorPublicationDraftViewModel(
          draft,
          baseQualityAssessment,
        ),
        message:
          "Les confirmations qualité ne correspondent plus au brouillon courant. Recalculez le brouillon.",
      };
    }

    const qualityAssessment = evaluateMotorPublicationQuality({
      providerTitle: source.providerProduct.title,
      classification: source.providerProduct.classification,
      draft,
      extraction: source.extraction,
      acknowledgedWarnings: currentAcknowledgements,
    });

    return {
      ok: true,
      overrides: overrides ?? {},
      acknowledgedWarnings: currentAcknowledgements,
      draft: createMotorPublicationDraftViewModel(draft, qualityAssessment),
    };
  });
}

export async function submitMotorPublicationDraft({
  repository,
  providerProductId,
  previousState,
  formData,
  publicationFeatureEnabled = true,
}: {
  repository: MotorPublicationRepository;
  providerProductId: string;
  previousState: MotorPublicationDraftActionState;
  formData: FormData;
  publicationFeatureEnabled?: boolean;
}): Promise<MotorPublicationDraftActionState> {
  let intent: "preview" | "publish";
  let overrides: MotorPublicationDraftOverrides;
  let acknowledgedWarnings: readonly MotorPublicationQualityAcknowledgement[];

  try {
    intent = parseMotorPublicationActionIntent(formData);
    overrides = parseMotorPublicationDraftOverrides(formData, {
      mode: intent === "publish" ? "strict" : "partial",
    });
    acknowledgedWarnings = parseMotorPublicationQualityAcknowledgements(formData);
  } catch (error) {
    return errorState({
      previousState,
      draft: preserveSubmittedValuesInDraft({
        draft: previousState.draft,
        formData,
      }),
      message: motorDraftErrorMessageFor(error),
    });
  }

  if (intent === "preview") {
    try {
      const prepared = await loadMotorPublicationDraftViewModel({
        repository,
        providerProductId,
        overrides,
        acknowledgedWarnings,
      });

      return {
        status: "preview-success",
        draft: prepared.draft,
        message:
          "Brouillon moteur recalculé. Aucune modification n'a été enregistrée.",
        publication: null,
      };
    } catch (error) {
      return errorState({
        previousState,
        message: motorDraftErrorMessageFor(error),
      });
    }
  }

  if (!publicationFeatureEnabled) {
    return errorState({
      previousState,
      message: "Publication fournisseur désactivée.",
    });
  }

  let prepared: PreparedMotorDraftAction | null = null;

  try {
    prepared = await loadMotorPublicationDraftViewModel({
      repository,
      providerProductId,
      overrides,
      acknowledgedWarnings,
      acknowledgementMode: "strict",
    });

    if (!parseMotorPublicationConfirmation(formData)) {
      return errorState({
        previousState,
        draft: prepared.draft,
        message:
          "Confirmez explicitement la création et la publication du composant.",
      });
    }

    if (!prepared.ok) {
      return errorState({
        previousState,
        draft: prepared.draft,
        message: prepared.message,
      });
    }

    const result = await publishMotorProviderProduct({
      repository,
      input: {
        providerProductId,
        overrides: prepared.overrides,
        acknowledgedQualityWarnings: prepared.acknowledgedWarnings,
      },
    });

    return {
      status: "published",
      draft: prepared.draft,
      message: "Composant moteur publié dans le catalogue public.",
      publication: {
        ...result,
        publicComponentHref: createBuilderComponentDetailPath(
          "motor",
          result.slug,
        ),
      },
    };
  } catch (error) {
    return errorState({
      previousState,
      draft: prepared?.draft ?? previousState.draft,
      message: motorPublicationErrorMessageFor(error),
    });
  }
}
