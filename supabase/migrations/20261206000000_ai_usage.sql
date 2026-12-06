-- Денні ліміти ШІ на користувача (SPEC §8.2). Доступ лише з Edge Functions через service role.
create table public.ai_usage (
  user_id  uuid not null,
  day      date not null default current_date,
  scans    int  not null default 0,
  recipes  int  not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Атомарно «витратити» одну спробу. Повертає новий лічильник або null, якщо ліміт вичерпано.
create or replace function public.consume_ai_quota(p_user uuid, p_kind text, p_limit int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if p_kind not in ('scans', 'recipes') then
    raise exception 'unknown quota kind: %', p_kind;
  end if;

  insert into public.ai_usage (user_id, day)
  values (p_user, current_date)
  on conflict (user_id, day) do nothing;

  if p_kind = 'scans' then
    update public.ai_usage set scans = scans + 1
    where user_id = p_user and day = current_date and scans < p_limit
    returning scans into v_count;
  else
    update public.ai_usage set recipes = recipes + 1
    where user_id = p_user and day = current_date and recipes < p_limit
    returning recipes into v_count;
  end if;

  return v_count;
end;
$$;

revoke execute on function public.consume_ai_quota(uuid, text, int) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, text, int) to service_role;
