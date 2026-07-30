import { z } from "zod";
import {
  SUPPORTED_PRODUCT_SPEC_CATEGORIES,
} from "../product-spec-extraction/product-spec-types";
import {
  DEFAULT_MARKET_COUNTRY_CODE,
  parseMarketCountryCode,
} from "../../lib/market/market-context";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import { ProviderProductReviewError } from "./provider-product-review-errors";
import {
  PROVIDER_PRODUCT_REVIEW_STATUSES,
  type ProviderProductReviewedCategoryChange,
  type ProviderProductReviewCategory,
  type ProviderProductReviewProduct,
  type ProviderProductReviewQueueItem,
  type ProviderProductReviewRepository,
  type ProviderProductReviewResult,
  type ReviewStatus,
} from "./provider-product-review-types";

type ProviderProductReviewClock = {
  now(): Date;
};

const ReviewStatusSchema = z.enum(PROVIDER_PRODUCT_REVIEW_STATUSES);
const ReviewedCategorySchema = z.enum(SUPPORTED_PRODUCT_SPEC_CATEGORIES);
const ReviewLimitSchema = z.number().int().min(1).max(100);
const ProviderProductIdSchema = z.string().trim().min(1);
const ReviewNoteSchema = z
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
    throw new ProviderProductReviewError(
      "invalid-input",
      "Entrée de revue fournisseur invalide.",
    );
  }

  return result.data;
}

export function normalizeProviderProductReviewNote(note: string | null | undefined) {
  return parseOrThrow(ReviewNoteSchema.safeParse(note));
}

export async function getProviderProductReviewQueue({
  repository,
  status = null,
  limit,
  marketCountryCode = DEFAULT_MARKET_COUNTRY_CODE,
}: {
  repository: ProviderProductReviewRepository;
  status?: ReviewStatus | null;
  limit: number;
  marketCountryCode?: unknown;
}): Promise<ProviderProductReviewQueueItem[]> {
  const parsedMarketCountryCode = parseMarketCountryCode(marketCountryCode);

  if (!parsedMarketCountryCode) {
    throw new ProviderProductReviewError(
      "invalid-input",
      "Marché de revue fournisseur invalide.",
    );
  }

  const parsed = parseOrThrow(
    z
      .object({
        status: ReviewStatusSchema.nullable(),
        limit: ReviewLimitSchema,
      })
      .safeParse({ status, limit }),
  );

  return repository.getReviewQueue({
    status: parsed.status,
    limit: parsed.limit,
    specExtractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    marketCountryCode: parsedMarketCountryCode,
  });
}

export async function getProviderProductReviewProduct({
  repository,
  providerProductId,
  marketCountryCode = DEFAULT_MARKET_COUNTRY_CODE,
}: {
  repository: ProviderProductReviewRepository;
  providerProductId: string;
  marketCountryCode?: unknown;
}): Promise<ProviderProductReviewProduct> {
  const parsedMarketCountryCode = parseMarketCountryCode(marketCountryCode);

  if (!parsedMarketCountryCode) {
    throw new ProviderProductReviewError(
      "invalid-input",
      "Marché de revue fournisseur invalide.",
    );
  }

  const parsed = parseOrThrow(
    z
      .object({
        providerProductId: ProviderProductIdSchema,
      })
      .safeParse({ providerProductId }),
  );
  const product = await repository.getReviewProduct({
    providerProductId: parsed.providerProductId,
    specExtractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    marketCountryCode: parsedMarketCountryCode,
  });

  if (!product) {
    throw new ProviderProductReviewError(
      "not-found",
      "Produit fournisseur introuvable.",
    );
  }

  return product;
}

export async function reviewProviderProduct({
  repository,
  providerProductId,
  nextStatus,
  note = null,
  reviewedCategory = null,
  clock = { now: () => new Date() },
}: {
  repository: ProviderProductReviewRepository;
  providerProductId: string;
  nextStatus: ReviewStatus;
  reviewedCategory?: ProviderProductReviewCategory | null;
  note?: string | null;
  clock?: ProviderProductReviewClock;
}): Promise<ProviderProductReviewResult> {
  const parsed = parseOrThrow(
    z
      .object({
        providerProductId: ProviderProductIdSchema,
        nextStatus: ReviewStatusSchema,
        reviewedCategory: ReviewedCategorySchema.nullable(),
        note: ReviewNoteSchema,
      })
      .safeParse({ providerProductId, nextStatus, reviewedCategory, note }),
  );

  let reviewedCategoryChange: ProviderProductReviewedCategoryChange = {
    mode: "preserve",
  };

  if (parsed.nextStatus === "approved") {
    if (parsed.reviewedCategory === null) {
      throw new ProviderProductReviewError(
        "invalid-input",
        "Sélectionnez une catégorie avant d'approuver le produit.",
      );
    }

    reviewedCategoryChange = {
      mode: "replace",
      value: parsed.reviewedCategory,
    };
  }

  return repository.changeReviewStatus({
    providerProductId: parsed.providerProductId,
    nextStatus: parsed.nextStatus,
    reviewedCategoryChange,
    note: parsed.note,
    changedAt: clock.now(),
    specExtractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });
}

export async function getProviderProductReviewHistory({
  repository,
  providerProductId,
}: {
  repository: ProviderProductReviewRepository;
  providerProductId: string;
}) {
  const parsed = parseOrThrow(
    z
      .object({
        providerProductId: ProviderProductIdSchema,
      })
      .safeParse({ providerProductId }),
  );

  return repository.getReviewHistory({
    providerProductId: parsed.providerProductId,
  });
}
