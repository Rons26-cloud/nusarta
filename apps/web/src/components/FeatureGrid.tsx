import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenCheck,
  Building2,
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
  { icon: Users, label: "5 Juta+ Pengguna", sub: "Dipercaya di Indonesia & global" },
  { icon: Globe, label: "17 Bahasa & 160+ Kurs", sub: "Format & kurs otomatis" },
  { icon: Smartphone, label: "Android, iPhone & Web", sub: "1 akun tersinkronisasi" },
  { icon: ShieldCheck, label: "2FA, PIN & Enkripsi", sub: "Keamanan berlapis standar bank" },
];

const ENTERPRISE_PILLARS = [
  {
    icon: Users,
    badge: "Pribadi & Keluarga",
    title: "Keuangan Pribadi & Keluarga",
    description:
      "Kelola kas, rekening bank, e-wallet, anggaran, dana darurat, dompet keluarga bersama, uang saku, hingga persetujuan pengeluaran dalam ruang kerja terpisah.",
  },
  {
    icon: Building2,
    badge: "Manajemen Bisnis",
    title: "Multi-Bisnis, Faktur & Stok",
    description:
      "Pisahkan pembukuan beberapa usaha dan cabang lengkap dengan Faktur Piutang, Tagihan Pemasok, Stok Produk, Aset Tetap, dan Penyusutan otomatis.",
  },
  {
    icon: BookOpenCheck,
    badge: "Akuntansi & Pajak",
    title: "Pembukuan PSAK & Pajak",
    description:
      "Bagan akun standar PSAK, Jurnal Umum seimbang, Buku Besar, Neraca Saldo, Laba Rugi, Neraca, Kunci Periode, serta pengelolaan PPN dan PPh.",
  },
  {
    icon: Landmark,
    badge: "Integrasi Resmi",
    title: "NUSARTA Connect & Google Sheets",
    description:
      "Kelola koneksi bank dan e-wallet (BCA, Mandiri, BRI, BNI, DANA, GoPay, OVO, ShopeePay), sinkronisasi Google Sheets, rekonsiliasi CSV, tanpa pernah meminta PIN/OTP bank.",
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
            eyebrow="Ekosistem Keuangan Terpadu"
            align="left"
            title="Satu platform untuk keuangan pribadi, keluarga, hingga pembukuan usaha."
            description="Setiap ruang kerja Pribadi, Keluarga, dan Multi-Bisnis terpisah rapi dengan standar akuntansi yang akurat dan siap diaudit."
          />
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ENTERPRISE_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={idx * 0.05}>
                  <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-nusa-gold/60 hover:shadow-md">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#042A20] text-nusa-goldlight">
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
