import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Фіксований список категорій (SPEC §4). Підписи — через i18n. */
export const CATEGORIES = [
  'dairy',
  'meat',
  'vegetables',
  'fruits',
  'bakery',
  'drinks',
  'grocery',
  'frozen',
  'ready',
  'other',
] as const;

/** Зона холодильника (DECISIONS Q3). */
export const ZONES = ['fridge', 'freezer'] as const;

/** Полиці з дизайну (SH у прототипі): 4 у холодильнику, 2 шухляди в морозилці. */
export const SHELVES = ['top', 'mid', 'low', 'door', 'ftop', 'flow'] as const;

/** estimated — продукт без пакування (овочі, яйця): типовий термін зберігання від ШІ. */
export const EXPIRY_KINDS = ['printed', 'calculated', 'month_only', 'estimated', 'manual'] as const;
export const PRODUCT_STATUSES = ['active', 'consumed', 'discarded'] as const;
export const PRODUCT_SOURCES = ['openfoodfacts', 'web', 'photo', 'manual', 'local'] as const;

export const products = sqliteTable(
  'products',
  {
    id: text('id').primaryKey(), // uuid
    name: text('name').notNull(),
    category: text('category', { enum: CATEGORIES }).notNull().default('other'),
    barcode: text('barcode'), // EAN-13 / EAN-8 або null
    /** 'YYYY-MM-DD'; null дозволено лише для чужих продуктів (isForeign). */
    expiresOn: text('expires_on'),
    expiryKind: text('expiry_kind', { enum: EXPIRY_KINDS }),
    quantity: integer('quantity').notNull().default(1),
    status: text('status', { enum: PRODUCT_STATUSES }).notNull().default('active'),
    source: text('source', { enum: PRODUCT_SOURCES }),
    zone: text('zone', { enum: ZONES }).notNull().default('fridge'),
    shelf: text('shelf', { enum: SHELVES }).notNull().default('mid'),
    isForeign: integer('is_foreign', { mode: 'boolean' }).notNull().default(false),
    /** Індекс власника чужого продукту (0..3: Сусід, Сусідка, Колега, Гість). */
    owner: integer('owner'),
    addedAt: text('added_at').notNull(), // ISO datetime
    closedAt: text('closed_at'), // коли з'їли / викинули
  },
  (t) => [
    index('products_status_expires_idx').on(t.status, t.expiresOn),
    index('products_barcode_idx').on(t.barcode),
    check('products_expiry_required', sql`${t.isForeign} = 1 OR ${t.expiresOn} IS NOT NULL`),
    check('products_quantity_range', sql`${t.quantity} BETWEEN 1 AND 9`),
  ],
);

export const shoppingItems = sqliteTable('shopping_items', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** Скільки купити, вільним текстом: «2 л», «500 г», «десяток». */
  note: text('note'),
  done: integer('done', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const schema = { products, shoppingItems };
export type Schema = typeof schema;
