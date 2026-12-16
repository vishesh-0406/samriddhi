-- ============================================================================
-- Samriddhi: Expanded 17-Category Expense Taxonomy (Non-Destructive)
-- Migration 007: Update expenses.category CHECK constraint & overview RPC
-- ============================================================================

-- 1. Non-destructively expand expenses.category CHECK constraint
--    Keeps legacy keys ('food', 'bills', 'other') valid alongside all 17 canonical keys.
alter table public.expenses
  drop constraint if exists expenses_category_check;

alter table public.expenses
  add constraint expenses_category_check check (
    category in (
      'bills_and_utilities',
      'commute',
      'credit_card_bills',
      'entertainment',
      'fitness',
      'food_and_drinks',
      'groceries',
      'insurance',
      'medical',
      'miscellaneous',
      'shopping',
      'emis_and_loans',
      'education',
      'fuel',
      'household',
      'rent',
      'travel',
      -- Legacy keys retained for backward compatibility
      'food',
      'bills',
      'other'
    )
  );

-- 2. Helper to normalize legacy keys inside SQL aggregations
create or replace function public.normalize_expense_category(raw_cat text)
returns text
language sql
immutable
as $$
  select case raw_cat
    when 'food' then 'food_and_drinks'
    when 'bills' then 'bills_and_utilities'
    when 'other' then 'miscellaneous'
    else raw_cat
  end;
$$;

-- 3. Update get_household_overview to roll up all 17 categories cleanly
--    and include a full category_totals jsonb map per member/aggregate.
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
  category_totals jsonb,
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
    with base as (
      select
        m.id as member_id,
        m.role_slot,
        m.display_name,
        m.avatar_color,
        m.monthly_target_inr,
        m.has_budget_limit,
        e.id as expense_id,
        e.amount_inr,
        e.need_or_want,
        e.spent_at,
        public.normalize_expense_category(e.category) as norm_cat
      from public.members m
      left join public.expenses e
        on e.member_id = m.id
        and e.spent_at >= p_month_start
        and e.spent_at < p_month_end
      where m.household_id = v_household_id
    ),
    cat_agg as (
      select
        b.member_id,
        jsonb_object_agg(b.norm_cat, b.cat_sum) filter (where b.norm_cat is not null) as cat_json
      from (
        select member_id, norm_cat, sum(amount_inr) as cat_sum
        from base
        where expense_id is not null
        group by member_id, norm_cat
      ) b
      group by b.member_id
    )
    select
      b.member_id,
      b.role_slot,
      b.display_name,
      b.avatar_color,
      b.monthly_target_inr,
      b.has_budget_limit,
      false as is_anonymized_aggregate,
      coalesce(sum(b.amount_inr), 0) as total_spent_inr,
      coalesce(sum(b.amount_inr) filter (where b.need_or_want = 'need'), 0) as needs_total_inr,
      coalesce(sum(b.amount_inr) filter (where b.need_or_want = 'want'), 0) as wants_total_inr,
      coalesce(sum(b.amount_inr) filter (where b.norm_cat = 'food_and_drinks'), 0) as food_total_inr,
      coalesce(sum(b.amount_inr) filter (where b.norm_cat in ('commute', 'travel')), 0) as travel_total_inr,
      coalesce(sum(b.amount_inr) filter (where b.norm_cat = 'groceries'), 0) as groceries_total_inr,
      coalesce(sum(b.amount_inr) filter (where b.norm_cat = 'fuel'), 0) as fuel_total_inr,
      coalesce(sum(b.amount_inr) filter (where b.norm_cat in ('bills_and_utilities', 'credit_card_bills', 'emis_and_loans', 'rent', 'insurance')), 0) as bills_total_inr,
      coalesce(sum(b.amount_inr) filter (where b.norm_cat in ('miscellaneous', 'shopping', 'entertainment', 'fitness', 'medical', 'education', 'household')), 0) as other_total_inr,
      coalesce(ca.cat_json, '{}'::jsonb) as category_totals,
      count(distinct date_trunc('day', b.spent_at at time zone 'Asia/Kolkata')) filter (where b.expense_id is not null) as logging_days_count,
      count(b.expense_id) as expense_count
    from base b
    left join cat_agg ca on ca.member_id = b.member_id
    group by b.member_id, b.role_slot, b.display_name, b.avatar_color, b.monthly_target_inr, b.has_budget_limit, ca.cat_json
    order by array_position(array['me', 'brother', 'dad', 'mom'], b.role_slot);
  else
    return query
    with self_base as (
      select
        m.id as member_id,
        m.role_slot,
        m.display_name,
        m.avatar_color,
        m.monthly_target_inr,
        m.has_budget_limit,
        e.id as expense_id,
        e.amount_inr,
        e.need_or_want,
        e.spent_at,
        public.normalize_expense_category(e.category) as norm_cat
      from public.members m
      left join public.expenses e
        on e.member_id = m.id
        and e.spent_at >= p_month_start
        and e.spent_at < p_month_end
      where m.id = auth.uid()
    ),
    self_cat as (
      select jsonb_object_agg(norm_cat, cat_sum) filter (where norm_cat is not null) as cat_json
      from (
        select norm_cat, sum(amount_inr) as cat_sum
        from self_base
        where expense_id is not null
        group by norm_cat
      ) s
    ),
    others_base as (
      select
        e.id as expense_id,
        e.amount_inr,
        e.need_or_want,
        public.normalize_expense_category(e.category) as norm_cat
      from public.expenses e
      where e.household_id = v_household_id
        and e.member_id <> auth.uid()
        and e.spent_at >= p_month_start
        and e.spent_at < p_month_end
    ),
    others_cat as (
      select jsonb_object_agg(norm_cat, cat_sum) filter (where norm_cat is not null) as cat_json
      from (
        select norm_cat, sum(amount_inr) as cat_sum
        from others_base
        group by norm_cat
      ) o
    )
    select
      sb.member_id,
      sb.role_slot,
      sb.display_name,
      sb.avatar_color,
      sb.monthly_target_inr,
      sb.has_budget_limit,
      false as is_anonymized_aggregate,
      coalesce(sum(sb.amount_inr), 0) as total_spent_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.need_or_want = 'need'), 0) as needs_total_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.need_or_want = 'want'), 0) as wants_total_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.norm_cat = 'food_and_drinks'), 0) as food_total_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.norm_cat in ('commute', 'travel')), 0) as travel_total_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.norm_cat = 'groceries'), 0) as groceries_total_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.norm_cat = 'fuel'), 0) as fuel_total_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.norm_cat in ('bills_and_utilities', 'credit_card_bills', 'emis_and_loans', 'rent', 'insurance')), 0) as bills_total_inr,
      coalesce(sum(sb.amount_inr) filter (where sb.norm_cat in ('miscellaneous', 'shopping', 'entertainment', 'fitness', 'medical', 'education', 'household')), 0) as other_total_inr,
      coalesce((select cat_json from self_cat), '{}'::jsonb) as category_totals,
      count(distinct date_trunc('day', sb.spent_at at time zone 'Asia/Kolkata')) filter (where sb.expense_id is not null) as logging_days_count,
      count(sb.expense_id) as expense_count
    from self_base sb
    group by sb.member_id, sb.role_slot, sb.display_name, sb.avatar_color, sb.monthly_target_inr, sb.has_budget_limit

    union all

    select
      null::uuid as member_id,
      'other_members'::text as role_slot,
      'Rest of Household'::text as display_name,
      '#71717A'::text as avatar_color,
      0::numeric as monthly_target_inr,
      false as has_budget_limit,
      true as is_anonymized_aggregate,
      coalesce(sum(ob.amount_inr), 0) as total_spent_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.need_or_want = 'need'), 0) as needs_total_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.need_or_want = 'want'), 0) as wants_total_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.norm_cat = 'food_and_drinks'), 0) as food_total_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.norm_cat in ('commute', 'travel')), 0) as travel_total_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.norm_cat = 'groceries'), 0) as groceries_total_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.norm_cat = 'fuel'), 0) as fuel_total_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.norm_cat in ('bills_and_utilities', 'credit_card_bills', 'emis_and_loans', 'rent', 'insurance')), 0) as bills_total_inr,
      coalesce(sum(ob.amount_inr) filter (where ob.norm_cat in ('miscellaneous', 'shopping', 'entertainment', 'fitness', 'medical', 'education', 'household')), 0) as other_total_inr,
      coalesce((select cat_json from others_cat), '{}'::jsonb) as category_totals,
      0::bigint as logging_days_count,
      count(ob.expense_id) as expense_count
    from others_base ob;
  end if;
end;
$$;

grant execute on function public.normalize_expense_category(text) to authenticated, service_role;
grant execute on function public.get_household_overview(timestamptz, timestamptz) to authenticated;
