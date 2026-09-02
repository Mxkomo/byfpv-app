import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20260903120000_add_component_suggestions.sql",
  "utf8",
).replace(/\s+/g, " ");

describe("Component suggestions migration", () => {
  it("creates the table with the expected columns and defaults", () => {
    expect(migration).toContain("create table public.component_suggestions");
    expect(migration).toContain("id uuid primary key default gen_random_uuid()");
    expect(migration).toContain("references auth.users(id) on delete cascade");
    expect(migration).toContain("product_url text not null");
    expect(migration).toContain("suggested_category text not null");
    expect(migration).toContain("comment text,");
    expect(migration).toContain("status text not null default 'pending'");
    expect(migration).toContain("created_at timestamptz not null default now()");
  });

  it("restricts status to the four known values", () => {
    expect(migration).toContain(
      "check (status in ('pending', 'reviewed', 'added', 'rejected'))",
    );
  });

  it("enables RLS and revokes all client privileges by default", () => {
    expect(migration).toContain(
      "alter table public.component_suggestions enable row level security",
    );
    expect(migration).toContain(
      "revoke all privileges on table public.component_suggestions from public, anon, authenticated",
    );
  });

  it("grants only select and insert to authenticated, never update/delete", () => {
    expect(migration).toContain(
      "grant select, insert on table public.component_suggestions to authenticated",
    );
    expect(migration).not.toMatch(/grant[^;]*update[^;]*component_suggestions/i);
    expect(migration).not.toMatch(/grant[^;]*delete[^;]*component_suggestions/i);
    expect(migration).not.toContain("for update");
    expect(migration).not.toContain("for delete");
  });

  it("scopes insert and select policies to the owning user only", () => {
    expect(migration).toContain(
      "create policy component_suggestions_select_own on public.component_suggestions for select to authenticated using (auth.uid() = user_id)",
    );
    expect(migration).toContain(
      "create policy component_suggestions_insert_own on public.component_suggestions for insert to authenticated with check (auth.uid() = user_id)",
    );
  });
});
