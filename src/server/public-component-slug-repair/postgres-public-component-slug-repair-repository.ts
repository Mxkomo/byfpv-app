import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { PublicComponentSlugRepairError } from "./public-component-slug-repair";
import type {
  PublicComponentSlugRepairRepository,
  PublicComponentSlugRepairTransaction,
} from "./public-component-slug-repair-types";

type ComponentRow = {
  id: string;
  category: string;
  brand: string;
  model: string;
  slug: string;
  catalog_status: string;
};

type PublicationRow = {
  id: string;
  provider_product_id: string;
  public_component_id: string | null;
  publication_status: string;
  structured_source_revision: number | null;
};

export const PUBLIC_COMPONENT_SLUG_ADVISORY_LOCK_NAMESPACE =
  "byfpv:public-component-slug:v1:";

export function normalizePublicComponentSlugLockOrder(slugs: string[]) {
  return [...new Set(slugs)].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
}

function createTransaction(
  transaction: TransactionSql,
): PublicComponentSlugRepairTransaction {
  return {
    async lockComponent(componentId) {
      const rows = (await transaction`
        select
          component.id,
          category.slug as category,
          component.brand,
          component.model,
          component.slug,
          component.catalog_status
        from public.components component
        join public.component_categories category
          on category.id = component.category_id
        where component.id = ${componentId}
        limit 1
        for update of component
      `) as ComponentRow[];
      const row = rows[0];

      return row
        ? {
            id: row.id,
            category: row.category,
            brand: row.brand,
            model: row.model,
            slug: row.slug,
            catalogStatus: row.catalog_status,
          }
        : null;
    },

    async lockSlugNamespaces(slugs) {
      for (const slug of normalizePublicComponentSlugLockOrder(slugs)) {
        await transaction`
          select pg_advisory_xact_lock(
            hashtextextended(
              ${PUBLIC_COMPONENT_SLUG_ADVISORY_LOCK_NAMESPACE} || ${slug},
              0
            )
          )
        `;
      }
    },

    async getPublication(publicationId) {
      const rows = (await transaction`
        select
          publication.id,
          publication.provider_product_id,
          publication.public_component_id,
          publication.publication_status,
          source_event.revision as structured_source_revision
        from private.provider_product_publications publication
        join private.provider_product_structured_spec_source_events source_event
          on source_event.id = publication.structured_spec_source_event_id
          and source_event.provider_product_id = publication.provider_product_id
        where publication.id = ${publicationId}
        limit 1
        for share of publication, source_event
      `) as PublicationRow[];
      const row = rows[0];

      return row
        ? {
            id: row.id,
            providerProductId: row.provider_product_id,
            publicComponentId: row.public_component_id,
            publicationStatus: row.publication_status,
            structuredSourceRevision: row.structured_source_revision,
          }
        : null;
    },

    async findComponentBySlug(slug) {
      const rows = (await transaction`
        select id
        from public.components
        where slug = ${slug}
        limit 1
      `) as Array<{ id: string }>;

      return rows[0] ?? null;
    },

    async findAlias(slug) {
      const rows = (await transaction`
        select component_id, alias_slug
        from public.component_slug_aliases
        where alias_slug = ${slug}
        limit 1
      `) as Array<{ component_id: string; alias_slug: string }>;
      const row = rows[0];

      return row
        ? { componentId: row.component_id, aliasSlug: row.alias_slug }
        : null;
    },

    async hasEquivalentIdentityEvent(input) {
      const rows = (await transaction`
        select id
        from private.public_component_identity_events
        where public_component_id = ${input.componentId}
          and event_type = 'slug-renamed'
          and old_slug = ${input.expectedOldSlug}
          and new_slug = ${input.newSlug}
          and reason = ${input.reason}
          and created_by = ${input.createdBy}
        limit 1
      `) as Array<{ id: string }>;

      return rows.length === 1;
    },

    async updateCanonicalSlug(input) {
      const rows = (await transaction`
        update public.components
        set slug = ${input.newSlug}
        where id = ${input.componentId}
          and slug = ${input.expectedOldSlug}
        returning id
      `) as Array<{ id: string }>;

      if (rows.length !== 1) {
        throw new PublicComponentSlugRepairError(
          "inconsistent-state",
          "Le slug canonique a changé pendant la transaction.",
        );
      }
    },

    async insertAlias(input) {
      await transaction`
        insert into public.component_slug_aliases (
          component_id,
          alias_slug,
          reason
        ) values (
          ${input.componentId},
          ${input.aliasSlug},
          ${input.reason}
        )
      `;
    },

    async insertIdentityEvent(input) {
      await transaction`
        insert into private.public_component_identity_events (
          public_component_id,
          event_type,
          old_slug,
          new_slug,
          reason,
          created_by
        ) values (
          ${input.componentId},
          'slug-renamed',
          ${input.expectedOldSlug},
          ${input.newSlug},
          ${input.reason},
          ${input.createdBy}
        )
      `;
    },
  };
}

export function createPostgresPublicComponentSlugRepairRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): PublicComponentSlugRepairRepository {
  return {
    async withTransaction(operation) {
      return sql.begin((transaction) =>
        operation(createTransaction(transaction)),
      ) as unknown as Promise<Awaited<ReturnType<typeof operation>>>;
    },
  };
}

export function createPostgresPublicComponentSlugRepairTransaction({
  transaction,
}: {
  transaction: TransactionSql;
}) {
  return createTransaction(transaction);
}

export function getPublicComponentSlugRepairPreflightSqlContract() {
  return {
    componentTable: "public.components",
    aliasTable: "public.component_slug_aliases",
    identityEventTable: "private.public_component_identity_events",
    publicationTable: "private.provider_product_publications",
  } as const;
}
