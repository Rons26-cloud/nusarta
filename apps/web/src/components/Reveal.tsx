import type { ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Lightweight zero-JS Reveal container for Core Web Vitals optimization:
 * avoids shipping framer-motion in the critical landing-page bundle and guarantees CLS = 0.
 */
export function Reveal({ children, className }: RevealProps) {
  return <div className={["min-w-0", className].filter(Boolean).join(" ")}>{children}</div>;
}
