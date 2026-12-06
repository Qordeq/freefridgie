import { categoryFromOffTags } from './categories.ts';
import type { NameHit } from './scan.ts';

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Назва з Open Food Facts (SPEC §8.4). Таймаут 3 с; будь-яка помилка = «не знайдено». */
export async function openFoodFacts(barcode: string): Promise<NameHit | null> {
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=product_name,product_name_uk,brands,categories_tags`,
      {
        headers: { 'User-Agent': 'FreeFridgie/1.0 (student project)' },
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: number;
      product?: {
        product_name?: unknown;
        product_name_uk?: unknown;
        brands?: unknown;
        categories_tags?: unknown;
      };
    };
    if (data.status !== 1 || !data.product) return null;
    const p = data.product;
    const base = str(p.product_name_uk) ?? str(p.product_name);
    if (!base) return null;
    const brand = str(p.brands)?.split(',')[0]?.trim() ?? null;
    const name = brand && !base.toLowerCase().includes(brand.toLowerCase()) ? `${base} ${brand}` : base;
    const tags = Array.isArray(p.categories_tags)
      ? p.categories_tags.filter((t) => typeof t === 'string')
      : [];
    return { name, category: categoryFromOffTags(tags) };
  } catch {
    return null;
  }
}
