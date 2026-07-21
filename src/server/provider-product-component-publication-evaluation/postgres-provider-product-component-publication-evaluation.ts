import type { Sql } from "postgres";
import {
  createPostgresBatteryPublicationSourceReadModel,
  loadBatteryPublicationSource,
  narrowBatteryPublicationExtraction,
  toBatteryPublicationDraftProviderProduct,
} from "../battery-publication/battery-publication-source";
import {
  evaluateBatteryPublicationQuality,
} from "../battery-publication-quality";
import {
  createPostgresFramePublicationSourceReadModel,
  loadFramePublicationSource,
  narrowFramePublicationExtraction,
  toFramePublicationDraftProviderProduct,
} from "../frame-publication";
import {
  evaluateFramePublicationQuality,
} from "../frame-publication-quality";
import {
  evaluateMotorPublicationQuality,
} from "../motor-publication-quality/evaluate-motor-publication-quality";
import {
  createPostgresMotorPublicationSourceReadModel,
  loadMotorPublicationSource,
  narrowMotorPublicationExtraction,
  toMotorPublicationDraftProviderProduct,
} from "../motor-publication";
import type {
  ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import {
  loadPropellerPublicationReadinessDraftWithSource,
  prepareBatteryPublicationDraft,
  prepareFramePublicationDraft,
} from "../provider-publication-readiness";
import {
  prepareMotorPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import {
  createPostgresProviderPublicationReadinessRepository,
} from "../provider-publication-readiness/postgres-provider-publication-readiness-repository";
import {
  evaluatePropellerPublicationQuality,
} from "../propeller-publication-quality";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "./provider-product-component-publication-evaluation";
import {
  createProviderProductComponentPublicationEvaluators,
} from "./provider-product-component-publication-evaluators";
import type {
  ProviderProductComponentPublicationEvaluationService,
} from "./provider-product-component-publication-evaluation-types";

export type CreatePostgresProviderProductComponentPublicationEvaluationServiceOptions =
  Readonly<{
    config: ProductIngestionDatabaseConfig;
    sql: Sql;
  }>;

export function createPostgresProviderProductComponentPublicationEvaluationService({
  config,
  sql,
}: CreatePostgresProviderProductComponentPublicationEvaluationServiceOptions): ProviderProductComponentPublicationEvaluationService {
  const batteryReadModel =
    createPostgresBatteryPublicationSourceReadModel({ sql });
  const frameReadModel =
    createPostgresFramePublicationSourceReadModel({ sql });
  const motorReadModel =
    createPostgresMotorPublicationSourceReadModel({ sql });
  const propellerReadinessRepository =
    createPostgresProviderPublicationReadinessRepository({
      config,
      sql,
    });
  const evaluators =
    createProviderProductComponentPublicationEvaluators({
      battery: {
        loadSource({ providerProductId }) {
          return loadBatteryPublicationSource({
            reader: batteryReadModel,
            providerProductId,
          });
        },
        narrowExtraction: narrowBatteryPublicationExtraction,
        toDraftProviderProduct:
          toBatteryPublicationDraftProviderProduct,
        prepareDraft: prepareBatteryPublicationDraft,
        evaluateQuality: evaluateBatteryPublicationQuality,
      },
      frame: {
        loadSource({ providerProductId }) {
          return loadFramePublicationSource({
            reader: frameReadModel,
            providerProductId,
          });
        },
        narrowExtraction: narrowFramePublicationExtraction,
        toDraftProviderProduct:
          toFramePublicationDraftProviderProduct,
        prepareDraft: prepareFramePublicationDraft,
        evaluateQuality: evaluateFramePublicationQuality,
      },
      motor: {
        loadSource({ providerProductId }) {
          return loadMotorPublicationSource({
            reader: motorReadModel,
            providerProductId,
          });
        },
        narrowExtraction: narrowMotorPublicationExtraction,
        toDraftProviderProduct:
          toMotorPublicationDraftProviderProduct,
        prepareDraft: prepareMotorPublicationDraft,
        evaluateQuality: evaluateMotorPublicationQuality,
      },
      propeller: {
        loadDraftWithSource(input) {
          return loadPropellerPublicationReadinessDraftWithSource({
            repository: propellerReadinessRepository,
            ...input,
          });
        },
        evaluateQuality: evaluatePropellerPublicationQuality,
      },
    });

  return createProviderProductComponentPublicationEvaluationService({
    evaluators,
  });
}
