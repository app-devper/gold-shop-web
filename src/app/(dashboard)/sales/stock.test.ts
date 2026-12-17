import { describe, expect, it } from 'vitest'
import type { Product, ProductItem } from '@/types/gold'
import { findByBarcode, findByName, searchStock, withoutPieces } from './stock'

const product = (id: string, name: string, barcodes: string[]) =>
  ({ id, name, sku: `SKU-${id}`, design: 'ลายโซ่', items: barcodes.map(b => ({ id: b, barcode: b }) as ProductItem) }) as Product
const stock = [product('1', 'สร้อยคอ', ['885001', '885002']), product('2', 'แหวน', ['RING-261217-001'])]

describe('findByBarcode', () => {
  it('finds the exact piece', () => {
    expect(findByBarcode(stock, '885002')).toMatchObject({ product: { id: '1' }, item: { id: '885002' } })
    expect(findByBarcode(stock, ' ring-261217-001 ')?.product.id).toBe('2')
  })
  it('finds nothing for an unknown or partial code, rather than the first product', () => {
    expect(findByBarcode(stock, '885')).toBeNull()
    expect(findByBarcode(stock, '999999')).toBeNull()
    expect(findByBarcode(stock, '')).toBeNull()
  })
})

describe('searchStock', () => {
  it('matches name, SKU, design and barcode, taking special characters as typed', () => {
    expect(searchStock(stock, 'แหวน').map(p => p.id)).toEqual(['2'])
    expect(searchStock(stock, 'sku-1').map(p => p.id)).toEqual(['1'])
    expect(searchStock(stock, '88500').map(p => p.id)).toEqual(['1'])
    expect(searchStock(stock, '(').map(p => p.id)).toEqual([])
    expect(searchStock(stock, ' ')).toHaveLength(2)
  })
})

describe('findByName', () => {
  it('finds the first product by its own words, never by part of a barcode', () => {
    expect(findByName(stock, 'สร้อย')?.id).toBe('1')
    expect(findByName(stock, 'ring-261217')).toBeNull()
    expect(findByName(stock, '88500')).toBeNull()
  })
})

describe('withoutPieces', () => {
  it('hides the pieces already in the cart and leaves the stock as it was', () => {
    expect(withoutPieces(stock, ['885001'])[0].items?.map(i => i.id)).toEqual(['885002'])
    expect(stock[0].items).toHaveLength(2)
  })
})
