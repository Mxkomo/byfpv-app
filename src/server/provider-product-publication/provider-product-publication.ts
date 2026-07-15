import { z } from "zod";
import {
  PROVIDER_PRODUCT_PUBLICATION_STATUSES,
  type ProviderProductPublication,
  type ProviderProductPublicationEvent,
  type ProviderProductPublicationRepository,
  type ProviderProductPublicationResult,
  type ProviderProductPublicationStatus,
  type PublicComponentLinkChange,
} from "./provider-product-publication-types";
import { ProviderProductPublicationError } from "./provider-product-publication-errors";

type ProviderProductPublicationClock = {
  now(): Date;
};

const PublicationStatusSchema = z.enum(PROVIDER_PRODUCT_PUBLICATION_STATUSES);
const IdSchema = z.string().trim().min(1);
const OptionalIdSchema = z.string().trim().min(1).nullable().optional();
const PublicationNoteSchema = z
  .string()
  .trim()
  .max(2000)
  .nullable()
  .optional()
  .transform((value) => {
    if (!value) {
      return null;
    }

    return value.length === 0 ? null : value;
  });

function parseOrThrow<T>(result: z.ZodSafeParseResult<T>) {
  if (!result.success) {
    throw new ProviderProductPublicationError(
      "invalid-input",
      "Entrée de publication fournisseur invalide.",
    );
  }

  return result.data;
}

export function normalizeProviderProductPublicationNote(
  note: string | null | undefined,
) {
  return parseOrThrow(PublicationNoteSchema.safeParse(note));
}

export function isProviderProductPublicationStatus(
  value: string,
): value is ProviderProductPublicationStatus {
  return PROVIDER_PRODUCT_PUBLICATION_STATUSES.includes(
    value as ProviderProductPublicationStatus,
  );
}

function toPublicComponentLinkChange(
  publicComponentId: string | null | undefined,
): PublicComponentLinkChange {
  if (publicComponentId === undefined) {
    return { mode: "preserve" };
  }

  if (publicComponentId === null) {
    return { mode: "clear" };
  }

  return {
    mode: "replace",
    value: publicComponentId,
  };
}

export async function getProviderProductPublicationByProviderProductId({
  repository,
  providerProductId,
}: {
  repository: ProviderProductPublicationRepository;
  providerProductId: string;
}): Promise<ProviderProductPublication | null> {
  const parsed = parseOrThrow(IdSchema.safeParse(providerProductId));

  return repository.getPublicationByProviderProductId({
    providerProductId: parsed,
  });
}

export async function getProviderProductPublicationById({
  repository,
  publicationId,
}: {
  repository: ProviderProductPublicationRepository;
  publicationId: string;
}): Promise<ProviderProductPublication | null> {
  const parsed = parseOrThrow(IdSchema.safeParse(publicationId));

  return repository.getPublicationById({
    publicationId: parsed,
  });
}

export async function getProviderProductPublicationHistory({
  repository,
  publicationId,
}: {
  repository: ProviderProductPublicationRepository;
  publicationId: string;
}): Promise<ProviderProductPublicationEvent[]> {
  const parsed = parseOrThrow(IdSchema.safeParse(publicationId));

  return repository.getPublicationHistory({
    publicationId: parsed,
  });
}

export async function changeProviderProductPublication({
  repository,
  providerProductId,
  nextStatus,
  publicComponentId,
  note = null,
  clock = { now: () => new Date() },
}: {
  repository: ProviderProductPublicationRepository;
  providerProductId: string;
  nextStatus: ProviderProductPublicationStatus;
  publicComponentId?: string | null;
  note?: string | null;
  clock?: ProviderProductPublicationClock;
}): Promise<ProviderProductPublicationResult> {
  const parsed = parseOrThrow(
    z
      .object({
        providerProductId: IdSchema,
        nextStatus: PublicationStatusSchema,
        publicComponentId: OptionalIdSchema,
        note: PublicationNoteSchema,
      })
      .safeParse({
        providerProductId,
        nextStatus,
        publicComponentId,
        note,
      }),
  );

  return repository.changePublicationStatus({
    providerProductId: parsed.providerProductId,
    nextStatus: parsed.nextStatus,
    publicComponentLinkChange: toPublicComponentLinkChange(
      parsed.publicComponentId,
    ),
    note: parsed.note,
    changedAt: clock.now(),
  });
}
