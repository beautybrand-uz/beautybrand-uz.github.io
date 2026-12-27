-- Новая админка beautybrand.uz: наличие и архив товаров, уведомления, истории, настройки сайта, пароли сотрудниц.
-- Выполнить ПОСЛЕ reviews.sql, admin.sql, products.sql, sales.sql и staff.sql:
-- Supabase → SQL Editor → New query → вставить весь файл → Run.
-- Повторный запуск безопасен: данные не удаляются.

-- ——— товары: наличие, архив, правки товаров каталога ———
alter table public.shop_products add column if not exists catalog boolean not null default false;     -- правка товара из каталога сайта, а не новый товар
alter table public.shop_products add column if not exists sold_out boolean not null default false;    -- «Нет в наличии»
alter table public.shop_products add column if not exists deleted_at timestamptz;                     -- в архиве с этого времени (ставит база)
alter table public.shop_products add column if not exists deleted_by text;
alter table public.shop_products add column if not exists gone boolean not null default false;        -- товар каталога удалён навсегда

-- Правки товаров каталога сайт видит всегда, в том числе «скрыт» и «удалён», иначе он покажет товар из каталога.
-- Товары, добавленные в админке, — только опубликованные.
drop policy if exists "shop_products: read published" on public.shop_products;
create policy "shop_products: read published" on public.shop_products
  for select to anon, authenticated
  using (catalog or (published and deleted_at is null and not gone) or public.is_admin());

-- кто добавил, кто правил, кто и когда убрал в архив
create or replace function public.shop_products_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := public.my_name();
    new.updated_by := public.my_name();
    new.deleted_by := null;
    if new.deleted_at is not null then
      new.deleted_at := now();
      new.deleted_by := public.my_name();
    end if;
  else
    new.created_by := old.created_by;
    -- ночная очистка архива идёт без сотрудницы: автор последней правки остаётся прежним
    new.updated_by := coalesce(public.my_name(), old.updated_by);
    if new.deleted_at is null then
      new.deleted_by := null;                -- вернули из архива
    elsif old.deleted_at is null then
      new.deleted_at := now();               -- только что убрали: время по базе, не по браузеру
      new.deleted_by := public.my_name();
    else
      new.deleted_at := old.deleted_at;      -- уже в архиве: 30 дней не сдвигаются
      new.deleted_by := old.deleted_by;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.shop_products_staff() from public, anon, authenticated;

-- архив хранится 30 дней: добавленный в админке товар стирается, товар каталога получает отметку gone
create or replace function public.purge_product_archive() returns void
language sql security definer set search_path = public as $$
  delete from public.shop_products where not catalog and deleted_at < now() - interval '30 days';
  update public.shop_products set gone = true where catalog and not gone and deleted_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_product_archive() from public, anon, authenticated;
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('bb-purge-archive', '15 20 * * *', 'select public.purge_product_archive()'); -- 01:15 по Ташкенту
exception when others then
  raise notice 'Очистка архива по расписанию не включилась (%). Остальное работает.', sqlerrm;
end $$;

-- ——— заказы: кто и когда написал заметку ———
alter table public.orders add column if not exists note_at timestamptz;
alter table public.orders add column if not exists note_by text;
create or replace function public.orders_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_by := public.my_name();
  new.updated_at := now();
  if new.after_sale is distinct from old.after_sale then
    new.after_sale_by := case when new.after_sale is null then null else public.my_name() end;
  end if;
  if new.note is distinct from old.note then
    new.note_at := case when new.note is null then null else now() end;
    new.note_by := case when new.note is null then null else public.my_name() end;
  end if;
  return new;
end $$;
revoke execute on function public.orders_staff() from public, anon, authenticated;
-- посетитель не может прислать заказ с готовыми отметками сотрудниц
drop policy if exists "orders: submit" on public.orders;
create policy "orders: submit" on public.orders
  for insert to anon, authenticated
  with check (status = 'new' and note is null and note_at is null and note_by is null
              and updated_by is null and after_sale is null and after_sale_by is null);

-- ——— аналитика: избранное и что ищут на сайте ———
alter table public.events drop constraint if exists events_type_check;
alter table public.events add constraint events_type_check check (type in ('view', 'add', 'fav', 'search'));

-- кто менял запись: имя и время ставятся сами
create or replace function public.staff_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_by := public.my_name();
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.staff_stamp() from public, anon, authenticated;

-- ——— уведомления: колокольчик в шапке ———
create table if not exists public.news (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  tag         text not null default 'Новость' check (char_length(tag) <= 30),
  title       text not null check (char_length(title) between 1 and 120),
  text        text not null default '' check (char_length(text) <= 600),
  title_uz    text check (char_length(title_uz) <= 120),
  text_uz     text check (char_length(text_uz) <= 600),
  img         text check (char_length(img) <= 500),
  href        text check (char_length(href) <= 500),
  published   boolean not null default true,
  updated_by  text,
  updated_at  timestamptz
);
create index if not exists news_created on public.news (created_at desc);
alter table public.news enable row level security;
drop policy if exists "news: read published" on public.news;
create policy "news: read published" on public.news
  for select to anon, authenticated using (published or public.is_admin());
drop policy if exists "news: admin write" on public.news;
create policy "news: admin write" on public.news
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.news to anon, authenticated;
grant insert, update, delete on public.news to authenticated;
drop trigger if exists news_stamp on public.news;
create trigger news_stamp before insert or update on public.news for each row execute function public.staff_stamp();

-- ——— истории на главной ———
-- story — на 24 или 48 часов (expires_at), highlight — «Актуальное», не исчезает
create table if not exists public.stories (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  title       text not null check (char_length(title) between 1 and 24),
  title_uz    text check (char_length(title_uz) <= 24),
  slides      jsonb not null check (jsonb_typeof(slides) = 'array' and jsonb_array_length(slides) between 1 and 20),
  href        text check (char_length(href) <= 500),
  cta         text check (char_length(cta) <= 30),
  cta_uz      text check (char_length(cta_uz) <= 30),
  published   boolean not null default true,
  expires_at  timestamptz,
  kind        text not null default 'story' check (kind in ('story', 'highlight')),
  cover       text check (char_length(cover) <= 500),
  sort        integer not null default 0,
  updated_by  text,
  updated_at  timestamptz
);
create index if not exists stories_created on public.stories (created_at desc);
alter table public.stories enable row level security;
drop policy if exists "stories: read live" on public.stories;
create policy "stories: read live" on public.stories
  for select to anon, authenticated using ((published and (expires_at is null or expires_at > now())) or public.is_admin());
drop policy if exists "stories: admin write" on public.stories;
create policy "stories: admin write" on public.stories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.stories to anon, authenticated;
grant insert, update, delete on public.stories to authenticated;
drop trigger if exists stories_stamp on public.stories;
create trigger stories_stamp before insert or update on public.stories for each row execute function public.staff_stamp();

-- ——— настройки сайта: телефон, часы магазинов, лента сверху, «Новинки недели» (одна строка) ———
create table if not exists public.site_settings (
  id          smallint primary key default 1 check (id = 1),
  data        jsonb not null default '{}' check (jsonb_typeof(data) = 'object'),
  updated_by  text,
  updated_at  timestamptz
);
alter table public.site_settings enable row level security;
drop policy if exists "site_settings: read" on public.site_settings;
create policy "site_settings: read" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "site_settings: admin write" on public.site_settings;
create policy "site_settings: admin write" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;
drop trigger if exists site_settings_stamp on public.site_settings;
create trigger site_settings_stamp before insert or update on public.site_settings for each row execute function public.staff_stamp();

-- ——— пароли ———
-- Свой пароль сотрудница меняет в «Мой аккаунт». Забыла — жмёт «Забыли пароль?» на экране входа:
-- администратор (is_owner) видит просьбу и ставит новый. Писем нет: на логины @beautybrand.uz почта не приходит.
create extension if not exists pgcrypto with schema extensions;
alter table public.admins add column if not exists is_owner boolean not null default false;
update public.admins set is_owner = true where name = 'Малика';

create or replace function public.am_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_owner from public.admins where user_id = auth.uid()), false)
$$;
revoke execute on function public.am_owner() from public, anon;
grant execute on function public.am_owner() to authenticated;

create table if not exists public.password_requests (
  name        text primary key check (char_length(name) between 1 and 40),
  created_at  timestamptz not null default now()
);
alter table public.password_requests enable row level security;
revoke all on public.password_requests from anon, authenticated;
drop policy if exists "password_requests: owner read" on public.password_requests;
create policy "password_requests: owner read" on public.password_requests
  for select to authenticated using (public.am_owner());
grant select on public.password_requests to authenticated;

-- просьба принимается только от имени настоящей сотрудницы, по одной на каждую
create or replace function public.forgot_password(p_name text) returns void
language sql security definer set search_path = public as $$
  insert into public.password_requests (name)
  select name from public.admins where name = p_name limit 1
  on conflict (name) do update set created_at = now()
$$;
revoke execute on function public.forgot_password(text) from public;
grant execute on function public.forgot_password(text) to anon, authenticated;

create or replace function public.set_staff_password(p_name text, p_password text) returns void
language plpgsql security definer set search_path = public as $$
declare
  target uuid;
begin
  if not public.am_owner() then
    raise exception 'only owner' using errcode = '42501';
  end if;
  if char_length(coalesce(p_password, '')) < 8 then
    raise exception 'password too short' using errcode = '22023';
  end if;
  select user_id into target from public.admins where name = p_name limit 1;
  if target is null then
    raise exception 'no such staff' using errcode = 'P0002';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
   where id = target;
  delete from public.password_requests where name = p_name;
end $$;
revoke execute on function public.set_staff_password(text, text) from public, anon;
grant execute on function public.set_staff_password(text, text) to authenticated;

-- Администратор сама забыла пароль: выполните здесь одну строку со своим новым паролем (не короче 8 знаков):
--   update auth.users set encrypted_password = extensions.crypt('НОВЫЙ-ПАРОЛЬ', extensions.gen_salt('bf', 10)) where email = 'malika@beautybrand.uz';

-- API сразу видит новые таблицы и колонки
notify pgrst, 'reload schema';
