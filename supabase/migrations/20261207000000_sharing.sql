-- Акаунти й спільні холодильники.
-- Модель: у кожного користувача один особистий холодильник + будь-яка кількість спільних.
-- Продукти й список покупок належать холодильнику; бачать і змінюють їх лише учасники (RLS).
-- Видалення — м'яке (deleted = true), щоб інші пристрої дізналися про нього під час синхронізації.

-- ─── Профілі (ім'я, яке бачать інші учасники) ──────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Гість' check (char_length(display_name) between 1 and 40),
  updated_at   timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Гість'
    ), 40)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Користувачі, що з'явилися до цієї міграції.
insert into public.profiles (id, display_name)
select u.id, left(coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''),
                           nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Гість'), 40)
from auth.users u
on conflict (id) do nothing;

-- ─── Холодильники та учасники ───────────────────────────────────────────────────
create table public.fridges (
  id          uuid primary key,
  name        text not null check (char_length(name) between 1 and 40),
  is_personal boolean not null default false,
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create unique index fridges_one_personal on public.fridges (owner_id) where is_personal;

create table public.fridge_members (
  fridge_id uuid not null references public.fridges (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (fridge_id, user_id)
);
create index fridge_members_user_idx on public.fridge_members (user_id);

create table public.fridge_invites (
  code       text primary key,
  fridge_id  uuid not null references public.fridges (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days'
);

-- ─── Дані холодильника ──────────────────────────────────────────────────────────
create table public.products (
  id          uuid primary key,
  fridge_id   uuid not null references public.fridges (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  category    text not null default 'other',
  barcode     text,
  expires_on  date,
  expiry_kind text,
  quantity    int not null default 1 check (quantity between 1 and 9),
  status      text not null default 'active' check (status in ('active', 'consumed', 'discarded')),
  source      text,
  zone        text not null default 'fridge',
  shelf       text not null default 'mid',
  is_foreign  boolean not null default false,
  owner       int,
  added_at    timestamptz not null default now(),
  closed_at   timestamptz,
  added_by    uuid references public.profiles (id) on delete set null,
  deleted     boolean not null default false,
  updated_at  timestamptz not null default clock_timestamp()
);
create index products_sync_idx on public.products (fridge_id, updated_at);

create table public.shopping_items (
  id         uuid primary key,
  fridge_id  uuid not null references public.fridges (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  note       text,
  done       boolean not null default false,
  created_at timestamptz not null default now(),
  added_by   uuid references public.profiles (id) on delete set null,
  deleted    boolean not null default false,
  updated_at timestamptz not null default clock_timestamp()
);
create index shopping_items_sync_idx on public.shopping_items (fridge_id, updated_at);

-- Сервер сам ставить час зміни (курсор синхронізації) і автора нового запису.
create or replace function public.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'INSERT' then
    new.added_by := coalesce(new.added_by, auth.uid());
  else
    new.added_by := old.added_by;
  end if;
  return new;
end;
$$;

create trigger products_touch before insert or update on public.products
  for each row execute function public.touch_row();
create trigger shopping_items_touch before insert or update on public.shopping_items
  for each row execute function public.touch_row();

-- ─── Доступ (RLS) ──────────────────────────────────────────────────────────────
create or replace function public.is_fridge_member(p_fridge uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fridge_members m
    where m.fridge_id = p_fridge and m.user_id = auth.uid()
  );
$$;

create or replace function public.shares_fridge_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fridge_members a
    join public.fridge_members b on b.fridge_id = a.fridge_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

alter table public.profiles       enable row level security;
alter table public.fridges        enable row level security;
alter table public.fridge_members enable row level security;
alter table public.fridge_invites enable row level security;
alter table public.products       enable row level security;
alter table public.shopping_items enable row level security;

create policy "profiles: свій і сусідів" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_fridge_with(id));
create policy "profiles: змінювати свій" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "fridges: учасники бачать" on public.fridges for select to authenticated
  using (public.is_fridge_member(id));

create policy "members: учасники бачать" on public.fridge_members for select to authenticated
  using (public.is_fridge_member(fridge_id));

-- Запрошення — лише через функції нижче.
revoke all on public.fridge_invites from anon, authenticated;

create policy "products: учасники читають" on public.products for select to authenticated
  using (public.is_fridge_member(fridge_id));
create policy "products: учасники додають" on public.products for insert to authenticated
  with check (public.is_fridge_member(fridge_id));
create policy "products: учасники змінюють" on public.products for update to authenticated
  using (public.is_fridge_member(fridge_id)) with check (public.is_fridge_member(fridge_id));

create policy "shopping: учасники читають" on public.shopping_items for select to authenticated
  using (public.is_fridge_member(fridge_id));
create policy "shopping: учасники додають" on public.shopping_items for insert to authenticated
  with check (public.is_fridge_member(fridge_id));
create policy "shopping: учасники змінюють" on public.shopping_items for update to authenticated
  using (public.is_fridge_member(fridge_id)) with check (public.is_fridge_member(fridge_id));

-- ─── Функції (RPC) ─────────────────────────────────────────────────────────────
create or replace function public.require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  return auth.uid();
end;
$$;

create or replace function public.require_account()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
begin
  perform public.require_user();
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'account_required' using errcode = '28000';
  end if;
  return auth.uid();
end;
$$;

-- Особистий холодильник користувача. Якщо його ще немає — створює з id, який дав телефон
-- (або з новим id, коли цей уже зайнятий: наприклад, анонімний холодильник перейшов в акаунт).
create or replace function public.ensure_personal_fridge(p_id uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_user();
  v_id uuid;
begin
  insert into public.profiles (id) values (v_user) on conflict (id) do nothing;

  select id into v_id from public.fridges where owner_id = v_user and is_personal;
  if v_id is not null then
    return v_id;
  end if;

  v_id := case when exists (select 1 from public.fridges where id = p_id) then gen_random_uuid() else p_id end;
  insert into public.fridges (id, name, is_personal, owner_id)
  values (v_id, left(coalesce(nullif(trim(p_name), ''), 'Мій холодильник'), 40), true, v_user);
  insert into public.fridge_members (fridge_id, user_id, role) values (v_id, v_user, 'owner');
  return v_id;
end;
$$;

create or replace function public.create_shared_fridge(p_id uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_account();
  v_name text := left(trim(coalesce(p_name, '')), 40);
begin
  if v_name = '' then
    raise exception 'bad_name' using errcode = '22023';
  end if;
  insert into public.fridges (id, name, is_personal, owner_id) values (p_id, v_name, false, v_user);
  insert into public.fridge_members (fridge_id, user_id, role) values (p_id, v_user, 'owner');
  return p_id;
end;
$$;

create or replace function public.rename_fridge(p_fridge uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := left(trim(coalesce(p_name, '')), 40);
begin
  perform public.require_user();
  if v_name = '' then
    raise exception 'bad_name' using errcode = '22023';
  end if;
  if not public.is_fridge_member(p_fridge) then
    raise exception 'not_member' using errcode = '42501';
  end if;
  update public.fridges set name = v_name where id = p_fridge;
end;
$$;

-- Код запрошення (6 символів без схожих 0/O, 1/I). Діє 7 днів; повторний виклик повертає чинний.
create or replace function public.create_invite(p_fridge uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_account();
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  if not public.is_fridge_member(p_fridge) then
    raise exception 'not_member' using errcode = '42501';
  end if;
  if exists (select 1 from public.fridges where id = p_fridge and is_personal) then
    raise exception 'personal_fridge' using errcode = '22023';
  end if;

  select code into v_code from public.fridge_invites
  where fridge_id = p_fridge and expires_at > now() + interval '1 day'
  order by expires_at desc limit 1;
  if v_code is not null then
    return v_code;
  end if;

  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      insert into public.fridge_invites (code, fridge_id, created_by) values (v_code, p_fridge, v_user);
      return v_code;
    exception when unique_violation then
      -- збіг коду — пробуємо ще раз
    end;
  end loop;
end;
$$;

create or replace function public.join_fridge(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_account();
  v_fridge uuid;
begin
  select fridge_id into v_fridge from public.fridge_invites
  where code = upper(trim(coalesce(p_code, ''))) and expires_at > now();
  if v_fridge is null then
    raise exception 'invalid_code' using errcode = '22023';
  end if;
  insert into public.fridge_members (fridge_id, user_id, role)
  values (v_fridge, v_user, 'member')
  on conflict (fridge_id, user_id) do nothing;
  return v_fridge;
end;
$$;

-- Вийти зі спільного холодильника. Власник передає права найстаршому учаснику;
-- останній учасник видаляє холодильник разом із даними.
create or replace function public.leave_fridge(p_fridge uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.require_user();
  v_next uuid;
begin
  if exists (select 1 from public.fridges where id = p_fridge and is_personal) then
    raise exception 'personal_fridge' using errcode = '22023';
  end if;
  delete from public.fridge_members where fridge_id = p_fridge and user_id = v_user;
  if not found then
    return;
  end if;

  select user_id into v_next from public.fridge_members
  where fridge_id = p_fridge order by joined_at limit 1;
  if v_next is null then
    delete from public.fridges where id = p_fridge;
  elsif exists (select 1 from public.fridges where id = p_fridge and owner_id = v_user) then
    update public.fridges set owner_id = v_next where id = p_fridge;
    update public.fridge_members set role = 'owner' where fridge_id = p_fridge and user_id = v_next;
  end if;
end;
$$;

revoke execute on function public.ensure_personal_fridge(uuid, text) from public, anon;
revoke execute on function public.create_shared_fridge(uuid, text) from public, anon;
revoke execute on function public.rename_fridge(uuid, text) from public, anon;
revoke execute on function public.create_invite(uuid) from public, anon;
revoke execute on function public.join_fridge(text) from public, anon;
revoke execute on function public.leave_fridge(uuid) from public, anon;
grant execute on function public.ensure_personal_fridge(uuid, text) to authenticated;
grant execute on function public.create_shared_fridge(uuid, text) to authenticated;
grant execute on function public.rename_fridge(uuid, text) to authenticated;
grant execute on function public.create_invite(uuid) to authenticated;
grant execute on function public.join_fridge(text) to authenticated;
grant execute on function public.leave_fridge(uuid) to authenticated;

-- ─── Realtime: інші учасники бачать зміни одразу ────────────────────────────────
alter publication supabase_realtime add table public.products, public.shopping_items, public.fridge_members;
