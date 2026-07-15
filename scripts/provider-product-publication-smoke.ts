import { describe, expect, it } from "vitest";
import postgres, { type Sql, type TransactionSql } from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  changeProviderProductPublication,
  createPostgresProviderProductPublicationTransactionRepository,
  getProviderProductPublicationByProviderProductId,
  getProviderProductPublicationHistory,
} from "../src/server/provider-product-publication";
import { isProviderProductPublicationSmokeEnabled } from "../src/server/provider-product-publication/provider-product-publication-smoke";

type CountRow = {
  publication_count: number;
  event_count: number;
};

type CandidateRow = {
  provider_product_id: string;
  review_status: string;
  reviewed_category: string | null;
  compatible_public_component_id: string | null;
  existing_publication_id: string | null;
  existing_publication_status: string | null;
  existing_public_component_id: string | null;
};

type CountExecutor = Sql | TransactionSql;

type SmokeSummary = {
  productFound: boolean;
  existingPublicationFound: boolean;
  compatiblePublishTargetFound: boolean;
  unpublishedChanged: boolean | null;
  publishedChanged: boolean | null;
  withdrawnChanged: boolean | null;
  changedTransitionCount: number;
  publicationHistoryCount: number;
  eventCountInsideTransaction: number;
  publicationCountBefore: number;
  eventCountBefore: number;
  publicationCountInsideTransaction: number;
  publicationCountAfter: number;
  eventCountAfter: number;
  rolledBack: true;
};

class SmokeRollback extends Error {
  constructor() {
    super("Provider product publication smoke rollback.");
    this.name = "SmokeRollback";
  }
}

async function readPublicationCounts(executor: CountExecutor) {
  const rows = (await executor`
    select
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
    throw new Error("Provider product publication smoke count failed.");
  }

  return row;
}

async function findSmokeCandidate(transaction: TransactionSql) {
  const rows = (await transaction`
    select
      product.id as provider_product_id,
      product.review_status,
      product.reviewed_category,
      component.id as compatible_public_component_id,
      publication.id as existing_publication_id,
      publication.publication_status as existing_publication_status,
      publication.public_component_id as existing_public_component_id
    from private.provider_products product
    left join private.provider_product_publications publication
      on publication.provider_product_id = product.id
    left join public.component_categories category
      on category.slug = product.reviewed_category
    left join lateral (
      select public_component.id
      from public.components public_component
      where public_component.category_id = category.id
      order by public_component.created_at asc, public_component.id asc
      limit 1
    ) component on true
    order by
      case
        when publication.id is null
        then 0
        when product.review_status = 'approved'
          and product.reviewed_category is not null
          and component.id is not null
        then 1
        else 2
      end asc,
      product.created_at asc,
      product.id asc
    limit 1
  `) as CandidateRow[];

  return rows[0] ?? null;
}

describe("provider product publication smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (!isProviderProductPublicationSmokeEnabled(process.env)) {
      console.info(
        "Provider product publication smoke skipped: set PROVIDER_PRODUCT_PUBLICATION_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote provider product publication DB refused.");
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    let summary: SmokeSummary | null = null;

    try {
      const before = await readPublicationCounts(sql);

      try {
        await sql.begin(async (transaction) => {
          const repository =
            createPostgresProviderProductPublicationTransactionRepository({
              transaction,
            });
          const candidate = await findSmokeCandidate(transaction);

          if (!candidate) {
            throw new Error(
              "Provider product publication smoke found no provider product.",
            );
          }

          const existingPublicationFound =
            candidate.existing_publication_id !== null;
          const unpublished = await changeProviderProductPublication({
            repository,
            providerProductId: candidate.provider_product_id,
            nextStatus: "unpublished",
            clock: { now: () => new Date() },
          });
          const publication =
            await getProviderProductPublicationByProviderProductId({
              repository,
              providerProductId: candidate.provider_product_id,
            });

          expect(publication?.publicationStatus).toBe("unpublished");

          let publishedChanged: boolean | null = null;
          let withdrawnChanged: boolean | null = null;
          let publicationHistoryCount = 0;
          const canPublish =
            candidate.review_status === "approved" &&
            candidate.reviewed_category !== null &&
            candidate.compatible_public_component_id !== null;

          if (canPublish) {
            const published = await changeProviderProductPublication({
              repository,
              providerProductId: candidate.provider_product_id,
              nextStatus: "published",
              publicComponentId: candidate.compatible_public_component_id,
              clock: { now: () => new Date() },
            });

            expect(published.currentStatus).toBe("published");
            publishedChanged = published.changed;

            const withdrawn = await changeProviderProductPublication({
              repository,
              providerProductId: candidate.provider_product_id,
              nextStatus: "withdrawn",
              clock: { now: () => new Date() },
            });

            expect(withdrawn.currentStatus).toBe("withdrawn");
            expect(withdrawn.currentPublicComponentId).toBe(
              candidate.compatible_public_component_id,
            );
            withdrawnChanged = withdrawn.changed;
          }

          const latestPublication =
            await getProviderProductPublicationByProviderProductId({
              repository,
              providerProductId: candidate.provider_product_id,
            });

          expect(latestPublication).not.toBeNull();

          if (latestPublication) {
            const history = await getProviderProductPublicationHistory({
              repository,
              publicationId: latestPublication.id,
            });
            publicationHistoryCount = history.length;
          }

          const changedTransitionCount =
            Number(unpublished.changed) +
            Number(publishedChanged === true) +
            Number(withdrawnChanged === true);

          expect(changedTransitionCount).toBeGreaterThanOrEqual(1);
          expect(publicationHistoryCount).toBeGreaterThanOrEqual(
            changedTransitionCount,
          );

          const insideTransaction = await readPublicationCounts(transaction);
          const eventDelta =
            insideTransaction.event_count - before.event_count;

          expect(insideTransaction.publication_count).toBeGreaterThanOrEqual(
            before.publication_count,
          );
          expect(insideTransaction.event_count).toBeGreaterThan(
            before.event_count,
          );
          expect(eventDelta).toBeGreaterThanOrEqual(changedTransitionCount);

          if (!existingPublicationFound && unpublished.changed) {
            expect(insideTransaction.publication_count).toBeGreaterThan(
              before.publication_count,
            );
          }

          summary = {
            productFound: true,
            existingPublicationFound,
            compatiblePublishTargetFound: canPublish,
            unpublishedChanged: unpublished.changed,
            publishedChanged,
            withdrawnChanged,
            changedTransitionCount,
            publicationHistoryCount,
            eventCountInsideTransaction: insideTransaction.event_count,
            publicationCountBefore: before.publication_count,
            eventCountBefore: before.event_count,
            publicationCountInsideTransaction:
              insideTransaction.publication_count,
            publicationCountAfter: before.publication_count,
            eventCountAfter: before.event_count,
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

      expect(after.publication_count).toBe(before.publication_count);
      expect(after.event_count).toBe(before.event_count);

      console.info(
        JSON.stringify(
          {
            ...(summary ?? {
              productFound: false,
              existingPublicationFound: false,
              compatiblePublishTargetFound: false,
              unpublishedChanged: null,
              publishedChanged: null,
              withdrawnChanged: null,
              changedTransitionCount: 0,
              publicationHistoryCount: 0,
              eventCountInsideTransaction: 0,
              publicationCountBefore: before.publication_count,
              eventCountBefore: before.event_count,
              publicationCountInsideTransaction: before.publication_count,
              rolledBack: true,
            }),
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
