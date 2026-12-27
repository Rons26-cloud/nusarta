import type { Viewport } from "next";
import type { ReactNode } from "react";

/**
 * Native-app locked viewport strictly for the authenticated `/app` workspace & Web-APK.
 * Keeps public marketing pages (`/`) pinch-zoom accessible for Lighthouse SEO/A11y while
 * guaranteeing zero accidental zoom/scale jumps when tapping buttons, inputs, or filters
 * inside the app on Android, iPhone, and installed PWA/Web-APK.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#042A20" },
    { media: "(prefers-color-scheme: dark)", color: "#031D16" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function WebAppLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
