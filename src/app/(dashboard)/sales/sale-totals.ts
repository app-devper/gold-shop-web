import type { DiscountType, OldGoldItem, OldItemDestination, Payment, PaymentMethod, Sale, SaleType } from '@/types/gold'
import { roundSatang, type CartItem } from './pos-types'

/** The sale being rung up, as the cashier entered it. */
export interface SaleDraft {
  saleType: SaleType
  cart: CartItem[]
  oldGoldItems: OldGoldItem[]
  discount: number
  discountType: DiscountType
  pointsUsed: number
}

export interface SaleTotals {
  subtotal: number
  discountAmount: number   // baht
  oldGoldValue: number
  pointsUsed: number       // capped at what the bill needs
  net: number              // what the customer pays
  payout: number           // what the shop pays when the old gold is worth more
}

/** Old gold belongs to an exchange or a purchase; lines left from before a switch to a plain sale do not count. */
function countedOldGold({ saleType, oldGoldItems }: SaleDraft): OldGoldItem[] {
  return saleType === 'sell' ? [] : oldGoldItems
}

/**
 * The same sums as the API's Sale.CalculateTotals, rounded where it rounds: a
 * payment short by one satang leaves the sale unpaid. Points are the exception:
 * the API takes them from the customer but not off its net total.
 */
export function saleTotals(draft: SaleDraft): SaleTotals {
  const subtotal = roundSatang(draft.cart.reduce((sum, i) => sum + i.total, 0))
  const asked = draft.discountType === 'percent' ? subtotal * (draft.discount / 100) : draft.discount
  const discount = Math.min(subtotal, Math.max(0, asked))
  const oldGoldValue = roundSatang(countedOldGold(draft).reduce((sum, i) => sum + i.total, 0))
  const due = roundSatang(subtotal - discount - oldGoldValue)
  const pointsUsed = Math.min(Math.max(0, Math.floor(draft.pointsUsed)), Math.max(0, Math.floor(due)))
  return {
    subtotal, discountAmount: roundSatang(discount), oldGoldValue, pointsUsed,
    net: roundSatang(Math.max(0, due - pointsUsed)),
    payout: Math.max(0, -due),
  }
}

/** Why this sale cannot be paid yet, or null when it can. */
export function saleProblem(draft: SaleDraft): string | null {
  const { saleType, cart, oldGoldItems } = draft
  if (saleType !== 'buy_old') {
    if (cart.length === 0) return 'ยังไม่มีสินค้าในตะกร้า'
    const { net, pointsUsed } = saleTotals(draft)
    // With nothing left to pay the API would record the whole bill as unpaid.
    return net === 0 && pointsUsed > 0 ? 'ยังใช้คะแนนจ่ายเต็มทั้งบิลไม่ได้ กรุณาลดจำนวนคะแนน' : null
  }
  if (cart.length > 0) return 'มีสินค้าในตะกร้า กรุณาเลือก "เปลี่ยน" หรือนำสินค้าออกก่อนรับซื้อ'
  return oldGoldItems.length === 0 ? 'ยังไม่มีรายการทองเก่าที่รับซื้อ' : null
}

interface PaymentEntry {
  customerId?: string
  destination: OldItemDestination
  method: PaymentMethod
  received: number   // cash handed over; other methods pay the exact amount
}

export function buildSalePayload(draft: SaleDraft, entry: PaymentEntry) {
  const totals = saleTotals(draft)
  const amount = entry.method === 'cash' ? entry.received : totals.net
  const payments: Payment[] = totals.net > 0 ? [{ method: entry.method, amount }] : []
  return {
    customer_id: entry.customerId,
    sale_type: draft.saleType,
    items: draft.cart.map(i => ({
      product_id: i.product.id,
      product_item_id: i.productItem?.id,
      price: i.goldValue,
      product_name: i.product.name, gold_type: i.product.gold_type,
      weight: i.weight, price_level: 'custom', price_per_gram: i.pricePerGram, unit_price: i.unitPrice,
      labor_cost: i.laborCost, discount: i.discount, discount_type: i.discountType,
      cost: i.productItem?.cost ?? 0, total: i.total,
    })),
    old_gold_items: countedOldGold(draft),
    old_item_destination: draft.saleType === 'sell' ? undefined : entry.destination,
    subtotal: totals.subtotal,
    // The API applies a percent itself, so it gets the percent and not the baht.
    discount: draft.discountType === 'percent' ? draft.discount : totals.discountAmount,
    discount_type: draft.discountType,
    old_gold_value: totals.oldGoldValue,
    net_total: totals.net,
    payments,
    points_used: totals.pointsUsed,
  }
}

/**
 * A saved sale's discount in baht. A percent discount is stored as the percent,
 * but this till once stored the baht there, so a "percent" over 100 is baht.
 */
export function saleDiscountAmount(sale: Pick<Sale, 'subtotal' | 'discount' | 'discount_type'>): number {
  return sale.discount_type === 'percent' && sale.discount <= 100 ? roundSatang(sale.subtotal * (sale.discount / 100)) : sale.discount
}
