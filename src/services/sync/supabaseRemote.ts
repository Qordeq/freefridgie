import type { SupabaseClient } from '@supabase/supabase-js';

import type { RemoteFridge, RemoteRow, SyncRemote, SyncTable } from './remote';

type FridgeRow = {
  id: string;
  name: string;
  is_personal: boolean;
  layout: unknown;
  fridge_members: { user_id: string; role: 'owner' | 'member'; profiles: { display_name: string } | null }[];
};

/** Помилка Supabase → Error з кодом (щоб у логах було видно, що саме не так). */
function fail(where: string, error: { message: string; code?: string } | null): never {
  throw new Error(`[sync] ${where}: ${error?.code ?? ''} ${error?.message ?? 'unknown error'}`.trim());
}

/** SyncRemote поверх supabase-js (RLS на сервері пускає лише до своїх холодильників). */
export function createSupabaseRemote(sb: SupabaseClient): SyncRemote {
  return {
    async getUser() {
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      return user ? { id: user.id, isAnonymous: user.is_anonymous === true } : null;
    },

    async ensurePersonalFridge(id, name) {
      const { data, error } = await sb.rpc('ensure_personal_fridge', { p_id: id, p_name: name });
      if (error) fail('ensure_personal_fridge', error);
      return data as string;
    },

    async listFridges(): Promise<RemoteFridge[]> {
      const { data, error } = await sb
        .from('fridges')
        .select('id, name, is_personal, layout, fridge_members(user_id, role, profiles(display_name))');
      if (error) fail('fridges', error);
      return (data as unknown as FridgeRow[]).map((f) => ({
        id: f.id,
        name: f.name,
        isPersonal: f.is_personal,
        layout: f.layout ?? null,
        members: f.fridge_members.map((m) => ({
          userId: m.user_id,
          role: m.role,
          displayName: m.profiles?.display_name ?? '—',
        })),
      }));
    },

    async setLayout(fridgeId, layout) {
      const { error } = await sb.rpc('set_fridge_layout', { p_fridge: fridgeId, p_layout: layout });
      if (error) fail('set_fridge_layout', error);
    },

    async upsert<T extends SyncTable>(table: T, rows: RemoteRow<T>[]) {
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await sb.from(table).upsert(rows.slice(i, i + 200));
        if (error) fail(`upsert ${table}`, error);
      }
    },

    async pull<T extends SyncTable>(table: T, fridgeId: string, since: string | null, limit: number) {
      let q = sb.from(table).select('*').eq('fridge_id', fridgeId);
      if (since) q = q.gt('updated_at', since);
      const { data, error } = await q.order('updated_at', { ascending: true }).limit(limit);
      if (error) fail(`pull ${table}`, error);
      return data as RemoteRow<T>[];
    },
  };
}
