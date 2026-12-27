"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Globe, Search } from "lucide-react";
import {
  WORLD_LANGUAGES,
  getAllWorldCountries,
  getAllWorldCurrencies,
  getBcp47Locale,
  type AppLanguageCode,
} from "@/lib/global-locale";
import { updateProfile } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function GlobalLocaleSwitcher() {
  const { user, data, localePrefs, updateLocalePrefs } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"currency" | "country" | "language">("currency");
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  const displayLocale = getBcp47Locale(localePrefs.language, localePrefs.country);
  const allCurrencies = useMemo(() => getAllWorldCurrencies(displayLocale), [displayLocale]);
  const allCountries = useMemo(() => getAllWorldCountries(displayLocale), [displayLocale]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const q = query.trim().toLowerCase();

  const filteredCurrencies = useMemo(() => {
    if (!q) return allCurrencies.slice(0, 60);
    return allCurrencies.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q),
    );
  }, [allCurrencies, q]);

  const filteredCountries = useMemo(() => {
    if (!q) return allCountries.slice(0, 60);
    return allCountries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.defaultCurrency.toLowerCase().includes(q),
    );
  }, [allCountries, q]);

  const filteredLanguages = useMemo(() => {
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.englishName.toLowerCase().includes(q) ||
        l.code.includes(q),
    );
  }, [q]);

  async function persistToProfile(next: {
    currency?: string;
    country?: string;
    language?: AppLanguageCode;
  }) {
    const merged = updateLocalePrefs(next);
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await updateProfile(client, user.id, {
          display_name: data.profile?.display_name ?? "",
          currency_code: merged.currency,
          country_code: merged.country,
          language_code: merged.language,
        });
      } catch {
        /* local preference already applied immediately */
      }
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Mata Uang, Negara & Bahasa"
        title="Mata Uang, Negara & Bahasa"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-semibold text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white"
      >
        <Globe aria-hidden="true" className="h-3.5 w-3.5 text-nusa-goldlight" />
        <span>{localePrefs.currency}</span>
        <span className="hidden text-[10px] uppercase text-[#B7CBBF] sm:inline">
          · {localePrefs.language}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pengaturan Global Negara, Mata Uang & Bahasa"
          className="fixed inset-x-3 top-16 z-[70] overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96"
        >
          <div className="border-b border-border bg-muted/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-display text-xs font-bold text-foreground">
                <Globe className="h-3.5 w-3.5 text-brand" />
                Mata Uang, Negara &amp; Bahasa
              </p>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-background p-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setTab("currency")}
                className={`rounded-lg py-1.5 ${
                  tab === "currency" ? "bg-nusa-primary text-white" : "text-muted-foreground"
                }`}
              >
                Mata Uang
              </button>
              <button
                type="button"
                onClick={() => setTab("country")}
                className={`rounded-lg py-1.5 ${
                  tab === "country" ? "bg-nusa-primary text-white" : "text-muted-foreground"
                }`}
              >
                Negara
              </button>
              <button
                type="button"
                onClick={() => setTab("language")}
                className={`rounded-lg py-1.5 ${
                  tab === "language" ? "bg-nusa-primary text-white" : "text-muted-foreground"
                }`}
              >
                Bahasa
              </button>
            </div>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  tab === "currency"
                    ? "Cari USD, IDR, EUR, JPY, SAR, GBP..."
                    : tab === "country"
                      ? "Cari Indonesia, Japan, USA, Saudi..."
                      : "Cari Indonesia, English, العربية, 日本語..."
                }
                className="w-full rounded-xl border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground outline-none focus:border-brand"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-2 text-xs" data-no-translate="true">
            {tab === "currency" &&
              filteredCurrencies.map((c) => {
                const active = c.code === localePrefs.currency;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      void persistToProfile({ currency: c.code });
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors ${
                      active ? "bg-nusa-primary/15 font-bold text-brand" : "hover:bg-muted"
                    }`}
                  >
                    <span className="truncate">
                      <strong>{c.code}</strong> · {c.name}
                    </span>
                    <span className="ml-2 shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                      {c.symbol}
                    </span>
                  </button>
                );
              })}

            {tab === "country" &&
              filteredCountries.map((c) => {
                const active = c.code === localePrefs.country;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      void persistToProfile({
                        country: c.code,
                        currency: c.defaultCurrency,
                        language: c.defaultLanguage,
                      });
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors ${
                      active ? "bg-nusa-primary/15 font-bold text-brand" : "hover:bg-muted"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-5 w-7 shrink-0 items-center justify-center rounded border border-border bg-muted font-mono text-[10px] font-bold uppercase text-foreground">
                        {c.code}
                      </span>
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="ml-2 shrink-0 text-[10px] text-muted-foreground">
                      {c.defaultCurrency}
                    </span>
                  </button>
                );
              })}

            {tab === "language" &&
              filteredLanguages.map((l) => {
                const active = l.code === localePrefs.language;
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      void persistToProfile({ language: l.code });
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors ${
                      active ? "bg-nusa-primary/15 font-bold text-brand" : "hover:bg-muted"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-5 w-7 shrink-0 items-center justify-center rounded border border-border bg-muted font-mono text-[10px] font-bold uppercase text-brand">
                        {l.code}
                      </span>
                      <strong className="truncate">{l.nativeName}</strong>
                    </span>
                    <span className="text-[10px] text-muted-foreground">{l.englishName}</span>
                  </button>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
