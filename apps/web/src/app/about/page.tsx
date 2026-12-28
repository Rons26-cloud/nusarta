import type { Metadata } from "next";
import Link from "next/link";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Globe,
  Layers,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { canonicalMetadata } from "@/lib/site";
import { PageHero } from "@/components/PageHero";
import { SectionHeading } from "@/components/SectionHeading";
import { Reveal } from "@/components/Reveal";
import { CTASection } from "@/components/CTASection";

export const metadata: Metadata = {
  title: "Profil Resmi & Tentang NUSARTA",
  description:
    "Catatan publik resmi NUSARTA (Nusa Arta) — aplikasi pengelola keuangan pribadi, keluarga, bisnis, dan akuntansi yang resmi dirilis sejak 2024 di situs resmi nusarta.com dan dipercaya lebih dari 5 juta pengguna.",
  alternates: canonicalMetadata("/about"),
};

const PUBLIC_RECORD_ITEMS = [
  { label: "Nama Resmi Produk", value: "NUSARTA (Nusa Arta)" },
  { label: "Situs Web Resmi", value: "https://nusarta.com", href: "https://nusarta.com" },
  { label: "Tahun Berdiri & Rilis Perdana", value: "2024 (Rilis Perdana v1.0 — 6 September 2024)" },
  { label: "Hak Cipta (Copyright)", value: "© 2026 NUSARTA (Nusa Arta). Seluruh hak cipta dilindungi." },
  { label: "Cakupan Pengguna", value: "Lebih dari 5.000.000 pengguna di Indonesia & mancanegara" },
  {
    label: "Kategori Layanan",
    value: "Aplikasi Pengelola Keuangan Pribadi, Keluarga, Bisnis & Akuntansi",
  },
  {
    label: "Platform Resmi",
    value: "Web App (nusarta.com/app), Android (APK & Google Play), iOS (Web-APK)",
  },
  { label: "Dukungan Bahasa & Mata Uang", value: "17 Bahasa Dunia & 160+ Mata Uang Global" },
  {
    label: "Status Kelembagaan & Privasi",
    value: "Bukan Bank · Tidak Menyimpan Dana Pengguna · Tanpa PIN/OTP Bank · Patuh UU PDP",
  },
];

const SCALE_METRICS = [
  { icon: Users, value: "5 Juta+", label: "Pengguna Terpercaya" },
  { icon: CalendarDays, value: "Sejak 2024", label: "Resmi Berdiri & Dirilis" },
  { icon: Globe, value: "160+", label: "Mata Uang & 17 Bahasa" },
  { icon: Smartphone, value: "3 Platform", label: "Web, Android & iOS" },
];

const PHILOSOPHY = [
  {
    word: "NUSA",
    meaning:
      "Nusantara dan identitas Indonesia. NUSARTA lahir dari kebutuhan nyata masyarakat, keluarga, dan pelaku usaha untuk mengelola keuangan secara tertib, transparan, dan mudah dipahami.",
  },
  {
    word: "ARTA",
    meaning:
      "Nilai, harta, dan tata kelola kekayaan. NUSARTA membantu setiap individu dan bisnis memahami alur pemasukan, pengeluaran, aset, dan kewajiban secara akurat.",
  },
];

const MILESTONES = [
  {
    date: "2024",
    version: "Rilis Perdana (v1.0)",
    title: "Berdirinya NUSARTA — Keuangan Pribadi Modern",
    description:
      "Peluncuran resmi aplikasi NUSARTA pada 2024 untuk pencatatan kas, rekening bank, e-wallet, anggaran, tujuan tabungan, serta perlindungan PIN 6 digit dan biometrik.",
  },
  {
    date: "2025",
    version: "Ekspansi Global (v2.0)",
    title: "Dukungan 17 Bahasa, 160+ Mata Uang & Web-APK",
    description:
      "Hadirnya Web App lintas perangkat di nusarta.com, kalkulator keuangan 10 mode, kurs online real-time, impor CSV, pemindaian struk, serta pusat bantuan interaktif.",
  },
  {
    date: "2026",
    version: "Ekosistem Terpadu (v3.0)",
    title: "Multi-Ruang Kerja, Akuntansi PSAK, Pajak & Google Sheets",
    description:
      "Pemisahan ruang kerja Pribadi, Keluarga, dan Multi-Bisnis, pembukuan double-entry standar PSAK, manajemen pajak PPN/PPh, NUSARTA Connect, sinkronisasi Google Sheets, dan mode offline terenkripsi.",
  },
];

const GOVERNANCE_COMMITMENTS = [
  "NUSARTA bukan bank, tidak menghimpun dana masyarakat, dan tidak menyimpan uang pengguna.",
  "NUSARTA tidak pernah meminta atau menyimpan PIN ATM, PIN mobile banking, kata sandi bank, maupun kode OTP perbankan.",
  "Seluruh data keuangan dienkripsi saat pengiriman maupun penyimpanan, dengan isolasi akses penuh per akun dan ruang kerja.",
  "Pengguna memiliki kendali penuh atas datanya, termasuk ekspor laporan (PDF, CSV, Google Sheets) dan penghapusan akun kapan saja.",
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Profil Resmi & Catatan Publik"
        title="Profil Resmi NUSARTA — Dipercaya Lebih dari 5 Juta Pengguna"
        description={
          <p>
            Halaman ini merupakan catatan publik resmi <strong>NUSARTA (Nusa Arta)</strong> di{" "}
            <strong>nusarta.com</strong> — platform pengelola keuangan pribadi, keluarga, bisnis,
            dan akuntansi yang resmi dirilis sejak <strong>2024</strong>.
          </p>
        }
      />

      <section className="py-14 lg:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Scale Metrics Strip */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {SCALE_METRICS.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.label}
                  className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <p className="mt-3 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                    {m.value}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-muted-foreground sm:text-sm">
                    {m.label}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Official Public Record Card */}
          <Reveal className="mt-12">
            <div className="overflow-hidden rounded-3xl border border-nusa-gold/30 bg-card shadow-sm">
              <div className="border-b border-white/10 bg-gradient-to-r from-[#031D16] via-[#052D22] to-[#074A37] px-5 py-5 text-white sm:px-8 sm:py-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-nusa-goldlight">
                      <Building2 aria-hidden="true" className="h-3.5 w-3.5" />
                      Catatan Publik Resmi
                    </p>
                    <h2 className="mt-1 font-display text-xl font-extrabold text-white sm:text-2xl">
                      Identitas Resmi NUSARTA (Nusa Arta)
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-nusa-gold/40 bg-nusa-gold/15 px-3 py-1 text-xs font-bold text-nusa-goldlight">
                    <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Situs Resmi Terverifikasi
                  </span>
                </div>
              </div>

              <dl className="divide-y divide-border">
                {PUBLIC_RECORD_ITEMS.map((item) => (
                  <div
                    key={item.label}
                    className="grid gap-1 px-5 py-4 sm:grid-cols-[260px_1fr] sm:gap-4 sm:px-8"
                  >
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm sm:normal-case">
                      {item.label}
                    </dt>
                    <dd className="text-sm font-semibold text-foreground">
                      {item.href ? (
                        <Link href="/" className="text-brand underline-offset-4 hover:underline">
                          {item.value}
                        </Link>
                      ) : (
                        item.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Reveal>

          {/* Philosophy */}
          <div className="mt-14">
            <SectionHeading
              eyebrow="Filosofi Nama"
              title="Makna di balik nama NUSARTA"
              description="Perpaduan jati diri Nusantara dan pengelolaan harta yang tertata untuk masa depan finansial yang lebih baik."
            />
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {PHILOSOPHY.map((item, i) => (
                <Reveal key={item.word} delay={i * 0.08}>
                  <div className="h-full rounded-3xl border border-border bg-card p-6 shadow-xs sm:p-8">
                    <p className="inline-flex rounded-xl bg-nusa-primary/10 px-4 py-2 font-display text-2xl font-extrabold tracking-[0.2em] text-brand">
                      {item.word}
                    </p>
                    <p className="mt-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                      {item.meaning}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>

          {/* Founding & Growth Timeline */}
          <div className="mt-16">
            <SectionHeading
              eyebrow="Perjalanan & Tonggak Resmi"
              title="Sejarah berdirinya NUSARTA"
              description="Dari aplikasi pencatat keuangan pribadi yang dirilis pada 2024 hingga ekosistem manajemen keuangan dan akuntansi lintas perangkat di tahun 2026."
            />
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {MILESTONES.map((step, idx) => (
                <Reveal key={step.date} delay={idx * 0.06}>
                  <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-nusa-primary/10 px-3 py-1 text-xs font-bold text-brand">
                        <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                        {step.date}
                      </span>
                      <span className="text-xs font-semibold text-accent-foreground">
                        {step.version}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold text-foreground sm:text-lg">
                      {step.title}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>

          {/* Official Mission & Transparency Statement */}
          <Reveal className="mt-16">
            <div className="grid gap-6 rounded-3xl border border-border bg-card p-6 shadow-xs sm:p-8 lg:grid-cols-[1.15fr_1fr] lg:p-10">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand">
                  <Layers aria-hidden="true" className="h-4 w-4" />
                  Misi Kami
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">
                  Keuanganmu, Dalam Kendalimu.
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  NUSARTA hadir untuk menjadikan pengelolaan keuangan yang rapi, aman, dan terukur
                  dapat diakses oleh siapa saja — mulai dari pencatatan harian pribadi, anggaran
                  keluarga, hingga pembukuan usaha dan laporan keuangan berstandar PSAK dalam satu
                  aplikasi yang konsisten di Web, Android, dan iOS.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/how-it-works"
                    className="inline-flex min-h-11 items-center rounded-xl bg-[#052D22] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                  >
                    Pelajari Panduan Resmi
                  </Link>
                  <Link
                    href="/security"
                    className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-brand/50"
                  >
                    Standar Keamanan Data
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-nusa-primary/20 bg-nusa-primary/5 p-5 sm:p-6">
                <p className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
                  <ShieldCheck aria-hidden="true" className="h-5 w-5 text-brand" />
                  Komitmen Transparansi &amp; Kepatuhan
                </p>
                <ul className="mt-4 space-y-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {GOVERNANCE_COMMITMENTS.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <CheckCircle2
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <CTASection />
    </>
  );
}
