-- ============================================================
-- NOVAVEST DATABASE
-- Supabase / PostgreSQL
-- Customer accounts, wallets, deposits, withdrawals,
-- transaction ledger, administrator access and audit logging.
--
-- IMPORTANT:
-- 1. Never put the Supabase service_role key in frontend code.
-- 2. Financial approvals must be performed by trusted backend
--    functions, not by browser JavaScript.
-- 3. Review existing table definitions before applying this
--    to a database that already contains customer records.
-- ============================================================

-- ------------------------------------------------------------
-- 1. EXTENSIONS
-- ------------------------------------------------------------

create extension if not exists pgcrypto;


-- ------------------------------------------------------------
-- 2. CUSTOMER PROFILES
-- ------------------------------------------------------------

create table if not exists public.profiles (
    id uuid primary key
        references auth.users(id) on delete restrict,

    full_name text,

    created_at timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 3. ADMINISTRATOR ALLOWLIST
-- Add administrator AUTH USER IDs here after registration.
-- Do not allow customers to insert themselves as administrators.
-- ------------------------------------------------------------

create table if not exists public.novavest_admins (
    user_id uuid primary key
        references auth.users(id) on delete restrict,

    created_at timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 4. CUSTOMER WALLETS
-- ------------------------------------------------------------

create table if not exists public.wallets (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete restrict,

    asset text not null
        check (asset in ('USDT', 'BTC')),

    network text not null
        check (network in ('TRC20', 'BITCOIN')),

    address text not null,

    label text,

    created_at timestamptz not null default now(),

    unique (user_id, asset, address),

    check (
        (asset = 'USDT' and network = 'TRC20')
        or
        (asset = 'BTC' and network = 'BITCOIN')
    )
);


-- ------------------------------------------------------------
-- 5. DEPOSIT REQUESTS
-- Customers can submit pending requests.
-- Only trusted backend functions can verify or reject them.
-- ------------------------------------------------------------

create table if not exists public.deposits (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete restrict,

    asset text not null
        check (asset in ('USDT', 'BTC')),

    network text not null
        check (network in ('TRC20', 'BITCOIN')),

    amount numeric(30,10) not null
        check (amount > 0),

    tx_hash text not null,

    sender_address text,

    status text not null default 'pending'
        check (status in ('pending', 'verified', 'rejected')),

    admin_note text,

    created_at timestamptz not null default now(),

    reviewed_at timestamptz,

    unique (network, tx_hash),

    check (
        (asset = 'USDT' and network = 'TRC20')
        or
        (asset = 'BTC' and network = 'BITCOIN')
    )
);


-- ------------------------------------------------------------
-- 6. WITHDRAWAL REQUESTS
-- Customers can submit pending requests.
-- Approval and completion are backend-controlled.
-- ------------------------------------------------------------

create table if not exists public.withdrawals (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete restrict,

    asset text not null
        check (asset in ('USDT', 'BTC')),

    network text not null
        check (network in ('TRC20', 'BITCOIN')),

    amount numeric(30,10) not null
        check (amount > 0),

    destination_address text not null,

    status text not null default 'pending'
        check (
            status in (
                'pending',
                'approved',
                'processing',
                'completed',
                'rejected'
            )
        ),

    tx_hash text,

    admin_note text,

    created_at timestamptz not null default now(),

    processed_at timestamptz,

    check (
        (asset = 'USDT' and network = 'TRC20')
        or
        (asset = 'BTC' and network = 'BITCOIN')
    )
);


-- ------------------------------------------------------------
-- 7. APPEND-ONLY FINANCIAL LEDGER
-- Only trusted backend functions should write ledger entries.
--
-- Positive amounts:
--   deposit_credit
--   verified_earning
--
-- Negative amounts:
--   withdrawal_debit
--   fee
--
-- adjustment can be positive or negative.
-- ------------------------------------------------------------

create table if not exists public.ledger_entries (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        references auth.users(id) on delete restrict,

    entry_type text not null
        check (
            entry_type in (
                'deposit_credit',
                'withdrawal_debit',
                'verified_earning',
                'fee',
                'adjustment'
            )
        ),

    asset text not null
        check (asset in ('USDT', 'BTC')),

    amount numeric(30,10) not null
        check (amount <> 0),

    source_table text,

    source_id uuid,

    description text,

    created_at timestamptz not null default now(),

    constraint ledger_amount_direction_check check (
        (
            entry_type in ('deposit_credit', 'verified_earning')
            and amount > 0
        )
        or
        (
            entry_type in ('withdrawal_debit', 'fee')
            and amount < 0
        )
        or
        entry_type = 'adjustment'
    )
);


-- Add the ledger direction constraint to an existing table
-- without deleting or rewriting existing entries.
do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conname = 'ledger_amount_direction_check'
          and conrelid = 'public.ledger_entries'::regclass
    ) then
        alter table public.ledger_entries
        add constraint ledger_amount_direction_check
        check (
            (
                entry_type in ('deposit_credit', 'verified_earning')
                and amount > 0
            )
            or
            (
                entry_type in ('withdrawal_debit', 'fee')
                and amount < 0
            )
            or
            entry_type = 'adjustment'
        ) not valid;
    end if;
end;
$$;


-- ------------------------------------------------------------
-- 8. ADMINISTRATOR AUDIT LOG
-- ------------------------------------------------------------

create table if not exists public.admin_audit_log (
    id uuid primary key default gen_random_uuid(),

    admin_user_id uuid
        references auth.users(id) on delete restrict,

    action text not null,

    target_table text not null,

    target_id uuid,

    details jsonb not null default '{}'::jsonb,

    created_at timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 9. INDEXES
-- ------------------------------------------------------------

create index if not exists idx_wallets_user
    on public.wallets(user_id);

create index if not exists idx_deposits_user
    on public.deposits(user_id);

create index if not exists idx_deposits_status
    on public.deposits(status);

create index if not exists idx_deposits_created
    on public.deposits(created_at desc);

create index if not exists idx_withdrawals_user
    on public.withdrawals(user_id);

create index if not exists idx_withdrawals_status
    on public.withdrawals(status);

create index if not exists idx_withdrawals_created
    on public.withdrawals(created_at desc);

create index if not exists idx_ledger_user_asset
    on public.ledger_entries(user_id, asset);

create index if not exists idx_ledger_created
    on public.ledger_entries(created_at desc);

create index if not exists idx_audit_created
    on public.admin_audit_log(created_at desc);


-- ------------------------------------------------------------
-- 10. ENABLE ROW LEVEL SECURITY
-- ------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.novavest_admins enable row level security;
alter table public.wallets enable row level security;
alter table public.deposits enable row level security;
alter table public.withdrawals enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.admin_audit_log enable row level security;


-- ------------------------------------------------------------
-- 11. SECURE ADMINISTRATOR CHECK
-- The function checks the authenticated user's ID against
-- the administrator allowlist.
-- ------------------------------------------------------------

create or replace function public.is_novavest_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.novavest_admins a
        where a.user_id = (select auth.uid())
    );
$$;

revoke all on function public.is_novavest_admin() from public;
grant execute on function public.is_novavest_admin()
    to authenticated;


-- ------------------------------------------------------------
-- 12. REMOVE OLD POLICIES
-- This avoids duplicate-policy errors when applying the script.
-- ------------------------------------------------------------

drop policy if exists "profile read own"
    on public.profiles;

drop policy if exists "profile insert own"
    on public.profiles;

drop policy if exists "profile update own"
    on public.profiles;

drop policy if exists "profile admin read"
    on public.profiles;

drop policy if exists "wallets manage own"
    on public.wallets;

drop policy if exists "wallets read own"
    on public.wallets;

drop policy if exists "wallets insert own"
    on public.wallets;

drop policy if exists "wallets delete own"
    on public.wallets;

drop policy if exists "wallets admin read"
    on public.wallets;

drop policy if exists "deposits read own"
    on public.deposits;

drop policy if exists "deposit submit own"
    on public.deposits;

drop policy if exists "deposits admin read"
    on public.deposits;

drop policy if exists "withdrawals read own"
    on public.withdrawals;

drop policy if exists "withdrawal request own"
    on public.withdrawals;

drop policy if exists "withdrawals admin read"
    on public.withdrawals;

drop policy if exists "ledger read own"
    on public.ledger_entries;

drop policy if exists "ledger admin read"
    on public.ledger_entries;

drop policy if exists "admins read own"
    on public.novavest_admins;

drop policy if exists "audit admin read"
    on public.admin_audit_log;


-- ------------------------------------------------------------
-- 13. PROFILE POLICIES
-- ------------------------------------------------------------

create policy "profile read own"
on public.profiles
for select
to authenticated
using ((select auth.uid()) = id);

create policy "profile update own"
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "profile admin read"
on public.profiles
for select
to authenticated
using (public.is_novavest_admin());


-- ------------------------------------------------------------
-- 14. ADMIN ALLOWLIST POLICIES
-- Administrators can read their own allowlist record.
-- No browser user can add, update or delete administrator rows.
-- ------------------------------------------------------------

create policy "admins read own"
on public.novavest_admins
for select
to authenticated
using ((select auth.uid()) = user_id);


-- ------------------------------------------------------------
-- 15. WALLET POLICIES
-- Customers can read, insert and delete their own wallets.
-- They cannot change ownership or other users' wallets.
-- ------------------------------------------------------------

create policy "wallets read own"
on public.wallets
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "wallets insert own"
on public.wallets
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "wallets delete own"
on public.wallets
for delete
to authenticated
using ((select auth.uid()) = user_id);

create policy "wallets admin read"
on public.wallets
for select
to authenticated
using (public.is_novavest_admin());


-- ------------------------------------------------------------
-- 16. DEPOSIT POLICIES
-- Customers can only read their own deposits and submit requests.
-- Admin review is performed by trusted backend functions.
-- ------------------------------------------------------------

create policy "deposits read own"
on public.deposits
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "deposit submit own"
on public.deposits
for insert
to authenticated
with check (
    (select auth.uid()) = user_id
    and status = 'pending'
);

create policy "deposits admin read"
on public.deposits
for select
to authenticated
using (public.is_novavest_admin());


-- ------------------------------------------------------------
-- 17. WITHDRAWAL POLICIES
-- Customers can only read their own requests and submit
-- new pending withdrawal requests.
-- ------------------------------------------------------------

create policy "withdrawals read own"
on public.withdrawals
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "withdrawal request own"
on public.withdrawals
for insert
to authenticated
with check (
    (select auth.uid()) = user_id
    and status = 'pending'
);

create policy "withdrawals admin read"
on public.withdrawals
for select
to authenticated
using (public.is_novavest_admin());


-- ------------------------------------------------------------
-- 18. LEDGER POLICIES
-- Ledger entries are read-only to browser users.
-- ------------------------------------------------------------

create policy "ledger read own"
on public.ledger_entries
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "ledger admin read"
on public.ledger_entries
for select
to authenticated
using (public.is_novavest_admin());


-- ------------------------------------------------------------
-- 19. AUDIT LOG POLICIES
-- Administrators can read audit records.
-- Browser users cannot write or delete audit records.
-- ------------------------------------------------------------

create policy "audit admin read"
on public.admin_audit_log
for select
to authenticated
using (public.is_novavest_admin());


-- ------------------------------------------------------------
-- 20. DATABASE PRIVILEGES
-- RLS policies control which rows are visible.
-- Column privileges further restrict what customers can submit.
-- ------------------------------------------------------------

revoke all on public.profiles from anon, authenticated;
revoke all on public.novavest_admins from anon, authenticated;
revoke all on public.wallets from anon, authenticated;
revoke all on public.deposits from anon, authenticated;
revoke all on public.withdrawals from anon, authenticated;
revoke all on public.ledger_entries from anon, authenticated;
revoke all on public.admin_audit_log from anon, authenticated;


-- Profiles: read and update only full_name.
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;


-- Admin allowlist: read only.
grant select on public.novavest_admins to authenticated;


-- Wallets: read, insert selected fields, and delete own wallet.
grant select, delete on public.wallets to authenticated;
grant insert (user_id, asset, network, address, label)
    on public.wallets to authenticated;


-- Deposits: customers cannot supply review fields or status.
grant select on public.deposits to authenticated;
grant insert (user_id, asset, network, amount, tx_hash, sender_address)
    on public.deposits to authenticated;


-- Withdrawals: customers cannot supply approval fields or status.
grant select on public.withdrawals to authenticated;
grant insert (user_id, asset, network, amount, destination_address)
    on public.withdrawals to authenticated;


-- Ledger: read only.
grant select on public.ledger_entries to authenticated;


-- Audit log: read only for administrators under RLS.
grant select on public.admin_audit_log to authenticated;


-- ------------------------------------------------------------
-- 21. AUTOMATIC PROFILE CREATION
-- Create a profile when a new Supabase Auth user registers.
-- ------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id, full_name)
    values (
        new.id,
        coalesce(new.raw_user_meta_data ->> 'full_name', '')
    )
    on conflict (id) do nothing;

    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute procedure public.handle_new_user();


-- ------------------------------------------------------------
-- 22. COMPLETE
-- ------------------------------------------------------------

notify pgrst, 'reload schema';

-- Expected:
-- Tables: profiles, novavest_admins, wallets, deposits,
--         withdrawals, ledger_entries, admin_audit_log.
-- RLS: enabled on all seven tables.
-- Browser: cannot approve deposits, approve withdrawals,
--          write ledger entries, or write audit records.
-- ------------------------------------------------------------
