import type { Product, ProductItem } from '@/types/gold'

/** The piece carrying exactly this barcode, or null: a near match must never be sold instead. */
export function findByBarcode(products: Product[], barcode: string): { product: Product; item: ProductItem } | null {
  const code = barcode.trim().toLowerCase()
  if (!code) return null
  for (const product of products) {
    const item = product.items?.find(i => i.barcode.toLowerCase() === code)
    if (item) return { product, item }
  }
  return null
}

/** Products whose name, SKU, design or a piece's barcode contains the text. */
export function searchStock(products: Product[], query: string): Product[] {
  const text = query.trim().toLowerCase()
  if (!text) return products
  return products.filter(p =>
    [p.name, p.sku, p.design, ...(p.items ?? []).map(i => i.barcode)].some(v => v?.toLowerCase().includes(text)))
}

/** The first product whose own name, SKU or design contains the text; part of a barcode does not count. */
export function findByName(products: Product[], query: string): Product | null {
  const text = query.trim().toLowerCase()
  if (!text) return null
  return products.find(p => [p.name, p.sku, p.design].some(v => v?.toLowerCase().includes(text))) ?? null
}

/** The same products, less the pieces already in the cart. */
export function withoutPieces(products: Product[], pieceIds: (string | undefined)[]): Product[] {
  const taken = new Set(pieceIds)
  return products.map(p => ({ ...p, items: (p.items ?? []).filter(i => !taken.has(i.id)) }))
}
