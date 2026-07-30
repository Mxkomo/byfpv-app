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
}>;

declare global {
  var byfpvProviderProductReviewRuntime:
    | ProviderProductReviewRuntime
    | undefined;
}

function createRuntime(config: ProductIngestionDatabaseConfig) {
  const sql = postgres(config.databaseUrl, { max: 1 });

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
  } satisfies ProviderProductReviewRuntime;
}

export function getProviderProductReviewRuntime(
  environment: Record<string, string | undefined> = process.env,
) {
  const config = loadProviderProductReviewUiDatabaseConfig(environment);
  const current = globalThis.byfpvProviderProductReviewRuntime;

  if (current?.databaseUrl === config.databaseUrl) {
    return current;
  }

  const runtime = createRuntime(config);

  globalThis.byfpvProviderProductReviewRuntime = runtime;

  return runtime;
}
