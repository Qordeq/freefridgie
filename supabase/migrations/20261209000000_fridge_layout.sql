-- Розкладка полиць холодильника: { "shelves": 1..5, "door": bool, "drawers": 1..3 }.
-- null — як у дизайні (3 полиці, дверцята, 2 шухляди). Змінювати може будь-який учасник.

alter table public.fridges add column layout jsonb;

create or replace function public.set_fridge_layout(p_fridge uuid, p_layout jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_user();
  if not public.is_fridge_member(p_fridge) then
    raise exception 'not_member' using errcode = '42501';
  end if;
  if p_layout is null or jsonb_typeof(p_layout) <> 'object' then
    raise exception 'bad_layout' using errcode = '22023';
  end if;
  update public.fridges
  set layout = jsonb_build_object(
    'shelves', least(5, greatest(1, coalesce((p_layout ->> 'shelves')::int, 3))),
    'door', coalesce((p_layout ->> 'door')::boolean, true),
    'drawers', least(3, greatest(1, coalesce((p_layout ->> 'drawers')::int, 2)))
  )
  where id = p_fridge;
end;
$$;

revoke execute on function public.set_fridge_layout(uuid, jsonb) from public, anon;
grant execute on function public.set_fridge_layout(uuid, jsonb) to authenticated;

-- Інші учасники бачать нову розкладку одразу (Realtime), а не лише при наступній синхронізації.
alter publication supabase_realtime add table public.fridges;
