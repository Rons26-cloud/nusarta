"use client";

import { navItems } from "@nusarta/config";
import { cn } from "@nusarta/utils";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  Download,
  Globe,
  LogIn,
  Menu,
  Moon,
  Sun,
  UserPlus,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  GLOBAL_LOCALE_EVENT,
  WORLD_LANGUAGES,
  loadSavedGlobalLocale,
  setActiveGlobalLocale,
  type AppLanguageCode,
  type GlobalLocalePrefs,
} from "@/lib/global-locale";

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <button
      aria-label="Ganti mode tampilan"
      aria-pressed={mounted && resolvedTheme === "dark"}
      disabled={!mounted}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-muted sm:h-11 sm:w-11"
    >
      {mounted && resolvedTheme === "dark" ? (
        <Sun aria-hidden="true" className="h-4 w-4" />
      ) : (
        <Moon aria-hidden="true" className="h-4 w-4" />
      )}
    </button>
  );
}

function SiteLanguagePicker() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<AppLanguageCode>("id");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLang(loadSavedGlobalLocale().language);
    const onLocaleChange = (ev: Event) => {
      const detail = (ev as CustomEvent<GlobalLocalePrefs>).detail;
      setLang(detail?.language ?? loadSavedGlobalLocale().language);
    };
    window.addEventListener(GLOBAL_LOCALE_EVENT, onLocaleChange);
    return () => window.removeEventListener(GLOBAL_LOCALE_EVENT, onLocaleChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  const current = WORLD_LANGUAGES.find((l) => l.code === lang) ?? WORLD_LANGUAGES[0];

  function handleSelect(code: AppLanguageCode) {
    setActiveGlobalLocale({ language: code });
    setLang(code);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative" data-no-translate="true">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Pilih bahasa dunia"
        title={`${current.nativeName} (${WORLD_LANGUAGES.length} bahasa dunia)`}
        className="inline-flex h-9 items-center gap-1 rounded-xl border border-border px-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:h-11 sm:gap-1.5 sm:px-3"
      >
        <Globe aria-hidden="true" className="h-3.5 w-3.5 text-accent-foreground" />
        <span className="uppercase tracking-wide">{current.code}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("h-3 w-3 opacity-75 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="17 Bahasa Dunia"
          className="absolute right-0 top-12 z-[60] max-h-80 w-64 overflow-y-auto rounded-2xl border border-nusa-gold/30 bg-[#04241B] p-1.5 text-white shadow-2xl"
        >
          <p className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-nusa-goldlight">
            <Globe aria-hidden="true" className="h-3 w-3" />
            17 Bahasa Dunia · Worldwide
          </p>
          {WORLD_LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleSelect(item.code)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors",
                  active
                    ? "bg-nusa-gold/20 font-bold text-nusa-goldlight"
                    : "text-white/90 hover:bg-white/10",
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10 font-mono text-[10px] font-bold uppercase text-nusa-goldlight">
                    {item.code}
                  </span>
                  <span className="truncate">
                    <span className="block leading-tight">{item.nativeName}</span>
                    <span className="block text-[10px] text-[#9EB8AC]">{item.englishName}</span>
                  </span>
                </span>
                {active && <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-nusa-goldlight" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="site-header sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
      <nav
        className="nusarta-safe-x mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-1.5 sm:h-20 sm:px-6 lg:px-8"
        aria-label="Navigasi utama"
      >
        <Link
          href="/"
          aria-label="NUSARTA beranda"
          className="group flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-3"
        >
          <div className="relative h-9 w-9 shrink-0 sm:h-12 sm:w-12">
            <Image
              src="/nusarta02.webp"
              alt=""
              fill
              className="object-contain"
              sizes="(min-width: 640px) 48px, 36px"
            />
          </div>
          <span
            aria-hidden="true"
            data-no-translate="true"
            className="whitespace-nowrap text-lg font-black tracking-tighter text-foreground min-[380px]:text-xl sm:text-2xl"
          >
            NUS<span className="text-accent-foreground">A</span>RT
            <span className="text-accent-foreground">A</span>
          </span>
        </Link>

        <div className="hidden items-center gap-0 lg:flex xl:gap-1.5">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors xl:px-3.5",
                pathname === item.href
                  ? "text-accent-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/download"
            className={cn(
              "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors xl:px-3.5",
              pathname === "/download"
                ? "text-accent-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Download
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <SiteLanguagePicker />
          <ThemeToggle />
          <Link
            href="/login"
            className="hidden min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-border px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted lg:inline-flex"
          >
            <LogIn aria-hidden="true" className="h-4 w-4 text-brand" />
            Masuk
          </Link>
          <Link
            href="/register"
            className="hidden min-h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-nusa-gold px-4 py-2 text-sm font-semibold text-nusa-deepest shadow-sm transition-colors hover:bg-nusa-goldlight lg:inline-flex"
          >
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            Daftar Gratis
          </Link>
          <button
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-foreground sm:h-11 sm:w-11 lg:hidden"
          >
            {open ? (
              <X aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Menu aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-border bg-background lg:hidden"
          >
            <div className="space-y-1 px-5 py-4">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-3 py-2.5 text-sm font-medium",
                    pathname === item.href
                      ? "bg-nusa-primary/10 text-accent-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/download"
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium",
                  pathname === "/download"
                    ? "bg-nusa-primary/10 text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download Android / Web-APK
              </Link>
              <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-border pt-4">
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-4 py-2.5 text-center text-sm font-semibold text-foreground hover:bg-muted"
                >
                  <LogIn aria-hidden="true" className="h-4 w-4 text-brand" />
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2.5 text-center text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
                >
                  <UserPlus aria-hidden="true" className="h-4 w-4" />
                  Daftar Gratis
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
