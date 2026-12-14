-- ============================================================================
-- Samriddhi: Privacy-Safe Household Aggregates & Public-Safe Member Directory
-- Migration 003: SECURITY DEFINER RPCs (Never exposes raw descriptions/emails)
-- ============================================================================

-- 1. Safe Member Profiles (Excludes email, pin_hash, and lockout fields)
create or replace function public.get_household_member_profiles()
returns table (
  id uuid,
  household_id uuid,
  role_slot text,
  display_name text,
  monthly_target_inr numeric,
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
begin
  select m.household_id into v_household_id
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
    m.avatar_color,
    (m.pin_hash is not null) as has_pin
  from public.members m
  where m.household_id = v_household_id
  order by array_position(array['dad', 'mom', 'brother', 'me'], m.role_slot);
end;
$$;

-- 2. Privacy-Safe Household Overview (Aggregated totals, category sums, Needs/Wants, & streaks)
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
begin
  select m.household_id into v_household_id
  from public.members m
  where m.id = auth.uid();

  if v_household_id is null then
    return;
  end if;

  return query
  select
    m.id as member_id,
    m.role_slot,
    m.display_name,
    m.avatar_color,
    m.monthly_target_inr,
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
  group by m.id, m.role_slot, m.display_name, m.avatar_color, m.monthly_target_inr
  order by array_position(array['dad', 'mom', 'brother', 'me'], m.role_slot);
end;
$$;

grant execute on function public.get_household_member_profiles() to authenticated;
grant execute on function public.get_household_overview(timestamptz, timestamptz) to authenticated;
