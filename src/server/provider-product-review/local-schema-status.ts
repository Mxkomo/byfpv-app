// Pure part of local-schema-check.ts: which repository migrations the local
// history does not record.

export type LocalSchemaStatus =
  | { ok: true; missing: [] }
  | { ok: false; missing: string[]; error?: string };

export function pendingMigrations(input: { files: readonly string[]; applied: readonly string[] }): LocalSchemaStatus {
  const applied = new Set(input.applied);
  const missing = input.files
    .filter((name) => /^\d{14}_.+\.sql$/.test(name))
    .filter((name) => !applied.has(name.slice(0, 14)))
    .sort();
  return missing.length ? { ok: false, missing } : { ok: true, missing: [] };
}
