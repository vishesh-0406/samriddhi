-- ============================================================================
-- Samriddhi: Private Per-Member Savings & Wealth Vault
-- Migration 006: savings_entries table, strict Zero-Admin-Bypass RLS & grants
-- ============================================================================

create table if not exists public.savings_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  amount_inr numeric(12,2) not null check (amount_inr > 0),
  bucket text not null check (bucket in ('budget_surplus', 'stocks_mf', 'gold', 'fd_corpus', 'emergency', 'other')),
  title text not null,
  note text,
  surplus_month text,
  saved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_savings_entries_member_saved_at
  on public.savings_entries (member_id, saved_at desc);

-- Prevent locking the same month's budget surplus twice for the same member
create unique index if not exists idx_savings_unique_surplus_month
  on public.savings_entries (member_id, surplus_month)
  where bucket = 'budget_surplus' and surplus_month is not null;

drop trigger if exists trg_savings_entries_updated_at on public.savings_entries;
create trigger trg_savings_entries_updated_at
  before update on public.savings_entries
  for each row execute function public.set_updated_at();

-- Enable & Force RLS (Strict Isolation — Zero Admin Bypass)
alter table public.savings_entries enable row level security;
alter table public.savings_entries force row level security;

drop policy if exists "savings_select_own_or_otp_granted" on public.savings_entries;
create policy "savings_select_own_or_otp_granted"
  on public.savings_entries for select
  using (
    member_id = auth.uid()
    or exists (
      select 1
      from public.temp_view_grants g
      where g.viewer_id = auth.uid()
        and g.target_member_id = savings_entries.member_id
        and g.revoked_at is null
        and g.expires_at > now()
    )
  );

drop policy if exists "savings_insert_own" on public.savings_entries;
create policy "savings_insert_own"
  on public.savings_entries for insert
  with check (
    member_id = auth.uid()
    and household_id = public.current_member_household_id()
  );

drop policy if exists "savings_update_own" on public.savings_entries;
create policy "savings_update_own"
  on public.savings_entries for update
  using (member_id = auth.uid())
  with check (member_id = auth.uid());

drop policy if exists "savings_delete_own" on public.savings_entries;
create policy "savings_delete_own"
  on public.savings_entries for delete
  using (member_id = auth.uid());

-- PostgreSQL Role Grants
grant select, insert, update, delete on public.savings_entries to authenticated;
grant all on public.savings_entries to service_role;
