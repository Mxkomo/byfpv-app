import { z } from "zod";
import { ProductIngestionError, toSafeIngestionError } from "./product-ingestion-errors";
import { deduplicateIngestionRecordsByExternalProductId } from "./aliexpress-product-ingestion-source";
import type {
  ProductIngestionInput,
  ProductIngestionExecutionResult,
  ProductIngestionRepository,
  ProductIngestionSource,
  ProductIngestionSummary,
  ProviderIngestionRecord,
} from "./product-ingestion-types";

type ProductIngestionClock = {
  now(): Date;
};

const ProductIngestionInputSchema = z.object({
  keywords: z.string().trim().min(1),
  limit: z.number().int().min(1).max(50),
  targetCurrency: z.string().trim().min(1).optional(),
  targetLanguage: z.string().trim().min(1).optional(),
  shipToCountry: z.string().trim().min(1).optional(),
});

function validateInput(input: ProductIngestionInput) {
  const parsed = ProductIngestionInputSchema.safeParse(input);

  if (!parsed.success) {
    throw new ProductIngestionError("invalid-input", "Entrée d’ingestion invalide.");
  }

  return {
    ...parsed.data,
    keywords: parsed.data.keywords.trim(),
  };
}

export function deduplicateProviderIngestionRecords(
  records: ProviderIngestionRecord[],
) {
  return deduplicateIngestionRecordsByExternalProductId(records);
}

export async function runProductIngestion({
  source,
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  source: ProductIngestionSource;
  repository: ProductIngestionRepository;
  input: ProductIngestionInput;
  clock?: ProductIngestionClock;
}): Promise<ProductIngestionSummary> {
  const result = await runProductIngestionWithResult({
    source,
    repository,
    input,
    clock,
  });

  return result.summary;
}

export async function runProductIngestionWithResult({
  source,
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  source: ProductIngestionSource;
  repository: ProductIngestionRepository;
  input: ProductIngestionInput;
  clock?: ProductIngestionClock;
}): Promise<ProductIngestionExecutionResult> {
  const parsed = validateInput(input);
  const startedAt = clock.now();
  const run = await repository.createRun({
    provider: "aliexpress",
    sourceQuery: parsed.keywords,
    requestedLimit: parsed.limit,
    startedAt,
  });
  let fetchedCount = 0;
  let storedCount = 0;
  let persistedProducts: ProductIngestionExecutionResult["persistedProducts"] = [];

  try {
    const sourceResult = await source.fetch(parsed);
    fetchedCount = sourceResult.fetchedCount;

    const records = deduplicateProviderIngestionRecords(sourceResult.records);
    const persistResult = await repository.persistRecords({
      runId: run.id,
      records,
      seenAt: clock.now(),
    });

    storedCount = persistResult.storedCount;
    persistedProducts = persistResult.persistedProducts;

    await repository.completeRun({
      runId: run.id,
      status: sourceResult.missingAffiliateLinkCount > 0 ? "partial" : "succeeded",
      finishedAt: clock.now(),
      fetchedCount,
      storedCount,
      errorCount: sourceResult.missingAffiliateLinkCount,
    });

    return {
      summary: {
        runId: run.id,
        provider: "aliexpress",
        sourceQuery: parsed.keywords,
        fetchedCount,
        uniqueProductCount: records.length,
        storedCount,
        missingAffiliateLinkCount: sourceResult.missingAffiliateLinkCount,
      },
      persistedProducts,
    };
  } catch (error) {
    const safeError = toSafeIngestionError(error);

    try {
      await repository.failRun({
        runId: run.id,
        finishedAt: clock.now(),
        fetchedCount,
        storedCount,
        errorCount: 1,
        safeErrorCode: safeError.code,
        safeErrorMessage: safeError.message,
      });
    } catch {
      // L'échec de journalisation du run ne doit pas masquer l'erreur sûre initiale.
    }

    throw new ProductIngestionError(safeError.code, safeError.message);
  }
}
