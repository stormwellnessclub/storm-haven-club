const PAGE = 1000;

/**
 * Read every row of a query. The API returns at most 1,000 rows per request and
 * says nothing about the rest, so totals built from one request come up short.
 * The query must have a stable order (end it with `.order("id")`).
 */
export async function fetchAllRows<T = any>(
  build: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

/** Same, for `.in(column, ids)` lists that would be too long for one request. */
export async function fetchAllByIds<T = any>(
  ids: Array<string | null | undefined>,
  build: (chunk: string[], from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T[]> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  const all: T[] = [];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    all.push(...(await fetchAllRows<T>((from, to) => build(chunk, from, to))));
  }
  return all;
}
