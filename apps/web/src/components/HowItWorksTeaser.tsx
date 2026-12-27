import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight } from "lucide-react";
import { howItWorksSteps } from "@/lib/data";
import { SectionHeading } from "./SectionHeading";

const InteractiveTutorialPlayer = dynamic(
  () => import("./InteractiveTutorialPlayer").then((m) => m.InteractiveTutorialPlayer),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="min-h-[380px] w-full rounded-3xl border border-border bg-card/70"
      />
    ),
  },
);

export function HowItWorksTeaser() {
  return (
    <section id="how-it-works" className="bg-background py-16 lg:py-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            align="left"
            eyebrow="Cara Kerja & Tutorial NUSARTA"
            title="Mulai dalam langkah sederhana — tonton panduan langsungnya"
          />
          <Link
            href="/how-it-works"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-brand shadow-xs transition-colors hover:border-brand/40 hover:bg-muted sm:self-end"
          >
            Pelajari cara kerja lengkap
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8">
          <InteractiveTutorialPlayer />
        </div>

        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {howItWorksSteps.map((step, i) => {
            const Icon = step.icon;
            return (
              <li
                key={step.title}
                className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-brand/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="inline-flex h-7 min-w-9 items-center justify-center rounded-full bg-nusa-gold/15 px-2.5 font-mono text-xs font-bold text-accent-foreground">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                  {step.description}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
