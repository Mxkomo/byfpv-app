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
import { EscPublicationWithdrawalError } from "./esc-publication-withdrawal-errors";
import type { EscPublicationWithdrawalRepository } from "./esc-publication-withdrawal-types";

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
  createPostgresEscPublicationWithdrawalRepository,
  createPostgresEscPublicationWithdrawalTransactionRepository,
} from "./postgres-esc-publication-withdrawal-repository";

const config: ProductIngestionDatabaseConfig = {
  databaseUrl: "postgres://local-test/esc-withdrawal",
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
      if (error !== undefined) {
        throw error;
      }

      if (context === undefined) {
        throw new Error("Missing test transaction context.");
      }

      return operation(context);
    },
  };
}

describe("PostgreSQL esc publication withdrawal repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes only the common transactional repository contract", () => {
    expectTypeOf<keyof EscPublicationWithdrawalRepository>().toEqualTypeOf<
      "withTransaction"
    >();
  });

  it("passes the shared Sql and config to the common autonomous factory", () => {
    const sql = { begin: vi.fn(), end: vi.fn() };
    const commonRepository = repositoryDouble({
      context: {} as ComponentPublicationWithdrawalTransaction,
    });
    mocks.autonomousFactory.mockReturnValueOnce(commonRepository);

    createPostgresEscPublicationWithdrawalRepository({
      config,
      sql: sql as never,
    });

    expect(mocks.autonomousFactory).toHaveBeenCalledOnce();
    expect(mocks.autonomousFactory).toHaveBeenCalledWith({
      config,
      sql,
    });
    expect(mocks.postgres).not.toHaveBeenCalled();
  });

  it("passes the exact TransactionSql to the common transaction factory", () => {
    const transaction = { unsafe: vi.fn() };
    const commonRepository = repositoryDouble({
      context: {} as ComponentPublicationWithdrawalTransaction,
    });
    mocks.transactionFactory.mockReturnValueOnce(commonRepository);

    createPostgresEscPublicationWithdrawalTransactionRepository({
      transaction: transaction as never,
    });

    expect(mocks.transactionFactory).toHaveBeenCalledOnce();
    expect(mocks.transactionFactory).toHaveBeenCalledWith({ transaction });
    expect(mocks.autonomousFactory).not.toHaveBeenCalled();
    expect(mocks.postgres).not.toHaveBeenCalled();
  });

  it("does not begin a nested transaction or close the injected transaction", async () => {
    const transaction = {
      begin: vi.fn(),
      end: vi.fn(),
      unsafe: vi.fn(),
    };
    const context = {} as ComponentPublicationWithdrawalTransaction;
    mocks.transactionFactory.mockReturnValueOnce(
      repositoryDouble({ context }),
    );
    const repository =
      createPostgresEscPublicationWithdrawalTransactionRepository({
        transaction: transaction as never,
      });

    await repository.withTransaction(async (receivedContext) => {
      expect(receivedContext).toBe(context);
    });

    expect(transaction.begin).not.toHaveBeenCalled();
    expect(transaction.end).not.toHaveBeenCalled();
    expect(mocks.postgres).not.toHaveBeenCalled();
  });

  it("delegates the exact operation and transaction context", async () => {
    const context = {} as ComponentPublicationWithdrawalTransaction;
    const operation = vi.fn(async () => "withdrawn");
    mocks.transactionFactory.mockReturnValueOnce(
      repositoryDouble({ context }),
    );
    const repository =
      createPostgresEscPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(repository.withTransaction(operation)).resolves.toBe(
      "withdrawn",
    );
    expect(operation).toHaveBeenCalledOnce();
    expect(operation).toHaveBeenCalledWith(context);
  });

  it("maps invalid PostgreSQL rows to the categorical safe error", async () => {
    mocks.transactionFactory.mockReturnValueOnce(
      repositoryDouble({
        error: new ComponentPublicationWithdrawalError(
          "invalid-database-data",
          "Raw database row is invalid.",
        ),
      }),
    );
    const repository =
      createPostgresEscPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(
      repository.withTransaction(async () => null),
    ).rejects.toEqual(
      new EscPublicationWithdrawalError(
        "invalid-database-data",
        "Données de retrait ESC incohérentes.",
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
    const repository = createPostgresEscPublicationWithdrawalRepository({
      config,
      sql: { begin: vi.fn() } as never,
    });

    await expect(
      repository.withTransaction(async () => null),
    ).rejects.toEqual(
      new EscPublicationWithdrawalError(
        "repository-error",
        "Transaction de retrait ESC impossible.",
      ),
    );
  });

  it("preserves a categorical repository error by identity", async () => {
    const error = new EscPublicationWithdrawalError(
      "repository-error",
      "Retrait ESC impossible.",
    );
    mocks.transactionFactory.mockReturnValueOnce(repositoryDouble({ error }));
    const repository =
      createPostgresEscPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(
      repository.withTransaction(async () => null),
    ).rejects.toBe(error);
  });

  it("sanitizes unknown repository failures", async () => {
    mocks.transactionFactory.mockReturnValueOnce(
      repositoryDouble({
        error: new Error(
          "postgres://user:secret@remote.example/db market_offer SQL failed",
        ),
      }),
    );
    const repository =
      createPostgresEscPublicationWithdrawalTransactionRepository({
        transaction: { unsafe: vi.fn() } as never,
      });

    await expect(
      repository.withTransaction(async () => null),
    ).rejects.toEqual(
      new EscPublicationWithdrawalError(
        "repository-error",
        "Retrait ESC impossible.",
      ),
    );
  });

  it("does not accept market-offer operations or data", () => {
    type RepositoryKeys = keyof EscPublicationWithdrawalRepository;
    type HasMarketOfferOperation =
      "marketOffers" extends RepositoryKeys ? true : false;

    expectTypeOf<HasMarketOfferOperation>().toEqualTypeOf<false>();
    expect(mocks.autonomousFactory).not.toHaveBeenCalled();
    expect(mocks.transactionFactory).not.toHaveBeenCalled();
  });
});
