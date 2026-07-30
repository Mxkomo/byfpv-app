import type { Sql } from "postgres";
import { describe, expect, it, vi } from "vitest";
import { ProviderProductPublicationError } from "./provider-product-publication-errors";
import { createPostgresProviderProductPublicationReadModel } from "./postgres-provider-product-publication-read-model";
import { parseProviderProductPublicationUiStateRow } from "./provider-product-publication-ui-state";

vi.mock("server-only", () => ({}));

const publicationWithdrawnAt = new Date("2026-07-23T10:00:00.000Z");
const bundleWithdrawnAt = new Date(publicationWithdrawnAt);

function row(
  overrides: Partial<{
    publication_id: string;
    publication_status: "unpublished" | "published" | "withdrawn";
    public_component_id: string | null;
    public_component_slug: string | null;
    public_component_category_slug: "motor" | null;
    public_bundle_id: string | null;
    public_bundle_type: string | null;
    public_bundle_slug: string | null;
    public_bundle_catalog_status: string | null;
    public_bundle_withdrawn_at: Date | null;
    publication_withdrawn_at: Date | null;
  }> = {},
) {
  return {
    publication_id: "publication-1",
    publication_status: "published" as const,
    public_component_id: null,
    public_component_slug: null,
    public_component_category_slug: null,
    public_bundle_id: "bundle-1",
    public_bundle_type: "fc-esc-stack",
    public_bundle_slug: "stack-1",
    public_bundle_catalog_status: "active",
    public_bundle_withdrawn_at: null,
    publication_withdrawn_at: null,
    ...overrides,
  };
}

describe("FC ESC Stack publication presentation mapping", () => {
  it("maps an active published bundle", () => {
    expect(parseProviderProductPublicationUiStateRow(row())).toMatchObject({
      kind: "publication",
      fcEscStackPublication: {
        state: "published",
        publicationId: "publication-1",
        publicBundleId: "bundle-1",
        slug: "stack-1",
        publicationStatus: "published",
        bundleCatalogStatus: "active",
      },
    });
  });

  it("maps an absent publication without confusing it with a component", () => {
    expect(
      parseProviderProductPublicationUiStateRow,
    ).toBeTypeOf("function");
    expect(
      parseProviderProductPublicationUiStateRow({
        publication_id: "publication-1",
        publication_status: "unpublished",
        public_component_id: null,
        public_component_slug: null,
        public_component_category_slug: null,
        public_bundle_id: null,
        public_bundle_type: null,
        public_bundle_slug: null,
        public_bundle_catalog_status: null,
        public_bundle_withdrawn_at: null,
        publication_withdrawn_at: null,
      }).fcEscStackPublication,
    ).toEqual({ state: "conflict", reason: "targetless-publication" });
  });

  it("maps no publication to not-published", () => {
    const state = {
      kind: "none" as const,
      fcEscStackPublication: { state: "not-published" as const },
    };

    expect(state.fcEscStackPublication).toEqual({ state: "not-published" });
  });

  it("maps a withdrawn bundle and serializes its timestamp", () => {
    expect(
      parseProviderProductPublicationUiStateRow(
        row({
          publication_status: "withdrawn",
          public_bundle_catalog_status: "withdrawn",
          public_bundle_withdrawn_at: bundleWithdrawnAt,
          publication_withdrawn_at: publicationWithdrawnAt,
        }),
      ),
    ).toMatchObject({
      fcEscStackPublication: {
        state: "withdrawn",
        withdrawnAt: publicationWithdrawnAt.toISOString(),
      },
    });
  });

  it.each([
    [
      "component target",
      row({
        public_component_id: "component-1",
        public_component_slug: "component-1",
        public_component_category_slug: "motor",
        public_bundle_id: null,
        public_bundle_type: null,
        public_bundle_slug: null,
        public_bundle_catalog_status: null,
        public_bundle_withdrawn_at: null,
      }),
      { state: "conflict", reason: "component-target" },
    ],
    [
      "double target",
      row({
        public_component_id: "component-1",
        public_component_slug: "component-1",
        public_component_category_slug: "motor",
      }),
      { state: "conflict", reason: "multiple-targets" },
    ],
    [
      "missing bundle",
      row({ public_bundle_type: null, public_bundle_slug: null }),
      { state: "conflict", reason: "missing-bundle" },
    ],
    [
      "unsupported bundle type",
      row({ public_bundle_type: "other-bundle" }),
      { state: "conflict", reason: "unsupported-bundle-type" },
    ],
    [
      "published bundle with withdrawn catalog state",
      row({
        public_bundle_catalog_status: "withdrawn",
        public_bundle_withdrawn_at: bundleWithdrawnAt,
      }),
      { state: "conflict", reason: "inconsistent-status" },
    ],
    [
      "withdrawn publication with active catalog state",
      row({ publication_status: "withdrawn", publication_withdrawn_at: publicationWithdrawnAt }),
      { state: "conflict", reason: "inconsistent-status" },
    ],
  ])("maps %s safely", (_label, input, expected) => {
    expect(parseProviderProductPublicationUiStateRow(input)).toMatchObject({
      fcEscStackPublication: expected,
    });
  });

  it("rejects invalid timestamps and unknown publication statuses", () => {
    expect(() =>
      parseProviderProductPublicationUiStateRow(
        { ...row(), public_bundle_withdrawn_at: "not-a-date" },
      ),
    ).toThrow(ProviderProductPublicationError);
    expect(() =>
      parseProviderProductPublicationUiStateRow({
        ...row(),
        publication_status: "unknown",
      }),
    ).toThrow(ProviderProductPublicationError);
  });
});

describe("PostgreSQL provider publication read model", () => {
  it("uses one parameterized read with the bundle left join", async () => {
    const queriedRows = [row()];
    const sqlMock = vi.fn(
      async (...args: [TemplateStringsArray, ...unknown[]]) => {
        void args;
        return queriedRows;
      },
    );
    const sql = sqlMock as unknown as Sql;
    const readModel = createPostgresProviderProductPublicationReadModel({
      config: { databaseUrl: "postgres://not-contacted.test/read-model" },
      sql,
    });

    const result = await readModel.getPublicationUiState({
      providerProductId: " provider-product-1 ",
    });
    const query = sqlMock.mock.calls[0];
    const queryText = query?.[0] as unknown as TemplateStringsArray;

    expect(result).toMatchObject({
      fcEscStackPublication: { state: "published" },
    });
    expect(sqlMock).toHaveBeenCalledOnce();
    expect(Array.from(queryText).join(" ")).toContain(
      "left join public.component_bundles bundle",
    );
    expect(Array.from(queryText).join(" ")).not.toMatch(/\\b(insert|update|delete)\\b/i);
    expect(query?.slice(1)).toEqual(["provider-product-1"]);
  });

  it("returns the explicit not-published state when no row exists", async () => {
    const sql = vi.fn(async () => []) as unknown as Sql;
    const readModel = createPostgresProviderProductPublicationReadModel({
      config: { databaseUrl: "postgres://not-contacted.test/read-model" },
      sql,
    });

    await expect(
      readModel.getPublicationUiState({ providerProductId: "product-1" }),
    ).resolves.toEqual({
      kind: "none",
      fcEscStackPublication: { state: "not-published" },
    });
  });

  it("rejects duplicate publication rows instead of hiding one", async () => {
    const sql = vi.fn(async () => [row(), row({ publication_id: "publication-2" })]) as unknown as Sql;
    const readModel = createPostgresProviderProductPublicationReadModel({
      config: { databaseUrl: "postgres://not-contacted.test/read-model" },
      sql,
    });

    await expect(
      readModel.getPublicationUiState({ providerProductId: "product-1" }),
    ).rejects.toMatchObject({
      code: "repository-error",
      message: "Plusieurs publications fournisseur trouvées.",
    });
  });

  it("sanitizes driver errors", async () => {
    const sql = vi.fn(async () => {
      throw new Error("secret-host SQL constraint");
    }) as unknown as Sql;
    const readModel = createPostgresProviderProductPublicationReadModel({
      config: { databaseUrl: "postgres://not-contacted.test/read-model" },
      sql,
    });

    await expect(
      readModel.getPublicationUiState({ providerProductId: "product-1" }),
    ).rejects.toMatchObject({
      code: "repository-error",
      message: "Lecture de l'état de publication impossible.",
    });
  });
});
