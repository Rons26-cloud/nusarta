import Link from "next/link";
import { CalendarDays, Globe, ShieldCheck, Users } from "lucide-react";
import { Reveal } from "./Reveal";
import { trustPoints, trustTagline } from "@/lib/data";

const OFFICIAL_STATS = [
  { icon: Users, value: "5 Juta+", label: "Pengguna di Indonesia & Global" },
  { icon: CalendarDays, value: "Sejak 2024", label: "Resmi Dirilis di nusarta.com" },
  { icon: Globe, value: "160+ · 17", label: "Mata Uang & Bahasa Dunia" },
  { icon: ShieldCheck, value: "100%", label: "Tanpa PIN & OTP Bank" },
];

export function TrustSection() {
  return (
    <section className="border-y border-border bg-muted py-16 lg:py-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <p className="font-display text-lg font-bold text-foreground sm:text-xl lg:text-2xl">
              Dipercaya lebih dari 5 juta pengguna untuk mengelola keuangan setiap hari.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {trustTagline}{" "}
              <Link href="/about" className="font-semibold text-brand hover:underline">
                Lihat Profil Resmi NUSARTA
              </Link>
            </p>
          </div>
        </Reveal>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {OFFICIAL_STATS.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="flex flex-col items-center rounded-2xl border border-border bg-card px-4 py-4 text-center shadow-xs"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                  <Icon aria-hidden="true" className="h-4 w-4" />
                </span>
                <p className="mt-2.5 font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                  {stat.value}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{stat.label}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-3 lg:mt-12 lg:grid-cols-5">
          {trustPoints.map((point, i) => {
            const Icon = point.icon;
            return (
              <Reveal key={point.title} delay={i * 0.05}>
                <div className="flex flex-col items-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card text-brand shadow-xs">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-foreground">
                    {point.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {point.description}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
