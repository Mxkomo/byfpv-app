import type { Sql, TransactionSql } from "postgres";
import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import type { FcEscStackPublicationRepository } from "../fc-esc-stack-publication/fc-esc-stack-publication-repository-types";
import type { FcEscStackPublicationWithdrawalRepository } from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-types";
import type { ProviderProductFcEscStackLifecycleService } from "./provider-product-fc-esc-stack-lifecycle-types";

vi.mock("server-only", () => ({}));

const factoryMocks = vi.hoisted(() => ({
  lifecycle: vi.fn(),
  publication: vi.fn(),
  publicationTransaction: vi.fn(),
  withdrawal: vi.fn(),
  withdrawalTransaction: vi.fn(),
}));

vi.mock("./provider-product-fc-esc-stack-lifecycle", () => ({
  createProviderProductFcEscStackLifecycleService: factoryMocks.lifecycle,
}));

vi.mock(
  "../fc-esc-stack-publication/postgres-fc-esc-stack-publication-repository",
  () => ({
    createPostgresFcEscStackPublicationRepository: factoryMocks.publication,
    createPostgresFcEscStackPublicationTransactionRepository:
      factoryMocks.publicationTransaction,
  }),
);

vi.mock(
  "../fc-esc-stack-publication-withdrawal/postgres-fc-esc-stack-publication-withdrawal-repository",
  () => ({
    createPostgresFcEscStackPublicationWithdrawalRepository:
      factoryMocks.withdrawal,
    createPostgresFcEscStackPublicationWithdrawalTransactionRepository:
      factoryMocks.withdrawalTransaction,
  }),
);

import {
  createPostgresProviderProductFcEscStackLifecycleService,
  createPostgresProviderProductFcEscStackLifecycleTransactionService,
  type CreatePostgresProviderProductFcEscStackLifecycleServiceOptions,
  type CreatePostgresProviderProductFcEscStackLifecycleTransactionServiceOptions,
} from "./postgres-provider-product-fc-esc-stack-lifecycle";

const publicationEffects = { publish: vi.fn() };
const withdrawalEffects = { withTransaction: vi.fn() };

const publicationRepository: FcEscStackPublicationRepository = {
  publish: publicationEffects.publish,
};
const withdrawalRepository: FcEscStackPublicationWithdrawalRepository = {
  withTransaction: withdrawalEffects.withTransaction,
};
const lifecycleService: ProviderProductFcEscStackLifecycleService =
  Object.freeze({
    executePublication: vi.fn(),
    executeWithdrawal: vi.fn(),
  });

const config: ProductIngestionDatabaseConfig = {
  databaseUrl: "postgres://not-contacted.test/fc-esc-stack-lifecycle",
};
const sqlEffects = { begin: vi.fn(), end: vi.fn() };
const transactionEffects = { begin: vi.fn(), end: vi.fn() };
const sql = sqlEffects as unknown as Sql;
const transaction = transactionEffects as unknown as TransactionSql;

beforeEach(() => {
  vi.clearAllMocks();
  factoryMocks.publication.mockReturnValue(publicationRepository);
  factoryMocks.publicationTransaction.mockReturnValue(publicationRepository);
  factoryMocks.withdrawal.mockReturnValue(withdrawalRepository);
  factoryMocks.withdrawalTransaction.mockReturnValue(withdrawalRepository);
  factoryMocks.lifecycle.mockReturnValue(lifecycleService);
});

describe("postgres FC ESC stack lifecycle contracts", () => {
  it("keeps autonomous and transaction options distinct and exact", () => {
    expectTypeOf<
      CreatePostgresProviderProductFcEscStackLifecycleServiceOptions
    >().toEqualTypeOf<
      Readonly<{
        config: ProductIngestionDatabaseConfig;
        sql: Sql;
      }>
    >();
    expectTypeOf<
      CreatePostgresProviderProductFcEscStackLifecycleTransactionServiceOptions
    >().toEqualTypeOf<Readonly<{ transaction: TransactionSql }>>();
  });

  it("returns the exact lifecycle service from both factories", () => {
    expectTypeOf<
      ReturnType<
        typeof createPostgresProviderProductFcEscStackLifecycleService
      >
    >().toEqualTypeOf<ProviderProductFcEscStackLifecycleService>();
    expectTypeOf<
      ReturnType<
        typeof createPostgresProviderProductFcEscStackLifecycleTransactionService
      >
    >().toEqualTypeOf<ProviderProductFcEscStackLifecycleService>();
  });
});

describe("autonomous postgres FC ESC stack lifecycle wiring", () => {
  it("creates both repositories with the exact shared config and Sql", () => {
    const lifecycle =
      createPostgresProviderProductFcEscStackLifecycleService({ config, sql });

    expect(factoryMocks.publication).toHaveBeenCalledOnce();
    expect(factoryMocks.publication).toHaveBeenCalledWith({ config, sql });
    expect(factoryMocks.withdrawal).toHaveBeenCalledOnce();
    expect(factoryMocks.withdrawal).toHaveBeenCalledWith({ config, sql });
    expect(lifecycle.executePublication).toBeTypeOf("function");
    expect(lifecycle.executeWithdrawal).toBeTypeOf("function");
  });

  it("has no connection, transaction, repository, or lifecycle effect during construction", () => {
    createPostgresProviderProductFcEscStackLifecycleService({ config, sql });

    expect(sqlEffects.begin).not.toHaveBeenCalled();
    expect(sqlEffects.end).not.toHaveBeenCalled();
    expect(publicationEffects.publish).not.toHaveBeenCalled();
    expect(withdrawalEffects.withTransaction).not.toHaveBeenCalled();
  });

  it("injects the autonomous repositories into the lifecycle service", () => {
    const lifecycle =
      createPostgresProviderProductFcEscStackLifecycleService({ config, sql });

    expect(factoryMocks.lifecycle).toHaveBeenCalledOnce();
    expect(factoryMocks.lifecycle).toHaveBeenCalledWith({
      publicationRepository,
      withdrawalRepository,
    });
    expect(lifecycle).toBe(lifecycleService);
    expect(factoryMocks.publicationTransaction).not.toHaveBeenCalled();
    expect(factoryMocks.withdrawalTransaction).not.toHaveBeenCalled();
  });
});

describe("transaction-bound postgres FC ESC stack lifecycle wiring", () => {
  it("creates both repositories with the exact shared TransactionSql only", () => {
    const lifecycle =
      createPostgresProviderProductFcEscStackLifecycleTransactionService({
        transaction,
      });

    expect(factoryMocks.publicationTransaction).toHaveBeenCalledOnce();
    expect(factoryMocks.publicationTransaction).toHaveBeenCalledWith({
      transaction,
    });
    expect(factoryMocks.withdrawalTransaction).toHaveBeenCalledOnce();
    expect(factoryMocks.withdrawalTransaction).toHaveBeenCalledWith({
      transaction,
    });
    expect(lifecycle.executePublication).toBeTypeOf("function");
    expect(lifecycle.executeWithdrawal).toBeTypeOf("function");
  });

  it("does not open, close, or use the bound transaction during construction", () => {
    createPostgresProviderProductFcEscStackLifecycleTransactionService({
      transaction,
    });

    expect(transactionEffects.begin).not.toHaveBeenCalled();
    expect(transactionEffects.end).not.toHaveBeenCalled();
    expect(publicationEffects.publish).not.toHaveBeenCalled();
    expect(withdrawalEffects.withTransaction).not.toHaveBeenCalled();
  });

  it("injects transaction repositories without autonomous construction", () => {
    const lifecycle =
      createPostgresProviderProductFcEscStackLifecycleTransactionService({
        transaction,
      });

    expect(factoryMocks.lifecycle).toHaveBeenCalledOnce();
    expect(factoryMocks.lifecycle).toHaveBeenCalledWith({
      publicationRepository,
      withdrawalRepository,
    });
    expect(lifecycle).toBe(lifecycleService);
    expect(factoryMocks.publication).not.toHaveBeenCalled();
    expect(factoryMocks.withdrawal).not.toHaveBeenCalled();
  });
});
