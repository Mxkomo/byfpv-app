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
  framePublication: repositoryDouble("frame-publication"),
  motorPublication: repositoryDouble("motor-publication"),
  propellerPublication: repositoryDouble("propeller-publication"),
  frameWithdrawal: repositoryDouble("frame-withdrawal"),
  motorWithdrawal: repositoryDouble("motor-withdrawal"),
  propellerWithdrawal: repositoryDouble("propeller-withdrawal"),
  framePublicationTransaction: repositoryDouble(
    "frame-publication-transaction",
  ),
  motorPublicationTransaction: repositoryDouble(
    "motor-publication-transaction",
  ),
  propellerPublicationTransaction: repositoryDouble(
    "propeller-publication-transaction",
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
  factoryMocks.framePublication.mockReturnValue(
    repositories.framePublication,
  );
  factoryMocks.motorPublication.mockReturnValue(
    repositories.motorPublication,
  );
  factoryMocks.propellerPublication.mockReturnValue(
    repositories.propellerPublication,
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

  it("creates the autonomous motor withdrawal repository", () => {
    createAutonomousService();

    expect(factoryMocks.motorWithdrawal).toHaveBeenCalledOnce();
  });

  it("creates the autonomous propeller withdrawal repository", () => {
    createAutonomousService();

    expect(factoryMocks.propellerWithdrawal).toHaveBeenCalledOnce();
  });

  it("passes the same Sql and config to all six autonomous factories", () => {
    createAutonomousService();

    for (const factory of [
      factoryMocks.framePublication,
      factoryMocks.motorPublication,
      factoryMocks.propellerPublication,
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
        frame: repositories.framePublication,
        motor: repositories.motorPublication,
        propeller: repositories.propellerPublication,
      },
      withdrawalRepositories: {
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
      factoryMocks.framePublicationTransaction,
      factoryMocks.motorPublicationTransaction,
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
        frame: repositories.framePublicationTransaction,
        motor: repositories.motorPublicationTransaction,
        propeller: repositories.propellerPublicationTransaction,
      },
      withdrawalRepositories: {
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
      factoryMocks.framePublicationTransaction,
      factoryMocks.motorPublicationTransaction,
      factoryMocks.propellerPublicationTransaction,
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
      factoryMocks.framePublication,
      factoryMocks.motorPublication,
      factoryMocks.propellerPublication,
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
