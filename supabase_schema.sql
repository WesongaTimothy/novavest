-- NovaVest prototype schema for Supabase (PostgreSQL)
-- Run in Supabase SQL Editor. RLS is enabled on every user-facing table.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset text not null check (asset in ('USDT','BTC')),
  network text not null check (network in ('TRC20','BITCOIN')),
  address text not null,
  label text,
  created_at timestamptz not null default now(),
  unique(user_id,asset,address)
);
create table if not exists public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset text not null check (asset in ('USDT','BTC')),
  network text not null check (network in ('TRC20','BITCOIN')),
  amount numeric(30,10) not null check(amount > 0),
  tx_hash text not null,
  sender_address text,
  status text not null default 'pending' check(status in ('pending','verified','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique(network,tx_hash)
);
create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset text not null check (asset in ('USDT','BTC')),
  network text not null check (network in ('TRC20','BITCOIN')),
  amount numeric(30,10) not null check(amount > 0),
  destination_address text not null,
  status text not null default 'pending' check(status in ('pending','approved','processing','completed','rejected')),
  tx_hash text,
  admin_note text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
-- Append-only ledger: use admin/service-role backend to post verified entries.
create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null check(entry_type in ('deposit_credit','withdrawal_debit','verified_earning','fee','adjustment')),
  asset text not null check(asset in ('USDT','BTC')),
  amount numeric(30,10) not null check(amount <> 0),
  source_table text,
  source_id uuid,
  description text,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references auth.users(id),
  action text not null,
  target_table text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.deposits enable row level security;
alter table public.withdrawals enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.admin_audit_log enable row level security;

create policy "profile read own" on public.profiles for select using(auth.uid()=id);
create policy "profile insert own" on public.profiles for insert with check(auth.uid()=id);
create policy "profile update own" on public.profiles for update using(auth.uid()=id) with check(auth.uid()=id);
create policy "wallets manage own" on public.wallets for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "deposits read own" on public.deposits for select using(auth.uid()=user_id);
create policy "deposit submit own" on public.deposits for insert with check(auth.uid()=user_id and status='pending');
create policy "withdrawals read own" on public.withdrawals for select using(auth.uid()=user_id);
create policy "withdrawal request own" on public.withdrawals for insert with check(auth.uid()=user_id and status='pending');
create policy "ledger read own" on public.ledger_entries for select using(auth.uid()=user_id);
-- No client policies for updating deposit/withdrawal statuses, ledger, or audit log.
-- Status changes and ledger posting must occur only through trusted admin/service-role server functions.
-- Never expose the Supabase service_role key in browser JavaScript.

-- Create profile automatically when a user registers.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,full_name) values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- NOTE: Admin roles and review endpoints should be implemented server-side (Edge Functions).
-- Do not grant browser users permission to write ledger_entries or approve their own requests.
