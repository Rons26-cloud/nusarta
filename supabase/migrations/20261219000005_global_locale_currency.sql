-- NUSARTA Worldwide Multi-Currency, Country & Multi-Language Support
-- Allows all ISO-4217 3-letter currencies, ISO-3166-1 countries, and ISO-639-1 languages.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT 'ID',
  ADD COLUMN IF NOT EXISTS language_code TEXT NOT NULL DEFAULT 'id';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_country_code_iso2_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_country_code_iso2_chk
      CHECK (country_code ~ '^[A-Z]{2}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_language_code_iso_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_language_code_iso_chk
      CHECK (language_code ~ '^[a-z]{2}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_currency_code_iso3_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_currency_code_iso3_chk
      CHECK (currency_code ~ '^[A-Z]{3}$');
  END IF;
END $$;
