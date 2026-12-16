-- ============================================================================
-- Samriddhi: Refinements Migration
-- Migration 005: Flexible Budget Toggle + Admin-Only Member Visibility RPCs
-- ============================================================================

-- 1. Flexible monthly budget limit flag (allows "No Limit" mode anytime)
alter table public.members
  add column if not exists has_budget_limit boolean not null default true;

-- 2. Recreate get_household_member_profiles()
--    - Admin ('me' / Vishesh) sees all 4 household member profiles (for OTP request UI)
--    - Non-admins (Vignesh, Venkatesh, Madhavi) see ONLY their own profile
drop function if exists public.get_household_member_profiles();

create or replace function public.get_household_member_profiles()
returns table (
  id uuid,
  household_id uuid,
  role_slot text,
  display_name text,
  monthly_target_inr numeric,
  has_budget_limit boolean,
  avatar_color text,
  has_pin boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
  v_role_slot text;
begin
  select m.household_id, m.role_slot
  into v_household_id, v_role_slot
  from public.members m
  where m.id = auth.uid();

  if v_household_id is null then
    return;
  end if;

  return query
  select
    m.id,
    m.household_id,
    m.role_slot,
    m.display_name,
    m.monthly_target_inr,
    m.has_budget_limit,
    m.avatar_color,
    (m.pin_hash is not null) as has_pin
  from public.members m
  where m.household_id = v_household_id
    and (v_role_slot = 'me' or m.id = auth.uid())
  order by array_position(array['me', 'brother', 'dad', 'mom'], m.role_slot);
end;
$$;

-- 3. Recreate get_household_overview()
--    - Admin ('me' / Vishesh) gets per-member aggregate rows (for chart & OTP request cards)
--    - Non-admins get ONLY their own row + anonymized household aggregate row (never other members' names/icons)
drop function if exists public.get_household_overview(timestamptz, timestamptz);

create or replace function public.get_household_overview(
  p_month_start timestamptz default date_trunc('month', now()),
  p_month_end timestamptz default (date_trunc('month', now()) + interval '1 month')
)
returns table (
  member_id uuid,
  role_slot text,
  display_name text,
  avatar_color text,
  monthly_target_inr numeric,
  has_budget_limit boolean,
  is_anonymized_aggregate boolean,
  total_spent_inr numeric,
  needs_total_inr numeric,
  wants_total_inr numeric,
  food_total_inr numeric,
  travel_total_inr numeric,
  groceries_total_inr numeric,
  fuel_total_inr numeric,
  bills_total_inr numeric,
  other_total_inr numeric,
  logging_days_count bigint,
  expense_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
  v_role_slot text;
begin
  select m.household_id, m.role_slot
  into v_household_id, v_role_slot
  from public.members m
  where m.id = auth.uid();

  if v_household_id is null then
    return;
  end if;

  if v_role_slot = 'me' then
    return query
    select
      m.id as member_id,
      m.role_slot,
      m.display_name,
      m.avatar_color,
      m.monthly_target_inr,
      m.has_budget_limit,
      false as is_anonymized_aggregate,
      coalesce(sum(e.amount_inr), 0) as total_spent_inr,
      coalesce(sum(e.amount_inr) filter (where e.need_or_want = 'need'), 0) as needs_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.need_or_want = 'want'), 0) as wants_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'food'), 0) as food_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'travel'), 0) as travel_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'groceries'), 0) as groceries_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'fuel'), 0) as fuel_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'bills'), 0) as bills_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'other'), 0) as other_total_inr,
      count(distinct date_trunc('day', e.spent_at at time zone 'Asia/Kolkata')) filter (where e.id is not null) as logging_days_count,
      count(e.id) as expense_count
    from public.members m
    left join public.expenses e
      on e.member_id = m.id
      and e.spent_at >= p_month_start
      and e.spent_at < p_month_end
    where m.household_id = v_household_id
    group by m.id, m.role_slot, m.display_name, m.avatar_color, m.monthly_target_inr, m.has_budget_limit
    order by array_position(array['me', 'brother', 'dad', 'mom'], m.role_slot);
  else
    -- Non-admin: return caller's own row + 1 anonymized combined household remainder row
    return query
    select
      m.id as member_id,
      m.role_slot,
      m.display_name,
      m.avatar_color,
      m.monthly_target_inr,
      m.has_budget_limit,
      false as is_anonymized_aggregate,
      coalesce(sum(e.amount_inr), 0) as total_spent_inr,
      coalesce(sum(e.amount_inr) filter (where e.need_or_want = 'need'), 0) as needs_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.need_or_want = 'want'), 0) as wants_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'food'), 0) as food_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'travel'), 0) as travel_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'groceries'), 0) as groceries_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'fuel'), 0) as fuel_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'bills'), 0) as bills_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'other'), 0) as other_total_inr,
      count(distinct date_trunc('day', e.spent_at at time zone 'Asia/Kolkata')) filter (where e.id is not null) as logging_days_count,
      count(e.id) as expense_count
    from public.members m
    left join public.expenses e
      on e.member_id = m.id
      and e.spent_at >= p_month_start
      and e.spent_at < p_month_end
    where m.id = auth.uid()
    group by m.id, m.role_slot, m.display_name, m.avatar_color, m.monthly_target_inr, m.has_budget_limit

    union all

    select
      null::uuid as member_id,
      'other_members'::text as role_slot,
      'Rest of Household'::text as display_name,
      '#71717A'::text as avatar_color,
      0::numeric as monthly_target_inr,
      false as has_budget_limit,
      true as is_anonymized_aggregate,
      coalesce(sum(e.amount_inr), 0) as total_spent_inr,
      coalesce(sum(e.amount_inr) filter (where e.need_or_want = 'need'), 0) as needs_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.need_or_want = 'want'), 0) as wants_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'food'), 0) as food_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'travel'), 0) as travel_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'groceries'), 0) as groceries_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'fuel'), 0) as fuel_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'bills'), 0) as bills_total_inr,
      coalesce(sum(e.amount_inr) filter (where e.category = 'other'), 0) as other_total_inr,
      0::bigint as logging_days_count,
      count(e.id) as expense_count
    from public.expenses e
    where e.household_id = v_household_id
      and e.member_id <> auth.uid()
      and e.spent_at >= p_month_start
      and e.spent_at < p_month_end;
  end if;
end;
$$;

grant execute on function public.get_household_member_profiles() to authenticated;
grant execute on function public.get_household_overview(timestamptz, timestamptz) to authenticated;
