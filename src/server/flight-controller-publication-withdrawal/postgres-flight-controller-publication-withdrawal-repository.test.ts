import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import {
  ComponentPublicationWithdrawalError,
  type ComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalTransaction,
} from "../component-publication-withdrawal";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { FlightControllerPublicationWithdrawalError } from "./flight-controller-publication-withdrawal-errors";
import type { FlightControllerPublicationWithdrawalRepository } from "./flight-controller-publication-withdrawal-types";

const mocks = vi.hoisted(() => ({
  postgres: vi.fn(),
  autonomousFactory: vi.fn(),
  transactionFactory: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("postgres", () => ({ default: mocks.postgres }));
vi.mock(
  "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository",
  () => ({
    createPostgresComponentPublicationWithdrawalRepository:
      mocks.autonomousFactory,
    createPostgresComponentPublicationWithdrawalTransactionRepository:
      mocks.transactionFactory,
  }),
);

import {
  createPostgresFlightControllerPublicationWithdrawalRepository,
  createPostgresFlightControllerPublicationWithdrawalTransactionRepository,
} from "./postgres-flight-controller-publication-withdrawal-repository";

const config: ProductIngestionDatabaseConfig = {
  databaseUrl: "postgres://local-test/flight-controller-withdrawal",
};

function repositoryDouble({
  context,
  error,
}: {
  context?: ComponentPublicationWithdrawalTransaction;
  error?: unknown;
} = {}): ComponentPublicationWithdrawalRepository {
  return {
    async withTransaction<T>(
      operation: (
        transaction: ComponentPublicationWithdrawalTransaction,
      ) => Promise<T>,
    ): Promise<T> {
      if (error !== undefined) throw error;
      if (context === undefined) throw new Error("Missing test transaction.");
      return operation(context);
    },
  };
}

describe("PostgreSQL flight controller publication withdrawal repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes only the common transactional repository contract", () => {
    expectTypeOf<
      keyof FlightControllerPublicationWithdrawalRepository
    >().toEqualTypeOf<"withTransaction">();
  });

  it("passes the shared Sql and config to the common autonomous factory", () => {
    const sql = { begin: vi.fn(), end: vi.fn() };
    mocks.autonomousFactory.mockReturnValueOnce(
      repositoryDouble({
        context: {} as ComponentPublicationWithdrawalTransaction,
      }),
    );

    createPostgresFlightControllerPublicationWithdrawalRepository({
      config,
      sql: sql as never,
    });

    expect(mocks.autonomousFactory).toHaveBeenCalledWith({ config, sql });
    expect(mocks.postgres).not.toHaveBeenCalled();
    expect(sql.end).not.toHaveBeenCalled();
  });

  it("passes the exact TransactionSql to the common transaction factory", () => {
    const transaction = { unsafe: vi.fn(), begin: vi.fn(), end: vi.fn() };
    mocks.transactionFactory.mockReturnValueOnce(
      repositoryDouble({
        context: {} as ComponentPublicationWithdrawalTransaction,
      }),
    );

    createPostgresFlightControllerPublicationWithdrawalTransactionRepository({
      transaction: transaction as never,
    });

    expect(mocks.transactionFactory).toHaveBeenCalledWith({ transaction });
    expect(mocks.autonomousFactory).not.toHaveBeenCalled();
    expect(mocks.postgres).not.toHaveBeenCalled();
    expect(transaction.begin).not.toHaveBeenCalled();
    expect(transaction.end).not.toHaveBeenCalled();
  });

  it("delegates the exact operation and transaction context", async () => {
    const context = {} as ComponentPublicationWithdrawalTransaction;
    const operation = vi.fn(async () => "withdrawn");
    mocks.transactionFactory.mockReturnValueOnce(repositoryDouble({ context }));
    const repository =
      createPostgresFlightControllerPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(repository.withTransaction(operation)).resolves.toBe(
      "withdrawn",
    );
    expect(operation).toHaveBeenCalledWith(context);
  });

  it("maps invalid PostgreSQL rows to a safe categorical error", async () => {
    mocks.transactionFactory.mockReturnValueOnce(
      repositoryDouble({
        error: new ComponentPublicationWithdrawalError(
          "invalid-database-data",
          "Raw row leaked.",
        ),
      }),
    );
    const repository =
      createPostgresFlightControllerPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(repository.withTransaction(async () => null)).rejects.toEqual(
      new FlightControllerPublicationWithdrawalError(
        "invalid-database-data",
        "Données de retrait du contrôleur de vol incohérentes.",
      ),
    );
  });

  it("maps a common transaction failure without leaking infrastructure data", async () => {
    mocks.autonomousFactory.mockReturnValueOnce(
      repositoryDouble({
        error: new ComponentPublicationWithdrawalError(
          "repository-error",
          "Transaction de retrait impossible.",
        ),
      }),
    );
    const repository =
      createPostgresFlightControllerPublicationWithdrawalRepository({
        config,
        sql: { begin: vi.fn() } as never,
      });

    await expect(repository.withTransaction(async () => null)).rejects.toEqual(
      new FlightControllerPublicationWithdrawalError(
        "repository-error",
        "Transaction de retrait du contrôleur de vol impossible.",
      ),
    );
  });

  it("preserves a categorical repository error by identity", async () => {
    const error = new FlightControllerPublicationWithdrawalError(
      "repository-error",
      "Retrait du contrôleur de vol impossible.",
    );
    mocks.transactionFactory.mockReturnValueOnce(repositoryDouble({ error }));
    const repository =
      createPostgresFlightControllerPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(repository.withTransaction(async () => null)).rejects.toBe(
      error,
    );
  });

  it("sanitizes unknown repository failures", async () => {
    mocks.transactionFactory.mockReturnValueOnce(
      repositoryDouble({
        error: new Error("DATABASE_URL secret market_offer SQL failed"),
      }),
    );
    const repository =
      createPostgresFlightControllerPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(repository.withTransaction(async () => null)).rejects.toEqual(
      new FlightControllerPublicationWithdrawalError(
        "repository-error",
        "Retrait du contrôleur de vol impossible.",
      ),
    );
  });

  it("has no market-offer or price operation", () => {
    type RepositoryKeys = keyof FlightControllerPublicationWithdrawalRepository;
    expectTypeOf<
      "marketOffers" extends RepositoryKeys ? true : false
    >().toEqualTypeOf<false>();
    expectTypeOf<
      "price" extends RepositoryKeys ? true : false
    >().toEqualTypeOf<false>();
  });
});
