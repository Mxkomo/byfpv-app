import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { PropellerProviderProductPublicationDraft, PropellerPublicationDraftOverrides } from "./provider-publication-draft-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import { preparePropellerPublicationDraft } from "./propeller-publication-draft";
import {
  ProviderPublicationReadinessError,
  toSafeProviderPublicationReadinessRepositoryError,
} from "./provider-publication-readiness-errors";
import type { ProviderPublicationReadinessRepository } from "./provider-publication-readiness-types";
import type {
  ProviderPublicationReadinessSource,
  PropellerReadinessExtractionSource,
} from "./provider-publication-readiness-types";

export type PropellerPublicationReadinessDraftSource = {
  providerProduct: ProviderPublicationReadinessSource["providerProduct"];
  extraction: PropellerReadinessExtractionSource | null;
};

function normalizeProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new ProviderPublicationReadinessError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  return normalized;
}

async function loadPropellerPublicationReadinessSource({
  repository,
  providerProductId,
}: {
  repository: ProviderPublicationReadinessRepository;
  providerProductId: string;
}): Promise<ProviderPublicationReadinessSource> {
  const normalizedProviderProductId = normalizeProviderProductId(providerProductId);
  let source;

  try {
    source = await repository.getPropellerReadinessSource({
      providerProductId: normalizedProviderProductId,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
  } catch (error) {
    throw toSafeProviderPublicationReadinessRepositoryError(
      error,
      "Lecture des données de readiness de publication impossible.",
    );
  }

  if (!source) {
    throw new ProviderPublicationReadinessError(
      "not-found",
      "Produit fournisseur introuvable.",
    );
  }

  return source;
}

export async function loadPropellerPublicationReadinessDraftWithSource({
  repository,
  providerProductId,
  overrides,
}: {
  repository: ProviderPublicationReadinessRepository;
  providerProductId: string;
  overrides?: PropellerPublicationDraftOverrides;
}): Promise<{
  source: PropellerPublicationReadinessDraftSource;
  draft: PropellerProviderProductPublicationDraft;
}> {
  const source = await loadPropellerPublicationReadinessSource({
    repository,
    providerProductId,
  });

  if (source.extraction?.category !== undefined && source.extraction.category !== "propeller") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only propeller publication drafts are supported.",
    );
  }

  return {
    source: {
      providerProduct: source.providerProduct,
      extraction: source.extraction,
    },
    draft: preparePropellerPublicationDraft({
      providerProduct: source.providerProduct,
      extraction: source.extraction,
      overrides,
    }),
  };
}

export async function loadPropellerPublicationReadinessDraft({
  repository,
  providerProductId,
  overrides,
}: {
  repository: ProviderPublicationReadinessRepository;
  providerProductId: string;
  overrides?: PropellerPublicationDraftOverrides;
}): Promise<PropellerProviderProductPublicationDraft> {
  const { draft } = await loadPropellerPublicationReadinessDraftWithSource({
    repository,
    providerProductId,
    overrides,
  });

  return draft;
}
