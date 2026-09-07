import { z } from "zod";
import {
  FrameSpecificationsSchema,
  type FrameSpecifications,
} from "../../features/catalog/frame-specifications";
import {
  analyzeFrameReviewVariants,
  getFrameReviewApprovalBlockers,
} from "../provider-product-review/provider-product-frame-review-preparation";
import {
  evaluateFrameCommercialConfigurationResolutionFreshness,
  unresolvedFrameVariantAmbiguities,
} from "../frame-commercial-configuration-resolution";
import { FrameExtractionSpecsSchema } from "../product-spec-extraction/product-spec-schemas";
import type {
  FrameRepublicationErrorCode,
  FrameRepublicationPreparation,
  FrameRepublicationRepository,
  FrameRepublicationResult,
  FrameRepublicationSnapshot,
  RepublishFrameInput,
} from "./frame-republication-types";

export const FRAME_REPUBLICATION_CREATED_BY =
  "review-manual-frame-republication" as const;
export const FRAME_REPUBLICATION_ALIAS_REASON =
  "frame-controlled-republication" as const;

export class FrameRepublicationError extends Error {
  constructor(
    readonly code: FrameRepublicationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "FrameRepublicationError";
  }
}

const UuidSchema = z.string().uuid();
const SlugSchema = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

function analysisFor(snapshot: FrameRepublicationSnapshot) {
  const product = snapshot.product;
  if (!product) return null;

  return analyzeFrameReviewVariants({
    title: product.title,
    classification: {
      category: product.classificationCategory,
      confidence: product.classificationConfidence,
      score: product.classificationScore,
      version: product.classificationVersion,
    },
  });
}

function parseSpecifications(snapshot: FrameRepublicationSnapshot) {
  const parsed = FrameSpecificationsSchema.safeParse(snapshot.source?.specs);
  return parsed.success ? parsed.data : null;
}

function extractionSpecifications(snapshot: FrameRepublicationSnapshot) {
  const parsed = FrameExtractionSpecsSchema.safeParse(
    snapshot.source?.extraction?.specs,
  );
  if (!parsed.success) return null;
  const value = parsed.data;
  const canonical = FrameSpecificationsSchema.safeParse({
    frame_format: value.frameFormat?.value,
    wheelbase_mm: value.wheelbaseMm?.value,
    max_prop_size_inches: value.supportedPropSizeIn?.value,
    motor_mount_patterns_mm: value.motorMountPatternsMm?.value,
    stack_mount_patterns_mm: value.stackMountPatternsMm?.value,
    camera_widths_mm: value.cameraWidthsMm?.value,
    frame_weight_grams: value.frameWeightGrams?.value,
    // No automatic extraction ever produces this field (human-only).
    digital_vtx_mount_patterns_mm: null,
  });
  return canonical.success ? canonical.data : null;
}

export function evaluateFrameRepublicationPreparation(
  snapshot: FrameRepublicationSnapshot,
): FrameRepublicationPreparation {
  const blockers: string[] = [];
  const product = snapshot.product;
  const publication = snapshot.publication;
  const component = snapshot.component;
  const source = snapshot.source;
  const analysis = analysisFor(snapshot);
  const specifications = parseSpecifications(snapshot);
  const extractionCanonical = extractionSpecifications(snapshot);

  if (!product) blockers.push("Produit fournisseur introuvable.");
  if (!publication) blockers.push("Publication fournisseur introuvable.");
  if (publication && publication.status !== "withdrawn") {
    blockers.push("La publication n’est pas retirée.");
  }
  if (!component) blockers.push("Composant public lié introuvable.");
  if (
    publication &&
    component &&
    publication.publicComponentId !== component.id
  ) {
    blockers.push("La publication ne référence pas le composant public chargé.");
  }
  if (component && component.catalogStatus !== "withdrawn") {
    blockers.push("Le composant public n’est pas retiré.");
  }
  if (component && component.category !== "frame") {
    blockers.push("Le composant public n’est pas une Frame.");
  }
  if (product?.reviewStatus !== "approved") {
    blockers.push("La Review doit être approuvée.");
  }
  if (product?.reviewedCategory !== "frame") {
    blockers.push("La catégorie Review doit être Frame.");
  }
  if (snapshot.publicationCount !== 1) {
    blockers.push("Le produit doit posséder exactement une publication.");
  }
  if (snapshot.activePublicationCount !== 0) {
    blockers.push("Une autre publication active existe déjà.");
  }
  if (snapshot.otherActiveLinkedComponentCount !== 0) {
    blockers.push("Un autre composant actif est déjà lié au produit.");
  }
  if (!source || !source.currentEventId) {
    blockers.push("L’événement courant de source structurée est introuvable.");
  }
  if (!product?.sourceSnapshotId) {
    blockers.push("Le snapshot fournisseur courant est introuvable.");
  }
  if (
    product?.sourceSnapshotId &&
    source?.sourceSnapshotId !== product.sourceSnapshotId
  ) {
    blockers.push("La source structurée appartient à un ancien snapshot fournisseur.");
  }
  if (
    product?.sourceSnapshotId &&
    source?.currentEventSourceSnapshotId !== product.sourceSnapshotId
  ) {
    blockers.push("L’événement de source appartient à un ancien snapshot fournisseur.");
  }
  if (
    product?.sourceSnapshotId &&
    source?.extraction?.sourceSnapshotId !== product.sourceSnapshotId
  ) {
    blockers.push("L’extraction canonique appartient à un ancien snapshot fournisseur.");
  }
  if (
    source?.extraction &&
    source.currentExtractionId !== source.extraction.id
  ) {
    blockers.push("L’extraction canonique ne correspond pas à l’extraction courante de la source.");
  }
  if (!specifications) {
    blockers.push("Les spécifications Frame canoniques sont invalides.");
  }
  if (
    specifications &&
    (!extractionCanonical ||
      JSON.stringify(extractionCanonical) !== JSON.stringify(specifications))
  ) {
    blockers.push("L’extraction canonique ne correspond pas à la source structurée Frame.");
  }

  if (product && analysis) {
    blockers.push(
      ...getFrameReviewApprovalBlockers({
        providerProductId: product.id,
        classificationCategory: product.classificationCategory,
        productSourceSnapshotId: product.sourceSnapshotId,
        structuredSource: source
          ? {
              category: source.category,
              sourceSnapshotId: source.sourceSnapshotId,
              currentExtractionId: source.currentExtractionId,
              frameConfigurationResolutionEventId:
                source.frameConfigurationResolutionEventId,
            }
          : null,
        canonicalExtraction: source?.extraction
          ? {
              id: source.extraction.id,
              category: source.extraction.category,
              extractionOrigin:
                source.extraction.origin === "structured-source"
                  ? "structured-source"
                  : "automatic",
            }
          : null,
        publicationExists: snapshot.activePublicationCount > 0,
        variantAnalysis: analysis,
        commercialResolution: snapshot.resolution,
      }),
    );
  }

  return Object.freeze({
    eligible: blockers.length === 0,
    blockers: Object.freeze([...new Set(blockers)]),
    snapshot,
    analysis,
    specifications,
  });
}

export async function getFrameRepublicationPreparation({
  repository,
  providerProductId,
}: {
  repository: FrameRepublicationRepository;
  providerProductId: string;
}) {
  if (!UuidSchema.safeParse(providerProductId).success) {
    throw new FrameRepublicationError("invalid-input", "Identifiant produit invalide.");
  }
  return evaluateFrameRepublicationPreparation(
    await repository.getPreparationSnapshot(providerProductId),
  );
}

function validateInput(input: RepublishFrameInput) {
  if (
    !UuidSchema.safeParse(input.providerProductId).success ||
    !UuidSchema.safeParse(input.expectedPublicationId).success ||
    !UuidSchema.safeParse(input.expectedPublicComponentId).success ||
    !UuidSchema.safeParse(input.expectedSourceSnapshotId).success ||
    !SlugSchema.safeParse(input.publicSlug).success ||
    !Number.isSafeInteger(input.expectedStructuredSourceRevision) ||
    input.expectedStructuredSourceRevision < 1 ||
    !Number.isSafeInteger(input.expectedFrameConfigurationResolutionRevision) ||
    input.expectedFrameConfigurationResolutionRevision < 1 ||
    !input.publicName.trim() ||
    !input.createdBy.trim() ||
    !(input.republishedAt instanceof Date) ||
    Number.isNaN(input.republishedAt.getTime())
  ) {
    throw new FrameRepublicationError("invalid-input", "Demande de republication invalide.");
  }
  if (
    !input.confirmSpecifications ||
    !input.confirmIdentity ||
    !input.confirmRepublication
  ) {
    throw new FrameRepublicationError(
      "confirmation-required",
      "Les trois confirmations humaines sont obligatoires.",
    );
  }
}

function publicIdentity(publicName: string, brand: string) {
  const name = publicName.trim().replace(/\s+/g, " ");
  const prefix = `${brand} `;
  if (!name.startsWith(prefix) || name.length === prefix.length) {
    throw new FrameRepublicationError(
      "invalid-input",
      `Le nom public doit commencer par la marque ${brand}.`,
    );
  }
  return { brand, model: name.slice(prefix.length) };
}

function noteFor(sourceRevision: number) {
  return `republication:frame-controlled;source-revision=${sourceRevision}`;
}

function assertExpectedState(
  input: RepublishFrameInput,
  preparation: FrameRepublicationPreparation,
) {
  const { snapshot } = preparation;
  if (!snapshot.product || !snapshot.publication || !snapshot.component) {
    throw new FrameRepublicationError("unavailable", "État de republication indisponible.");
  }
  if (snapshot.publication.id !== input.expectedPublicationId) {
    throw new FrameRepublicationError("stale-publication", "La publication a changé.");
  }
  if (snapshot.component.id !== input.expectedPublicComponentId) {
    throw new FrameRepublicationError("stale-component", "Le composant public a changé.");
  }
  if (snapshot.publication.publicComponentId !== snapshot.component.id) {
    throw new FrameRepublicationError(
      "stale-component",
      "La publication ne référence plus le composant public attendu.",
    );
  }
  if (snapshot.product.sourceSnapshotId !== input.expectedSourceSnapshotId) {
    throw new FrameRepublicationError("stale-snapshot", "Le snapshot fournisseur a changé.");
  }
  if (snapshot.source?.revision !== input.expectedStructuredSourceRevision) {
    throw new FrameRepublicationError("stale-source", "La source structurée a changé.");
  }
  if (
    !snapshot.product.sourceSnapshotId ||
    snapshot.source?.sourceSnapshotId !== snapshot.product.sourceSnapshotId ||
    snapshot.source?.currentEventSourceSnapshotId !== snapshot.product.sourceSnapshotId ||
    snapshot.source?.extraction?.sourceSnapshotId !== snapshot.product.sourceSnapshotId ||
    snapshot.source?.currentExtractionId !== snapshot.source?.extraction?.id
  ) {
    throw new FrameRepublicationError(
      "stale-source",
      "La source ou son extraction canonique appartient à un ancien snapshot.",
    );
  }
  if (
    snapshot.resolution?.revision !==
    input.expectedFrameConfigurationResolutionRevision
  ) {
    throw new FrameRepublicationError("stale-resolution", "La résolution commerciale a changé.");
  }
  if (snapshot.publication.status !== "withdrawn") {
    throw new FrameRepublicationError("not-withdrawn", "La publication n’est plus retirée.");
  }
  if (snapshot.component.catalogStatus !== "withdrawn") {
    throw new FrameRepublicationError("stale-component", "Le composant public a changé.");
  }
  if (preparation.analysis) {
    const freshness = evaluateFrameCommercialConfigurationResolutionFreshness({
      providerProductId: input.providerProductId,
      sourceSnapshotId: snapshot.product.sourceSnapshotId,
      analysis: preparation.analysis,
      resolution: snapshot.resolution,
    });
    if (!freshness.fresh) {
      throw new FrameRepublicationError("stale-resolution", "La résolution commerciale est obsolète.");
    }
    if (
      unresolvedFrameVariantAmbiguities({
        analysis: preparation.analysis,
        resolutionFresh: freshness.fresh,
      }).length > 0
    ) {
      throw new FrameRepublicationError("ambiguous-frame", "Une ambiguïté Frame reste active.");
    }
  }
  if (!preparation.eligible) {
    throw new FrameRepublicationError(
      "unavailable",
      preparation.blockers[0] ?? "Republication impossible.",
    );
  }
}

function sameSpecifications(left: unknown, right: FrameSpecifications) {
  const parsed = FrameSpecificationsSchema.safeParse(left);
  return parsed.success && JSON.stringify(parsed.data) === JSON.stringify(right);
}

export async function republishProviderProductFramePublication({
  repository,
  input,
}: {
  repository: FrameRepublicationRepository;
  input: RepublishFrameInput;
}): Promise<FrameRepublicationResult> {
  validateInput(input);

  return repository.withTransaction(async (transaction) => {
    const snapshot = await transaction.lockRepublicationState({
      providerProductId: input.providerProductId,
      publicationId: input.expectedPublicationId,
      publicComponentId: input.expectedPublicComponentId,
    });
    const preparation = evaluateFrameRepublicationPreparation(snapshot);
    const specifications = preparation.specifications;
    const publication = snapshot.publication;
    const component = snapshot.component;
    const source = snapshot.source;

    if (!publication) {
      throw new FrameRepublicationError("stale-publication", "La publication attendue est introuvable.");
    }
    if (!component) {
      throw new FrameRepublicationError("stale-component", "Le composant attendu est introuvable.");
    }
    if (!source || !specifications) {
      throw new FrameRepublicationError("stale-source", "La source structurée est indisponible.");
    }
    const identity = publicIdentity(input.publicName, component.brand);
    const slug = input.publicSlug.trim();
    const note = noteFor(source.revision);

    if (
      publication.status === "published" &&
      component.catalogStatus === "active" &&
      component.slug === slug &&
      component.brand === identity.brand &&
      component.model === identity.model &&
      sameSpecifications(component.specifications, specifications) &&
      publication.structuredSpecSourceEventId === source.currentEventId
    ) {
      const equivalent = await transaction.findEquivalentRepublicationEvent({
        publicationId: publication.id,
        providerProductId: input.providerProductId,
        publicComponentId: component.id,
        note,
      });
      if (!equivalent) {
        throw new FrameRepublicationError("not-withdrawn", "Publication active incohérente.");
      }
      return {
        changed: false,
        publicationId: publication.id,
        publicComponentId: component.id,
        publicationStatus: "published",
        componentCatalogStatus: "active",
        eventId: null,
        canonicalPath: `/builder/components/frame/${slug}`,
        slug,
        specifications,
      };
    }

    assertExpectedState(input, preparation);
    if (publication.status !== "withdrawn" || component.catalogStatus !== "withdrawn") {
      throw new FrameRepublicationError("not-withdrawn", "La publication n’est plus retirée.");
    }
    if (!source.currentEventId) {
      throw new FrameRepublicationError("stale-source", "Événement de source absent.");
    }

    await transaction.lockSlugNamespaces([component.slug, slug]);
    const [canonicalConflict, aliasConflict] = await Promise.all([
      transaction.findComponentBySlug(slug),
      transaction.findAlias(slug),
    ]);
    if (
      (canonicalConflict && canonicalConflict.id !== component.id) ||
      aliasConflict
    ) {
      throw new FrameRepublicationError("identity-conflict", "Le slug public est déjà utilisé.");
    }

    const { eventId } = await transaction.reactivate({
      providerProductId: input.providerProductId,
      publicationId: publication.id,
      publicComponentId: component.id,
      structuredSpecSourceEventId: source.currentEventId,
      oldSlug: component.slug,
      newSlug: slug,
      brand: identity.brand,
      model: identity.model,
      specifications,
      note,
      republishedAt: input.republishedAt,
      createdBy: input.createdBy,
    });

    return {
      changed: true,
      publicationId: publication.id,
      publicComponentId: component.id,
      publicationStatus: "published",
      componentCatalogStatus: "active",
      eventId,
      canonicalPath: `/builder/components/frame/${slug}`,
      slug,
      specifications,
    };
  });
}
