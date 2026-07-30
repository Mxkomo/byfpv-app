import { z } from "zod";
import {
  COMPONENT_BUNDLE_CATALOG_STATUSES,
} from "../../features/catalog/component-bundle";
import {
  PROVIDER_PRODUCT_PUBLICATION_STATUSES,
} from "../provider-product-publication/provider-product-publication-types";
import { FcEscStackPublicationWithdrawalError } from "./fc-esc-stack-publication-withdrawal-errors";
import type {
  FcEscStackPublicationWithdrawalBundleRow,
  FcEscStackPublicationWithdrawalEventRow,
  FcEscStackPublicationWithdrawalPublicationRow,
  FcEscStackPublicationWithdrawalTransitionResult,
} from "./fc-esc-stack-publication-withdrawal-types";

const IdSchema = z.string().trim().min(1);
const PublicationRowSchema = z
  .object({
    id: IdSchema,
    provider_product_id: IdSchema,
    public_component_id: IdSchema.nullable(),
    public_bundle_id: IdSchema.nullable(),
    publication_status: z.enum(PROVIDER_PRODUCT_PUBLICATION_STATUSES),
    published_at: z.date().nullable(),
    withdrawn_at: z.date().nullable(),
  })
  .strict();
const BundleRowSchema = z
  .object({
    id: IdSchema,
    bundle_type: z.string().trim().min(1),
    catalog_status: z.enum(COMPONENT_BUNDLE_CATALOG_STATUSES),
    withdrawn_at: z.date().nullable(),
  })
  .strict();
const EventRowSchema = z.object({ note: z.string().nullable() }).strict();

function invalidDatabaseData(message: string): never {
  throw new FcEscStackPublicationWithdrawalError(
    "invalid-database-data",
    message,
  );
}

export function toFcEscStackWithdrawalPublicationFromPostgresRow(
  row: FcEscStackPublicationWithdrawalPublicationRow,
) {
  const parsed = PublicationRowSchema.safeParse(row);

  if (!parsed.success) {
    invalidDatabaseData(
      "Données PostgreSQL de publication de stack incohérentes.",
    );
  }

  return {
    id: parsed.data.id,
    providerProductId: parsed.data.provider_product_id,
    publicComponentId: parsed.data.public_component_id,
    publicBundleId: parsed.data.public_bundle_id,
    publicationStatus: parsed.data.publication_status,
    publishedAt: parsed.data.published_at,
    withdrawnAt: parsed.data.withdrawn_at,
  };
}

export function toFcEscStackWithdrawalBundleFromPostgresRow(
  row: FcEscStackPublicationWithdrawalBundleRow,
) {
  const parsed = BundleRowSchema.safeParse(row);

  if (!parsed.success) {
    invalidDatabaseData("Données PostgreSQL de stack publique incohérentes.");
  }

  return {
    id: parsed.data.id,
    bundleType: parsed.data.bundle_type,
    catalogStatus: parsed.data.catalog_status,
    withdrawnAt: parsed.data.withdrawn_at,
  };
}

export function assertFcEscStackWithdrawalUpdatedBundleRow(
  row: FcEscStackPublicationWithdrawalBundleRow | undefined,
) {
  if (!row) {
    throw new FcEscStackPublicationWithdrawalError(
      "invalid-bundle-state",
      "Retrait concurrent de la stack publique.",
    );
  }

  const bundle = toFcEscStackWithdrawalBundleFromPostgresRow(row);

  if (
    bundle.bundleType !== "fc-esc-stack" ||
    bundle.catalogStatus !== "withdrawn" ||
    bundle.withdrawnAt === null
  ) {
    invalidDatabaseData("État PostgreSQL de retrait de stack incohérent.");
  }

  return {
    ...bundle,
    bundleType: "fc-esc-stack" as const,
    catalogStatus: "withdrawn" as const,
    withdrawnAt: bundle.withdrawnAt,
  };
}

export function toFcEscStackWithdrawalEventNoteFromPostgresRow(
  row: FcEscStackPublicationWithdrawalEventRow,
) {
  const parsed = EventRowSchema.safeParse(row);

  if (!parsed.success) {
    invalidDatabaseData(
      "Données PostgreSQL d'événement de retrait incohérentes.",
    );
  }

  return parsed.data.note;
}

export function toFcEscStackWithdrawalTransitionResult({
  row,
  eventId,
  expectedProviderProductId,
  expectedPublicationId,
  expectedPublicBundleId,
  expectedWithdrawnAt,
}: Readonly<{
  row: FcEscStackPublicationWithdrawalPublicationRow;
  eventId: unknown;
  expectedProviderProductId: string;
  expectedPublicationId: string;
  expectedPublicBundleId: string;
  expectedWithdrawnAt: Date;
}>): FcEscStackPublicationWithdrawalTransitionResult {
  const publication =
    toFcEscStackWithdrawalPublicationFromPostgresRow(row);

  if (
    publication.providerProductId !== expectedProviderProductId ||
    publication.id !== expectedPublicationId ||
    publication.publicComponentId !== null ||
    publication.publicBundleId !== expectedPublicBundleId ||
    publication.publicationStatus !== "withdrawn" ||
    publication.withdrawnAt === null ||
    publication.withdrawnAt.getTime() !== expectedWithdrawnAt.getTime() ||
    typeof eventId !== "string" ||
    !eventId.trim()
  ) {
    invalidDatabaseData(
      "Transition PostgreSQL de retrait de stack incohérente.",
    );
  }

  return {
    providerProductId: expectedProviderProductId,
    publicationId: expectedPublicationId,
    publicComponentId: null,
    publicBundleId: expectedPublicBundleId,
    previousStatus: "published",
    currentStatus: "withdrawn",
    changed: true,
    eventId,
  };
}
