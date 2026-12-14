-- ============================================================================
-- Samriddhi: Family Expense Tracker & AI Financial Auditor
-- Migration 001: Core Schema (Zero Admin Bypass Architecture)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Households
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Samriddhi Family',
  join_code text not null unique,
  monthly_budget_inr numeric(12,2) not null default 60000 check (monthly_budget_inr > 0),
  created_at timestamptz not null default now()
);

-- 2. Household Members (Strictly 4 slots: dad, mom, brother, me)
create table if not exists public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  role_slot text not null check (role_slot in ('dad', 'mom', 'brother', 'me')),
  display_name text not null,
  email text not null unique,
  pin_hash text,
  pin_failed_attempts integer not null default 0,
  pin_locked_until timestamptz,
  monthly_target_inr numeric(12,2) not null default 15000 check (monthly_target_inr > 0),
  avatar_color text not null default '#10b981',
  created_at timestamptz not null default now(),
  unique (household_id, role_slot)
);

-- 3. Private Expenses Ledger
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  amount_inr numeric(12,2) not null check (amount_inr > 0),
  category text not null check (category in ('food', 'travel', 'groceries', 'fuel', 'bills', 'other')),
  need_or_want text not null default 'need' check (need_or_want in ('need', 'want')),
  payment_mode text not null default 'upi' check (payment_mode in ('upi', 'cash', 'card', 'netbanking', 'other')),
  merchant text,
  note text,
  raw_input text,
  receipt_path text,
  spent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_expenses_member_spent_at
  on public.expenses (member_id, spent_at desc);

create index if not exists idx_expenses_household_spent_at
  on public.expenses (household_id, spent_at desc);

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- 4. OTP Access Requests (Server-managed only; never readable by clients)
create table if not exists public.access_otp_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  requester_id uuid not null references public.members(id) on delete cascade,
  target_member_id uuid not null references public.members(id) on delete cascade,
  otp_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  check (requester_id <> target_member_id)
);

-- 5. Temporary Read-Only View Grants (Session/Time-limited after OTP verification)
create table if not exists public.temp_view_grants (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  viewer_id uuid not null references public.members(id) on delete cascade,
  target_member_id uuid not null references public.members(id) on delete cascade,
  request_id uuid not null references public.access_otp_requests(id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (viewer_id <> target_member_id)
);

create index if not exists idx_temp_grants_lookup
  on public.temp_view_grants (viewer_id, target_member_id, expires_at)
  where revoked_at is null;

-- 6. Private AI Financial Coach History
create table if not exists public.ai_audit_messages (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  audit_flags jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_messages_member_created
  on public.ai_audit_messages (member_id, created_at asc);
