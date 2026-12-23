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
};

/** Поля, які можна змінити на екрані продукту / «Розпізнано». */
export type ProductPatch = Partial<
  Pick<Product, 'name' | 'category' | 'barcode' | 'expiresOn' | 'expiryKind' | 'quantity' | 'zone' | 'shelf'>
>;

/**
 * Усі можливі полиці кожної зони згори донизу. Які з них є в конкретному холодильнику,
 * вирішує його розкладка (entities/fridge: shelvesForLayout).
 */
export const SHELVES_BY_ZONE: Record<Zone, readonly Shelf[]> = {
  fridge: ['top', 'mid', 'mid2', 'mid3', 'low', 'door'],
  freezer: ['ftop', 'fmid', 'flow'],
};

export function zoneOfShelf(shelf: Shelf): Zone {
  return SHELVES_BY_ZONE.freezer.includes(shelf) ? 'freezer' : 'fridge';
}

/** Довжина назви (CHECK на сервері): довша назва зупинила б синхронізацію. */
export const NAME_MAX = 80;

export const QUANTITY_MIN = 1;
export const QUANTITY_MAX = 9;
