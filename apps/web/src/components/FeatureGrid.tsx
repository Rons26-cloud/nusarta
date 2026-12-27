import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenCheck,
  Building2,
  Coins,
  Globe,
  Landmark,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { features } from "@/lib/data";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const GLOBAL_HIGHLIGHTS = [
  { icon: Globe, label: "17 Bahasa Dunia", sub: "Termasuk Arab (RTL)" },
  { icon: Coins, label: "160+ Mata Uang", sub: "Kurs live & grafik tren" },
  { icon: Smartphone, label: "Android, iPhone & Web", sub: "1 akun tersinkronisasi" },
  { icon: ShieldCheck, label: "MFA AAL2, PIN & RLS", sub: "Keamanan kelas enterprise" },
];

const ENTERPRISE_PILLARS = [
  {
    icon: Users,
    badge: "Personal & Family",
    title: "Keuangan Pribadi & Keluarga",
    description:
      "Kelola kas, rekening bank, e-wallet, budget, dana darurat, dompet keluarga bersama, uang saku, hingga approval request dalam ruang kerja terpisah.",
  },
  {
    icon: Building2,
    badge: "Business ERP",
    title: "Multi-Bisnis, AR/AP & Inventori",
    description:
      "Pisahkan pembukuan beberapa perusahaan & cabang dengan Invoice Piutang (AR), Tagihan Supplier (AP), Gudang & SKU Stok, Aset Tetap, dan Penyusutan.",
  },
  {
    icon: BookOpenCheck,
    badge: "Accounting & Tax",
    title: "Double-Entry PSAK & Tax Center",
    description:
      "22 akun CoA PSAK, Jurnal Umum balance, Buku Besar, Trial Balance, Laba Rugi, Neraca (A = L + E), Period Lock, serta PPN 11%/12% & PPh UMKM/21/23.",
  },
  {
    icon: Landmark,
    badge: "NUSARTA Connect",
    title: "Integrasi Bank, E-Wallet & AI CFO",
    description:
      "Katalog SNAP BI / OAuth 2.0 (DANA, GoPay, OVO, ShopeePay, BCA, Mandiri, BRI, BNI), Dual Balance, Bukti Transaksi resmi, CSV Reconciliation & Zero-PIN.",
  },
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

        {/* 4-Pillar Enterprise Ecosystem Showcase */}
        <div className="mb-14">
          <SectionHeading
            eyebrow="Ekosistem NUSARTA Enterprise"
            align="left"
            title="Satu platform terpadu dari keuangan pribadi hingga akuntansi perusahaan."
            description="Setiap ruang kerja Personal, Keluarga, dan Multi-Bisnis terisolasi penuh dengan standar pembukuan double-entry yang dapat diaudit."
          />
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ENTERPRISE_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={idx * 0.05}>
                  <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-nusa-gold/60 hover:shadow-md">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1F3A] text-nusa-goldlight">
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </span>
                      <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {pillar.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-extrabold text-foreground">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {pillar.description}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="Modul Inti & Operasional"
            align="left"
            title="Keuangan sehari-hari hingga laporan siap audit."
            description="Dari mencatat transaksi harian hingga memantau neraca, pajak, dan tujuan keuangan — NUSARTA merapikan seluruhnya."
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
