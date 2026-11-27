import { maxCompareAt, maxPrice, minPrice, type Product } from './shopify';

export type Cell = string | number | boolean | null | undefined;

function cell(v: Cell): string {
  if (v == null) return '';
  let s = String(v);
  // Neutralise spreadsheet formulas coming from untrusted store data.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** RFC 4180 CSV. */
export const toCsv = (rows: Cell[][]): string => rows.map((r) => r.map(cell).join(',')).join('\r\n');

const money = (c: number) => (c ? (c / 100).toFixed(2) : '');

export function productRows(products: Product[], origin: string): Cell[][] {
  return [
    ['title', 'handle', 'vendor', 'product_type', 'price_min', 'price_max', 'compare_at_price', 'published_at', 'url'],
    ...products.map((p) => [
      p.title,
      p.handle,
      p.vendor,
      p.type,
      money(minPrice(p)),
      money(maxPrice(p)),
      money(maxCompareAt(p)),
      p.publishedAt,
      `${origin}/products/${p.handle}`,
    ]),
  ];
}

export function variantRows(products: Product[], origin: string): Cell[][] {
  return [
    ['product_title', 'handle', 'vendor', 'product_type', 'variant_title', 'sku', 'option1', 'option2', 'option3',
      'price', 'compare_at_price', 'available', 'image_url', 'published_at', 'url'],
    ...products.flatMap((p) =>
      p.variants.map((v) => [
        p.title, p.handle, p.vendor, p.type, v.title, v.sku, v.options[0], v.options[1], v.options[2],
        money(v.price), money(v.compareAt), v.available, p.image, p.publishedAt, `${origin}/products/${p.handle}`,
      ]),
    ),
  ];
}

/** Triggers a file download from an extension page. */
export function download(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([type.startsWith('text/csv') ? '﻿' + text : text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
