import "server-only";

import postgres, { type Sql } from "postgres";
import {
  createPostgresProviderProductComponentLifecycleService,
} from "../provider-product-component-lifecycle/postgres-provider-product-component-lifecycle";
import type {
  ProviderProductComponentLifecycleService,
} from "../provider-product-component-lifecycle/provider-product-component-lifecycle-types";
import {
  createPostgresProviderProductFcEscStackLifecycleService,
} from "../provider-product-fc-esc-stack-lifecycle/postgres-provider-product-fc-esc-stack-lifecycle";
import type {
  ProviderProductFcEscStackLifecycleService,
} from "../provider-product-fc-esc-stack-lifecycle/provider-product-fc-esc-stack-lifecycle-types";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createPostgresProviderProductStructuredSpecSourceRepository } from "../provider-product-structured-spec-source";
import type { ProviderProductStructuredSpecSourceRepository } from "../provider-product-structured-spec-source";
import {
  createPostgresProviderProductVariantReviewResolutionRepository,
  type ProviderProductVariantReviewResolutionRepository,
} from "../provider-product-variants";
import { createPostgresPropellerPublicationRepository } from "../propeller-publication/postgres-propeller-publication-repository";
import type { PropellerPublicationRepository } from "../propeller-publication";
import {
  createPostgresPropellerPublicationWithdrawalRepository,
  type PropellerPublicationWithdrawalRepository,
} from "../propeller-publication-withdrawal";
import { createPostgresProviderProductPublicationReadModel } from "../provider-product-publication/postgres-provider-product-publication-read-model";
import type { ProviderProductPublicationReadModel } from "../provider-product-publication/postgres-provider-product-publication-read-model";
import { createPostgresProviderPublicationReadinessRepository } from "../provider-publication-readiness/postgres-provider-publication-readiness-repository";
import type { ProviderPublicationReadinessRepository } from "../provider-publication-readiness";
import { createPostgresProviderProductReviewRepository } from "./postgres-provider-product-review-repository";
import { loadProviderProductReviewUiDatabaseConfig } from "./provider-product-review-ui-access";
import type { ProviderProductReviewRepository } from "./provider-product-review-types";
import {
  type FrameCommercialConfigurationResolutionRepository,
} from "../frame-commercial-configuration-resolution";
import { createPostgresFrameCommercialConfigurationResolutionRepository } from "../frame-commercial-configuration-resolution/postgres-frame-commercial-configuration-resolution-repository";

export type ProviderProductReviewRuntime = Readonly<{
  databaseUrl: string;
  sql: Sql;
  repository: ProviderProductReviewRepository;
  publicationReadinessRepository: ProviderPublicationReadinessRepository;
  componentLifecycle: ProviderProductComponentLifecycleService;
  fcEscStackLifecycle: ProviderProductFcEscStackLifecycleService;
  propellerPublicationRepository: PropellerPublicationRepository;
  propellerPublicationWithdrawalRepository: PropellerPublicationWithdrawalRepository;
  publicationReadModel: ProviderProductPublicationReadModel;
  structuredSpecSourceRepository: ProviderProductStructuredSpecSourceRepository;
  variantReviewResolutionRepository: ProviderProductVariantReviewResolutionRepository;
  frameCommercialConfigurationResolutionRepository: FrameCommercialConfigurationResolutionRepository;
}>;

const PROVIDER_PRODUCT_REVIEW_RUNTIME_CACHE_VERSION = 4 as const;

type ProviderProductReviewRuntimeCache = Readonly<{
  version: typeof PROVIDER_PRODUCT_REVIEW_RUNTIME_CACHE_VERSION;
  runtime: ProviderProductReviewRuntime;
}>;

declare global {
  var byfpvProviderProductReviewRuntime:
    | ProviderProductReviewRuntimeCache
    | undefined;
}

function assertVariantReviewResolutionRepository(
  repository: ProviderProductVariantReviewResolutionRepository,
): asserts repository is ProviderProductVariantReviewResolutionRepository {
  if (!repository || typeof repository.withTransaction !== "function") {
    throw new Error(
      "Runtime Review invalide : le repository de résolution des variantes est absent.",
    );
  }
}

export function createProviderProductReviewRuntime(
  config: ProductIngestionDatabaseConfig,
) {
  const sql = postgres(config.databaseUrl, { max: 1 });
  const variantReviewResolutionRepository =
    createPostgresProviderProductVariantReviewResolutionRepository({
      config,
      sql,
    });

  assertVariantReviewResolutionRepository(
    variantReviewResolutionRepository,
  );

  return {
    databaseUrl: config.databaseUrl,
    sql,
    repository: createPostgresProviderProductReviewRepository({
      config,
      sql,
    }),
    publicationReadinessRepository:
      createPostgresProviderPublicationReadinessRepository({
        config,
        sql,
      }),
    componentLifecycle:
      createPostgresProviderProductComponentLifecycleService({
        config,
        sql,
      }),
    fcEscStackLifecycle:
      createPostgresProviderProductFcEscStackLifecycleService({
        config,
        sql,
      }),
    propellerPublicationRepository: createPostgresPropellerPublicationRepository({
      config,
      sql,
    }),
    propellerPublicationWithdrawalRepository:
      createPostgresPropellerPublicationWithdrawalRepository({
        config,
        sql,
      }),
    publicationReadModel: createPostgresProviderProductPublicationReadModel({
      config,
      sql,
    }),
    structuredSpecSourceRepository:
      createPostgresProviderProductStructuredSpecSourceRepository({ config, sql }),
    variantReviewResolutionRepository,
    frameCommercialConfigurationResolutionRepository:
      createPostgresFrameCommercialConfigurationResolutionRepository({
        config,
        sql,
      }),
  } satisfies ProviderProductReviewRuntime;
}

export function getProviderProductReviewRuntime(
  environment: Record<string, string | undefined> = process.env,
) {
  const config = loadProviderProductReviewUiDatabaseConfig(environment);
  const cache = globalThis.byfpvProviderProductReviewRuntime;

  if (
    cache?.version === PROVIDER_PRODUCT_REVIEW_RUNTIME_CACHE_VERSION &&
    cache.runtime.databaseUrl === config.databaseUrl
  ) {
    assertVariantReviewResolutionRepository(
      cache.runtime.variantReviewResolutionRepository,
    );
    return cache.runtime;
  }

  const runtime = createProviderProductReviewRuntime(config);

  globalThis.byfpvProviderProductReviewRuntime = {
    version: PROVIDER_PRODUCT_REVIEW_RUNTIME_CACHE_VERSION,
    runtime,
  };

  return runtime;
}
