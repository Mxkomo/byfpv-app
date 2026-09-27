/**
 * PostgREST caps every response at `max_rows` (1000 by default on Supabase,
 * local and cloud) and truncates the rest *without any error*. Any list read
 * that can grow past that cap must go through this helper instead of a plain
 * awaited query.
 *
 * `fetchPage(from, to)` must build a fresh query each call with:
 * - `.select(columns, { count: "exact" })`, so the helper knows the real
 *   total even if the server's max_rows is smaller than the page size asked
 *   for (it then advances by the number of rows actually received);
 * - a total, deterministic order ending on a unique column (e.g.
 *   `.order("model").order("id")`), otherwise rows can shift between pages;
 * - `.range(from, to)`.
 */
export const POSTGREST_PAGE_SIZE = 1000;

// Hard stop against a server that keeps answering with rows forever (a
// changing count or a broken range): 200 pages × 1000 rows is far beyond any
// table this helper reads.
const MAX_PAGES = 200;

export type FetchPageResult<Row> = {
  data: Row[] | null;
  error: unknown;
  count: number | null;
};

export type FetchAllRowsResult<Row> =
  | { data: Row[]; error: null }
  | { data: null; error: unknown };

export async function fetchAllRows<Row>(
  fetchPage: (from: number, to: number) => PromiseLike<FetchPageResult<Row>>,
  pageSize: number = POSTGREST_PAGE_SIZE,
): Promise<FetchAllRowsResult<Row>> {
  const rows: Row[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = rows.length;
    const { data, error, count } = await fetchPage(from, from + pageSize - 1);

    if (error) return { data: null, error };

    const pageRows = data ?? [];
    rows.push(...pageRows);

    if (pageRows.length === 0) return { data: rows, error: null };
    if (count !== null && rows.length >= count) return { data: rows, error: null };
    // Without a count we cannot tell a short last page from a server-side
    // max_rows cap smaller than pageSize; callers always ask for a count, so
    // this branch only guards against a missing one.
    if (count === null && pageRows.length < pageSize) {
      return { data: rows, error: null };
    }
  }

  return {
    data: null,
    error: new Error(
      `fetchAllRows: plus de ${MAX_PAGES} pages, lecture interrompue.`,
    ),
  };
}
