// Code SQLSTATE levé par private.enforce_user_insert_rate_limit (migration
// 20260924120000_harden_user_tables.sql) : PostgREST le renvoie en HTTP 429
// et supabase-js l'expose tel quel dans `error.code`.
export const DATABASE_RATE_LIMIT_ERROR_CODE = "PT429";

export function isDatabaseRateLimitError(
  error: { code?: string } | null | undefined,
): boolean {
  return error?.code === DATABASE_RATE_LIMIT_ERROR_CODE;
}
