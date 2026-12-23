-- Повернути спробу в денний ліміт, якщо ШІ не відповів (невдалі підбори не рахуються).
create or replace function public.refund_ai_quota(p_user uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_kind = 'scans' then
    update public.ai_usage set scans = greatest(scans - 1, 0)
    where user_id = p_user and day = current_date;
  elsif p_kind = 'recipes' then
    update public.ai_usage set recipes = greatest(recipes - 1, 0)
    where user_id = p_user and day = current_date;
  else
    raise exception 'unknown quota kind: %', p_kind;
  end if;
end;
$$;

revoke execute on function public.refund_ai_quota(uuid, text) from public, anon, authenticated;
grant execute on function public.refund_ai_quota(uuid, text) to service_role;
