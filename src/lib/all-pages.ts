/** Every row of a paged list; one that moved to a later page while reading is kept once. */
export async function allPages<T extends { id: string }>(
  fetchPage: (limit: number, offset: number) => Promise<T[] | null>,
  pageSize: number,
): Promise<T[]> {
  const rows = new Map<string, T>()
  for (let offset = 0; ; offset += pageSize) {
    const page = await fetchPage(pageSize, offset) ?? []
    page.forEach(row => rows.set(row.id, row))
    if (page.length < pageSize) return [...rows.values()]
  }
}
