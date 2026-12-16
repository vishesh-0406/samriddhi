-- ============================================================================
-- Samriddhi: Reclassify Legacy 'other' Rows Safely
-- Migration 008: Promote book/tuition/fee rows to 'education' ('need') and
--                map remaining 'other' rows to 'miscellaneous' ('want').
-- ============================================================================

-- 1. Re-map legacy 'other' (and any misclassified miscellaneous) educational items to 'education' / 'need'
update public.expenses
set category = 'education',
    need_or_want = 'need'
where category in ('other', 'miscellaneous')
  and coalesce(note, '') || ' ' || coalesce(merchant, '') ~* '\m(book|books|textbook|notebook|notebooks|stationery|tuition|course|exam|fees)\M';

-- 2. Map remaining legacy 'other' rows to 'miscellaneous' with need_or_want = 'want'
update public.expenses
set category = 'miscellaneous',
    need_or_want = 'want'
where category = 'other';
