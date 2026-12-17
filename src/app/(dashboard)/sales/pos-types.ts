import { gramsPerBaht } from '@/lib/gold-weight'
import type { Product, ProductItem, ProductKind, OldGoldItem } from '@/types/gold'

/** Rounds to 2 decimals, as the API rounds money. */
export const roundSatang = (n: number) => Math.round(n * 100) / 100

export interface CartItem {
  product: Product
  productItem?: ProductItem    // required when product.kind === 'piece'
  weight: number               // grams (from item)
  laborCost: number            // baht (from item)
  pricePerGram: number
  goldValue: number
  unitPrice: number            // goldValue + laborCost before discount
  discount: number
  discountType: 'amount' | 'percent'
  discountAmount: number
  total: number
}

/**
 * Compute the per-line gold price.
 *   weightInBaht = weight (g) / gramsPerBaht(kind)
 *   total        = weightInBaht × sellPricePerBaht + laborCost
 */
export function calcGoldPrice(
  weight: number,
  laborCost: number,
  goldSellPricePerBaht: number,
  kind: ProductKind,
): number {
  if (!goldSellPricePerBaht || !weight) return 0
  const weightInBaht = weight / gramsPerBaht(kind)
  return Math.round(weightInBaht * goldSellPricePerBaht + (laborCost ?? 0))
}

export function calcGoldValue(
  weight: number,
  goldSellPricePerBaht: number,
  kind: ProductKind,
): number {
  if (!goldSellPricePerBaht || !weight) return 0
  return Math.round((weight / gramsPerBaht(kind)) * goldSellPricePerBaht)
}

export function calcBuybackPrice(
  weight: number,
  buyPricePerGram: number,
  deductionPercent: number,
): Pick<OldGoldItem, 'price_per_unit' | 'gross_total' | 'deduction_percent' | 'deduction_amount' | 'total'> {
  const grossTotal = Math.max(0, weight * buyPricePerGram)
  const safeDeductionPercent = Math.min(100, Math.max(0, deductionPercent || 0))
  const deductionAmount = grossTotal * (safeDeductionPercent / 100)
  return {
    // Unrounded: the API multiplies it by the weight again to get the total.
    price_per_unit: buyPricePerGram,
    gross_total: roundSatang(grossTotal),
    deduction_percent: safeDeductionPercent,
    deduction_amount: roundSatang(deductionAmount),
    total: roundSatang(grossTotal - deductionAmount),
  }
}

/** Fills in the discount in baht and the line total. */
function withTotal(line: Omit<CartItem, 'discountAmount' | 'total'>): CartItem {
  const asked = line.discountType === 'percent' ? line.unitPrice * (line.discount / 100) : line.discount
  const discountAmount = Math.min(line.unitPrice, Math.max(0, asked))
  return { ...line, discountAmount: roundSatang(discountAmount), total: roundSatang(line.unitPrice - discountAmount) }
}

/**
 * Build a cart line. Every product is piece-based in v2 — `item` is required
 * and supplies the weight/labor for the line.
 */
export function makeCartItem(
  product: Product,
  goldSellPricePerBaht: number,
  item?: ProductItem,
): CartItem {
  const weight = item?.weight_grams ?? 0
  const laborCost = item?.labor_cost ?? 0
  const goldValue = calcGoldValue(weight, goldSellPricePerBaht, product.kind)
  const pricePerGram = weight > 0 ? Math.round(goldValue / weight) : 0
  const unitPrice = goldValue + laborCost
  return withTotal({
    product,
    productItem: item,
    weight,
    laborCost,
    pricePerGram,
    goldValue,
    unitPrice,
    discount: 0,
    discountType: 'amount',
  })
}

export function updateCartItem(item: CartItem, patch: Partial<Pick<CartItem, 'unitPrice' | 'discount' | 'discountType'>>): CartItem {
  const goldValue = Math.max(0, (patch.unitPrice ?? item.unitPrice) - item.laborCost)
  return withTotal({
    ...item,
    unitPrice: goldValue + item.laborCost,
    goldValue,
    pricePerGram: item.weight > 0 ? Math.round(goldValue / item.weight) : 0,
    discount: patch.discount ?? item.discount,
    discountType: patch.discountType ?? item.discountType,
  })
}

export const saleTypeLabels: Record<string, string> = { sell: 'ขาย', exchange: 'เปลี่ยน', buy_old: 'รับซื้อ' }
export const statusColor: Record<string, string> = {
  completed: 'bg-green-100 text-green-700',
  pending: 'bg-gold-100 text-gold-700',
  cancelled: 'bg-red-100 text-red-700',
}
export const statusLabel: Record<string, string> = { completed: 'สำเร็จ', pending: 'รอดำเนินการ', cancelled: 'ยกเลิก' }
export const typeLabel: Record<string, string> = { sell: 'ขายทอง', buy_old: 'รับซื้อทอง', exchange: 'เปลี่ยนทอง' }

export const fmt = (n: number) => new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 }).format(n)
export const fmtDec = (n: number) => new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 }).format(n)
/** Money a customer or the shop must actually hand over: satang are shown when there are any. */
export const fmtMoney = (n: number) =>
  new Intl.NumberFormat('th-TH', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n)
