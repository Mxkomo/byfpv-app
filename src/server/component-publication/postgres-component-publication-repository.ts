import "server-only";

import type { Sql, TransactionSql } from "postgres";

export async function runPostgresComponentPublicationTransaction<
  T,
  TTransaction,
>({
  sql,
  createTransactionContext,
  operation,
  toSafeError,
}: {
  sql: Sql;
  createTransactionContext(transaction: TransactionSql): TTransaction;
  operation(transaction: TTransaction): Promise<T>;
  toSafeError(error: unknown): Error;
}) {
  try {
    return (await sql.begin(async (transaction) =>
      operation(createTransactionContext(transaction)),
    )) as T;
  } catch (error) {
    throw toSafeError(error);
  }
}

export async function runPostgresComponentPublicationTransactionBound<
  T,
  TTransaction,
>({
  transaction,
  createTransactionContext,
  operation,
  toSafeError,
}: {
  transaction: TransactionSql;
  createTransactionContext(transaction: TransactionSql): TTransaction;
  operation(transaction: TTransaction): Promise<T>;
  toSafeError(error: unknown): Error;
}) {
  try {
    return await operation(createTransactionContext(transaction));
  } catch (error) {
    throw toSafeError(error);
  }
}
