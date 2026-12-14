-- ============================================================================
-- Samriddhi: Privacy-First Row-Level Security (Zero Admin Bypass)
-- Migration 002: Strict Data Isolation & Private Receipt Storage
-- ============================================================================

-- Enable and force RLS on all tables
alter table public.households enable row level security;
alter table public.households force row level security;

alter table public.members enable row level security;
alter table public.members force row level security;

alter table public.expenses enable row level security;
alter table public.expenses force row level security;

alter table public.access_otp_requests enable row level security;
alter table public.access_otp_requests force row level security;

alter table public.temp_view_grants enable row level security;
alter table public.temp_view_grants force row level security;

alter table public.ai_audit_messages enable row level security;
alter table public.ai_audit_messages force row level security;

-- Helper: returns the caller's household_id without exposing other members' rows
create or replace function public.current_member_household_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select household_id from public.members where id = auth.uid() limit 1;
$$;

-- 1. HOUSEHOLDS
-- Members can view only their own household record.
drop policy if exists "households_select_own" on public.households;
create policy "households_select_own"
  on public.households for select
  using (id = public.current_member_household_id());

-- 2. MEMBERS (Strict self-only read so emails & pin_hash of other members are NEVER exposed)
drop policy if exists "members_select_self" on public.members;
create policy "members_select_self"
  on public.members for select
  using (id = auth.uid());

drop policy if exists "members_update_self" on public.members;
create policy "members_update_self"
  on public.members for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- 3. EXPENSES (Strict Isolation — NO Admin Bypass, even for 'me')
-- Read allowed ONLY for own expenses OR when an active, unrevoked, unexpired OTP grant exists.
drop policy if exists "expenses_select_own_or_otp_granted" on public.expenses;
create policy "expenses_select_own_or_otp_granted"
  on public.expenses for select
  using (
    member_id = auth.uid()
    or exists (
      select 1
      from public.temp_view_grants g
      where g.viewer_id = auth.uid()
        and g.target_member_id = expenses.member_id
        and g.revoked_at is null
        and g.expires_at > now()
    )
  );

-- Insert/Update/Delete strictly restricted to the owner (temp viewers are read-only)
drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own"
  on public.expenses for insert
  with check (
    member_id = auth.uid()
    and household_id = public.current_member_household_id()
  );

drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own"
  on public.expenses for update
  using (member_id = auth.uid())
  with check (member_id = auth.uid());

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own"
  on public.expenses for delete
  using (member_id = auth.uid());

-- 4. ACCESS OTP REQUESTS (Locked down completely from direct client access)
drop policy if exists "otp_requests_deny_all" on public.access_otp_requests;
create policy "otp_requests_deny_all"
  on public.access_otp_requests for all
  using (false)
  with check (false);

-- 5. TEMP VIEW GRANTS
-- Viewer and Target Member can see active grants; Target Member can revoke anytime.
drop policy if exists "temp_grants_select_parties" on public.temp_view_grants;
create policy "temp_grants_select_parties"
  on public.temp_view_grants for select
  using (viewer_id = auth.uid() or target_member_id = auth.uid());

drop policy if exists "temp_grants_revoke_by_target" on public.temp_view_grants;
create policy "temp_grants_revoke_by_target"
  on public.temp_view_grants for update
  using (target_member_id = auth.uid())
  with check (target_member_id = auth.uid());

-- 6. AI AUDIT MESSAGES (100% private — never shared even with OTP grants)
drop policy if exists "ai_messages_self_all" on public.ai_audit_messages;
create policy "ai_messages_self_all"
  on public.ai_audit_messages for all
  using (member_id = auth.uid())
  with check (member_id = auth.uid());

-- 7. PRIVATE STORAGE BUCKET FOR RECEIPTS
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

drop policy if exists "receipts_select_owner_or_granted" on storage.objects;
create policy "receipts_select_owner_or_granted"
  on storage.objects for select
  using (
    bucket_id = 'receipts'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.temp_view_grants g
        where g.viewer_id = auth.uid()
          and g.target_member_id::text = (storage.foldername(name))[1]
          and g.revoked_at is null
          and g.expires_at > now()
      )
    )
  );

drop policy if exists "receipts_insert_own" on storage.objects;
create policy "receipts_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "receipts_delete_own" on storage.objects;
create policy "receipts_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
