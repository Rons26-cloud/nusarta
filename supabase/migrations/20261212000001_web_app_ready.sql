-- ============================================================
-- NUSARTA — Web & Multi-Platform Public Readiness Migration
--
-- Idempotent migration that can be run safely on top of 001..010:
--   1. Hardens `seed_default_categories(p_user_id)` so authenticated
--      callers can only seed their own categories (`auth.uid()`).
--   2. Enhances `handle_new_user()` trigger to persist `display_name`
--      from signup metadata and auto-seed default categories for
--      every new Web or Android user.
--   3. Ensures `seed_default_categories` is granted to `authenticated`.
-- ============================================================

create or replace function public.seed_default_categories(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
begin
  -- Allow database trigger / service role (v_caller is null) or self-only.
  if v_caller is not null and v_caller <> p_user_id then
    raise exception 'Forbidden: cannot seed categories for another user'
      using errcode = 'NUSA1';
  end if;

  insert into public.categories (user_id, name, kind, icon, color, is_default) values
    (p_user_id, 'Gaji',                 'income',  'salary',     '#0B6E4F', true),
    (p_user_id, 'Bisnis & Usaha',       'income',  'briefcase',  '#10A474', true),
    (p_user_id, 'Bonus & Hadiah',       'income',  'gift',       '#C7A24A', true),
    (p_user_id, 'Pemasukan Lainnya',    'income',  'plus',       '#5A6B66', true),
    (p_user_id, 'Makanan & Minuman',    'expense', 'restaurant', '#C0392B', true),
    (p_user_id, 'Transportasi',         'expense', 'car',        '#2980B9', true),
    (p_user_id, 'Belanja',              'expense', 'bag',        '#8E44AD', true),
    (p_user_id, 'Tagihan & Utilitas',   'expense', 'zap',        '#F39C12', true),
    (p_user_id, 'Tempat Tinggal',       'expense', 'home',       '#0B6E4F', true),
    (p_user_id, 'Kesehatan',            'expense', 'heart',      '#E74C3C', true),
    (p_user_id, 'Pendidikan',           'expense', 'book',       '#16A085', true),
    (p_user_id, 'Hiburan',              'expense', 'film',       '#9B59B6', true),
    (p_user_id, 'Langganan',            'expense', 'repeat',     '#7F8C8D', true),
    (p_user_id, 'Pengeluaran Lainnya',  'expense', 'ellipsis',   '#5A6B66', true)
  on conflict (user_id, name) do nothing;
end;
$$;

revoke all on function public.seed_default_categories(uuid) from public;
grant execute on function public.seed_default_categories(uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
begin
  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');

  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, v_display_name)
  on conflict (id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        display_name = coalesce(public.profiles.display_name, excluded.display_name);

  insert into public.app_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  perform public.seed_default_categories(new.id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
