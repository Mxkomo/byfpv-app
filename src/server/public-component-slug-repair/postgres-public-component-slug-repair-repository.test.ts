import { describe, expect, it, vi } from "vitest";
import type { TransactionSql } from "postgres";

vi.mock(
  "server-only",
  () => ({}),
  // @ts-expect-error Vitest accepte les modules virtuels à l’exécution.
  { virtual: true },
);

import { renamePublishedComponentSlug } from "./public-component-slug-repair";
import {
  PUBLIC_COMPONENT_SLUG_ADVISORY_LOCK_NAMESPACE,
  createPostgresPublicComponentSlugRepairTransaction,
  normalizePublicComponentSlugLockOrder,
} from "./postgres-public-component-slug-repair-repository";

function normalize(strings: TemplateStringsArray) {
  return strings.join(" ? ").replace(/\s+/g, " ").trim();
}

describe("PostgreSQL public component slug repair repository", () => {
  it("updates only the current slug, then persists the alias and identity event", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const transaction = Object.assign(
      vi.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
        const query = normalize(strings);
        queries.push({ sql: query, values });

        if (query.startsWith("select pg_advisory_xact_lock")) return [];
        if (query.includes("from public.components component") && query.includes("for update")) {
          return [{
            id: "component-1",
            category: "motor",
            brand: "iFlight",
            model: "XING2 2207 1750KV",
            slug: "old-slug",
            catalog_status: "active",
          }];
        }
        if (query.includes("from private.provider_product_publications publication")) {
          return [{
            id: "publication-1",
            provider_product_id: "product-1",
            public_component_id: "component-1",
            publication_status: "published",
            structured_source_revision: 4,
          }];
        }
        if (query.startsWith("select id from public.components")) return [];
        if (query.startsWith("select component_id, alias_slug")) return [];
        if (query.includes("from private.public_component_identity_events")) return [];
        if (query.startsWith("update public.components")) return [{ id: "component-1" }];
        if (query.startsWith("insert into public.component_slug_aliases")) return [];
        if (query.startsWith("insert into private.public_component_identity_events")) return [];
        throw new Error(`Unexpected query: ${query}`);
      }),
      { json: vi.fn(), begin: vi.fn() },
    );
    const context = createPostgresPublicComponentSlugRepairTransaction({
      transaction: transaction as unknown as TransactionSql,
    });

    await renamePublishedComponentSlug({
      repository: { withTransaction: (operation) => operation(context) },
      input: {
        componentId: "component-1",
        providerProductId: "product-1",
        publicationId: "publication-1",
        expectedOldSlug: "old-slug",
        newSlug: "new-slug",
        expectedBrand: "iFlight",
        expectedModel: "XING2 2207 1750KV",
        expectedCategory: "motor",
        expectedStructuredSourceRevision: 4,
        reason: "slug-integrity-repair",
        createdBy: "administrative-slug-repair",
      },
    });

    const updateIndex = queries.findIndex((query) =>
      query.sql.startsWith("update public.components"),
    );
    const aliasIndex = queries.findIndex((query) =>
      query.sql.startsWith("insert into public.component_slug_aliases"),
    );
    const eventIndex = queries.findIndex((query) =>
      query.sql.startsWith("insert into private.public_component_identity_events"),
    );
    const lockQueries = queries.filter((query) =>
      query.sql.startsWith("select pg_advisory_xact_lock"),
    );
    const firstCollisionRead = queries.findIndex(
      (query) =>
        query.sql.startsWith("select id from public.components") ||
        query.sql.startsWith("select component_id, alias_slug"),
    );

    expect(updateIndex).toBeGreaterThan(-1);
    expect(aliasIndex).toBeGreaterThan(updateIndex);
    expect(eventIndex).toBeGreaterThan(aliasIndex);
    expect(queries[updateIndex]?.sql).toMatch(
      /^update public\.components set slug = \? where id = \? and slug = \? returning id$/,
    );
    expect(lockQueries.map((query) => query.values)).toEqual([
      [PUBLIC_COMPONENT_SLUG_ADVISORY_LOCK_NAMESPACE, "new-slug"],
      [PUBLIC_COMPONENT_SLUG_ADVISORY_LOCK_NAMESPACE, "old-slug"],
    ]);
    expect(queries.findIndex((query) =>
      query.sql.startsWith("select pg_advisory_xact_lock"),
    )).toBeLessThan(firstCollisionRead);
    expect(queries.map((query) => query.sql).join(" ")).not.toMatch(
      /update (private\.provider_product_publications|private\.provider_products|public\.component_market_offers)/,
    );
  });

  it("deduplicates and sorts namespace locks deterministically", () => {
    expect(
      normalizePublicComponentSlugLockOrder(["slug-z", "slug-a", "slug-z"]),
    ).toEqual(["slug-a", "slug-z"]);
  });
});
