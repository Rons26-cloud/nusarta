-- ============================================================
-- NUSARTA — Cybersecurity Hardening Migration
--
-- Idempotent migration safe to run on top of 001..20261212000001:
--   1. Hardens `budgets` RLS policy to verify `category_id` ownership
--      (matches `transactions` ownership checks from migration 003).
--   2. Restricts client UPDATE on `notifications` to `is_read` only,
--      preventing forged notification titles/bodies/types.
--   3. Restricts `feature_flags` and `institutions` SELECT policies
--      to `authenticated` users only (prevents anonymous enumeration).
-- ============================================================

-- 1. BUDGETS — verify category ownership on read/write
drop policy if exists "budgets_all_own" on public.budgets;
create policy "budgets_all_own" on public.budgets
  for all
  using (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  )
  with check (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  );

-- 2. NOTIFICATIONS — authenticated users may only toggle `is_read`
create or replace function public.guard_notifications_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if row(new.id, new.user_id, new.type, new.title, new.body, new.data, new.created_at)
       is distinct from
       row(old.id, old.user_id, old.type, old.title, old.body, old.data, old.created_at) then
      raise exception 'notifications_only_is_read_mutable' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_notifications_update on public.notifications;
create trigger guard_notifications_update
  before update on public.notifications
  for each row execute function public.guard_notifications_update();

-- 3. FEATURE FLAGS & INSTITUTIONS — require authenticated session
drop policy if exists "feature_flags_select" on public.feature_flags;
create policy "feature_flags_select" on public.feature_flags
  for select to authenticated using (true);

drop policy if exists "institutions_select_active" on public.institutions;
create policy "institutions_select_active" on public.institutions
  for select to authenticated using (is_active = true);

revoke all on public.feature_flags from anon;
revoke all on public.institutions from anon;
