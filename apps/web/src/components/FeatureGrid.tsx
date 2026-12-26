import Link from "next/link";
import { ArrowUpRight, Coins, Globe, ShieldCheck, Smartphone } from "lucide-react";
import { features } from "@/lib/data";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const GLOBAL_HIGHLIGHTS = [
  { icon: Globe, label: "17 Bahasa Dunia", sub: "Termasuk Arab (RTL)" },
  { icon: Coins, label: "160+ Mata Uang", sub: "Kurs live & grafik tren" },
  { icon: Smartphone, label: "Android, iPhone & Web", sub: "1 akun tersinkronisasi" },
  { icon: ShieldCheck, label: "PIN 6 Digit & Biometrik", sub: "Privasi data penuh" },
];

export function FeatureGrid() {
  return (
    <section className="bg-muted py-14 lg:py-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Global Trust & Capability Strip */}
        <div className="mb-12 grid grid-cols-2 gap-3 rounded-3xl border border-border bg-card p-3 shadow-sm sm:p-4 lg:grid-cols-4 lg:gap-4">
          {GLOBAL_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex flex-col items-start gap-2 rounded-2xl border border-border/60 bg-background/70 px-3 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-3.5"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand sm:h-10 sm:w-10">
                  <Icon aria-hidden="true" className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold leading-snug text-foreground sm:text-sm">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{item.sub}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="Fitur Utama NUSARTA"
            align="left"
            title="Keuangan sehari-hari, lebih teratur."
            description="Dari mencatat transaksi hingga memantau tujuan keuangan — NUSARTA merapikan seluruhnya."
          />
          <Link
            href="/features"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-brand/30 bg-card px-4 py-2.5 text-sm font-semibold text-brand shadow-xs transition-colors hover:bg-nusa-primary hover:text-white sm:self-end"
          >
            Jelajahi semua fitur
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <Reveal key={feature.title} delay={(i % 4) * 0.05}>
                <article className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-nusa-gold/50 hover:shadow-md">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand transition-colors group-hover:bg-nusa-primary group-hover:text-white">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">
                    {feature.description}
                  </p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
