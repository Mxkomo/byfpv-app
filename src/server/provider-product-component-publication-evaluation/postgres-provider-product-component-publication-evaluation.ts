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
  createPostgresFpvCameraPublicationSourceReadModel,
  loadFpvCameraPublicationSource,
  narrowFpvCameraPublicationExtraction,
  toFpvCameraPublicationDraftProviderProduct,
} from "../fpv-camera-publication/fpv-camera-publication-source";
import {
  evaluateFpvCameraPublicationQuality,
} from "../fpv-camera-publication-quality";
import {
  createPostgresGenericPublicationSourceReadModel,
  loadGenericPublicationSource,
} from "../generic-component-publication/generic-component-publication-source";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-transmitter-config";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-antenna-config";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/radio-receiver-config";
import { GPS_MODULE_PUBLICATION_CONFIG } from "../generic-component-publication-configs/gps-module-config";
import { BUZZER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/buzzer-config";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "../generic-component-publication-configs/digital-vtx-system-config";
import {
  createGenericPublicationPostgresErrors,
  createGenericPublicationPostgresMessages,
} from "../generic-component-publication/postgres-generic-component-publication-mappers";
import {
  createPostgresEscPublicationSourceReadModel,
  loadEscPublicationSource,
  narrowEscPublicationExtraction,
  toEscPublicationDraftProviderProduct,
} from "../esc-publication";
import { evaluateEscPublicationQuality } from "../esc-publication-quality";
import {
  createPostgresFlightControllerPublicationSourceReadModel,
  loadFlightControllerPublicationSource,
  narrowFlightControllerPublicationExtraction,
  toFlightControllerPublicationDraftProviderProduct,
} from "../flight-controller-publication";
import { evaluateFlightControllerPublicationQuality } from "../flight-controller-publication-quality";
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
  prepareEscPublicationDraft,
  prepareFlightControllerPublicationDraft,
  prepareFramePublicationDraft,
  prepareFpvCameraPublicationDraft,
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
  const fpvCameraReadModel =
    createPostgresFpvCameraPublicationSourceReadModel({ sql });
  const videoTransmitterReadModel = createPostgresGenericPublicationSourceReadModel(
    VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
    {
      sql,
      errors: createGenericPublicationPostgresErrors(VIDEO_TRANSMITTER_PUBLICATION_CONFIG),
      messages: createGenericPublicationPostgresMessages(VIDEO_TRANSMITTER_PUBLICATION_CONFIG),
    },
  );
  const videoAntennaReadModel = createPostgresGenericPublicationSourceReadModel(
    VIDEO_ANTENNA_PUBLICATION_CONFIG,
    {
      sql,
      errors: createGenericPublicationPostgresErrors(VIDEO_ANTENNA_PUBLICATION_CONFIG),
      messages: createGenericPublicationPostgresMessages(VIDEO_ANTENNA_PUBLICATION_CONFIG),
    },
  );
  const digitalVtxSystemReadModel = createPostgresGenericPublicationSourceReadModel(
    DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
    {
      sql,
      errors: createGenericPublicationPostgresErrors(DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG),
      messages: createGenericPublicationPostgresMessages(DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG),
    },
  );
  const radioReceiverReadModel = createPostgresGenericPublicationSourceReadModel(
    RADIO_RECEIVER_PUBLICATION_CONFIG,
    {
      sql,
      errors: createGenericPublicationPostgresErrors(RADIO_RECEIVER_PUBLICATION_CONFIG),
      messages: createGenericPublicationPostgresMessages(RADIO_RECEIVER_PUBLICATION_CONFIG),
    },
  );
  const gpsModuleReadModel = createPostgresGenericPublicationSourceReadModel(
    GPS_MODULE_PUBLICATION_CONFIG,
    {
      sql,
      errors: createGenericPublicationPostgresErrors(GPS_MODULE_PUBLICATION_CONFIG),
      messages: createGenericPublicationPostgresMessages(GPS_MODULE_PUBLICATION_CONFIG),
    },
  );
  const buzzerReadModel = createPostgresGenericPublicationSourceReadModel(
    BUZZER_PUBLICATION_CONFIG,
    {
      sql,
      errors: createGenericPublicationPostgresErrors(BUZZER_PUBLICATION_CONFIG),
      messages: createGenericPublicationPostgresMessages(BUZZER_PUBLICATION_CONFIG),
    },
  );
  const escReadModel = createPostgresEscPublicationSourceReadModel({ sql });
  const flightControllerReadModel =
    createPostgresFlightControllerPublicationSourceReadModel({ sql });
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
      "fpv-camera": {
        loadSource({ providerProductId }) {
          return loadFpvCameraPublicationSource({
            reader: fpvCameraReadModel,
            providerProductId,
          });
        },
        narrowExtraction: narrowFpvCameraPublicationExtraction,
        toDraftProviderProduct:
          toFpvCameraPublicationDraftProviderProduct,
        prepareDraft: prepareFpvCameraPublicationDraft,
        evaluateQuality: evaluateFpvCameraPublicationQuality,
      },
      "video-transmitter": {
        loadSource({ providerProductId }) {
          return loadGenericPublicationSource(VIDEO_TRANSMITTER_PUBLICATION_CONFIG, {
            reader: videoTransmitterReadModel,
            providerProductId,
          });
        },
      },
      "video-antenna": {
        loadSource({ providerProductId }) {
          return loadGenericPublicationSource(VIDEO_ANTENNA_PUBLICATION_CONFIG, {
            reader: videoAntennaReadModel,
            providerProductId,
          });
        },
      },
      "digital-vtx-system": {
        loadSource({ providerProductId }) {
          return loadGenericPublicationSource(DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG, {
            reader: digitalVtxSystemReadModel,
            providerProductId,
          });
        },
      },
      "radio-receiver": {
        loadSource({ providerProductId }) {
          return loadGenericPublicationSource(RADIO_RECEIVER_PUBLICATION_CONFIG, {
            reader: radioReceiverReadModel,
            providerProductId,
          });
        },
      },
      "gps-module": {
        loadSource({ providerProductId }) {
          return loadGenericPublicationSource(GPS_MODULE_PUBLICATION_CONFIG, {
            reader: gpsModuleReadModel,
            providerProductId,
          });
        },
      },
      buzzer: {
        loadSource({ providerProductId }) {
          return loadGenericPublicationSource(BUZZER_PUBLICATION_CONFIG, {
            reader: buzzerReadModel,
            providerProductId,
          });
        },
      },
      esc: {
        loadSource({ providerProductId }) {
          return loadEscPublicationSource({
            reader: escReadModel,
            providerProductId,
          });
        },
        narrowExtraction: narrowEscPublicationExtraction,
        toDraftProviderProduct: toEscPublicationDraftProviderProduct,
        prepareDraft: prepareEscPublicationDraft,
        evaluateQuality: evaluateEscPublicationQuality,
      },
      "flight-controller": {
        loadSource({ providerProductId }) {
          return loadFlightControllerPublicationSource({
            reader: flightControllerReadModel,
            providerProductId,
          });
        },
        narrowExtraction: narrowFlightControllerPublicationExtraction,
        toDraftProviderProduct:
          toFlightControllerPublicationDraftProviderProduct,
        prepareDraft: prepareFlightControllerPublicationDraft,
        evaluateQuality: evaluateFlightControllerPublicationQuality,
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
