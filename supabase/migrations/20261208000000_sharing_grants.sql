-- Права на таблиці для входу з застосунку (роль authenticated, зокрема анонімні сесії).
-- RLS-політики з 20261207000000_sharing.sql вирішують, ЯКІ рядки видно; без GRANT Postgres
-- відмовляє ще до RLS ("permission denied for table ..."): цей проєкт не видає прав автоматично.

grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.fridges to authenticated;
grant select on public.fridge_members to authenticated;
grant select, insert, update on public.products to authenticated;
grant select, insert, update on public.shopping_items to authenticated;

-- Анонімному ключу без сесії (роль anon) нічого з цього не потрібно.
revoke all on public.profiles, public.fridges, public.fridge_members, public.products, public.shopping_items from anon;
