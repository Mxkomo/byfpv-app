import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { getCatalogStats, getRecentComponents } from "./get-recent-components";

function mockQuery(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    then: (resolve: (value: unknown) => void) => resolve(result),
  };

  return builder;
}

describe("getRecentComponents", () => {
  it("maps rows to catalog components with a resolved category label", async () => {
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn().mockReturnValue(
        mockQuery({
          data: [
            {
              id: "1",
              brand: "iFlight",
              model: "XING2",
              slug: "iflight-xing2",
              image_url: "https://example.test/xing2.jpg",
              price_cents: 1999,
              component_categories: { slug: "motor" },
            },
          ],
          error: null,
        }),
      ),
    } as never);

    const result = await getRecentComponents(6);

    expect(result).toEqual([
      {
        id: "1",
        brand: "iFlight",
        model: "XING2",
        slug: "iflight-xing2",
        imageUrl: "https://example.test/xing2.jpg",
        priceCents: 1999,
        categorySlug: "motor",
        categoryLabel: "Moteur",
      },
    ]);
  });

  it("skips rows with an unresolvable category", async () => {
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn().mockReturnValue(
        mockQuery({
          data: [
            {
              id: "1",
              brand: "Unknown",
              model: "Stack",
              slug: "unknown-stack",
              image_url: null,
              price_cents: null,
              component_categories: { slug: "fc-esc-stack" },
            },
          ],
          error: null,
        }),
      ),
    } as never);

    expect(await getRecentComponents(6)).toEqual([]);
  });

  it("returns an empty list on query error", async () => {
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn().mockReturnValue(
        mockQuery({ data: null, error: new Error("boom") }),
      ),
    } as never);

    expect(await getRecentComponents(6)).toEqual([]);
  });
});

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
