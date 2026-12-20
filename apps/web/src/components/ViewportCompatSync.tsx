"use client";

import { useEffect } from "react";

/**
 * Syncs the true visual viewport height (`--nusarta-vvh`) across all iPhone/iOS Safari
 * and Android browsers/WebViews so dialogs, bottom sheets, and the chatbot automatically
 * adapt when the on-screen keyboard opens or the device rotates to landscape.
 */
export function ViewportCompatSync() {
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

    sync();
    window.addEventListener("resize", sync, { passive: true });
    window.addEventListener("orientationchange", sync, { passive: true });
    window.visualViewport?.addEventListener("resize", sync, { passive: true });

    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
      window.visualViewport?.removeEventListener("resize", sync);
    };
  }, []);

  return null;
}
