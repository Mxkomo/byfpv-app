import { z } from "zod";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
} from "../../features/builder/builder-component-routes";
import {
  isPublicComponentCatalogStatus,
} from "../../features/catalog/component-catalog-status";
import {
  PROVIDER_PRODUCT_PUBLICATION_STATUSES,
  type ProviderProductPublication,
} from "../provider-product-publication/provider-product-publication-types";
import { MotorPublicationWithdrawalError } from "./motor-publication-withdrawal-errors";
import type {
  MotorPublicationWithdrawalPublicComponent,
} from "./motor-publication-withdrawal-types";

export type MotorPublicationWithdrawalPublicationRow = {
  id: unknown;
  provider_product_id: unknown;
  public_component_id: unknown;
  publication_status: unknown;
  created_at: unknown;
  updated_at: unknown;
  published_at: unknown;
  withdrawn_at: unknown;
};

export type MotorPublicationWithdrawalComponentRow = {
  id: unknown;
  category_slug: unknown;
  catalog_status: unknown;
  withdrawn_at: unknown;
};

const PublicationRowSchema = z.object({
  id: z.string().trim().min(1),
  provider_product_id: z.string().trim().min(1),
  public_component_id: z.string().trim().min(1).nullable(),
  publication_status: z.enum(PROVIDER_PRODUCT_PUBLICATION_STATUSES),
  created_at: z.date(),
  updated_at: z.date(),
  published_at: z.date().nullable(),
  withdrawn_at: z.date().nullable(),
});
const ComponentRowSchema = z.object({
  id: z.string().trim().min(1),
  category_slug: z.enum(BUILDER_COMPONENT_ROUTE_SLUGS),
  catalog_status: z.string(),
  withdrawn_at: z.date().nullable(),
});

export function toMotorWithdrawalPublicationFromPostgresRow(
  row: MotorPublicationWithdrawalPublicationRow,
): ProviderProductPublication {
  const parsed = PublicationRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new MotorPublicationWithdrawalError(
      "invalid-database-data",
      "Données PostgreSQL de publication moteur incohérentes.",
    );
  }

  return {
    id: parsed.data.id,
    providerProductId: parsed.data.provider_product_id,
    publicComponentId: parsed.data.public_component_id,
    publicationStatus: parsed.data.publication_status,
    createdAt: parsed.data.created_at,
    updatedAt: parsed.data.updated_at,
    publishedAt: parsed.data.published_at,
    withdrawnAt: parsed.data.withdrawn_at,
  };
}

export function toMotorWithdrawalComponentFromPostgresRow(
  row: MotorPublicationWithdrawalComponentRow,
): MotorPublicationWithdrawalPublicComponent {
  const parsed = ComponentRowSchema.safeParse(row);

  if (!parsed.success || !isPublicComponentCatalogStatus(parsed.data.catalog_status)) {
    throw new MotorPublicationWithdrawalError(
      "invalid-database-data",
      "Données PostgreSQL du composant moteur incohérentes.",
    );
  }

  if (
    (parsed.data.catalog_status === "active" && parsed.data.withdrawn_at !== null) ||
    (parsed.data.catalog_status === "withdrawn" && parsed.data.withdrawn_at === null)
  ) {
    throw new MotorPublicationWithdrawalError(
      "invalid-database-data",
      "État PostgreSQL du composant moteur incohérent.",
    );
  }

  return {
    id: parsed.data.id,
    categorySlug: parsed.data.category_slug,
    catalogStatus: parsed.data.catalog_status,
    withdrawnAt: parsed.data.withdrawn_at,
  };
}

export function assertMotorWithdrawalUpdatedComponentRow(
  row: MotorPublicationWithdrawalComponentRow | undefined,
) {
  if (!row) {
    throw new MotorPublicationWithdrawalError(
      "invalid-component-state",
      "Retrait concurrent du composant public.",
    );
  }

  return toMotorWithdrawalComponentFromPostgresRow(row);
}
