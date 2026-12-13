-- ============================================================
-- Schema Database Supabase — Web Order QR & Bot Telegram (v1.0)
-- Jalankan file ini di Supabase SQL Editor
-- ============================================================

create extension if not exists pgcrypto;

-- 1. Pengaturan Warung (Status Buka/Tutup)
create table if not exists public.settings (
  id boolean primary key default true check (id = true),
  is_open boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.settings (id, is_open)
values (true, true)
on conflict (id) do nothing;

-- 2. Katalog Menu
create table if not exists public.menus (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  category text not null check (category in ('Penyetan Utama', 'Lauk Tambahan', 'Minuman')),
  price integer not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Daftar Tambahan / Ekstra (untuk kustomisasi Penyetan Utama)
create table if not exists public.extras (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  price integer not null check (price >= 0),
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Counter Nomor Antrean Harian (Reset otomatis 00:00 WIB)
create table if not exists public.daily_counters (
  order_date date primary key,
  last_seq integer not null default 0
);

create or replace function public.next_order_code()
returns table(order_code text, order_date date)
language plpgsql
security definer
as $$
#variable_conflict use_column
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_seq integer;
begin
  insert into public.daily_counters (order_date, last_seq)
  values (v_today, 1)
  on conflict on constraint daily_counters_pkey
  do update set last_seq = public.daily_counters.last_seq + 1
  returning last_seq into v_seq;

  order_code := '#NA-' || lpad(v_seq::text, 3, '0');
  order_date := v_today;
  return next;
end;
$$;

-- 5. Pesanan (Orders)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null,
  order_date date not null default ((now() at time zone 'Asia/Jakarta')::date),
  service_type text not null check (service_type in ('dine_in', 'take_away')),
  customer_name text not null,
  table_number text,
  whatsapp_number text,
  payment_method text not null check (payment_method in ('qris', 'cash')),
  total_amount integer not null check (total_amount > 0),
  status text not null check (
    status in (
      'AWAITING_PAYMENT',
      'WAITING_CONFIRMATION',
      'COOKING',
      'READY',
      'REJECTED',
      'EXPIRED'
    )
  ),
  qris_payload text,
  expires_at timestamptz,
  telegram_messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_date, order_code)
);

create index if not exists idx_orders_order_date on public.orders (order_date);
create index if not exists idx_orders_order_code on public.orders (order_code);
create index if not exists idx_orders_status on public.orders (status);

-- 6. Item Pesanan (Order Items)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_code text not null,
  menu_name text not null,
  category text not null,
  unit_price integer not null,
  quantity integer not null check (quantity > 0),
  sambal text,
  spice_level text,
  extras jsonb not null default '[]'::jsonb,
  extras_total integer not null default 0,
  note text,
  subtotal integer not null
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);

-- 7. Tabel Publik Ringan untuk Realtime Status (Tanpa PII / Tanpa Nomor WA)
create table if not exists public.order_status_live (
  order_id uuid primary key references public.orders(id) on delete cascade,
  order_code text not null,
  status text not null,
  updated_at timestamptz not null default now()
);

create or replace function public.sync_order_status_live()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.order_status_live (order_id, order_code, status, updated_at)
  values (new.id, new.order_code, new.status, now())
  on conflict (order_id)
  do update set status = excluded.status, updated_at = excluded.updated_at;
  return new;
end;
$$;

drop trigger if exists trg_sync_order_status_live on public.orders;
create trigger trg_sync_order_status_live
after insert or update of status on public.orders
for each row execute function public.sync_order_status_live();

-- 8. Row Level Security (RLS)
-- Semua akses tulis dan baca data sensitif (termasuk whatsapp_number) dilakukan lewat Backend API (service_role).
alter table public.settings enable row level security;
alter table public.menus enable row level security;
alter table public.extras enable row level security;
alter table public.daily_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_live enable row level security;

-- Hanya tabel status ringan tanpa PII yang boleh dibaca untuk Supabase Realtime di browser pelanggan
drop policy if exists "Allow public read order_status_live" on public.order_status_live;
create policy "Allow public read order_status_live"
  on public.order_status_live
  for select
  using (true);

-- Aktifkan Realtime untuk order_status_live
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'order_status_live'
  ) then
    alter publication supabase_realtime add table public.order_status_live;
  end if;
end $$;
