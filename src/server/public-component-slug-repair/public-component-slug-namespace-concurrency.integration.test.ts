import { randomUUID } from "node:crypto";
import postgres, { type Sql, type TransactionSql } from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock(
  "server-only",
  () => ({}),
  // @ts-expect-error Vitest accepte les modules virtuels à l’exécution.
  { virtual: true },
);

import { createPostgresPublicComponentSlugRepairTransaction } from "./postgres-public-component-slug-repair-repository";

for (const path of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path);
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";

    if (code !== "ENOENT") throw error;
  }
}

const databaseUrl = process.env.DATABASE_URL;
const isLocalDatabase = (() => {
  if (!databaseUrl) return false;
  try {
    const hostname = new URL(databaseUrl).hostname;
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname);
  } catch {
    return false;
  }
})();
const describeLocal =
  isLocalDatabase && process.env.RUN_POSTGRES_INTEGRATION_TESTS === "1"
    ? describe
    : describe.skip;
const fixturePrefix = `slug-concurrency-${randomUUID()}`;
let sql: Sql;
let motorCategoryId: string;

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function createComponent(slug: string, suffix: string) {
  const rows = await sql`
    insert into public.components (
      category_id,
      brand,
      model,
      slug,
      specifications
    ) values (
      ${motorCategoryId},
      'Concurrency Test',
      ${`${fixturePrefix}-${suffix}`},
      ${slug},
      '{}'::jsonb
    )
    returning id
  `;

  return String(rows[0]?.id);
}

async function assertBlocked(promise: Promise<unknown>) {
  let settled = false;
  void promise.finally(() => {
    settled = true;
  }).catch(() => undefined);
  await delay(150);
  expect(settled).toBe(false);
}

describeLocal.sequential("public component slug namespace concurrency", () => {
  beforeAll(async () => {
    sql = postgres(databaseUrl!, { max: 4 });
    const rows = await sql`
      select id
      from public.component_categories
      where slug = 'motor'
      limit 1
    `;
    motorCategoryId = String(rows[0]?.id);
    expect(motorCategoryId).not.toBe("undefined");
  });

  afterAll(async () => {
    if (!sql) return;
    await sql`
      delete from public.component_slug_aliases alias
      using public.components component
      where alias.component_id = component.id
        and component.brand = 'Concurrency Test'
        and component.model like ${`${fixturePrefix}%`}
    `;
    await sql`
      delete from public.components
      where brand = 'Concurrency Test'
        and model like ${`${fixturePrefix}%`}
    `;
    await sql.end({ timeout: 5 });
  });

  it("A: alias first blocks then rejects an identical canonical slug", async () => {
    const aliasTarget = await createComponent(`${fixturePrefix}-a-target`, "a-target");
    const canonicalTarget = await createComponent(`${fixturePrefix}-a-current`, "a-current");
    const collisionSlug = `${fixturePrefix}-a-collision`;
    const aliasReady = deferred();
    const releaseAlias = deferred();

    const aliasTransaction = sql.begin(async (transaction) => {
      await transaction`
        insert into public.component_slug_aliases (component_id, alias_slug, reason)
        values (${aliasTarget}, ${collisionSlug}, 'concurrency-test')
      `;
      aliasReady.resolve();
      await releaseAlias.promise;
    });
    await aliasReady.promise;

    const canonicalTransaction = sql.begin(async (transaction) => {
      await transaction`
        update public.components
        set slug = ${collisionSlug}
        where id = ${canonicalTarget}
      `;
    });

    await assertBlocked(canonicalTransaction);
    releaseAlias.resolve();
    await aliasTransaction;
    await expect(canonicalTransaction).rejects.toMatchObject({ code: "23505" });

    const collision = await sql`
      select
        (select count(*)::integer from public.components where slug = ${collisionSlug}) as canonical_count,
        (select count(*)::integer from public.component_slug_aliases where alias_slug = ${collisionSlug}) as alias_count
    `;
    expect(collision[0]).toMatchObject({ canonical_count: 0, alias_count: 1 });
  });

  it("B: canonical first blocks then rejects an identical alias", async () => {
    const canonicalTarget = await createComponent(`${fixturePrefix}-b-current`, "b-current");
    const aliasTarget = await createComponent(`${fixturePrefix}-b-target`, "b-target");
    const collisionSlug = `${fixturePrefix}-b-collision`;
    const canonicalReady = deferred();
    const releaseCanonical = deferred();

    const canonicalTransaction = sql.begin(async (transaction) => {
      await transaction`
        update public.components
        set slug = ${collisionSlug}
        where id = ${canonicalTarget}
      `;
      canonicalReady.resolve();
      await releaseCanonical.promise;
    });
    await canonicalReady.promise;

    const aliasTransaction = sql.begin(async (transaction) => {
      await transaction`
        insert into public.component_slug_aliases (component_id, alias_slug, reason)
        values (${aliasTarget}, ${collisionSlug}, 'concurrency-test')
      `;
    });

    await assertBlocked(aliasTransaction);
    releaseCanonical.resolve();
    await canonicalTransaction;
    await expect(aliasTransaction).rejects.toMatchObject({ code: "23505" });

    const collision = await sql`
      select
        (select count(*)::integer from public.components where slug = ${collisionSlug}) as canonical_count,
        (select count(*)::integer from public.component_slug_aliases where alias_slug = ${collisionSlug}) as alias_count
    `;
    expect(collision[0]).toMatchObject({ canonical_count: 1, alias_count: 0 });
  });

  it("C: different slug namespaces do not block each other", async () => {
    const aliasTarget = await createComponent(`${fixturePrefix}-c-alias-target`, "c-alias-target");
    const canonicalTarget = await createComponent(`${fixturePrefix}-c-current`, "c-current");
    const aliasSlug = `${fixturePrefix}-c-alias`;
    const canonicalSlug = `${fixturePrefix}-c-canonical`;
    const aliasReady = deferred();
    const releaseAlias = deferred();

    const aliasTransaction = sql.begin(async (transaction) => {
      await transaction`
        insert into public.component_slug_aliases (component_id, alias_slug, reason)
        values (${aliasTarget}, ${aliasSlug}, 'concurrency-test')
      `;
      aliasReady.resolve();
      await releaseAlias.promise;
    });
    await aliasReady.promise;

    const canonicalTransaction = sql.begin(async (transaction) => {
        await transaction`
          update public.components
          set slug = ${canonicalSlug}
          where id = ${canonicalTarget}
        `;
      });
    const outcome = await Promise.race([
      canonicalTransaction.then(() => "completed"),
      delay(500).then(() => "blocked"),
    ]);

    releaseAlias.resolve();
    await aliasTransaction;
    await canonicalTransaction;
    expect(outcome).toBe("completed");
  });

  it("D: reversed repair inputs use one lock order without deadlock", async () => {
    const oldSlug = `${fixturePrefix}-d-old`;
    const newSlug = `${fixturePrefix}-d-new`;
    const componentId = await createComponent(oldSlug, "d-component");
    const firstReady = deferred();
    const releaseFirst = deferred();

    async function repair(
      transaction: TransactionSql,
      requestedOrder: string[],
      hold: boolean,
    ) {
      const context = createPostgresPublicComponentSlugRepairTransaction({
        transaction,
      });
      await context.lockSlugNamespaces(requestedOrder);
      const rows = await transaction`
        select slug from public.components where id = ${componentId}
      `;

      if (rows[0]?.slug === newSlug) {
        const aliases = await transaction`
          select id from public.component_slug_aliases
          where component_id = ${componentId} and alias_slug = ${oldSlug}
        `;
        expect(aliases).toHaveLength(1);
        return "no-op";
      }

      await transaction`
        update public.components set slug = ${newSlug}
        where id = ${componentId} and slug = ${oldSlug}
      `;
      await transaction`
        insert into public.component_slug_aliases (component_id, alias_slug, reason)
        values (${componentId}, ${oldSlug}, 'concurrency-test')
      `;

      if (hold) {
        firstReady.resolve();
        await releaseFirst.promise;
      }
      return "changed";
    }

    const first = sql.begin((transaction) =>
      repair(transaction, [oldSlug, newSlug], true),
    );
    await firstReady.promise;
    const second = sql.begin((transaction) =>
      repair(transaction, [newSlug, oldSlug], false),
    );

    await assertBlocked(second);
    releaseFirst.resolve();
    await expect(first).resolves.toBe("changed");
    await expect(second).resolves.toBe("no-op");
  });
});
