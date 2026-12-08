-- База для сайта NFC-визиток BIRTAP.
-- Supabase → SQL Editor → New query → вставьте весь файл → Run.
-- Файл можно запускать повторно: он ничего не удалит из данных.
-- Обновили сайт? Запустите файл ещё раз целиком — он добавит новое и сохранит всё, что было.

-- 0. Администраторы (это вы, продавец визиток): видят и меняют все визитки.
--    Как назначить себя — в README, шаг «Сделайте себя администратором».
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- Политик нет: через сайт таблицу не прочитать и не изменить, только здесь, в SQL Editor.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- 1. Визитки. У каждой свой адрес (slug) и владелец — аккаунт клиента.
--    Визитка без владельца — её ведёте вы сами, клиент пока не подключён.
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner uuid references auth.users (id) on delete set null,
  slug text not null unique,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint profiles_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{2,31}$'),
  constraint profiles_data_size check (pg_column_size(data) < 32000)
);

-- Обновление с первой версии, где визитка была привязана к аккаунту через id.
alter table public.profiles add column if not exists owner uuid references auth.users (id) on delete set null;
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'profiles_id_fkey' and conrelid = 'public.profiles'::regclass) then
    update public.profiles set owner = id where owner is null;
    alter table public.profiles drop constraint profiles_id_fkey;
  end if;
end;
$$;
alter table public.profiles alter column id set default gen_random_uuid();
create index if not exists profiles_owner_idx on public.profiles (owner);

alter table public.profiles enable row level security;

-- Визитки видят все: их открывают по NFC-карте без входа.
drop policy if exists "profiles_public_read" on public.profiles;
create policy "profiles_public_read" on public.profiles
  for select using (true);

-- Менять визитку может её владелец или администратор.
drop policy if exists "profiles_owner_insert" on public.profiles;
create policy "profiles_owner_insert" on public.profiles
  for insert to authenticated with check (owner = auth.uid() or public.is_admin());

drop policy if exists "profiles_owner_update" on public.profiles;
create policy "profiles_owner_update" on public.profiles
  for update to authenticated
  using (owner = auth.uid() or public.is_admin())
  with check (owner = auth.uid() or public.is_admin());

drop policy if exists "profiles_owner_delete" on public.profiles;
create policy "profiles_owner_delete" on public.profiles
  for delete to authenticated using (owner = auth.uid() or public.is_admin());

-- Права для API. Посетителям без входа видны только адрес и содержимое визитки.
revoke select on public.profiles from anon;
grant select (slug, data, updated_at) on public.profiles to anon;
grant select, insert, update, delete on public.profiles to authenticated;

-- 2. Хранилище фото и логотипов: публичная папка avatars,
--    каждый пишет только в свою подпапку (по id аккаунта).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_owner_insert" on storage.objects;
create policy "avatars_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_owner_update" on storage.objects;
create policy "avatars_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_owner_delete" on storage.objects;
create policy "avatars_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. «Что-то пошло не так»: сообщения посетителей владельцу визитки.
--    Написать может любой посетитель, прочитать — владелец визитки и администратор.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  page_slug text not null references public.profiles (slug) on update cascade on delete cascade,
  message text not null,
  contact text,
  rating smallint,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint feedback_message_len check (char_length(message) between 1 and 2000),
  constraint feedback_contact_len check (contact is null or char_length(contact) <= 120),
  constraint feedback_rating_range check (rating is null or rating between 1 and 5)
);
create index if not exists feedback_page_slug_idx on public.feedback (page_slug, created_at desc);

-- 4. Оценки звёздами (для статистики в кабинете).
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  page_slug text not null references public.profiles (slug) on update cascade on delete cascade,
  stars smallint not null,
  created_at timestamptz not null default now(),
  constraint ratings_stars_range check (stars between 1 and 5)
);
create index if not exists ratings_page_slug_idx on public.ratings (page_slug, created_at desc);

alter table public.feedback enable row level security;
alter table public.ratings enable row level security;

grant insert on public.feedback, public.ratings to anon, authenticated;
grant select, update, delete on public.feedback to authenticated;
grant select, delete on public.ratings to authenticated;

drop policy if exists "feedback_public_insert" on public.feedback;
create policy "feedback_public_insert" on public.feedback
  for insert to anon, authenticated with check (is_read = false);

drop policy if exists "feedback_owner_select" on public.feedback;
create policy "feedback_owner_select" on public.feedback
  for select to authenticated
  using (public.is_admin() or exists (select 1 from public.profiles p where p.slug = page_slug and p.owner = auth.uid()));

drop policy if exists "feedback_owner_update" on public.feedback;
create policy "feedback_owner_update" on public.feedback
  for update to authenticated
  using (public.is_admin() or exists (select 1 from public.profiles p where p.slug = page_slug and p.owner = auth.uid()))
  with check (public.is_admin() or exists (select 1 from public.profiles p where p.slug = page_slug and p.owner = auth.uid()));

drop policy if exists "feedback_owner_delete" on public.feedback;
create policy "feedback_owner_delete" on public.feedback
  for delete to authenticated
  using (public.is_admin() or exists (select 1 from public.profiles p where p.slug = page_slug and p.owner = auth.uid()));

drop policy if exists "ratings_public_insert" on public.ratings;
create policy "ratings_public_insert" on public.ratings
  for insert to anon, authenticated with check (true);

drop policy if exists "ratings_owner_select" on public.ratings;
create policy "ratings_owner_select" on public.ratings
  for select to authenticated
  using (public.is_admin() or exists (select 1 from public.profiles p where p.slug = page_slug and p.owner = auth.uid()));

drop policy if exists "ratings_owner_delete" on public.ratings;
create policy "ratings_owner_delete" on public.ratings
  for delete to authenticated
  using (public.is_admin() or exists (select 1 from public.profiles p where p.slug = page_slug and p.owner = auth.uid()));

-- Защита от спама: не больше 20 сообщений и 60 оценок в час на одну визитку.
create or replace function public.birtap_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  recent int;
begin
  if tg_table_name = 'feedback' then
    select count(*) into recent from public.feedback
      where page_slug = new.page_slug and created_at > now() - interval '1 hour';
    if recent >= 20 then raise exception 'too_many_messages'; end if;
  else
    select count(*) into recent from public.ratings
      where page_slug = new.page_slug and created_at > now() - interval '1 hour';
    if recent >= 60 then raise exception 'too_many_ratings'; end if;
  end if;
  new.created_at := now();
  return new;
end;
$$;
revoke all on function public.birtap_rate_limit() from public, anon, authenticated;

drop trigger if exists feedback_rate_limit on public.feedback;
create trigger feedback_rate_limit before insert on public.feedback
  for each row execute function public.birtap_rate_limit();

drop trigger if exists ratings_rate_limit on public.ratings;
create trigger ratings_rate_limit before insert on public.ratings
  for each row execute function public.birtap_rate_limit();

-- 5. Статистика: сколько раз открыли визитку и нажали на кнопки.
--    Хранятся только счётчики по дням (по времени Алматы), без данных о посетителях.
create table if not exists public.page_stats (
  page_slug text not null references public.profiles (slug) on update cascade on delete cascade,
  day date not null,
  kind text not null,                 -- 'view' — открыли визитку, 'click' — нажали кнопку
  target text not null default '',    -- какую кнопку: whatsapp, kaspi, 2gis, route, review…
  hits integer not null default 0,
  primary key (page_slug, day, kind, target),
  constraint page_stats_kind check (kind in ('view', 'click')),
  constraint page_stats_target check (target ~ '^[a-z0-9_-]{0,24}$')
);
alter table public.page_stats enable row level security;
grant select on public.page_stats to authenticated;

drop policy if exists "page_stats_owner_select" on public.page_stats;
create policy "page_stats_owner_select" on public.page_stats
  for select to authenticated
  using (public.is_admin() or exists (select 1 from public.profiles p where p.slug = page_slug and p.owner = auth.uid()));

-- Посетитель без входа может только прибавить единицу через эту функцию.
-- Прочитать или изменить счётчики он не может. Больше 20 000 в день на одну кнопку не считается.
create or replace function public.track_event(p_slug text, p_kind text, p_target text default '')
returns void
language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Asia/Almaty')::date;
  t text := coalesce(p_target, '');
begin
  if p_kind is null or p_kind not in ('view', 'click') or t !~ '^[a-z0-9_-]{0,24}$' then
    return;
  end if;
  if p_kind = 'view' then
    t := '';
  end if;
  if not exists (select 1 from public.profiles where slug = p_slug) then
    return;
  end if;
  insert into public.page_stats as s (page_slug, day, kind, target, hits)
  values (p_slug, d, p_kind, t, 1)
  on conflict (page_slug, day, kind, target) do update
    set hits = s.hits + 1
    where s.hits < 20000;
end;
$$;
revoke all on function public.track_event(text, text, text) from public;
grant execute on function public.track_event(text, text, text) to anon, authenticated;

-- 6. Для администратора: список всех визиток и выдача доступа клиенту.
drop function if exists public.admin_pages();
create function public.admin_pages()
returns table (id uuid, slug text, name text, updated_at timestamptz, owner_email text, unread bigint, views_30 bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.slug, p.data ->> 'name', p.updated_at, u.email::text,
         (select count(*) from public.feedback f where f.page_slug = p.slug and not f.is_read),
         (select coalesce(sum(s.hits), 0)::bigint from public.page_stats s
           where s.page_slug = p.slug and s.kind = 'view'
             and s.day > (now() at time zone 'Asia/Almaty')::date - 30)
  from public.profiles p
  left join auth.users u on u.id = p.owner
  where public.is_admin()
  order by p.updated_at desc;
$$;

-- Передать визитку клиенту по его email (пустой email — забрать доступ).
create or replace function public.admin_assign_page(page_id uuid, client_email text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid;
begin
  if not public.is_admin() then
    raise exception 'not_admin';
  end if;
  if client_email is null or btrim(client_email) = '' then
    update public.profiles set owner = null where id = page_id;
    return 'unassigned';
  end if;
  select u.id into uid from auth.users u where lower(u.email) = lower(btrim(client_email)) limit 1;
  if uid is null then
    return 'no_user';
  end if;
  update public.profiles set owner = uid where id = page_id;
  return 'ok';
end;
$$;

revoke all on function public.admin_pages() from public, anon;
revoke all on function public.admin_assign_page(uuid, text) from public, anon;
grant execute on function public.admin_pages() to authenticated;
grant execute on function public.admin_assign_page(uuid, text) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
