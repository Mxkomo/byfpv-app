// Values entered WITHOUT a source in the review (decision "unsourced"), per
// batch, with their justification: the list to audit and to replace as soon
// as a source is found (READ-ONLY).
//   node --env-file=.env.local --import tsx experiments/densification-extraction/unsourced-values.ts [--batch lot-antennes-mmcx-2026-10]

import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";

async function main() {
  const index = process.argv.indexOf("--batch");
  const batch = index >= 0 ? process.argv[index + 1]! : null;
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    await sql`set default_transaction_read_only = on`;
    const rows = (await sql`
      select c.batch, c.target_label, c.status, f.field, f.decided_value, f.unsourced_justification, f.decided_at
      from private.review_candidate_fields f join private.review_candidates c on c.id = f.candidate_id
      where f.decision = 'unsourced' and (${batch}::text is null or c.batch = ${batch})
      order by c.batch, c.target_label, f.position
    `) as Array<{ batch: string; target_label: string; status: string; field: string; decided_value: unknown; unsourced_justification: string; decided_at: Date }>;
    const byBatch = new Map<string, number>();
    for (const row of rows) byBatch.set(row.batch, (byBatch.get(row.batch) ?? 0) + 1);
    console.log(`Valeurs sans source : ${rows.length}${byBatch.size ? ` (${[...byBatch].map(([name, count]) => `${name} ${count}`).join(", ")})` : ""}`);
    for (const row of rows) {
      console.log(
        `  [${row.batch}] ${row.target_label} [${row.status}] · ${row.field} = ${JSON.stringify(row.decided_value)} — « ${row.unsourced_justification} » (${row.decided_at.toISOString().slice(0, 10)})`,
      );
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
