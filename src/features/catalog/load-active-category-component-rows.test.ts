import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";

const categories = [
  { id: "motor-id", slug: "motor" },
  { id: "frame-id", slug: "frame" },
];

/** `total` active components alternating between motors and frames, in the
 * model order PostgREST would return them. */
function mockCatalog(
  total: number,
  { componentsError = null as unknown, categoriesError = null as unknown } = {},
) {
  const rows = Array.from({ length: total }, (_, index) => ({
    id: `c-${String(index).padStart(5, "0")}`,
    category_id: index % 2 === 0 ? "motor-id" : "frame-id",
    model: `Model ${String(index).padStart(5, "0")}`,
  }));
  const eqCalls: [string, unknown][] = [];
  const orderCalls: string[] = [];
  const rangeCalls: [number, number][] = [];

  const componentsQuery = () => {
    const node = {
      select: () => node,
      eq: (column: string, value: unknown) => {
        eqCalls.push([column, value]);
        return node;
      },
      order: (column: string) => {
        orderCalls.push(column);
        return node;
      },
      range: (from: number, to: number) => {
        rangeCalls.push([from, to]);
        return {
          overrideTypes: () =>
            Promise.resolve(
              componentsError
                ? { data: null, error: componentsError, count: null }
                : { data: rows.slice(from, to + 1), error: null, count: rows.length },
            ),
        };
      },
    };
    return node;
  };

  const from = vi.fn((table: string) =>
    table === "component_categories"
      ? {
          select: () =>
            Promise.resolve(
              categoriesError
                ? { data: null, error: categoriesError }
                : { data: categories, error: null },
            ),
        }
      : componentsQuery(),
  );
  vi.mocked(createClient).mockResolvedValue({ from } as never);

  return { eqCalls, orderCalls, rangeCalls, from };
}

const errors = {
  categoryNotFound: () => new Error("not found"),
  supabase: (action: string) => new Error(action),
};

beforeEach(() => {
  vi.mocked(createClient).mockReset();
});

describe("loadActiveCategoryComponentRows", () => {
  it("returns one category's rows from a catalog past PostgREST's 1000-row cap", async () => {
    const { rangeCalls } = mockCatalog(2500);

    const motors = await loadActiveCategoryComponentRows<{ id: string }>(
      "motor",
      errors,
    );

    expect(motors).toHaveLength(1250);
    expect(rangeCalls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("keeps the model order and drops the internal category_id", async () => {
    mockCatalog(6);

    const frames = await loadActiveCategoryComponentRows<Record<string, unknown>>(
      "frame",
      errors,
    );

    expect(frames).toEqual([
      { id: "c-00001", model: "Model 00001" },
      { id: "c-00003", model: "Model 00003" },
      { id: "c-00005", model: "Model 00005" },
    ]);
  });

  it("reads only active, non-fixture components, ordered by model then id", async () => {
    const { eqCalls, orderCalls } = mockCatalog(4);

    await loadActiveCategoryComponentRows("motor", errors);

    expect(eqCalls).toContainEqual(["catalog_status", "active"]);
    expect(eqCalls).toContainEqual(["is_fixture", false]);
    expect(orderCalls).toEqual(["model", "id"]);
  });

  it("returns an empty list for a known category without components", async () => {
    mockCatalog(0);

    expect(await loadActiveCategoryComponentRows("frame", errors)).toEqual([]);
  });

  it("throws the getter's not-found error for an unknown category", async () => {
    mockCatalog(4);

    await expect(
      loadActiveCategoryComponentRows("battery", errors),
    ).rejects.toThrow("not found");
  });

  it("throws the getter's Supabase error with the failing step", async () => {
    mockCatalog(4, { componentsError: new Error("boom") });

    await expect(
      loadActiveCategoryComponentRows("motor", errors),
    ).rejects.toThrow("lecture des composants");

    mockCatalog(4, { categoriesError: new Error("boom") });

    await expect(
      loadActiveCategoryComponentRows("motor", errors),
    ).rejects.toThrow("lecture de la categorie");
  });
});
