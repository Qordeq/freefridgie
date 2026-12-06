import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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

/**
 * Полиці з дизайну (SH у прототипі): 4 у холодильнику, 2 шухляди в морозилці.
 * mid2 / mid3 / fmid — додаткові, якщо в холодильнику більше полиць чи шухляд (розкладка холодильника).
 */
export const SHELVES = ['top', 'mid', 'low', 'door', 'ftop', 'flow', 'mid2', 'mid3', 'fmid'] as const;

/** estimated — продукт без пакування (овочі, яйця): типовий термін зберігання від ШІ. */
export const EXPIRY_KINDS = ['printed', 'calculated', 'month_only', 'estimated', 'manual'] as const;
export const PRODUCT_STATUSES = ['active', 'consumed', 'discarded'] as const;
export const PRODUCT_SOURCES = ['openfoodfacts', 'web', 'photo', 'manual', 'local'] as const;

/**
 * Поля синхронізації з Supabase (див. services/sync).
 * fridgeId — чий це запис (null лише до першого запуску після оновлення: тоді він «особистий»);
 * dirty — локальна зміна ще не надіслана; rev — лічильник змін (щоб не загубити зміну під час відправки);
 * deleted — м'яке видалення, поки його не отримав сервер; updatedAt — серверний час останньої зміни.
 */
const syncColumns = () => ({
  fridgeId: text('fridge_id'),
  addedBy: text('added_by'),
  updatedAt: text('updated_at'),
  dirty: integer('dirty', { mode: 'boolean' }).notNull().default(true),
  deleted: integer('deleted', { mode: 'boolean' }).notNull().default(false),
  rev: integer('rev').notNull().default(0),
});

export const FRIDGE_ROLES = ['owner', 'member'] as const;

/** Холодильники користувача: один особистий + спільні (копія з сервера). */
export const fridges = sqliteTable('fridges', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  isPersonal: integer('is_personal', { mode: 'boolean' }).notNull().default(false),
  role: text('role', { enum: FRIDGE_ROLES }).notNull().default('owner'),
  /** Особистий холодильник ще не зареєстровано на сервері (створено офлайн). */
  pending: integer('pending', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  /** Розкладка полиць (JSON FridgeLayout); null — як у дизайні (3 полиці, дверцята, 2 шухляди). */
  layout: text('layout'),
  /** Розкладку змінено на телефоні, ще не надіслано на сервер. */
  layoutDirty: integer('layout_dirty', { mode: 'boolean' }).notNull().default(false),
});

/** Учасники холодильників (імена для «Додав(ла): …» і екрана холодильника). */
export const fridgeMembers = sqliteTable(
  'fridge_members',
  {
    fridgeId: text('fridge_id').notNull(),
    userId: text('user_id').notNull(),
    displayName: text('display_name').notNull(),
    role: text('role', { enum: FRIDGE_ROLES }).notNull().default('member'),
  },
  (t) => [primaryKey({ columns: [t.fridgeId, t.userId] })],
);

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
    ...syncColumns(),
  },
  (t) => [
    index('products_status_expires_idx').on(t.status, t.expiresOn),
    index('products_barcode_idx').on(t.barcode),
    index('products_fridge_idx').on(t.fridgeId, t.status),
    index('products_dirty_idx').on(t.dirty),
    check('products_expiry_required', sql`${t.isForeign} = 1 OR ${t.expiresOn} IS NOT NULL`),
    check('products_quantity_range', sql`${t.quantity} BETWEEN 1 AND 9`),
  ],
);

export const shoppingItems = sqliteTable(
  'shopping_items',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    /** Скільки купити, вільним текстом: «2 л», «500 г», «десяток». */
    note: text('note'),
    done: integer('done', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    ...syncColumns(),
  },
  (t) => [index('shopping_fridge_idx').on(t.fridgeId), index('shopping_dirty_idx').on(t.dirty)],
);

export const schema = { fridges, fridgeMembers, products, shoppingItems };
export type Schema = typeof schema;
