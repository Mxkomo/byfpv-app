import { describe, expect, it } from "vitest";
import { fetchAllRows, type FetchPageResult } from "./fetch-all-rows";

/** Simulates PostgREST: `.range(from, to)` over `total` rows, truncated to
 * `maxRows` per response like the server-side max_rows setting. */
function createServer(total: number, maxRows = 1000) {
  const rows = Array.from({ length: total }, (_, index) => ({ id: index }));
  const calls: [number, number][] = [];

  const fetchPage = async (
    from: number,
    to: number,
  ): Promise<FetchPageResult<{ id: number }>> => {
    calls.push([from, to]);
    const end = Math.min(to + 1, from + maxRows);
    return { data: rows.slice(from, end), error: null, count: total };
  };

  return { fetchPage, calls };
}

describe("fetchAllRows", () => {
  it("returns every row beyond the 1000-row cap", async () => {
    const server = createServer(2500);

    const result = await fetchAllRows(server.fetchPage);

    expect(result.data).toHaveLength(2500);
    expect(result.data?.at(-1)).toEqual({ id: 2499 });
    expect(server.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("does a single request when everything fits in one page", async () => {
    const server = createServer(120);

    const result = await fetchAllRows(server.fetchPage);

    expect(result.data).toHaveLength(120);
    expect(server.calls).toHaveLength(1);
  });

  it("stops exactly on a multiple of the page size without an extra request", async () => {
    const server = createServer(2000);

    const result = await fetchAllRows(server.fetchPage);

    expect(result.data).toHaveLength(2000);
    expect(server.calls).toHaveLength(2);
  });

  it("keeps going when the server's max_rows is smaller than the page size", async () => {
    const server = createServer(1200, 500);

    const result = await fetchAllRows(server.fetchPage);

    expect(result.data).toHaveLength(1200);
    expect(server.calls.map(([from]) => from)).toEqual([0, 500, 1000]);
  });

  it("returns an empty list for an empty table", async () => {
    const server = createServer(0);

    const result = await fetchAllRows(server.fetchPage);

    expect(result).toEqual({ data: [], error: null });
  });

  it("returns the error of a failing page instead of partial rows", async () => {
    const failure = new Error("boom");
    let call = 0;

    const result = await fetchAllRows(async (from, to) => {
      call += 1;
      if (call === 2) return { data: null, error: failure, count: null };
      return {
        data: Array.from({ length: to - from + 1 }, (_, index) => from + index),
        error: null,
        count: 3000,
      };
    });

    expect(result).toEqual({ data: null, error: failure });
  });

  it("gives up instead of looping forever on a server that never ends", async () => {
    const result = await fetchAllRows(async (from, to) => ({
      data: Array.from({ length: to - from + 1 }, (_, index) => from + index),
      error: null,
      count: null,
    }));

    expect(result.data).toBeNull();
    expect(result.error).toBeInstanceOf(Error);
  });
});
