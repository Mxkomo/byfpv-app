import { describe, expect, it } from "vitest";
import postgres from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { createPostgresProviderProductReviewRepository } from "../src/server/provider-product-review/postgres-provider-product-review-repository";
import {
  getProviderProductReviewProduct,
  getProviderProductReviewQueue,
  reviewProviderProduct,
} from "../src/server/provider-product-review/provider-product-review";
import type { ReviewStatus } from "../src/server/provider-product-review/provider-product-review-types";

function getTransitionStatus(status: ReviewStatus): ReviewStatus {
  switch (status) {
    case "pending":
      return "approved";
    case "approved":
    case "rejected":
      return "pending";
  }
}

describe("provider product review smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (process.env.PROVIDER_PRODUCT_REVIEW_ALLOW_DB_WRITE !== "1") {
      console.info(
        "Provider product review smoke skipped: set PROVIDER_PRODUCT_REVIEW_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (
      !isLocalProductIngestionDatabase(dbConfig) &&
      process.env.PROVIDER_PRODUCT_REVIEW_ALLOW_REMOTE_DB !== "1"
    ) {
      throw new Error(
        "Remote provider product review DB refused. Set PROVIDER_PRODUCT_REVIEW_ALLOW_REMOTE_DB=1 explicitly.",
      );
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    const repository = createPostgresProviderProductReviewRepository({
      config: dbConfig,
      sql,
    });
    let primaryError: unknown = null;
    let restoreError: unknown = null;
    let closeError: unknown = null;
    let productFound = false;
    let providerProductId: string | null = null;
    let initialStatus: ReviewStatus | null = null;
    let transitionStatus: ReviewStatus | null = null;
    let firstChanged: boolean | null = null;
    let idempotentChanged: boolean | null = null;
    let restoreRequired = false;
    let restoredStatus: ReviewStatus | null = null;

    try {
      const queue = await getProviderProductReviewQueue({
        repository,
        limit: 1,
      });
      const selected = queue[0];

      if (!selected) {
        productFound = false;
      } else {
        productFound = true;
        providerProductId = selected.id;

        const initialProduct = await getProviderProductReviewProduct({
          repository,
          providerProductId,
        });
        initialStatus = initialProduct.reviewStatus;
        transitionStatus = getTransitionStatus(initialStatus);
        const firstResult = await reviewProviderProduct({
          repository,
          providerProductId,
          nextStatus: transitionStatus,
          note: "Provider product review smoke transition.",
        });
        firstChanged = firstResult.changed;
        restoreRequired = firstResult.changed;

        expect(firstResult.changed).toBe(true);
        expect(firstResult.currentStatus).toBe(transitionStatus);
        expect(firstResult.eventId).not.toBeNull();

        const transitionedProduct = await getProviderProductReviewProduct({
          repository,
          providerProductId,
        });

        expect(transitionedProduct.reviewStatus).toBe(transitionStatus);
        expect(
          transitionedProduct.history.some(
            (event) => event.id === firstResult.eventId,
          ),
        ).toBe(true);

        const idempotentResult = await reviewProviderProduct({
          repository,
          providerProductId,
          nextStatus: transitionStatus,
          note: "Provider product review smoke idempotent check.",
        });
        idempotentChanged = idempotentResult.changed;

        expect(idempotentResult.changed).toBe(false);
        expect(idempotentResult.eventId).toBeNull();
      }
    } catch (error) {
      primaryError = error;
    } finally {
      if (restoreRequired && providerProductId && initialStatus) {
        try {
          const currentProduct = await getProviderProductReviewProduct({
            repository,
            providerProductId,
          });

          if (currentProduct.reviewStatus !== initialStatus) {
            await reviewProviderProduct({
              repository,
              providerProductId,
              nextStatus: initialStatus,
              note: "Provider product review smoke restore.",
            });
          }

          const restoredProduct = await getProviderProductReviewProduct({
            repository,
            providerProductId,
          });
          restoredStatus = restoredProduct.reviewStatus;
        } catch (error) {
          restoreError = error;
        }
      }

      try {
        await sql.end({ timeout: 5 });
      } catch (error) {
        closeError = error;
      }
    }

    if (primaryError) {
      throw primaryError;
    }

    if (restoreError) {
      throw new Error("Provider product review smoke restore failed.");
    }

    if (closeError) {
      throw new Error("Provider product review smoke cleanup failed.");
    }

    if (productFound && restoreRequired) {
      expect(restoredStatus).toBe(initialStatus);
    }

    console.info({
      productFound,
      initialStatus,
      transitionStatus,
      firstChanged,
      idempotentChanged,
      restoredStatus,
    });
  });
});
