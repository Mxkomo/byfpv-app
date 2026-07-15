import { describe, expect, it } from "vitest";
import postgres, { type Sql, type TransactionSql } from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  publishPropellerProviderProduct,
} from "../src/server/propeller-publication";
import { createPostgresPropellerPublicationTransactionRepository } from "../src/server/propeller-publication/postgres-propeller-publication-repository";
import {
  PROPELLER_PUBLICATION_SMOKE_USES_REMOTE_DB,
  isPropellerPublicationSmokeEnabled,
} from "../src/server/propeller-publication/propeller-publication-smoke";

type CountExecutor = Sql | TransactionSql;

type CountRow = {
  component_count: number;
  publication_count: number;
  event_count: number;
};

type CandidateRow = {
  provider_product_id: string;
  existing_publication_id: string | null;
};

type ComponentRow = {
  slug: string;
  price_cents: number | null;
};

type SmokeSummary = {
  candidateFound: boolean;
  draftReady: boolean;
  publicCategoryFound: boolean;
  existingPublicationFound: boolean;
  componentCountBefore: number;
  publicationCountBefore: number;
  eventCountBefore: number;
  componentCountInsideTransaction: number;
  publicationCountInsideTransaction: number;
  eventCountInsideTransaction: number;
  publicComponentCreated: boolean;
  publicationStatus: "published" | null;
  priceCentsIsNull: boolean;
  rolledBack: true;
};

class SmokeRollback extends Error {
  constructor() {
    super("Propeller publication smoke rollback.");
    this.name = "SmokeRollback";
  }
}

async function readPublicationCounts(executor: CountExecutor) {
  const rows = (await executor`
    select
      (select count(*)::int from public.components) as component_count,
      (
        select count(*)::int
        from private.provider_product_publications
      ) as publication_count,
      (
        select count(*)::int
        from private.provider_product_publication_events
      ) as event_count
  `) as CountRow[];
  const row = rows[0];

  if (!row) {
    throw new Error("Propeller publication smoke count failed.");
  }

  return row;
}

async function findSmokeCandidate(transaction: TransactionSql) {
  const rows = (await transaction`
    select
      product.id as provider_product_id,
      publication.id as existing_publication_id
    from private.provider_products product
    left join private.provider_product_publications publication
      on publication.provider_product_id = product.id
    where product.review_status = 'approved'
      and product.reviewed_category = 'propeller'
      and (
        publication.id is null
        or (
          publication.publication_status = 'unpublished'
          and publication.public_component_id is null
        )
      )
    order by
      case when publication.id is null then 0 else 1 end asc,
      product.created_at asc,
      product.id asc
    limit 1
  `) as CandidateRow[];

  return rows[0] ?? null;
}

async function hasPropellerCategory(transaction: TransactionSql) {
  const rows = (await transaction`
    select id
    from public.component_categories
    where slug = 'propeller'
    limit 1
  `) as { id: string }[];

  return rows.length === 1;
}

async function readCreatedComponent({
  transaction,
  publicComponentId,
}: {
  transaction: TransactionSql;
  publicComponentId: string;
}) {
  const rows = (await transaction`
    select slug, price_cents
    from public.components
    where id = ${publicComponentId}
    limit 1
  `) as ComponentRow[];

  return rows[0] ?? null;
}

describe("propeller publication smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    expect(PROPELLER_PUBLICATION_SMOKE_USES_REMOTE_DB).toBe(false);

    if (!isPropellerPublicationSmokeEnabled(process.env)) {
      console.info(
        "Propeller publication smoke skipped: set PROPELLER_PUBLICATION_SMOKE_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote propeller publication DB refused.");
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    let summary: SmokeSummary | null = null;

    try {
      const before = await readPublicationCounts(sql);

      try {
        await sql.begin(async (transaction) => {
          const candidate = await findSmokeCandidate(transaction);

          if (!candidate) {
            throw new Error(
              "Propeller publication smoke requires an approved local propeller without a blocking publication.",
            );
          }

          const publicCategoryFound = await hasPropellerCategory(transaction);

          if (!publicCategoryFound) {
            throw new Error(
              "Propeller publication smoke requires the public propeller category.",
            );
          }

          const slug = `byfpv-propeller-smoke-${Date.now()}`;
          const repository =
            createPostgresPropellerPublicationTransactionRepository({
              config: dbConfig,
              transaction,
            });
          const result = await publishPropellerProviderProduct({
            repository,
            input: {
              providerProductId: candidate.provider_product_id,
              overrides: {
                brand: "ByFPV Smoke",
                model: "Rollback Propeller",
                slug,
                description: null,
                imageUrl: null,
                specifications: {
                  diameter_inches: 5,
                  pitch_inches: 4.3,
                  blade_count: 3,
                  shaft_hole_mm: 5,
                  hub_thickness_mm: 6,
                  propeller_weight_grams: 4.2,
                  material: "polycarbonate",
                  mount_type: "t-mount",
                },
              },
            },
          });

          expect(result.publicComponentId).toBeTruthy();
          expect(result.publicationStatus).toBe("published");

          const component = await readCreatedComponent({
            transaction,
            publicComponentId: result.publicComponentId,
          });

          expect(component).not.toBeNull();
          expect(component?.slug).toBe(slug);
          expect(component?.price_cents).toBeNull();

          const insideTransaction = await readPublicationCounts(transaction);

          expect(insideTransaction.component_count).toBeGreaterThan(
            before.component_count,
          );
          expect(insideTransaction.publication_count).toBeGreaterThanOrEqual(
            before.publication_count,
          );
          expect(insideTransaction.event_count).toBeGreaterThan(
            before.event_count,
          );

          if (!candidate.existing_publication_id) {
            expect(insideTransaction.publication_count).toBeGreaterThan(
              before.publication_count,
            );
          }

          summary = {
            candidateFound: true,
            draftReady: true,
            publicCategoryFound,
            existingPublicationFound: candidate.existing_publication_id !== null,
            componentCountBefore: before.component_count,
            publicationCountBefore: before.publication_count,
            eventCountBefore: before.event_count,
            componentCountInsideTransaction:
              insideTransaction.component_count,
            publicationCountInsideTransaction:
              insideTransaction.publication_count,
            eventCountInsideTransaction: insideTransaction.event_count,
            publicComponentCreated: true,
            publicationStatus: result.publicationStatus,
            priceCentsIsNull: component?.price_cents === null,
            rolledBack: true,
          };

          throw new SmokeRollback();
        });
      } catch (error) {
        if (!(error instanceof SmokeRollback)) {
          throw error;
        }
      }

      const after = await readPublicationCounts(sql);

      expect(after.component_count).toBe(before.component_count);
      expect(after.publication_count).toBe(before.publication_count);
      expect(after.event_count).toBe(before.event_count);

      console.info(
        JSON.stringify(
          {
            ...(summary ?? {
              candidateFound: false,
              draftReady: false,
              publicCategoryFound: false,
              existingPublicationFound: false,
              componentCountBefore: before.component_count,
              publicationCountBefore: before.publication_count,
              eventCountBefore: before.event_count,
              componentCountInsideTransaction: before.component_count,
              publicationCountInsideTransaction: before.publication_count,
              eventCountInsideTransaction: before.event_count,
              publicComponentCreated: false,
              publicationStatus: null,
              priceCentsIsNull: false,
              rolledBack: true,
            }),
            componentCountAfter: after.component_count,
            publicationCountAfter: after.publication_count,
            eventCountAfter: after.event_count,
          },
          null,
          2,
        ),
      );
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
