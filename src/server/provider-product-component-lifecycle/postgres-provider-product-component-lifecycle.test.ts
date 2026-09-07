import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type { Sql, TransactionSql } from "postgres";
import type {
  ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import type {
  ProviderProductComponentLifecycleDependencies,
  ProviderProductComponentLifecycleService,
} from "./provider-product-component-lifecycle-types";
import {
  createPostgresProviderProductComponentLifecycleService,
  createPostgresProviderProductComponentLifecycleTransactionService,
} from "./postgres-provider-product-component-lifecycle";
import type {
  CreatePostgresProviderProductComponentLifecycleServiceOptions,
  CreatePostgresProviderProductComponentLifecycleTransactionServiceOptions,
} from "./postgres-provider-product-component-lifecycle";

vi.mock("server-only", () => ({}));

const factoryMocks = vi.hoisted(() => ({
  createLifecycleService: vi.fn(),
  batteryPublication: vi.fn(),
  batteryPublicationTransaction: vi.fn(),
  fpvCameraPublication: vi.fn(),
  fpvCameraPublicationTransaction: vi.fn(),
  videoTransmitterPublication: vi.fn(),
  videoTransmitterPublicationTransaction: vi.fn(),
  videoAntennaPublication: vi.fn(),
  videoAntennaPublicationTransaction: vi.fn(),
  digitalVtxSystemPublication: vi.fn(),
  digitalVtxSystemPublicationTransaction: vi.fn(),
  radioReceiverPublication: vi.fn(),
  radioReceiverPublicationTransaction: vi.fn(),
  gpsModulePublication: vi.fn(),
  gpsModulePublicationTransaction: vi.fn(),
  buzzerPublication: vi.fn(),
  buzzerPublicationTransaction: vi.fn(),
  escPublication: vi.fn(),
  escPublicationTransaction: vi.fn(),
  flightControllerPublication: vi.fn(),
  flightControllerPublicationTransaction: vi.fn(),
  batteryWithdrawal: vi.fn(),
  batteryWithdrawalTransaction: vi.fn(),
  escWithdrawal: vi.fn(),
  escWithdrawalTransaction: vi.fn(),
  flightControllerWithdrawal: vi.fn(),
  flightControllerWithdrawalTransaction: vi.fn(),
  framePublication: vi.fn(),
  framePublicationTransaction: vi.fn(),
  motorPublication: vi.fn(),
  motorPublicationTransaction: vi.fn(),
  propellerPublication: vi.fn(),
  propellerPublicationTransaction: vi.fn(),
  frameWithdrawal: vi.fn(),
  frameWithdrawalTransaction: vi.fn(),
  motorWithdrawal: vi.fn(),
  motorWithdrawalTransaction: vi.fn(),
  propellerWithdrawal: vi.fn(),
  propellerWithdrawalTransaction: vi.fn(),
}));

const effectMocks = vi.hoisted(() => ({
  publishDispatcher: vi.fn(),
  withdrawalDispatcher: vi.fn(),
  framePublisher: vi.fn(),
  motorPublisher: vi.fn(),
  propellerPublisher: vi.fn(),
  frameWithdrawal: vi.fn(),
  motorWithdrawal: vi.fn(),
  propellerWithdrawal: vi.fn(),
  postgresConnection: vi.fn(),
}));

vi.mock("./provider-product-component-lifecycle", () => ({
  createProviderProductComponentLifecycleService:
    factoryMocks.createLifecycleService,
}));

vi.mock("../battery-publication", () => ({
  createPostgresBatteryPublicationRepository:
    factoryMocks.batteryPublication,
  createPostgresBatteryPublicationTransactionRepository:
    factoryMocks.batteryPublicationTransaction,
}));

vi.mock("../fpv-camera-publication", () => ({
  createPostgresFpvCameraPublicationRepository:
    factoryMocks.fpvCameraPublication,
  createPostgresFpvCameraPublicationTransactionRepository:
    factoryMocks.fpvCameraPublicationTransaction,
}));

vi.mock("../generic-component-publication-configs/postgres-video-transmitter-publication-repository", () => ({
  createPostgresVideoTransmitterPublicationRepository:
    factoryMocks.videoTransmitterPublication,
  createPostgresVideoTransmitterPublicationTransactionRepository:
    factoryMocks.videoTransmitterPublicationTransaction,
}));

vi.mock("../generic-component-publication-configs/postgres-video-antenna-publication-repository", () => ({
  createPostgresVideoAntennaPublicationRepository:
    factoryMocks.videoAntennaPublication,
  createPostgresVideoAntennaPublicationTransactionRepository:
    factoryMocks.videoAntennaPublicationTransaction,
}));

vi.mock("../generic-component-publication-configs/postgres-digital-vtx-system-publication-repository", () => ({
  createPostgresDigitalVtxSystemPublicationRepository:
    factoryMocks.digitalVtxSystemPublication,
  createPostgresDigitalVtxSystemPublicationTransactionRepository:
    factoryMocks.digitalVtxSystemPublicationTransaction,
}));

vi.mock("../generic-component-publication-configs/postgres-radio-receiver-publication-repository", () => ({
  createPostgresRadioReceiverPublicationRepository:
    factoryMocks.radioReceiverPublication,
  createPostgresRadioReceiverPublicationTransactionRepository:
    factoryMocks.radioReceiverPublicationTransaction,
}));

vi.mock("../generic-component-publication-configs/postgres-gps-module-publication-repository", () => ({
  createPostgresGpsModulePublicationRepository:
    factoryMocks.gpsModulePublication,
  createPostgresGpsModulePublicationTransactionRepository:
    factoryMocks.gpsModulePublicationTransaction,
}));

vi.mock("../generic-component-publication-configs/postgres-buzzer-publication-repository", () => ({
  createPostgresBuzzerPublicationRepository:
    factoryMocks.buzzerPublication,
  createPostgresBuzzerPublicationTransactionRepository:
    factoryMocks.buzzerPublicationTransaction,
}));

vi.mock("../battery-publication-withdrawal", () => ({
  createPostgresBatteryPublicationWithdrawalRepository:
    factoryMocks.batteryWithdrawal,
  createPostgresBatteryPublicationWithdrawalTransactionRepository:
    factoryMocks.batteryWithdrawalTransaction,
}));

vi.mock("../esc-publication", () => ({
  createPostgresEscPublicationRepository: factoryMocks.escPublication,
  createPostgresEscPublicationTransactionRepository:
    factoryMocks.escPublicationTransaction,
}));
vi.mock("../flight-controller-publication", () => ({
  createPostgresFlightControllerPublicationRepository:
    factoryMocks.flightControllerPublication,
  createPostgresFlightControllerPublicationTransactionRepository:
    factoryMocks.flightControllerPublicationTransaction,
}));

vi.mock("../esc-publication-withdrawal", () => ({
  createPostgresEscPublicationWithdrawalRepository:
    factoryMocks.escWithdrawal,
  createPostgresEscPublicationWithdrawalTransactionRepository:
    factoryMocks.escWithdrawalTransaction,
}));

vi.mock("../flight-controller-publication-withdrawal", () => ({
  createPostgresFlightControllerPublicationWithdrawalRepository:
    factoryMocks.flightControllerWithdrawal,
  createPostgresFlightControllerPublicationWithdrawalTransactionRepository:
    factoryMocks.flightControllerWithdrawalTransaction,
}));

vi.mock("../frame-publication/postgres-frame-publication-repository", () => ({
  createPostgresFramePublicationRepository: factoryMocks.framePublication,
  createPostgresFramePublicationTransactionRepository:
    factoryMocks.framePublicationTransaction,
}));

vi.mock("../motor-publication/postgres-motor-publication-repository", () => ({
  createPostgresMotorPublicationRepository: factoryMocks.motorPublication,
  createPostgresMotorPublicationTransactionRepository:
    factoryMocks.motorPublicationTransaction,
}));

vi.mock(
  "../propeller-publication/postgres-propeller-publication-repository",
  () => ({
    createPostgresPropellerPublicationRepository:
      factoryMocks.propellerPublication,
    createPostgresPropellerPublicationTransactionRepository:
      factoryMocks.propellerPublicationTransaction,
  }),
);

vi.mock(
  "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository",
  () => ({
    createPostgresComponentPublicationWithdrawalRepository:
      factoryMocks.frameWithdrawal,
    createPostgresComponentPublicationWithdrawalTransactionRepository:
      factoryMocks.frameWithdrawalTransaction,
  }),
);

vi.mock(
  "../motor-publication-withdrawal/postgres-motor-publication-withdrawal-repository",
  () => ({
    createPostgresMotorPublicationWithdrawalRepository:
      factoryMocks.motorWithdrawal,
    createPostgresMotorPublicationWithdrawalTransactionRepository:
      factoryMocks.motorWithdrawalTransaction,
  }),
);

vi.mock(
  "../propeller-publication-withdrawal/postgres-propeller-publication-withdrawal-repository",
  () => ({
    createPostgresPropellerPublicationWithdrawalRepository:
      factoryMocks.propellerWithdrawal,
    createPostgresPropellerPublicationWithdrawalTransactionRepository:
      factoryMocks.propellerWithdrawalTransaction,
  }),
);

vi.mock("../component-publication-dispatch", () => ({
  publishRegisteredProviderProduct: effectMocks.publishDispatcher,
}));

vi.mock("../component-publication-withdrawal-dispatch", () => ({
  withdrawRegisteredProviderProductPublication:
    effectMocks.withdrawalDispatcher,
}));

vi.mock("../frame-publication/frame-publication", () => ({
  publishFrameProviderProduct: effectMocks.framePublisher,
}));

vi.mock("../motor-publication/motor-publication", () => ({
  publishMotorProviderProduct: effectMocks.motorPublisher,
}));

vi.mock("../propeller-publication/propeller-publication", () => ({
  publishPropellerProviderProduct: effectMocks.propellerPublisher,
}));

vi.mock("../frame-publication-withdrawal/frame-publication-withdrawal", () => ({
  withdrawPublishedFrame: effectMocks.frameWithdrawal,
}));

vi.mock("../motor-publication-withdrawal/motor-publication-withdrawal", () => ({
  withdrawPublishedMotor: effectMocks.motorWithdrawal,
}));

vi.mock(
  "../propeller-publication-withdrawal/propeller-publication-withdrawal",
  () => ({
    withdrawPublishedPropeller: effectMocks.propellerWithdrawal,
  }),
);

vi.mock("postgres", () => ({
  default: effectMocks.postgresConnection,
}));

type IsAssignable<From, To> = [From] extends [To] ? true : false;

function repositoryDouble(name: string) {
  return {
    name,
    withTransaction: vi.fn(),
  };
}

const repositories = {
  batteryPublication: repositoryDouble("battery-publication"),
  fpvCameraPublication: repositoryDouble("fpv-camera-publication"),
  videoTransmitterPublication: repositoryDouble("video-transmitter-publication"),
  videoAntennaPublication: repositoryDouble("video-antenna-publication"),
  digitalVtxSystemPublication: repositoryDouble("digital-vtx-system-publication"),
  radioReceiverPublication: repositoryDouble("radio-receiver-publication"),
  gpsModulePublication: repositoryDouble("gps-module-publication"),
  buzzerPublication: repositoryDouble("buzzer-publication"),
  escPublication: repositoryDouble("esc-publication"),
  flightControllerPublication: repositoryDouble(
    "flight-controller-publication",
  ),
  framePublication: repositoryDouble("frame-publication"),
  motorPublication: repositoryDouble("motor-publication"),
  propellerPublication: repositoryDouble("propeller-publication"),
  batteryWithdrawal: repositoryDouble("battery-withdrawal"),
  escWithdrawal: repositoryDouble("esc-withdrawal"),
  flightControllerWithdrawal: repositoryDouble(
    "flight-controller-withdrawal",
  ),
  frameWithdrawal: repositoryDouble("frame-withdrawal"),
  motorWithdrawal: repositoryDouble("motor-withdrawal"),
  propellerWithdrawal: repositoryDouble("propeller-withdrawal"),
  batteryPublicationTransaction: repositoryDouble(
    "battery-publication-transaction",
  ),
  fpvCameraPublicationTransaction: repositoryDouble(
    "fpv-camera-publication-transaction",
  ),
  videoTransmitterPublicationTransaction: repositoryDouble(
    "video-transmitter-publication-transaction",
  ),
  videoAntennaPublicationTransaction: repositoryDouble(
    "video-antenna-publication-transaction",
  ),
  digitalVtxSystemPublicationTransaction: repositoryDouble(
    "digital-vtx-system-publication-transaction",
  ),
  radioReceiverPublicationTransaction: repositoryDouble(
    "radio-receiver-publication-transaction",
  ),
  gpsModulePublicationTransaction: repositoryDouble(
    "gps-module-publication-transaction",
  ),
  buzzerPublicationTransaction: repositoryDouble(
    "buzzer-publication-transaction",
  ),
  escPublicationTransaction: repositoryDouble("esc-publication-transaction"),
  flightControllerPublicationTransaction: repositoryDouble(
    "flight-controller-publication-transaction",
  ),
  framePublicationTransaction: repositoryDouble(
    "frame-publication-transaction",
  ),
  motorPublicationTransaction: repositoryDouble(
    "motor-publication-transaction",
  ),
  propellerPublicationTransaction: repositoryDouble(
    "propeller-publication-transaction",
  ),
  batteryWithdrawalTransaction: repositoryDouble(
    "battery-withdrawal-transaction",
  ),
  escWithdrawalTransaction: repositoryDouble("esc-withdrawal-transaction"),
  flightControllerWithdrawalTransaction: repositoryDouble(
    "flight-controller-withdrawal-transaction",
  ),
  frameWithdrawalTransaction: repositoryDouble(
    "frame-withdrawal-transaction",
  ),
  motorWithdrawalTransaction: repositoryDouble(
    "motor-withdrawal-transaction",
  ),
  propellerWithdrawalTransaction: repositoryDouble(
    "propeller-withdrawal-transaction",
  ),
};

const lifecycleService = {
  executePublication: vi.fn(),
  executeWithdrawal: vi.fn(),
};

const config: ProductIngestionDatabaseConfig = {
  databaseUrl: "postgres://local.test/byfpv",
};

const sqlEffects = {
  begin: vi.fn(),
  end: vi.fn(),
};

const transactionEffects = {
  begin: vi.fn(),
  end: vi.fn(),
};

const sql = sqlEffects as unknown as Sql;
const transaction = transactionEffects as unknown as TransactionSql;

function configureFactoryReturns() {
  factoryMocks.batteryPublication.mockReturnValue(
    repositories.batteryPublication,
  );
  factoryMocks.fpvCameraPublication.mockReturnValue(
    repositories.fpvCameraPublication,
  );
  factoryMocks.videoTransmitterPublication.mockReturnValue(
    repositories.videoTransmitterPublication,
  );
  factoryMocks.videoAntennaPublication.mockReturnValue(
    repositories.videoAntennaPublication,
  );
  factoryMocks.digitalVtxSystemPublication.mockReturnValue(
    repositories.digitalVtxSystemPublication,
  );
  factoryMocks.radioReceiverPublication.mockReturnValue(
    repositories.radioReceiverPublication,
  );
  factoryMocks.gpsModulePublication.mockReturnValue(
    repositories.gpsModulePublication,
  );
  factoryMocks.buzzerPublication.mockReturnValue(
    repositories.buzzerPublication,
  );
  factoryMocks.escPublication.mockReturnValue(repositories.escPublication);
  factoryMocks.flightControllerPublication.mockReturnValue(
    repositories.flightControllerPublication,
  );
  factoryMocks.framePublication.mockReturnValue(
    repositories.framePublication,
  );
  factoryMocks.motorPublication.mockReturnValue(
    repositories.motorPublication,
  );
  factoryMocks.propellerPublication.mockReturnValue(
    repositories.propellerPublication,
  );
  factoryMocks.batteryWithdrawal.mockReturnValue(
    repositories.batteryWithdrawal,
  );
  factoryMocks.escWithdrawal.mockReturnValue(repositories.escWithdrawal);
  factoryMocks.flightControllerWithdrawal.mockReturnValue(
    repositories.flightControllerWithdrawal,
  );
  factoryMocks.frameWithdrawal.mockReturnValue(repositories.frameWithdrawal);
  factoryMocks.motorWithdrawal.mockReturnValue(repositories.motorWithdrawal);
  factoryMocks.propellerWithdrawal.mockReturnValue(
    repositories.propellerWithdrawal,
  );
  factoryMocks.framePublicationTransaction.mockReturnValue(
    repositories.framePublicationTransaction,
  );
  factoryMocks.motorPublicationTransaction.mockReturnValue(
    repositories.motorPublicationTransaction,
  );
  factoryMocks.propellerPublicationTransaction.mockReturnValue(
    repositories.propellerPublicationTransaction,
  );
  factoryMocks.batteryPublicationTransaction.mockReturnValue(
    repositories.batteryPublicationTransaction,
  );
  factoryMocks.fpvCameraPublicationTransaction.mockReturnValue(
    repositories.fpvCameraPublicationTransaction,
  );
  factoryMocks.videoTransmitterPublicationTransaction.mockReturnValue(
    repositories.videoTransmitterPublicationTransaction,
  );
  factoryMocks.videoAntennaPublicationTransaction.mockReturnValue(
    repositories.videoAntennaPublicationTransaction,
  );
  factoryMocks.digitalVtxSystemPublicationTransaction.mockReturnValue(
    repositories.digitalVtxSystemPublicationTransaction,
  );
  factoryMocks.radioReceiverPublicationTransaction.mockReturnValue(
    repositories.radioReceiverPublicationTransaction,
  );
  factoryMocks.gpsModulePublicationTransaction.mockReturnValue(
    repositories.gpsModulePublicationTransaction,
  );
  factoryMocks.buzzerPublicationTransaction.mockReturnValue(
    repositories.buzzerPublicationTransaction,
  );
  factoryMocks.escPublicationTransaction.mockReturnValue(
    repositories.escPublicationTransaction,
  );
  factoryMocks.flightControllerPublicationTransaction.mockReturnValue(
    repositories.flightControllerPublicationTransaction,
  );
  factoryMocks.batteryWithdrawalTransaction.mockReturnValue(
    repositories.batteryWithdrawalTransaction,
  );
  factoryMocks.escWithdrawalTransaction.mockReturnValue(
    repositories.escWithdrawalTransaction,
  );
  factoryMocks.flightControllerWithdrawalTransaction.mockReturnValue(
    repositories.flightControllerWithdrawalTransaction,
  );
  factoryMocks.frameWithdrawalTransaction.mockReturnValue(
    repositories.frameWithdrawalTransaction,
  );
  factoryMocks.motorWithdrawalTransaction.mockReturnValue(
    repositories.motorWithdrawalTransaction,
  );
  factoryMocks.propellerWithdrawalTransaction.mockReturnValue(
    repositories.propellerWithdrawalTransaction,
  );
  factoryMocks.createLifecycleService.mockReturnValue(lifecycleService);
}

function createAutonomousService() {
  return createPostgresProviderProductComponentLifecycleService({
    config,
    sql,
  });
}

function createTransactionService() {
  return createPostgresProviderProductComponentLifecycleTransactionService({
    config,
    transaction,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  configureFactoryReturns();
});

describe("postgres lifecycle contracts and exports", () => {
  it("exports the autonomous factory", () => {
    expect(typeof createPostgresProviderProductComponentLifecycleService).toBe(
      "function",
    );
  });

  it("exports the transaction-bound factory", () => {
    expect(
      typeof createPostgresProviderProductComponentLifecycleTransactionService,
    ).toBe("function");
  });

  it("requires config and Sql for autonomous construction", () => {
    type ExpectedOptions = Readonly<{
      config: ProductIngestionDatabaseConfig;
      sql: Sql;
    }>;

    expectTypeOf<
      CreatePostgresProviderProductComponentLifecycleServiceOptions
    >().toEqualTypeOf<ExpectedOptions>();
  });

  it("requires config and TransactionSql for bound construction", () => {
    type ExpectedOptions = Readonly<{
      config: ProductIngestionDatabaseConfig;
      transaction: TransactionSql;
    }>;

    expectTypeOf<
      CreatePostgresProviderProductComponentLifecycleTransactionServiceOptions
    >().toEqualTypeOf<ExpectedOptions>();
  });

  it("returns the exact lifecycle service type from both factories", () => {
    expectTypeOf<
      ReturnType<typeof createPostgresProviderProductComponentLifecycleService>
    >().toEqualTypeOf<ProviderProductComponentLifecycleService>();
    expectTypeOf<
      ReturnType<
        typeof createPostgresProviderProductComponentLifecycleTransactionService
      >
    >().toEqualTypeOf<ProviderProductComponentLifecycleService>();
  });

  it("keeps Sql and TransactionSql modes in separate option contracts", () => {
    type AutonomousKeys =
      keyof CreatePostgresProviderProductComponentLifecycleServiceOptions;
    type TransactionKeys =
      keyof CreatePostgresProviderProductComponentLifecycleTransactionServiceOptions;
    type AmbiguousOptions = Readonly<{
      config: ProductIngestionDatabaseConfig;
      database: Sql | TransactionSql;
    }>;

    expectTypeOf<AutonomousKeys>().toEqualTypeOf<"config" | "sql">();
    expectTypeOf<TransactionKeys>().toEqualTypeOf<
      "config" | "transaction"
    >();
    expectTypeOf<
      IsAssignable<
        AmbiguousOptions,
        | CreatePostgresProviderProductComponentLifecycleServiceOptions
        | CreatePostgresProviderProductComponentLifecycleTransactionServiceOptions
      >
    >().toEqualTypeOf<false>();
  });
});

describe("autonomous postgres lifecycle construction", () => {
  it("creates the autonomous battery repository with shared Sql", () => {
    createAutonomousService();

    expect(factoryMocks.batteryPublication).toHaveBeenCalledOnce();
    expect(factoryMocks.batteryPublication).toHaveBeenCalledWith({
      config,
      sql,
    });
  });

  it("creates the autonomous esc repository with shared Sql", () => {
    createAutonomousService();
    expect(factoryMocks.escPublication).toHaveBeenCalledOnce();
    expect(factoryMocks.escPublication).toHaveBeenCalledWith({ config, sql });
  });

  it("creates the autonomous frame publication repository", () => {
    createAutonomousService();

    expect(factoryMocks.framePublication).toHaveBeenCalledOnce();
  });

  it("creates the autonomous motor publication repository", () => {
    createAutonomousService();

    expect(factoryMocks.motorPublication).toHaveBeenCalledOnce();
  });

  it("creates the autonomous propeller publication repository", () => {
    createAutonomousService();

    expect(factoryMocks.propellerPublication).toHaveBeenCalledOnce();
  });

  it("creates frame withdrawal through the generic autonomous factory", () => {
    createAutonomousService();

    expect(factoryMocks.frameWithdrawal).toHaveBeenCalledOnce();
  });

  it("creates autonomous battery withdrawal with the shared Sql", () => {
    createAutonomousService();

    expect(factoryMocks.batteryWithdrawal).toHaveBeenCalledOnce();
    expect(factoryMocks.batteryWithdrawal).toHaveBeenCalledWith({
      config,
      sql,
    });
  });

  it("creates autonomous esc withdrawal with the shared Sql", () => {
    createAutonomousService();

    expect(factoryMocks.escWithdrawal).toHaveBeenCalledOnce();
    expect(factoryMocks.escWithdrawal).toHaveBeenCalledWith({ config, sql });
  });

  it("creates autonomous flight controller withdrawal with the shared Sql", () => {
    createAutonomousService();

    expect(factoryMocks.flightControllerWithdrawal).toHaveBeenCalledOnce();
    expect(factoryMocks.flightControllerWithdrawal).toHaveBeenCalledWith({
      config,
      sql,
    });
  });

  it("creates the autonomous motor withdrawal repository", () => {
    createAutonomousService();

    expect(factoryMocks.motorWithdrawal).toHaveBeenCalledOnce();
  });

  it("creates the autonomous propeller withdrawal repository", () => {
    createAutonomousService();

    expect(factoryMocks.propellerWithdrawal).toHaveBeenCalledOnce();
  });

  it("passes the same Sql and config to all autonomous factories", () => {
    createAutonomousService();

    for (const factory of [
      factoryMocks.batteryPublication,
      factoryMocks.fpvCameraPublication,
      factoryMocks.videoTransmitterPublication,
      factoryMocks.videoAntennaPublication,
      factoryMocks.digitalVtxSystemPublication,
      factoryMocks.radioReceiverPublication,
      factoryMocks.gpsModulePublication,
      factoryMocks.buzzerPublication,
      factoryMocks.escPublication,
      factoryMocks.flightControllerPublication,
      factoryMocks.framePublication,
      factoryMocks.motorPublication,
      factoryMocks.propellerPublication,
      factoryMocks.batteryWithdrawal,
      factoryMocks.escWithdrawal,
      factoryMocks.flightControllerWithdrawal,
      factoryMocks.frameWithdrawal,
      factoryMocks.motorWithdrawal,
      factoryMocks.propellerWithdrawal,
    ]) {
      expect(factory).toHaveBeenCalledWith({ config, sql });
    }
  });

  it("injects all autonomous repositories under their exact keys", () => {
    createAutonomousService();

    expect(factoryMocks.createLifecycleService).toHaveBeenCalledWith({
      publicationRepositories: {
        battery: repositories.batteryPublication,
        "fpv-camera": repositories.fpvCameraPublication,
        "video-transmitter": repositories.videoTransmitterPublication,
        "video-antenna": repositories.videoAntennaPublication,
        "digital-vtx-system": repositories.digitalVtxSystemPublication,
        "radio-receiver": repositories.radioReceiverPublication,
        "gps-module": repositories.gpsModulePublication,
        buzzer: repositories.buzzerPublication,
        esc: repositories.escPublication,
        "flight-controller": repositories.flightControllerPublication,
        frame: repositories.framePublication,
        motor: repositories.motorPublication,
        propeller: repositories.propellerPublication,
      },
      withdrawalRepositories: {
        battery: repositories.batteryWithdrawal,
        esc: repositories.escWithdrawal,
        "flight-controller": repositories.flightControllerWithdrawal,
        frame: repositories.frameWithdrawal,
        motor: repositories.motorWithdrawal,
        propeller: repositories.propellerWithdrawal,
      },
    } satisfies ProviderProductComponentLifecycleDependencies);
  });

  it("creates the pure lifecycle service exactly once", () => {
    createAutonomousService();

    expect(factoryMocks.createLifecycleService).toHaveBeenCalledOnce();
  });

  it("returns the pure lifecycle service by identity", () => {
    expect(createAutonomousService()).toBe(lifecycleService);
  });
});

describe("transaction-bound postgres lifecycle construction", () => {
  it("creates the battery transaction repository with the exact TransactionSql", () => {
    createTransactionService();

    expect(factoryMocks.batteryPublicationTransaction).toHaveBeenCalledOnce();
    expect(factoryMocks.batteryPublicationTransaction).toHaveBeenCalledWith({
      transaction,
    });
  });

  it("creates the esc transaction repository with the exact TransactionSql", () => {
    createTransactionService();
    expect(factoryMocks.escPublicationTransaction).toHaveBeenCalledOnce();
    expect(factoryMocks.escPublicationTransaction).toHaveBeenCalledWith({
      transaction,
    });
  });

  it("creates the bound frame publication repository", () => {
    createTransactionService();

    expect(factoryMocks.framePublicationTransaction).toHaveBeenCalledOnce();
  });

  it("creates the bound motor publication repository", () => {
    createTransactionService();

    expect(factoryMocks.motorPublicationTransaction).toHaveBeenCalledOnce();
  });

  it("creates the bound propeller publication repository", () => {
    createTransactionService();

    expect(factoryMocks.propellerPublicationTransaction).toHaveBeenCalledOnce();
  });

  it("creates frame withdrawal through the generic bound factory", () => {
    createTransactionService();

    expect(factoryMocks.frameWithdrawalTransaction).toHaveBeenCalledOnce();
  });

  it("creates battery withdrawal with the exact TransactionSql", () => {
    createTransactionService();

    expect(factoryMocks.batteryWithdrawalTransaction).toHaveBeenCalledOnce();
    expect(factoryMocks.batteryWithdrawalTransaction).toHaveBeenCalledWith({
      transaction,
    });
  });

  it("creates esc withdrawal with the exact TransactionSql", () => {
    createTransactionService();

    expect(factoryMocks.escWithdrawalTransaction).toHaveBeenCalledOnce();
    expect(factoryMocks.escWithdrawalTransaction).toHaveBeenCalledWith({
      transaction,
    });
  });

  it("creates flight controller withdrawal with the exact TransactionSql", () => {
    createTransactionService();

    expect(
      factoryMocks.flightControllerWithdrawalTransaction,
    ).toHaveBeenCalledOnce();
    expect(
      factoryMocks.flightControllerWithdrawalTransaction,
    ).toHaveBeenCalledWith({ transaction });
  });

  it("creates the bound motor withdrawal repository", () => {
    createTransactionService();

    expect(factoryMocks.motorWithdrawalTransaction).toHaveBeenCalledOnce();
  });

  it("creates the bound propeller withdrawal repository", () => {
    createTransactionService();

    expect(
      factoryMocks.propellerWithdrawalTransaction,
    ).toHaveBeenCalledOnce();
  });

  it("passes the same TransactionSql by identity to all bound factories", () => {
    createTransactionService();

    for (const factory of [
      factoryMocks.batteryPublicationTransaction,
      factoryMocks.fpvCameraPublicationTransaction,
      factoryMocks.videoTransmitterPublicationTransaction,
      factoryMocks.videoAntennaPublicationTransaction,
      factoryMocks.digitalVtxSystemPublicationTransaction,
      factoryMocks.radioReceiverPublicationTransaction,
      factoryMocks.gpsModulePublicationTransaction,
      factoryMocks.buzzerPublicationTransaction,
      factoryMocks.escPublicationTransaction,
      factoryMocks.flightControllerPublicationTransaction,
      factoryMocks.framePublicationTransaction,
      factoryMocks.motorPublicationTransaction,
      factoryMocks.batteryWithdrawalTransaction,
      factoryMocks.escWithdrawalTransaction,
      factoryMocks.flightControllerWithdrawalTransaction,
      factoryMocks.frameWithdrawalTransaction,
      factoryMocks.motorWithdrawalTransaction,
      factoryMocks.propellerWithdrawalTransaction,
    ]) {
      expect(factory).toHaveBeenCalledWith({ transaction });
    }
    expect(factoryMocks.propellerPublicationTransaction).toHaveBeenCalledWith({
      config,
      transaction,
    });
  });

  it("injects all bound repositories under their exact keys", () => {
    createTransactionService();

    expect(factoryMocks.createLifecycleService).toHaveBeenCalledWith({
      publicationRepositories: {
        battery: repositories.batteryPublicationTransaction,
        "fpv-camera": repositories.fpvCameraPublicationTransaction,
        "video-transmitter":
          repositories.videoTransmitterPublicationTransaction,
        "video-antenna":
          repositories.videoAntennaPublicationTransaction,
        "digital-vtx-system":
          repositories.digitalVtxSystemPublicationTransaction,
        "radio-receiver":
          repositories.radioReceiverPublicationTransaction,
        "gps-module": repositories.gpsModulePublicationTransaction,
        buzzer: repositories.buzzerPublicationTransaction,
        esc: repositories.escPublicationTransaction,
        "flight-controller":
          repositories.flightControllerPublicationTransaction,
        frame: repositories.framePublicationTransaction,
        motor: repositories.motorPublicationTransaction,
        propeller: repositories.propellerPublicationTransaction,
      },
      withdrawalRepositories: {
        battery: repositories.batteryWithdrawalTransaction,
        esc: repositories.escWithdrawalTransaction,
        "flight-controller":
          repositories.flightControllerWithdrawalTransaction,
        frame: repositories.frameWithdrawalTransaction,
        motor: repositories.motorWithdrawalTransaction,
        propeller: repositories.propellerWithdrawalTransaction,
      },
    } satisfies ProviderProductComponentLifecycleDependencies);
  });

  it("creates the pure lifecycle service exactly once", () => {
    createTransactionService();

    expect(factoryMocks.createLifecycleService).toHaveBeenCalledOnce();
  });

  it("returns the pure lifecycle service by identity", () => {
    expect(createTransactionService()).toBe(lifecycleService);
  });
});

describe("postgres lifecycle construction effects and mode separation", () => {
  it("does not use transaction-bound factories in autonomous mode", () => {
    createAutonomousService();

    for (const factory of [
      factoryMocks.batteryPublicationTransaction,
      factoryMocks.fpvCameraPublicationTransaction,
      factoryMocks.videoTransmitterPublicationTransaction,
      factoryMocks.videoAntennaPublicationTransaction,
      factoryMocks.digitalVtxSystemPublicationTransaction,
      factoryMocks.radioReceiverPublicationTransaction,
      factoryMocks.escPublicationTransaction,
      factoryMocks.framePublicationTransaction,
      factoryMocks.motorPublicationTransaction,
      factoryMocks.propellerPublicationTransaction,
      factoryMocks.batteryWithdrawalTransaction,
      factoryMocks.escWithdrawalTransaction,
      factoryMocks.flightControllerWithdrawalTransaction,
      factoryMocks.frameWithdrawalTransaction,
      factoryMocks.motorWithdrawalTransaction,
      factoryMocks.propellerWithdrawalTransaction,
    ]) {
      expect(factory).not.toHaveBeenCalled();
    }
  });

  it("does not use autonomous factories in transaction-bound mode", () => {
    createTransactionService();

    for (const factory of [
      factoryMocks.batteryPublication,
      factoryMocks.escPublication,
      factoryMocks.framePublication,
      factoryMocks.motorPublication,
      factoryMocks.propellerPublication,
      factoryMocks.batteryWithdrawal,
      factoryMocks.escWithdrawal,
      factoryMocks.flightControllerWithdrawal,
      factoryMocks.frameWithdrawal,
      factoryMocks.motorWithdrawal,
      factoryMocks.propellerWithdrawal,
    ]) {
      expect(factory).not.toHaveBeenCalled();
    }
  });

  it("does not execute any repository during construction", () => {
    createAutonomousService();
    createTransactionService();

    for (const repository of Object.values(repositories)) {
      expect(repository.withTransaction).not.toHaveBeenCalled();
    }
  });

  it("does not call either lifecycle dispatcher during construction", () => {
    createAutonomousService();
    createTransactionService();

    expect(effectMocks.publishDispatcher).not.toHaveBeenCalled();
    expect(effectMocks.withdrawalDispatcher).not.toHaveBeenCalled();
  });

  it("does not call any historical wrapper during construction", () => {
    createAutonomousService();
    createTransactionService();

    for (const wrapper of [
      effectMocks.framePublisher,
      effectMocks.motorPublisher,
      effectMocks.propellerPublisher,
      effectMocks.frameWithdrawal,
      effectMocks.motorWithdrawal,
      effectMocks.propellerWithdrawal,
    ]) {
      expect(wrapper).not.toHaveBeenCalled();
    }
  });

  it("does not create, begin, or close a postgres connection", () => {
    createAutonomousService();
    createTransactionService();

    expect(effectMocks.postgresConnection).not.toHaveBeenCalled();
    expect(sqlEffects.begin).not.toHaveBeenCalled();
    expect(sqlEffects.end).not.toHaveBeenCalled();
    expect(transactionEffects.begin).not.toHaveBeenCalled();
    expect(transactionEffects.end).not.toHaveBeenCalled();
  });
});
