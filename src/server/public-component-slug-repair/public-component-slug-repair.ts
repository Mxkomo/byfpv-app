import type {
  PublicComponentSlugRepairInput,
  PublicComponentSlugRepairRepository,
  PublicComponentSlugRepairResult,
  PublicComponentSlugRepairTransaction,
} from "./public-component-slug-repair-types";

export class PublicComponentSlugRepairError extends Error {
  constructor(
    public readonly code:
      | "invalid-input"
      | "not-found"
      | "conflict"
      | "inconsistent-state"
      | "repository-error",
    message: string,
  ) {
    super(message);
    this.name = "PublicComponentSlugRepairError";
  }
}

const CANONICAL_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function assertInput(input: PublicComponentSlugRepairInput) {
  if (
    !CANONICAL_SLUG_PATTERN.test(input.expectedOldSlug) ||
    !CANONICAL_SLUG_PATTERN.test(input.newSlug) ||
    input.expectedOldSlug === input.newSlug
  ) {
    throw new PublicComponentSlugRepairError(
      "invalid-input",
      "Les slugs de réparation sont invalides.",
    );
  }

  if (
    input.componentId.trim() === "" ||
    input.providerProductId.trim() === "" ||
    input.publicationId.trim() === "" ||
    input.expectedBrand.trim() === "" ||
    input.expectedModel.trim() === "" ||
    input.reason.trim() === "" ||
    input.createdBy.trim() === "" ||
    !Number.isSafeInteger(input.expectedStructuredSourceRevision) ||
    input.expectedStructuredSourceRevision < 1
  ) {
    throw new PublicComponentSlugRepairError(
      "invalid-input",
      "Le contrat de réparation du slug est incomplet.",
    );
  }
}

function result(
  input: PublicComponentSlugRepairInput,
  changed: boolean,
  dryRun: boolean,
): PublicComponentSlugRepairResult {
  return {
    componentId: input.componentId,
    oldSlug: input.expectedOldSlug,
    newSlug: input.newSlug,
    changed,
    dryRun,
    publicationId: input.publicationId,
    publicationStatus: "published",
    structuredSourceRevision: input.expectedStructuredSourceRevision,
  };
}

async function validateAndRepair({
  transaction,
  input,
  dryRun,
}: {
  transaction: PublicComponentSlugRepairTransaction;
  input: PublicComponentSlugRepairInput;
  dryRun: boolean;
}) {
  const component = await transaction.lockComponent(input.componentId);

  if (!component) {
    throw new PublicComponentSlugRepairError(
      "not-found",
      "Le composant public à réparer est introuvable.",
    );
  }

  await transaction.lockSlugNamespaces([
    input.expectedOldSlug,
    input.newSlug,
  ]);

  if (
    component.category !== input.expectedCategory ||
    component.catalogStatus !== "active" ||
    component.brand !== input.expectedBrand ||
    component.model !== input.expectedModel
  ) {
    throw new PublicComponentSlugRepairError(
      "inconsistent-state",
      "L’identité ou l’état du composant ne correspond plus au préflight attendu.",
    );
  }

  const publication = await transaction.getPublication(input.publicationId);

  if (
    !publication ||
    publication.providerProductId !== input.providerProductId ||
    publication.publicComponentId !== input.componentId ||
    publication.publicationStatus !== "published" ||
    publication.structuredSourceRevision !==
      input.expectedStructuredSourceRevision
  ) {
    throw new PublicComponentSlugRepairError(
      "inconsistent-state",
      "La publication ou sa source structurée ne correspond plus au contrat attendu.",
    );
  }

  const [canonicalConflict, newAlias, oldAlias, equivalentEvent] =
    await Promise.all([
      transaction.findComponentBySlug(input.newSlug),
      transaction.findAlias(input.newSlug),
      transaction.findAlias(input.expectedOldSlug),
      transaction.hasEquivalentIdentityEvent(input),
    ]);

  if (component.slug === input.newSlug) {
    if (
      canonicalConflict?.id !== input.componentId ||
      oldAlias?.componentId !== input.componentId ||
      newAlias !== null ||
      !equivalentEvent
    ) {
      throw new PublicComponentSlugRepairError(
        "inconsistent-state",
        "La réparation partielle existante n’est pas idempotente.",
      );
    }

    return result(input, false, dryRun);
  }

  if (component.slug !== input.expectedOldSlug) {
    throw new PublicComponentSlugRepairError(
      "inconsistent-state",
      "Le slug canonique courant ne correspond pas à l’ancien slug attendu.",
    );
  }

  if (canonicalConflict && canonicalConflict.id !== input.componentId) {
    throw new PublicComponentSlugRepairError(
      "conflict",
      "Le nouveau slug appartient déjà à un autre composant.",
    );
  }

  if (newAlias || oldAlias || equivalentEvent) {
    throw new PublicComponentSlugRepairError(
      "conflict",
      "Un alias ou un événement incompatible existe déjà pour cette réparation.",
    );
  }

  if (dryRun) {
    return result(input, false, true);
  }

  // L'UPDATE précède l'alias afin que l'ancien slug cesse d'être canonique.
  // Les trois écritures restent atomiques dans la même transaction.
  await transaction.updateCanonicalSlug({
    componentId: input.componentId,
    expectedOldSlug: input.expectedOldSlug,
    newSlug: input.newSlug,
  });
  await transaction.insertAlias({
    componentId: input.componentId,
    aliasSlug: input.expectedOldSlug,
    reason: input.reason,
  });
  await transaction.insertIdentityEvent(input);

  return result(input, true, false);
}

export async function renamePublishedComponentSlug({
  repository,
  input,
  dryRun = false,
}: {
  repository: PublicComponentSlugRepairRepository;
  input: PublicComponentSlugRepairInput;
  dryRun?: boolean;
}) {
  assertInput(input);

  try {
    return await repository.withTransaction((transaction) =>
      validateAndRepair({ transaction, input, dryRun }),
    );
  } catch (error) {
    if (error instanceof PublicComponentSlugRepairError) {
      throw error;
    }

    throw new PublicComponentSlugRepairError(
      "repository-error",
      "La réparation transactionnelle du slug a échoué.",
    );
  }
}
