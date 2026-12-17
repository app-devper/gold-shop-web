import { endOfDay, format, parseISO, startOfDay } from 'date-fns'

/** A day as `YYYY-MM-DD` by this device's clock (toISOString() is UTC: yesterday before 07:00 in Thailand). */
export function localDay(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd')
}

/** Reports count expenses by UTC day, so a day is sent as its UTC midnight. */
export function startOfDayUtc(day: string): string {
  return `${day}T00:00:00Z`
}

export function startOfLocalDay(day: string): string {
  return startOfDay(parseISO(day)).toISOString()
}

export function endOfLocalDay(day: string): string {
  return endOfDay(parseISO(day)).toISOString()
}
