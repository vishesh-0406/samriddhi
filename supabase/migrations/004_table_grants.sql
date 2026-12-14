-- ============================================================================
-- Samriddhi: PostgreSQL Role Privileges (Required for Supabase PostgREST + RLS)
-- Migration 004: Grant table & function privileges while RLS enforces isolation
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Service role (server-side API routes only)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;

-- Authenticated users (strictly gated by RLS policies in 002_rls_policies.sql)
grant select on public.households to authenticated;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, update on public.temp_view_grants to authenticated;
grant select, insert, update, delete on public.ai_audit_messages to authenticated;

grant execute on function public.current_member_household_id() to authenticated, service_role;
grant execute on function public.get_household_member_profiles() to authenticated;
grant execute on function public.get_household_overview(timestamptz, timestamptz) to authenticated;

-- Explicitly ensure anon & authenticated cannot touch access_otp_requests directly
revoke all on public.access_otp_requests from anon, authenticated;
