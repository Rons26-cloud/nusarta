"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import {
  GLOBAL_LOCALE_EVENT,
  loadSavedGlobalLocale,
  type GlobalLocalePrefs,
} from "@/lib/global-locale";
import { AutoTranslateBoundary } from "./webapp/AutoTranslateBoundary";
import { Navbar } from "./Navbar";
import { BackNavigation } from "./BackNavigation";
import { Footer } from "./Footer";
import { ViewportCompatSync } from "./ViewportCompatSync";

const CookieConsentBanner = dynamic(
  () => import("./CookieConsentBanner").then((m) => m.CookieConsentBanner),
  { ssr: false },
);
const NusartaChatBot = dynamic(
  () => import("./NusartaChatBot").then((m) => m.NusartaChatBot),
  { ssr: false },
);

const APP_PREFIXES = ["/app", "/login", "/register", "/forgot-password", "/reset-password"];

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isWorkspaceRoute = pathname === "/app" || pathname.startsWith("/app/");
  const isAppRoute = APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  const [locale, setLocale] = useState<GlobalLocalePrefs>({
    language: "id",
    country: "ID",
    currency: "IDR",
  });

  useEffect(() => {
    setLocale(loadSavedGlobalLocale());

    const onLocaleChange = (ev: Event) => {
      const detail = (ev as CustomEvent<GlobalLocalePrefs>).detail;
      if (detail && detail.language) {
        setLocale(detail);
      } else {
        setLocale(loadSavedGlobalLocale());
      }
    };

    const onStorage = () => {
      setLocale(loadSavedGlobalLocale());
    };

    window.addEventListener(GLOBAL_LOCALE_EVENT, onLocaleChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(GLOBAL_LOCALE_EVENT, onLocaleChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  if (isAppRoute) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <ViewportCompatSync />
        {children}
        {!isWorkspaceRoute && (
          <AutoTranslateBoundary language={locale.language} currency={locale.currency}>
            <NusartaChatBot />
          </AutoTranslateBoundary>
        )}
      </div>
    );
  }

  return (
    <AutoTranslateBoundary language={locale.language} currency={locale.currency}>
      <ViewportCompatSync />
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1">
          <BackNavigation />
          {children}
        </main>
        <Footer />
        <CookieConsentBanner />
        <NusartaChatBot />
      </div>
    </AutoTranslateBoundary>
  );
}
