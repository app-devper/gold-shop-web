import { describe, expect, it } from 'vitest'
import type { Product, ProductItem } from '@/types/gold'
import { calcBuybackPrice, makeCartItem, updateCartItem } from './pos-types'
import { buildSalePayload, saleDiscountAmount, saleProblem, saleTotals, type SaleDraft } from './sale-totals'

const piece = (id: string, weight = 15.16, labor = 500): ProductItem =>
  ({ id, barcode: `BC-${id}`, weight_grams: weight, labor_cost: labor, cost: 1 }) as ProductItem
const ring = { id: 'p1', name: 'แหวน', kind: 'ornament', gold_type: '96.5%' } as Product
const line = (id = 'i1', pricePerBaht = 29500) => makeCartItem(ring, pricePerBaht, piece(id)) // 29,500 + 500
const oldGold = (total: number) => ({
  description: 'เก่า', gold_type: '96.5%', kind: 'ornament' as const, weight: 1, ...calcBuybackPrice(1, total, 0),
})

const draft = (patch: Partial<SaleDraft> = {}): SaleDraft => ({
  saleType: 'sell', cart: [line()], oldGoldItems: [], discount: 0, discountType: 'amount', pointsUsed: 0, ...patch,
})

describe('saleTotals', () => {
  it('takes a percent off the bill', () => {
    expect(saleTotals(draft({ discount: 10, discountType: 'percent' }))).toMatchObject({ subtotal: 30000, discountAmount: 3000, net: 27000 })
  })
  it('never discounts more than the goods', () => {
    expect(saleTotals(draft({ discount: 99999 }))).toMatchObject({ discountAmount: 30000, net: 0, payout: 0 })
    expect(saleTotals(draft({ discount: 150, discountType: 'percent' }))).toMatchObject({ discountAmount: 30000, net: 0 })
  })
  it('takes old gold off an exchange', () => {
    expect(saleTotals(draft({ saleType: 'exchange', oldGoldItems: [oldGold(12000)] }))).toMatchObject({ net: 18000, payout: 0 })
  })
  it('says what the shop pays when the old gold is worth more', () => {
    expect(saleTotals(draft({ saleType: 'exchange', oldGoldItems: [oldGold(35000)] }))).toMatchObject({ net: 0, payout: 5000 })
    expect(saleTotals(draft({ saleType: 'buy_old', cart: [], oldGoldItems: [oldGold(8000)] }))).toMatchObject({ net: 0, payout: 8000 })
  })
  it('ignores old gold left over after switching back to a plain sale', () => {
    expect(saleTotals(draft({ oldGoldItems: [oldGold(12000)] }))).toMatchObject({ oldGoldValue: 0, net: 30000 })
  })
  it('uses no more points than the bill needs', () => {
    expect(saleTotals(draft({ pointsUsed: 200 }))).toMatchObject({ pointsUsed: 200, net: 29800 })
    expect(saleTotals(draft({ pointsUsed: 99999 }))).toMatchObject({ pointsUsed: 30000, net: 0, payout: 0 })
  })
  it('keeps satang, as the API does', () => {
    const cart = [updateCartItem(line(), { discount: 3.33, discountType: 'percent' })]
    expect(saleTotals(draft({ cart })).net).toBe(29001)
    expect(saleTotals(draft({ cart: [updateCartItem(line(), { unitPrice: 30001, discount: 3.33, discountType: 'percent' })] })).net).toBe(29001.97)
  })
})

describe('a percent that lands on half a satang', () => {
  it('rounds once, as the API does, so the payment is not 0.01 short', () => {
    const cart = [updateCartItem(line(), { unitPrice: 20003 })]
    expect(saleTotals(draft({ cart, discount: 2.5, discountType: 'percent' })).net).toBe(19502.93)
  })
})

describe('old gold price', () => {
  it('matches the total the API works out from weight and price', () => {
    const price = 29000 / 15.16
    expect(calcBuybackPrice(7.6, price, 3)).toMatchObject({ price_per_unit: price, gross_total: 14538.26, total: 14102.11 })
  })
})

describe('updateCartItem', () => {
  it('keeps the labour cost when the price is set below it, as the API does', () => {
    expect(updateCartItem(line(), { unitPrice: 100 })).toMatchObject({ goldValue: 0, unitPrice: 500, total: 500 })
  })
})

describe('saleProblem', () => {
  it('lets a complete sale through', () => {
    expect(saleProblem(draft())).toBeNull()
    expect(saleProblem(draft({ saleType: 'buy_old', cart: [], oldGoldItems: [oldGold(8000)] }))).toBeNull()
  })
  it('stops an empty sale, a purchase without old gold, and a purchase with goods in the cart', () => {
    expect(saleProblem(draft({ cart: [] }))).toBeTruthy()
    expect(saleProblem(draft({ saleType: 'buy_old', cart: [] }))).toBeTruthy()
    expect(saleProblem(draft({ saleType: 'buy_old', oldGoldItems: [oldGold(1)] }))).toBeTruthy()
  })
})

describe('points', () => {
  it('cannot pay the whole bill, which the API would keep as unpaid', () => {
    expect(saleProblem(draft({ pointsUsed: 30000 }))).toBeTruthy()
    expect(saleProblem(draft({ pointsUsed: 200 }))).toBeNull()
    expect(saleProblem(draft({ discount: 100, discountType: 'percent' }))).toBeNull()
  })
})

describe('buildSalePayload', () => {
  const send = (patch: Partial<SaleDraft>, paid = 0) =>
    buildSalePayload(draft(patch), { customerId: undefined, destination: 'melt', method: 'cash', received: paid })

  it('sends a percent as the percent, which the API applies itself', () => {
    expect(send({ discount: 10, discountType: 'percent' }, 27000)).toMatchObject({ discount: 10, discount_type: 'percent', net_total: 27000 })
  })
  it('sends no payment when nothing is due, since the API refuses a payment of 0', () => {
    expect(send({ saleType: 'buy_old', cart: [], oldGoldItems: [oldGold(8000)] }).payments).toEqual([])
  })
  it('sends the cash received', () => {
    expect(send({}, 31000).payments).toEqual([{ method: 'cash', amount: 31000 }])
  })
  it('sends the amount due for a transfer, whatever cash was typed earlier', () => {
    const payload = buildSalePayload(draft(), { destination: 'melt', method: 'transfer', received: 31000 })
    expect(payload.payments).toEqual([{ method: 'transfer', amount: 30000 }])
  })
  it('leaves old gold out of a plain sale', () => {
    const payload = send({ oldGoldItems: [oldGold(12000)] }, 30000)
    expect(payload.old_gold_items).toEqual([])
    expect(payload.old_item_destination).toBeUndefined()
  })
  it('names the piece and its gold value', () => {
    expect(send({}, 30000).items[0]).toMatchObject({ product_item_id: 'i1', price: 29500 })
  })
})

describe('saleDiscountAmount', () => {
  it('turns a stored percent into baht for the receipt', () => {
    expect(saleDiscountAmount({ subtotal: 30000, discount: 10, discount_type: 'percent' })).toBe(3000)
    expect(saleDiscountAmount({ subtotal: 30000, discount: 10, discount_type: 'amount' })).toBe(10)
  })
  it('reads a "percent" over 100 as baht, which the till used to store', () => {
    expect(saleDiscountAmount({ subtotal: 30000, discount: 3000, discount_type: 'percent' })).toBe(3000)
  })
})
