import "server-only";

import type { Sql, TransactionSql } from "postgres";
import {
  createPostgresBatteryPublicationRepository,
  createPostgresBatteryPublicationTransactionRepository,
} from "../battery-publication";
import {
  createPostgresBatteryPublicationWithdrawalRepository,
  createPostgresBatteryPublicationWithdrawalTransactionRepository,
} from "../battery-publication-withdrawal";
import {
  createPostgresFpvCameraPublicationRepository,
  createPostgresFpvCameraPublicationTransactionRepository,
} from "../fpv-camera-publication";
import {
  createPostgresVideoTransmitterPublicationRepository,
  createPostgresVideoTransmitterPublicationTransactionRepository,
} from "../generic-component-publication-configs/postgres-video-transmitter-publication-repository";
import {
  createPostgresVideoAntennaPublicationRepository,
  createPostgresVideoAntennaPublicationTransactionRepository,
} from "../generic-component-publication-configs/postgres-video-antenna-publication-repository";
import {
  createPostgresDigitalVtxSystemPublicationRepository,
  createPostgresDigitalVtxSystemPublicationTransactionRepository,
} from "../generic-component-publication-configs/postgres-digital-vtx-system-publication-repository";
import {
  createPostgresRadioReceiverPublicationRepository,
  createPostgresRadioReceiverPublicationTransactionRepository,
} from "../generic-component-publication-configs/postgres-radio-receiver-publication-repository";
import {
  createPostgresGpsModulePublicationRepository,
  createPostgresGpsModulePublicationTransactionRepository,
} from "../generic-component-publication-configs/postgres-gps-module-publication-repository";
import {
  createPostgresBuzzerPublicationRepository,
  createPostgresBuzzerPublicationTransactionRepository,
} from "../generic-component-publication-configs/postgres-buzzer-publication-repository";
import {
  createPostgresEscPublicationRepository,
  createPostgresEscPublicationTransactionRepository,
} from "../esc-publication";
import {
  createPostgresFlightControllerPublicationRepository,
  createPostgresFlightControllerPublicationTransactionRepository,
} from "../flight-controller-publication";
import {
  createPostgresEscPublicationWithdrawalRepository,
  createPostgresEscPublicationWithdrawalTransactionRepository,
} from "../esc-publication-withdrawal";
import {
  createPostgresFlightControllerPublicationWithdrawalRepository,
  createPostgresFlightControllerPublicationWithdrawalTransactionRepository,
} from "../flight-controller-publication-withdrawal";
import {
  createPostgresComponentPublicationWithdrawalRepository,
  createPostgresComponentPublicationWithdrawalTransactionRepository,
} from "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository";
import {
  createPostgresFramePublicationRepository,
  createPostgresFramePublicationTransactionRepository,
} from "../frame-publication/postgres-frame-publication-repository";
import {
  createPostgresMotorPublicationRepository,
  createPostgresMotorPublicationTransactionRepository,
} from "../motor-publication/postgres-motor-publication-repository";
import {
  createPostgresMotorPublicationWithdrawalRepository,
  createPostgresMotorPublicationWithdrawalTransactionRepository,
} from "../motor-publication-withdrawal/postgres-motor-publication-withdrawal-repository";
import {
  createPostgresPropellerPublicationRepository,
  createPostgresPropellerPublicationTransactionRepository,
} from "../propeller-publication/postgres-propeller-publication-repository";
import {
  createPostgresPropellerPublicationWithdrawalRepository,
  createPostgresPropellerPublicationWithdrawalTransactionRepository,
} from "../propeller-publication-withdrawal/postgres-propeller-publication-withdrawal-repository";
import {
  createProviderProductComponentLifecycleService,
} from "./provider-product-component-lifecycle";
import type {
  ProviderProductComponentLifecycleDependencies,
  ProviderProductComponentLifecycleService,
} from "./provider-product-component-lifecycle-types";

type PublicationRepositoryOptions =
  Parameters<typeof createPostgresFramePublicationRepository>[0];

type TransactionPublicationRepositoryOptions =
  Parameters<typeof createPostgresPropellerPublicationTransactionRepository>[0];

export type CreatePostgresProviderProductComponentLifecycleServiceOptions =
  Readonly<{
    config: PublicationRepositoryOptions["config"];
    sql: Sql;
  }>;

export type CreatePostgresProviderProductComponentLifecycleTransactionServiceOptions =
  Readonly<{
    config: TransactionPublicationRepositoryOptions["config"];
    transaction: TransactionSql;
  }>;

export function createPostgresProviderProductComponentLifecycleService({
  config,
  sql,
}: CreatePostgresProviderProductComponentLifecycleServiceOptions): ProviderProductComponentLifecycleService {
  const dependencies = {
    publicationRepositories: {
      battery: createPostgresBatteryPublicationRepository({ config, sql }),
      "fpv-camera": createPostgresFpvCameraPublicationRepository({
        config,
        sql,
      }),
      "video-transmitter": createPostgresVideoTransmitterPublicationRepository({
        config,
        sql,
      }),
      "video-antenna": createPostgresVideoAntennaPublicationRepository({
        config,
        sql,
      }),
      "digital-vtx-system": createPostgresDigitalVtxSystemPublicationRepository({
        config,
        sql,
      }),
      "radio-receiver": createPostgresRadioReceiverPublicationRepository({
        config,
        sql,
      }),
      "gps-module": createPostgresGpsModulePublicationRepository({
        config,
        sql,
      }),
      buzzer: createPostgresBuzzerPublicationRepository({ config, sql }),
      esc: createPostgresEscPublicationRepository({ config, sql }),
      "flight-controller":
        createPostgresFlightControllerPublicationRepository({ config, sql }),
      frame: createPostgresFramePublicationRepository({ config, sql }),
      motor: createPostgresMotorPublicationRepository({ config, sql }),
      propeller: createPostgresPropellerPublicationRepository({ config, sql }),
    },
    withdrawalRepositories: {
      battery: createPostgresBatteryPublicationWithdrawalRepository({
        config,
        sql,
      }),
      esc: createPostgresEscPublicationWithdrawalRepository({ config, sql }),
      "flight-controller":
        createPostgresFlightControllerPublicationWithdrawalRepository({
          config,
          sql,
        }),
      frame: createPostgresComponentPublicationWithdrawalRepository({
        config,
        sql,
      }),
      motor: createPostgresMotorPublicationWithdrawalRepository({
        config,
        sql,
      }),
      propeller: createPostgresPropellerPublicationWithdrawalRepository({
        config,
        sql,
      }),
    },
  } satisfies ProviderProductComponentLifecycleDependencies;

  return createProviderProductComponentLifecycleService(dependencies);
}

export function createPostgresProviderProductComponentLifecycleTransactionService({
  config,
  transaction,
}: CreatePostgresProviderProductComponentLifecycleTransactionServiceOptions): ProviderProductComponentLifecycleService {
  const dependencies = {
    publicationRepositories: {
      battery: createPostgresBatteryPublicationTransactionRepository({
        transaction,
      }),
      "fpv-camera": createPostgresFpvCameraPublicationTransactionRepository({
        transaction,
      }),
      "video-transmitter":
        createPostgresVideoTransmitterPublicationTransactionRepository({
          transaction,
        }),
      "video-antenna":
        createPostgresVideoAntennaPublicationTransactionRepository({
          transaction,
        }),
      "digital-vtx-system":
        createPostgresDigitalVtxSystemPublicationTransactionRepository({
          transaction,
        }),
      "radio-receiver":
        createPostgresRadioReceiverPublicationTransactionRepository({
          transaction,
        }),
      "gps-module": createPostgresGpsModulePublicationTransactionRepository({
        transaction,
      }),
      buzzer: createPostgresBuzzerPublicationTransactionRepository({
        transaction,
      }),
      esc: createPostgresEscPublicationTransactionRepository({ transaction }),
      "flight-controller":
        createPostgresFlightControllerPublicationTransactionRepository({
          transaction,
        }),
      frame: createPostgresFramePublicationTransactionRepository({
        transaction,
      }),
      motor: createPostgresMotorPublicationTransactionRepository({
        transaction,
      }),
      propeller: createPostgresPropellerPublicationTransactionRepository({
        config,
        transaction,
      }),
    },
    withdrawalRepositories: {
      battery:
        createPostgresBatteryPublicationWithdrawalTransactionRepository({
          transaction,
        }),
      esc: createPostgresEscPublicationWithdrawalTransactionRepository({
        transaction,
      }),
      "flight-controller":
        createPostgresFlightControllerPublicationWithdrawalTransactionRepository(
          { transaction },
        ),
      frame: createPostgresComponentPublicationWithdrawalTransactionRepository({
        transaction,
      }),
      motor: createPostgresMotorPublicationWithdrawalTransactionRepository({
        transaction,
      }),
      propeller:
        createPostgresPropellerPublicationWithdrawalTransactionRepository({
          transaction,
        }),
    },
  } satisfies ProviderProductComponentLifecycleDependencies;

  return createProviderProductComponentLifecycleService(dependencies);
}
