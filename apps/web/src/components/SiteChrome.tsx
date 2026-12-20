"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "./Navbar";
import { BackNavigation } from "./BackNavigation";
import { Footer } from "./Footer";
import { CookieConsentBanner } from "./CookieConsentBanner";
import { NusartaChatBot } from "./NusartaChatBot";

const APP_PREFIXES = ["/app", "/login", "/register", "/forgot-password", "/reset-password"];

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isWorkspaceRoute = pathname === "/app" || pathname.startsWith("/app/");
  const isAppRoute = APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isAppRoute) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        {children}
        {!isWorkspaceRoute && <NusartaChatBot />}
      </div>
    );
  }

  return (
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
  );
}
