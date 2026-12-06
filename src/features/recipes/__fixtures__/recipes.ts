import type { Product } from '@/entities/product';
import type { Recipe } from '@/entities/recipe';
import { isoDateInDays } from '@/shared/lib';

export function product(
  id: string,
  name: string,
  days: number | null,
  extra: Partial<Product> = {},
): Product {
  return {
    id,
    name,
    category: 'dairy',
    barcode: null,
    expiresOn: days === null ? null : isoDateInDays(days),
    expiryKind: 'manual',
    quantity: 1,
    status: 'active',
    source: 'manual',
    zone: 'fridge',
    shelf: 'mid',
    isForeign: false,
    owner: null,
    addedAt: '2026-12-01T09:00:00Z',
    closedAt: null,
    fridgeId: null,
    addedBy: null,
    updatedAt: null,
    dirty: false,
    deleted: false,
    rev: 0,
    ...extra,
  };
}

export function recipe(id: string, over: Partial<Recipe> = {}): Recipe {
  return {
    id,
    title: `Страва ${id}`,
    usesProductIds: ['milk'],
    usesPantry: ['сіль'],
    missing: [],
    timeMinutes: 15,
    servings: 2,
    steps: ['Крок 1', 'Крок 2'],
    meal: 'breakfast',
    vegetarian: true,
    productNames: { milk: 'Молоко' },
    ...over,
  };
}
