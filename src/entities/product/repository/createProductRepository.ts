import { and, asc, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';

import { products } from '@/services/db/schema';
import type { SyncDb } from '@/services/db/types';
import { normalizeBarcode, parseIsoDate } from '@/shared/lib';

import {
  QUANTITY_MAX,
  QUANTITY_MIN,
  zoneOfShelf,
  type NewProduct,
  type Product,
  type ProductPatch,
  type Shelf,
} from '../model/types';

export type NameSuggestion = Pick<Product, 'name' | 'category'> & { barcode: string | null };

export type ProductRepositoryDeps = {
  uuid: () => string;
  now: () => Date;
  /** Відкритий холодильник: нові продукти потрапляють у нього, списки фільтруються за ним. */
  fridgeId?: () => string | null;
  /** Після кожного запису — сигнал синхронізації. */
  onChange?: () => void;
};

/** Холодильник для запиту: конкретний, «без холодильника» (null) або всі мої ('all'). */
export type FridgeScope = string | null | 'all';

/** Кожна локальна зміна: позначити для відправки на сервер і збільшити лічильник версії. */
const touched = () => ({ dirty: true, rev: sql`${products.rev} + 1` });

export type ProductValidationIssue = 'name' | 'expiresOn' | 'quantity' | 'owner' | 'barcode' | 'shelf';

export class ProductValidationError extends Error {
  constructor(readonly issue: ProductValidationIssue) {
    super(`Invalid product: ${issue}`);
    this.name = 'ProductValidationError';
  }
}

type Draft = Pick<
  Product,
  'name' | 'expiresOn' | 'quantity' | 'isForeign' | 'owner' | 'barcode' | 'zone' | 'shelf'
>;

/** Інваріанти продукту — ті самі, що й CHECK-обмеження в SQLite, але з людськими помилками. */
function validate(p: Draft): Draft {
  const name = p.name.trim();
  if (!name) throw new ProductValidationError('name');
  if (!Number.isInteger(p.quantity) || p.quantity < QUANTITY_MIN || p.quantity > QUANTITY_MAX) {
    throw new ProductValidationError('quantity');
  }
  if (p.expiresOn !== null && !parseIsoDate(p.expiresOn)) throw new ProductValidationError('expiresOn');
  // Дата необов'язкова лише для чужих продуктів (їхній термін не відстежується).
  if (!p.isForeign && p.expiresOn === null) throw new ProductValidationError('expiresOn');
  if (p.isForeign ? p.owner === null || p.owner < 0 || p.owner > 3 : p.owner !== null) {
    throw new ProductValidationError('owner');
  }
  let barcode = p.barcode;
  if (barcode !== null) {
    barcode = normalizeBarcode(barcode);
    if (!barcode) throw new ProductValidationError('barcode');
  }
  if (zoneOfShelf(p.shelf) !== p.zone) throw new ProductValidationError('shelf');
  return { ...p, name, barcode };
}

/**
 * CRUD продуктів поверх синхронної Drizzle-БД.
 * Фабрика (а не синглтон) — щоб тестувати на справжній SQLite (better-sqlite3).
 */
export function createProductRepository(db: SyncDb, deps: ProductRepositoryDeps) {
  const currentFridge = () => deps.fridgeId?.() ?? null;
  const changed = () => deps.onChange?.();
  const alive = eq(products.deleted, false);
  const byId = (id: string) => and(eq(products.id, id), alive);
  const inScope = (scope: FridgeScope): SQL | undefined =>
    scope === 'all' ? undefined : scope === null ? isNull(products.fridgeId) : eq(products.fridgeId, scope);

  /** Один продукт (для useLiveQuery на екрані продукту). */
  const byIdQuery = (id: string) => db.select().from(products).where(byId(id)).limit(1);

  /** Активні продукти холодильника: спершу ті, що псуються раніше; без дати (чужі) — у кінці. */
  const activeQuery = (scope: FridgeScope = currentFridge()) =>
    db
      .select()
      .from(products)
      .where(and(eq(products.status, 'active'), alive, inScope(scope)))
      .orderBy(sql`${products.expiresOn} IS NULL`, asc(products.expiresOn), asc(products.addedAt));

  const getById = (id: string): Product | null => db.select().from(products).where(byId(id)).get() ?? null;

  const close = (ids: string[], status: 'consumed' | 'discarded'): number => {
    if (ids.length === 0) return 0;
    const res = db
      .update(products)
      .set({ status, closedAt: deps.now().toISOString(), ...touched() })
      .where(and(inArray(products.id, ids), eq(products.status, 'active'), alive))
      .returning({ id: products.id })
      .all();
    if (res.length > 0) changed();
    return res.length;
  };

  const repo = {
    activeQuery,
    byIdQuery,

    listActive: (scope?: FridgeScope): Product[] => activeQuery(scope).all(),

    getById,

    add(input: NewProduct): Product {
      const isForeign = input.isForeign ?? false;
      const shelf: Shelf = input.shelf ?? (input.zone === 'freezer' ? 'ftop' : 'mid');
      const draft = validate({
        name: input.name,
        expiresOn: input.expiresOn,
        quantity: input.quantity ?? 1,
        isForeign,
        owner: isForeign ? (input.owner ?? 0) : null,
        barcode: input.barcode ?? null,
        zone: input.zone ?? zoneOfShelf(shelf),
        shelf,
      });
      const created = db
        .insert(products)
        .values({
          ...draft,
          id: deps.uuid(),
          category: input.category ?? 'other',
          expiryKind: input.expiryKind ?? null,
          source: input.source ?? null,
          status: 'active',
          addedAt: deps.now().toISOString(),
          fridgeId: currentFridge(),
          dirty: true,
          rev: 1,
        })
        .returning()
        .get();
      changed();
      return created;
    },

    /** Часткове оновлення; повертає оновлений продукт або null, якщо його немає. */
    update(id: string, patch: ProductPatch): Product | null {
      const current = getById(id);
      if (!current) return null;
      const shelf = patch.shelf ?? current.shelf;
      const draft = validate({
        name: patch.name ?? current.name,
        expiresOn: patch.expiresOn !== undefined ? patch.expiresOn : current.expiresOn,
        quantity: patch.quantity ?? current.quantity,
        isForeign: current.isForeign,
        owner: patch.owner !== undefined ? patch.owner : current.owner,
        barcode: patch.barcode !== undefined ? patch.barcode : current.barcode,
        // Переміщення на полицю іншої зони змінює й зону.
        zone: patch.shelf ? zoneOfShelf(shelf) : (patch.zone ?? current.zone),
        shelf,
      });
      const updated =
        db
          .update(products)
          .set({
            ...draft,
            category: patch.category ?? current.category,
            expiryKind: patch.expiryKind !== undefined ? patch.expiryKind : current.expiryKind,
            ...touched(),
          })
          .where(byId(id))
          .returning()
          .get() ?? null;
      if (updated) changed();
      return updated;
    },

    /** Перемістити на іншу полицю (перетягування, «Перемістити: …»). */
    move(id: string, shelf: Shelf): Product | null {
      return repo.update(id, { shelf });
    },

    /** «Використано» / «Приготував»: продукти з'їдено. Повертає кількість змінених. */
    markConsumed: (ids: string | string[]): number => close(Array.isArray(ids) ? ids : [ids], 'consumed'),

    /** «Викинув»: продукт зіпсувався. */
    markDiscarded: (id: string): number => close([id], 'discarded'),

    /**
     * «Видалити (додано помилково)» — без сліду в історії. М'яке видалення: рядок зникає зі списків
     * одразу, а остаточно стирається після того, як про видалення дізнався сервер.
     */
    remove(id: string): boolean {
      const ok =
        db
          .update(products)
          .set({ deleted: true, ...touched() })
          .where(byId(id))
          .returning({ id: products.id })
          .all().length > 0;
      if (ok) changed();
      return ok;
    },

    /**
     * Підказки назви з історії (ручне додавання): унікальні назви своїх продуктів,
     * що починаються з введеного (або містять його), найсвіжіші першими.
     */
    suggestNames(query: string, limit = 5): NameSuggestion[] {
      const q = query.trim().toLocaleLowerCase('uk');
      if (!q) return [];
      const rows = db
        .select({ name: products.name, category: products.category, barcode: products.barcode })
        .from(products)
        .where(and(eq(products.isForeign, false), alive))
        .orderBy(desc(products.addedAt))
        .limit(500)
        .all();
      const seen = new Set<string>();
      const starts: NameSuggestion[] = [];
      const contains: NameSuggestion[] = [];
      for (const r of rows) {
        const n = r.name.toLocaleLowerCase('uk');
        if (seen.has(n) || n === q) continue;
        seen.add(n);
        if (n.startsWith(q)) starts.push(r);
        else if (n.includes(q)) contains.push(r);
      }
      return [...starts, ...contains].slice(0, limit);
    },

    /** Локальна історія: останній продукт з таким штрихкодом (джерело «з історії»). */
    findLatestByBarcode(barcode: string): Product | null {
      const code = normalizeBarcode(barcode);
      if (!code) return null;
      return (
        db
          .select()
          .from(products)
          .where(and(eq(products.barcode, code), alive))
          .orderBy(desc(products.addedAt))
          .limit(1)
          .get() ?? null
      );
    },
  };
  return repo;
}

export type ProductRepository = ReturnType<typeof createProductRepository>;
