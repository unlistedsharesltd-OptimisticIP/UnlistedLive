-- Optimistic IP — Unlisted Shares Platform (Phase 1)
-- Run once in the Supabase SQL editor (or `supabase db push`). Safe to re-run.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Admins: only auth users listed here can write via the CMS (enforced by RLS).
-- Add an admin after creating the user in Supabase Auth:
--   insert into public.admin_users (user_id)
--   select id from auth.users where email = 'admin@example.com';
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Shares
-- financials:   [{ "label": "Revenue (FY25)", "value": "₹1,200 Cr" }, ...]
-- shareholding: [{ "category": "Promoters", "percent": 54.2 }, ...]
-- ---------------------------------------------------------------------------
create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  isin text unique,
  sector text not null,
  drhp_status text not null default 'not_filed'
    check (drhp_status in ('not_filed', 'filed', 'approved')),
  lot_size integer not null default 1 check (lot_size > 0),
  indicative_price numeric(14, 2) not null check (indicative_price >= 0),
  logo_url text,
  featured boolean not null default false,
  overview text not null default '',
  financials jsonb not null default '[]'::jsonb,
  shareholding jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.share_price_history (
  id bigint generated always as identity primary key,
  share_id uuid not null references public.shares (id) on delete cascade,
  price numeric(14, 2) not null check (price >= 0),
  recorded_at timestamptz not null default now()
);

create index if not exists share_price_history_share_idx
  on public.share_price_history (share_id, recorded_at);

-- ---------------------------------------------------------------------------
-- Knowledge Centre articles (content is Markdown)
-- ---------------------------------------------------------------------------
create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text not null default '',
  content text not null default '',
  cover_image_url text,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Leads (share enquiries, sell-ESOP enquiries, contact form)
-- ---------------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  enquiry_type text not null
    check (enquiry_type in ('share_enquiry', 'sell_esop', 'contact')),
  name text not null,
  phone text not null,
  email text,
  share_id uuid references public.shares (id) on delete set null,
  company_name text,
  quantity text,
  message text,
  source text,       -- e.g. ?source=moneycontrol-expo or utm_source
  page_path text
);

create index if not exists leads_created_idx on public.leads (created_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists shares_updated_at on public.shares;
create trigger shares_updated_at before update on public.shares
  for each row execute function public.set_updated_at();

drop trigger if exists articles_updated_at on public.articles;
create trigger articles_updated_at before update on public.articles
  for each row execute function public.set_updated_at();

-- Every new/changed indicative price is appended to the price history,
-- so the public chart updates without any extra app code.
create or replace function public.log_share_price()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- A price of 0 means "price on request" and is not charted.
  if new.indicative_price > 0
     and (tg_op = 'INSERT' or new.indicative_price is distinct from old.indicative_price) then
    insert into public.share_price_history (share_id, price)
    values (new.id, new.indicative_price);
  end if;
  return new;
end;
$$;

drop trigger if exists shares_log_price on public.shares;
create trigger shares_log_price after insert or update of indicative_price on public.shares
  for each row execute function public.log_share_price();

-- ---------------------------------------------------------------------------
-- Table privileges for the API roles. Newer Supabase projects do not grant
-- these automatically; RLS policies below still decide which rows each role
-- can actually see or change.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.shares, public.share_price_history, public.articles to anon;
grant insert on public.leads to anon;
grant select, insert, update, delete on public.shares, public.share_price_history, public.articles to authenticated;
grant select, insert, delete on public.leads to authenticated;
grant select on public.admin_users to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.shares enable row level security;
alter table public.share_price_history enable row level security;
alter table public.articles enable row level security;
alter table public.leads enable row level security;

-- admin_users: admins can see the list; managed via SQL only.
drop policy if exists "admins read admin_users" on public.admin_users;
create policy "admins read admin_users" on public.admin_users
  for select to authenticated using (public.is_admin());

-- shares: public read, admin write
drop policy if exists "public read shares" on public.shares;
create policy "public read shares" on public.shares
  for select to anon, authenticated using (true);
drop policy if exists "admin write shares" on public.shares;
create policy "admin write shares" on public.shares
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- price history: public read, admin write (trigger inserts as definer)
drop policy if exists "public read price history" on public.share_price_history;
create policy "public read price history" on public.share_price_history
  for select to anon, authenticated using (true);
drop policy if exists "admin write price history" on public.share_price_history;
create policy "admin write price history" on public.share_price_history
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- articles: public reads published only, admin full access
drop policy if exists "public read published articles" on public.articles;
create policy "public read published articles" on public.articles
  for select to anon, authenticated using (published or public.is_admin());
drop policy if exists "admin write articles" on public.articles;
create policy "admin write articles" on public.articles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- leads: anyone may submit (insert only), only admins can read/delete
drop policy if exists "public insert leads" on public.leads;
create policy "public insert leads" on public.leads
  for insert to anon, authenticated with check (true);
drop policy if exists "admin read leads" on public.leads;
create policy "admin read leads" on public.leads
  for select to authenticated using (public.is_admin());
drop policy if exists "admin delete leads" on public.leads;
create policy "admin delete leads" on public.leads
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Page views (built-in, cookie-free analytics). visitor_id is a random ID the
-- browser regenerates every day: no IP addresses or persistent identifiers.
-- ---------------------------------------------------------------------------
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null,
  visitor_id text not null,
  source text,          -- ?source= / utm_source tag
  referrer_host text,   -- external referrer domain, e.g. google.com
  country text,         -- ISO country code from the hosting edge
  device text check (device in ('mobile', 'tablet', 'desktop'))
);

create index if not exists page_views_created_idx on public.page_views (created_at desc);

alter table public.page_views enable row level security;
grant insert on public.page_views to anon;
grant select on public.page_views to authenticated;

drop policy if exists "public insert page views" on public.page_views;
create policy "public insert page views" on public.page_views
  for insert to anon with check (true);
drop policy if exists "admin read page views" on public.page_views;
create policy "admin read page views" on public.page_views
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Stock page template (rich share detail). Tables are stored as
-- { "columns": [...], "rows": [[label, v1, v2, ...], ...] } so they can be
-- pasted straight from a spreadsheet in the CMS.
-- ---------------------------------------------------------------------------
alter table public.shares add column if not exists depository text;            -- 'NSDL', 'CDSL', 'NSDL & CDSL'
alter table public.shares add column if not exists metrics jsonb not null default '{}'::jsonb;
  -- { face_value, book_value, shares_outstanding, eps_ttm, dividend_per_share,
  --   debt_equity, roe, roa, revenue_cr }
alter table public.shares add column if not exists statements jsonb not null default '{}'::jsonb;
  -- { annual: { income, balance, cashflow }, quarterly: { income, balance, cashflow } }
alter table public.shares add column if not exists shareholding_table jsonb;     -- rows = categories, columns = periods
alter table public.shares add column if not exists funding_table jsonb;          -- funding / allotment history
alter table public.shares add column if not exists about jsonb not null default '{}'::jsonb;
  -- { incorporated, headquarters, products, management, registrar, pan, website }
alter table public.shares add column if not exists annual_reports jsonb not null default '[]'::jsonb;  -- [{label: year, value: url}]
alter table public.shares add column if not exists announcements jsonb not null default '[]'::jsonb;   -- [{label: date, value: headline}]
alter table public.shares add column if not exists price_events jsonb not null default '[]'::jsonb;    -- [{label: date, value: event}]
alter table public.shares add column if not exists faqs jsonb not null default '[]'::jsonb;            -- [{label: question, value: answer}]

-- Carry the original single-snapshot shareholding into the new table format.
update public.shares
set shareholding_table = jsonb_build_object(
  'columns', jsonb_build_array('Category', 'Latest'),
  'rows', (select jsonb_agg(jsonb_build_array(e->>'category', e->>'percent')) from jsonb_array_elements(shareholding) e)
)
where shareholding_table is null and jsonb_array_length(shareholding) > 0;

-- Buy / sell intent on share enquiries.
alter table public.leads add column if not exists side text check (side in ('buy', 'sell'));

-- ---------------------------------------------------------------------------
-- Enable / disable shares, and allow a blank price or lot size ("on request").
-- ---------------------------------------------------------------------------
alter table public.shares add column if not exists enabled boolean not null default true;
alter table public.shares alter column indicative_price drop not null;
alter table public.shares alter column lot_size drop not null;

-- Disabled shares (and their price history) are visible to admins only.
drop policy if exists "public read shares" on public.shares;
create policy "public read shares" on public.shares
  for select to anon, authenticated using (enabled or public.is_admin());
drop policy if exists "public read price history" on public.share_price_history;
create policy "public read price history" on public.share_price_history
  for select to anon, authenticated using (
    exists (select 1 from public.shares s where s.id = share_id and (s.enabled or public.is_admin()))
  );

-- ---------------------------------------------------------------------------
-- Dashboard traffic totals, counted in the database so the admin dashboard
-- downloads a few KB instead of every page-view row. Runs with the caller's
-- rights, so only admins (RLS on page_views) see any numbers.
-- ---------------------------------------------------------------------------
create or replace function public.traffic_summary(p_days int default 30)
returns jsonb
language sql
stable
set search_path = public
as $$
  with v as (
    select path, visitor_id, country,
           coalesce(nullif(source, ''), nullif(referrer_host, ''), 'Direct') as src,
           coalesce(device, 'unknown') as dev,
           (created_at at time zone 'Asia/Kolkata')::date as day
    from public.page_views
    where created_at >= now() - make_interval(days => p_days)
  ),
  today as (select (now() at time zone 'Asia/Kolkata')::date as d)
  select jsonb_build_object(
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'views', views, 'visitors', visitors) order by day)
                       from (select day, count(*) as views, count(distinct visitor_id) as visitors from v group by day) d), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'views', views, 'visitors', visitors, 'viewsToday', views_today) order by views desc, path)
                       from (select path, count(*) as views, count(distinct (day, visitor_id)) as visitors,
                                    count(*) filter (where day = (select d from today)) as views_today
                             from v group by path) p), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', n) order by n desc)
                         from (select src as label, count(*) as n from v group by src order by n desc limit 6) s), '[]'::jsonb),
    'countries', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', n) order by n desc)
                           from (select country as label, count(*) as n from v group by country order by n desc limit 6) c), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'count', n) order by n desc)
                         from (select dev as label, count(*) as n from v group by dev order by n desc limit 6) x), '[]'::jsonb)
  );
$$;

grant execute on function public.traffic_summary(int) to authenticated;

-- ---------------------------------------------------------------------------
-- File uploads (share logos, annual reports). Public bucket: anyone can read a
-- file by its URL; only admins can upload, replace or delete. Max 20 MB a file.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'share-files', 'share-files', true, 20971520,
  array[
    'image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif',
    'application/pdf',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "share-files admin insert" on storage.objects;
create policy "share-files admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'share-files' and public.is_admin());

drop policy if exists "share-files admin update" on storage.objects;
create policy "share-files admin update" on storage.objects
  for update to authenticated using (bucket_id = 'share-files' and public.is_admin());

drop policy if exists "share-files admin delete" on storage.objects;
create policy "share-files admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'share-files' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Share URL redirects (SEO): old slugs of renamed shares point to the new
-- slug; slugs of disabled or deleted shares have new_slug = null and send
-- visitors to /shares. Maintained by a trigger, so admins do nothing.
-- ---------------------------------------------------------------------------
create table if not exists public.share_redirects (
  old_slug text primary key,
  new_slug text,
  created_at timestamptz not null default now()
);
alter table public.share_redirects enable row level security;
drop policy if exists "public read share redirects" on public.share_redirects;
create policy "public read share redirects" on public.share_redirects
  for select to anon, authenticated using (true);

create or replace function public.track_share_redirects()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    update share_redirects set new_slug = null where new_slug = old.slug;
    insert into share_redirects (old_slug, new_slug) values (old.slug, null)
      on conflict (old_slug) do update set new_slug = null;
    return old;
  end if;
  if tg_op = 'UPDATE' and new.slug <> old.slug then
    update share_redirects set new_slug = new.slug where new_slug = old.slug;
    insert into share_redirects (old_slug, new_slug) values (old.slug, new.slug)
      on conflict (old_slug) do update set new_slug = excluded.new_slug;
  end if;
  delete from share_redirects where old_slug = new.slug;
  if not new.enabled then
    insert into share_redirects (old_slug, new_slug) values (new.slug, null);
  end if;
  return new;
end $$;

drop trigger if exists shares_track_redirects on public.shares;
create trigger shares_track_redirects after insert or update of slug, enabled or delete on public.shares
  for each row execute function public.track_share_redirects();

-- Shares that are already disabled.
insert into public.share_redirects (old_slug, new_slug)
  select slug, null from public.shares where not enabled
  on conflict (old_slug) do nothing;
