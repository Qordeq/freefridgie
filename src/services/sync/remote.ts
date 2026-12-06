import type { RemoteProduct, RemoteShoppingItem } from './mapping';

export type SyncTable = 'products' | 'shopping_items';

export type RemoteRow<T extends SyncTable> = T extends 'products' ? RemoteProduct : RemoteShoppingItem;

export type RemoteUser = { id: string; isAnonymous: boolean };

export type RemoteFridge = {
  id: string;
  name: string;
  isPersonal: boolean;
  /** Розкладка полиць як на сервері (jsonb) або null — за замовчуванням. */
  layout: unknown;
  members: { userId: string; role: 'owner' | 'member'; displayName: string }[];
};

/**
 * Усе, що синхронізації потрібно від сервера. Реалізація — supabaseRemote.ts;
 * у тестах — фейк у пам'яті.
 */
export interface SyncRemote {
  getUser(): Promise<RemoteUser | null>;
  ensurePersonalFridge(id: string, name: string): Promise<string>;
  listFridges(): Promise<RemoteFridge[]>;
  setLayout(fridgeId: string, layout: unknown): Promise<void>;
  upsert<T extends SyncTable>(table: T, rows: RemoteRow<T>[]): Promise<void>;
  /** Рядки холодильника, змінені після since (за серверним updated_at), за зростанням часу. */
  pull<T extends SyncTable>(
    table: T,
    fridgeId: string,
    since: string | null,
    limit: number,
  ): Promise<RemoteRow<T>[]>;
}
