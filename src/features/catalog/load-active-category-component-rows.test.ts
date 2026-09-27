import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";

function mockCatalog(total: number) {
  const rows = Array.from({ length: total }, (_, index) => ({ id: `c-${index}` }));
  const orderCalls: string[] = [];
  const rangeCalls: [number, number][] = [];

  const categoryQuery = {
    select: () => categoryQuery,
    eq: () => categoryQuery,
    maybeSingle: () => Promise.resolve({ data: { id: "category-id" }, error: null }),
  };
  const componentsQuery = () => {
    const node = {
      select: () => node,
      eq: () => node,
      order: (column: string) => {
        orderCalls.push(column);
        return node;
      },
      range: (from: number, to: number) => {
        rangeCalls.push([from, to]);
        return {
          overrideTypes: () =>
            Promise.resolve({
              data: rows.slice(from, to + 1),
              error: null,
              count: rows.length,
            }),
        };
      },
    };
    return node;
  };

  vi.mocked(createClient).mockResolvedValue({
    from: (table: string) =>
      table === "component_categories" ? categoryQuery : componentsQuery(),
  } as never);

  return { orderCalls, rangeCalls };
}

const errors = {
  categoryNotFound: () => new Error("not found"),
  supabase: (action: string) => new Error(action),
};

describe("loadActiveCategoryComponentRows", () => {
  it("returns a whole category past PostgREST's 1000-row cap", async () => {
    const { rangeCalls } = mockCatalog(1500);

    const rows = await loadActiveCategoryComponentRows("motor", errors);

    expect(rows).toHaveLength(1500);
    expect(rangeCalls).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it("orders by model then id so pages never overlap or skip rows", async () => {
    const { orderCalls } = mockCatalog(10);

    await loadActiveCategoryComponentRows("motor", errors);

    expect(orderCalls).toEqual(["model", "id"]);
  });
});
