-- База для сайта NFC-визиток BIRTAP.
-- Supabase → SQL Editor → New query → вставьте весь файл → Run.
-- Файл можно запускать повторно: он ничего не удалит из данных.
-- Обновили сайт (появились отзывы и «Что-то пошло не так»)? Запустите файл ещё раз целиком.

-- 1. Таблица страниц: одна страница на один аккаунт.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  slug text not null unique,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint profiles_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{2,31}$'),
  constraint profiles_data_size check (pg_column_size(data) < 32000)
);

alter table public.profiles enable row level security;

-- Страницы видят все: их открывают по NFC-карте без входа.
drop policy if exists "profiles_public_read" on public.profiles;
create policy "profiles_public_read" on public.profiles
  for select using (true);

-- Менять страницу может только её владелец.
drop policy if exists "profiles_owner_insert" on public.profiles;
create policy "profiles_owner_insert" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_owner_update" on public.profiles;
create policy "profiles_owner_update" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_owner_delete" on public.profiles;
create policy "profiles_owner_delete" on public.profiles
  for delete to authenticated using (auth.uid() = id);

-- 2. Хранилище фото и логотипов: публичная папка avatars,
--    каждый клиент пишет только в свою подпапку (по id аккаунта).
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

-- 3. Права для API (в новых проектах Supabase их нужно выдавать явно).
grant select on public.profiles to anon, authenticated;
grant insert, update, delete on public.profiles to authenticated;

-- 4. «Что-то пошло не так»: сообщения посетителей владельцу страницы.
--    Написать может любой посетитель страницы, прочитать — только владелец, в кабинете.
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

-- 5. Оценки звёздами (для статистики в кабинете).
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
  using (exists (select 1 from public.profiles p where p.slug = page_slug and p.id = auth.uid()));

drop policy if exists "feedback_owner_update" on public.feedback;
create policy "feedback_owner_update" on public.feedback
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.slug = page_slug and p.id = auth.uid()))
  with check (exists (select 1 from public.profiles p where p.slug = page_slug and p.id = auth.uid()));

drop policy if exists "feedback_owner_delete" on public.feedback;
create policy "feedback_owner_delete" on public.feedback
  for delete to authenticated
  using (exists (select 1 from public.profiles p where p.slug = page_slug and p.id = auth.uid()));

drop policy if exists "ratings_public_insert" on public.ratings;
create policy "ratings_public_insert" on public.ratings
  for insert to anon, authenticated with check (true);

drop policy if exists "ratings_owner_select" on public.ratings;
create policy "ratings_owner_select" on public.ratings
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.slug = page_slug and p.id = auth.uid()));

drop policy if exists "ratings_owner_delete" on public.ratings;
create policy "ratings_owner_delete" on public.ratings
  for delete to authenticated
  using (exists (select 1 from public.profiles p where p.slug = page_slug and p.id = auth.uid()));

-- Защита от спама: не больше 20 сообщений и 60 оценок в час на одну страницу.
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
