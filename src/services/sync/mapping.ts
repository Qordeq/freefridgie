import type { products, shoppingItems } from '@/services/db/schema';

type LocalProduct = typeof products.$inferSelect;
type LocalShoppingItem = typeof shoppingItems.$inferSelect;

/** Рядок public.products у Supabase (snake_case). */
export type RemoteProduct = {
  id: string;
  fridge_id: string;
  name: string;
  category: string;
  barcode: string | null;
  expires_on: string | null;
  expiry_kind: string | null;
  quantity: number;
  status: string;
  source: string | null;
  zone: string;
  shelf: string;
  is_foreign: boolean;
  owner: number | null;
  added_at: string;
  closed_at: string | null;
  deleted: boolean;
  added_by?: string | null;
  updated_at?: string;
};

/** Рядок public.shopping_items у Supabase. */
export type RemoteShoppingItem = {
  id: string;
  fridge_id: string;
  name: string;
  note: string | null;
  done: boolean;
  created_at: string;
  deleted: boolean;
  added_by?: string | null;
  updated_at?: string;
};

/** Postgres повертає '2026-12-06T09:00:00+00:00' — зводимо до ISO з 'Z', як пише застосунок. */
export function toIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toISOString();
}

/** Сервер приймає назви до 80 символів; задовга (зі старої версії) зупинила б усю відправку. */
const remoteName = (name: string) => [...name].slice(0, 80).join('');

export function productToRemote(p: LocalProduct): RemoteProduct {
  return {
    id: p.id,
    fridge_id: p.fridgeId ?? '',
    name: remoteName(p.name),
    category: p.category,
    barcode: p.barcode,
    expires_on: p.expiresOn,
    expiry_kind: p.expiryKind,
    quantity: p.quantity,
    status: p.status,
    source: p.source,
    zone: p.zone,
    shelf: p.shelf,
    is_foreign: p.isForeign,
    owner: p.owner,
    added_at: p.addedAt,
    closed_at: p.closedAt,
    deleted: p.deleted,
  };
}

export function productFromRemote(r: RemoteProduct): typeof products.$inferInsert {
  return {
    id: r.id,
    fridgeId: r.fridge_id,
    name: r.name,
    category: r.category as LocalProduct['category'],
    barcode: r.barcode,
    expiresOn: r.expires_on ? r.expires_on.slice(0, 10) : null,
    expiryKind: r.expiry_kind as LocalProduct['expiryKind'],
    quantity: r.quantity,
    status: r.status as LocalProduct['status'],
    source: r.source as LocalProduct['source'],
    zone: r.zone as LocalProduct['zone'],
    shelf: r.shelf as LocalProduct['shelf'],
    isForeign: r.is_foreign,
    owner: r.owner,
    addedAt: toIso(r.added_at) ?? r.added_at,
    closedAt: toIso(r.closed_at),
    addedBy: r.added_by ?? null,
    updatedAt: r.updated_at ?? null,
    deleted: r.deleted,
    dirty: false,
  };
}

export function shoppingToRemote(i: LocalShoppingItem): RemoteShoppingItem {
  return {
    id: i.id,
    fridge_id: i.fridgeId ?? '',
    name: i.name,
    note: i.note,
    done: i.done,
    created_at: i.createdAt,
    deleted: i.deleted,
  };
}

export function shoppingFromRemote(r: RemoteShoppingItem): typeof shoppingItems.$inferInsert {
  return {
    id: r.id,
    fridgeId: r.fridge_id,
    name: r.name,
    note: r.note,
    done: r.done,
    createdAt: toIso(r.created_at) ?? r.created_at,
    addedBy: r.added_by ?? null,
    updatedAt: r.updated_at ?? null,
    deleted: r.deleted,
    dirty: false,
  };
}
