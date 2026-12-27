"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  getAllWorldCurrencies,
  getBcp47Locale,
  type WorldCurrency,
} from "@/lib/global-locale";

const POPULAR_CODES = ["IDR", "USD", "SGD", "MYR", "EUR", "GBP", "JPY", "AUD", "SAR", "AED", "CNY"];

export interface SearchableCurrencyPickerProps {
  id?: string;
  value: string;
  onChange: (code: string) => void;
  locale?: string;
  currencies?: WorldCurrency[];
  placeholder?: string;
  compact?: boolean;
  ariaLabel?: string;
}

/**
 * Reusable mobile-first searchable currency picker (160+ ISO-4217 world currencies).
 * - Quick popular currency chips at top for 1-tap selection
 * - Instant search by code, currency name, or symbol (e.g. "IDR", "Ringgit", "Yen", "$")
 * - Bottom-sheet style on mobile (<640px) and clean anchored popover on desktop
 */
export function SearchableCurrencyPicker({
  id,
  value,
  onChange,
  locale,
  currencies,
  placeholder = "Cari mata uang (IDR, USD, Ringgit, Yen...)",
  compact = false,
  ariaLabel = "Pilih mata uang",
}: SearchableCurrencyPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const list = useMemo(
    () => currencies ?? getAllWorldCurrencies(locale ?? getBcp47Locale("id", "ID")),
    [currencies, locale],
  );

  const selected = useMemo(
    () => list.find((c) => c.code === value.toUpperCase()) ?? { code: value.toUpperCase(), name: value.toUpperCase(), symbol: value.toUpperCase() },
    [list, value],
  );

  const popular = useMemo(
    () =>
      POPULAR_CODES.map((code) => list.find((c) => c.code === code)).filter(
        (c): c is WorldCurrency => Boolean(c),
      ),
    [list],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q),
    );
  }, [list, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => searchRef.current?.focus(), 40);
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function handleSelect(code: string) {
    onChange(code);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative w-full min-w-0" data-no-translate="true">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background text-left text-foreground transition-colors hover:border-brand focus:border-brand focus:outline-none ${
          compact ? "min-h-10 px-3 py-2 text-xs" : "min-h-11 px-3.5 py-2.5 text-sm"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-nusa-primary/12 px-1.5 py-0.5 font-mono text-[11px] font-bold text-brand">
            {selected.code}
          </span>
          <span className="truncate font-medium">
            {selected.name}
            {selected.symbol && selected.symbol !== selected.code ? ` (${selected.symbol})` : ""}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-[1px] sm:hidden"
          />
          <div
            role="dialog"
            aria-label="Pencarian Mata Uang"
            className="fixed inset-x-3 bottom-3 z-[75] flex max-h-[75dvh] flex-col overflow-hidden rounded-3xl border border-border bg-card text-foreground shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-1.5 sm:max-h-96 sm:w-full sm:min-w-[290px] sm:rounded-2xl"
          >
            {/* Header + Instant Search Input */}
            <div className="border-b border-border bg-muted/40 p-3">
              <div className="mb-2 flex items-center justify-between gap-2 sm:hidden">
                <p className="font-display text-sm font-bold text-foreground">
                  Pilih Mata Uang ({list.length}+)
                </p>
                <button
                  type="button"
                  aria-label="Tutup pemilih mata uang"
                  onClick={() => setOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={placeholder}
                  className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-8 text-sm text-foreground outline-none focus:border-brand"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Popular Chips when search is empty */}
              {!query.trim() && popular.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {popular.map((p) => {
                    const active = p.code === selected.code;
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => handleSelect(p.code)}
                        className={`rounded-lg px-2 py-1 font-mono text-[11px] font-bold transition-colors ${
                          active
                            ? "bg-nusa-primary text-white"
                            : "border border-border bg-background text-foreground hover:border-brand"
                        }`}
                      >
                        {p.code}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Scrollable Filtered Currency Results */}
            <div role="listbox" aria-label="Daftar Mata Uang" className="flex-1 overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                  Mata uang &ldquo;{query}&rdquo; tidak ditemukan.
                </p>
              ) : (
                filtered.map((c) => {
                  const active = c.code === selected.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handleSelect(c.code)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                        active
                          ? "bg-nusa-primary/12 font-bold text-brand"
                          : "text-foreground hover:bg-muted"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="inline-flex w-11 shrink-0 items-center justify-center rounded-md border border-border bg-background py-0.5 font-mono text-[11px] font-bold">
                          {c.code}
                        </span>
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span>{c.symbol}</span>
                        {active && <Check className="h-3.5 w-3.5 text-brand" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
