"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Syncs the true visual viewport height (`--nusarta-vvh`) across all iPhone/iOS Safari
 * and Android browsers/WebViews so dialogs, bottom sheets, and the chatbot automatically
 * adapt when the on-screen keyboard opens or the device rotates to landscape.
 * Inside `/app`, also prevents accidental pinch/double-tap zoom jumps so the web app
 * behaves identically to a native APK.
 */
export function ViewportCompatSync() {
  const pathname = usePathname() ?? "/";
  const isAppWorkspace = pathname === "/app" || pathname.startsWith("/app/");

  useEffect(() => {
    const root = document.documentElement;

    const sync = () => {
      const vv = window.visualViewport;
      const height = vv ? Math.round(vv.height) : window.innerHeight;
      if (height > 120) {
        root.style.setProperty("--nusarta-vvh", `${height}px`);
      }
      const isKeyboardOpen = vv ? window.innerHeight - vv.height > 120 : false;
      root.dataset.keyboardOpen = isKeyboardOpen ? "true" : "false";
    };

    const preventAppGestureZoom = (e: Event) => {
      if (isAppWorkspace) e.preventDefault();
    };

    sync();
    window.addEventListener("resize", sync, { passive: true });
    window.addEventListener("orientationchange", sync, { passive: true });
    window.visualViewport?.addEventListener("resize", sync, { passive: true });
    if (isAppWorkspace) {
      document.addEventListener("gesturestart", preventAppGestureZoom, { passive: false });
      document.addEventListener("gesturechange", preventAppGestureZoom, { passive: false });
    }

    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
      window.visualViewport?.removeEventListener("resize", sync);
      if (isAppWorkspace) {
        document.removeEventListener("gesturestart", preventAppGestureZoom);
        document.removeEventListener("gesturechange", preventAppGestureZoom);
      }
    };
  }, [isAppWorkspace]);

  return null;
}
