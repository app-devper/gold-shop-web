import { describe, expect, it } from 'vitest'
import { gramsPerBaht, pricePerGram } from './gold-weight'

describe('grams per baht', () => {
  it('differs for bars and ornaments', () => {
    expect(gramsPerBaht('bar')).toBe(15.244)
    expect(gramsPerBaht('ornament')).toBe(15.16)
  })
  it('prices a gram by the kind of gold', () => {
    expect(pricePerGram(30320, 'ornament')).toBe(2000)
    expect(pricePerGram(30488, 'bar')).toBe(2000)
    expect(pricePerGram(0, 'bar')).toBe(0)
  })
})
