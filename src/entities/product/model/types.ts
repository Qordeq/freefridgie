import type {
  CATEGORIES,
  EXPIRY_KINDS,
  PRODUCT_SOURCES,
  PRODUCT_STATUSES,
  SHELVES,
  ZONES,
  products,
} from '@/services/db/schema';

export { CATEGORIES, SHELVES, ZONES } from '@/services/db/schema';

export type Category = (typeof CATEGORIES)[number];
export type Zone = (typeof ZONES)[number];
export type Shelf = (typeof SHELVES)[number];
export type ExpiryKind = (typeof EXPIRY_KINDS)[number];
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];
export type ProductSource = (typeof PRODUCT_SOURCES)[number];

/** Рядок таблиці products. */
export type Product = typeof products.$inferSelect;

/** Індекс власника чужого продукту: Сусід, Сусідка, Колега, Гість. */
export type Owner = 0 | 1 | 2 | 3;

/** Дані для створення продукту (id, статус і час додавання проставляє репозиторій). */
export type NewProduct = {
  name: string;
  category?: Category;
  barcode?: string | null;
  expiresOn: string | null;
  expiryKind?: ExpiryKind | null;
  quantity?: number;
  source?: ProductSource | null;
  zone?: Zone;
  shelf?: Shelf;
  isForeign?: boolean;
  owner?: Owner | null;
};

/** Поля, які можна змінити на екрані продукту / «Розпізнано». */
export type ProductPatch = Partial<
  Pick<
    Product,
    'name' | 'category' | 'barcode' | 'expiresOn' | 'expiryKind' | 'quantity' | 'zone' | 'shelf' | 'owner'
  >
>;

/** Полиці кожної зони в порядку дизайну (ZONES у прототипі). */
export const SHELVES_BY_ZONE: Record<Zone, readonly Shelf[]> = {
  fridge: ['top', 'mid', 'low', 'door'],
  freezer: ['ftop', 'flow'],
};

export function zoneOfShelf(shelf: Shelf): Zone {
  return SHELVES_BY_ZONE.freezer.includes(shelf) ? 'freezer' : 'fridge';
}

export const QUANTITY_MIN = 1;
export const QUANTITY_MAX = 9;
