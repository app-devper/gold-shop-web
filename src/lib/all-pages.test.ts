import { describe, expect, it } from 'vitest'
import { allPages } from './all-pages'

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }))
const pager = (all: { id: string }[], calls: number[]) => async (limit: number, offset: number) => {
  calls.push(offset)
  return all.slice(offset, offset + limit)
}

describe('allPages', () => {
  it('reads until a short page', async () => {
    const calls: number[] = []
    expect(await allPages(pager(rows(450), calls), 200)).toHaveLength(450)
    expect(calls).toEqual([0, 200, 400])
  })
  it('keeps one of a row that moved between pages', async () => {
    const pages = [[{ id: 'a' }, { id: 'b' }], [{ id: 'b' }]]
    expect(await allPages(async () => pages.shift() ?? [], 2)).toEqual([{ id: 'a' }, { id: 'b' }])
  })
  it('reads an empty answer, which the API sends as null', async () => {
    expect(await allPages(async () => null, 200)).toEqual([])
  })
})
