import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { getCatalogStats } from "./get-catalog-stats";

function mockQuery(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    range: vi.fn(() => builder),
    then: (resolve: (value: unknown) => void) =>
      resolve({
        ...result,
        count: Array.isArray(result.data) ? result.data.length : null,
      }),
  };

  return builder;
}

function mockFrom(
  resultsByTable: Record<string, { data: unknown; error: unknown }>,
) {
  return vi.fn((table: string) => mockQuery(resultsByTable[table]));
}

describe("getCatalogStats", () => {
  it("counts components and bundles together, and merges their distinct brands", async () => {
    vi.mocked(createClient).mockResolvedValue({
      from: mockFrom({
        components: {
          data: [{ brand: "iFlight" }, { brand: "iFlight" }, { brand: "TBS" }],
          error: null,
        },
        component_bundles: {
          data: [{ brand: "SoloGood" }, { brand: "iFlight" }],
          error: null,
        },
      }),
    } as never);

    expect(await getCatalogStats()).toEqual({
      componentCount: 5,
      brandCount: 3,
    });
  });

  it("returns zeros on components query error", async () => {
    vi.mocked(createClient).mockResolvedValue({
      from: mockFrom({
        components: { data: null, error: new Error("boom") },
        component_bundles: { data: [], error: null },
      }),
    } as never);

    expect(await getCatalogStats()).toEqual({ componentCount: 0, brandCount: 0 });
  });

  it("still counts components when the bundles query errors", async () => {
    vi.mocked(createClient).mockResolvedValue({
      from: mockFrom({
        components: {
          data: [{ brand: "iFlight" }],
          error: null,
        },
        component_bundles: { data: null, error: new Error("boom") },
      }),
    } as never);

    expect(await getCatalogStats()).toEqual({ componentCount: 1, brandCount: 1 });
  });
});
