import type { ProductKind } from '@/types/gold'

// Thai gold weighs differently by kind:
//   bar      → 1 บาท = 15.244 g
//   ornament → 1 บาท = 15.16 g
export const BAHT_GRAM_BAR = 15.244
export const BAHT_GRAM_ORNAMENT = 15.16

export function gramsPerBaht(kind: ProductKind): number {
  return kind === 'ornament' ? BAHT_GRAM_ORNAMENT : BAHT_GRAM_BAR
}

export function pricePerGram(pricePerBaht: number, kind: ProductKind): number {
  return pricePerBaht > 0 ? pricePerBaht / gramsPerBaht(kind) : 0
}
