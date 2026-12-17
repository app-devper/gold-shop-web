import { describe, expect, it } from 'vitest'
import { localDay, startOfDayUtc, startOfLocalDay, endOfLocalDay } from './dates'

describe('dates', () => {
  it("names today by the shop's clock, not UTC", () => {
    expect(localDay(new Date('2026-12-16T23:30:00Z'))).toBe('2026-12-17')
  })
  it('sends an expense date as the UTC day the reports read', () => {
    expect(startOfDayUtc('2026-12-17')).toBe('2026-12-17T00:00:00Z')
  })
  it('makes a reward valid for whole local days', () => {
    expect(startOfLocalDay('2026-12-17')).toBe('2026-12-16T17:00:00.000Z')
    expect(endOfLocalDay('2026-12-17')).toBe('2026-12-17T16:59:59.999Z')
  })
})
