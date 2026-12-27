import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  Download,
  Landmark,
  Layers,
  LogIn,
  ShieldCheck,
  TrendingUp,
  UserPlus,
} from "lucide-react";

const HERO_METRICS = [
  { label: "Total Saldo Konsolidasi", value: "Rp 482.650.000", delta: "+14,2% bulan ini", positive: true },
  { label: "Arus Kas Bersih (Net Cash Flow)", value: "+Rp 64.800.000", delta: "Surplus terkendali", positive: true },
  { label: "Piutang / Utang Usaha (AR/AP)", value: "Rp 38,4 Jt / Rp 11,2 Jt", delta: "Aging termonitor", positive: true },
  { label: "Kewajiban Pajak (PPN & PPh)", value: "Rp 4.210.000", delta: "Siap lapor SPT", positive: false },
];

const WORKSPACE_PILLS = [
  { name: "Personal", active: false },
  { name: "Family", active: false },
  { name: "PT Nusantara Jaya", active: true },
  { name: "Konsolidasi", active: false },
];

export function Hero() {
  return (
    <section
      aria-label="NUSARTA Enterprise"
      className="relative overflow-hidden border-b border-[#1E3A5F] bg-gradient-to-br from-[#071426] via-[#0B1F3A] to-[#102A4C] text-white"
    >
      {/* Subtle enterprise architectural grid & gold accent glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(217,169,59,0.14),transparent_42%),radial-gradient(circle_at_85%_15%,rgba(59,130,246,0.18),transparent_45%)]"
      />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:px-8 lg:py-20">
        {/* Left Column: Enterprise Brand & Value Proposition */}
        <div className="min-w-0">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-nusa-gold/35 bg-nusa-gold/10 px-3.5 py-1.5 text-xs font-bold tracking-wide text-nusa-goldlight">
            <Image
              src="/android-chrome-192x192.png"
              alt="Logo resmi NUSARTA"
              width={20}
              height={20}
              className="h-5 w-5 rounded-md"
              unoptimized
            />
            <span>NUSARTA ENTERPRISE</span>
            <span className="text-white/40">·</span>
            <span className="font-semibold text-slate-200">Personal · Family · Business · Accounting</span>
          </div>

          <h1 className="mt-5 font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-balance text-white sm:text-5xl lg:text-[3.25rem]">
            Your Money. Your Business.{" "}
            <span className="bg-gradient-to-r from-[#F1C75B] to-[#D9A93B] bg-clip-text text-transparent">
              Your Control.
            </span>
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base sm:leading-7">
            Platform <strong className="text-white">Enterprise Financial Management &amp; Accounting</strong>{" "}
            terpadu untuk keuangan pribadi, keluarga, dan multi-bisnis — dilengkapi{" "}
            <strong className="text-white">Double-Entry Accounting (PSAK)</strong>,{" "}
            <strong className="text-white">Business ERP (AR/AP, Inventori &amp; Aset Tetap)</strong>,{" "}
            <strong className="text-white">Tax Center (PPN/PPh)</strong>, serta{" "}
            <strong className="text-white">NUSARTA Connect</strong> resmi tanpa penyimpanan PIN/OTP.
          </p>

          {/* Primary CTAs — clean, full-click, zero overlap */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/register"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-6 py-3 text-sm font-extrabold text-[#071426] shadow-lg shadow-black/25 transition-colors hover:bg-nusa-goldlight sm:w-auto sm:text-base"
            >
              <UserPlus aria-hidden="true" className="h-4 w-4" />
              Mulai Gratis — Buat Ruang Kerja
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-nusa-gold/50 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/15 sm:w-auto sm:text-base"
            >
              <LogIn aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
              Masuk
            </Link>
            <Link
              href="/download"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#071426]/60 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-nusa-gold/60 hover:text-white sm:w-auto sm:text-base"
            >
              <Download aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
              Download APK / Web-App
            </Link>
          </div>

          {/* Trust & Enterprise Readiness Strip */}
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-400" />
              Isolasi Multi-Workspace RLS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-400" />
              Jurnal Double-Entry Balance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-400" />
              Zero PIN/OTP Bank Storage
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-400" />
              Android, iOS &amp; Web Terenkripsi
            </span>
          </div>
        </div>

        {/* Right Column: Live Enterprise Dashboard Preview Panel */}
        <div className="min-w-0">
          <div className="rounded-3xl border border-[#23426B] bg-[#0B1F3A]/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-6">
            {/* Mock Top Bar: Workspace Switcher & Sync Status */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-nusa-gold/20 text-nusa-goldlight">
                  <Building2 aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-xs font-extrabold text-white">
                    NUSARTA Enterprise Console
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Multi-Business · PSAK Accounting · SNAP BI Ready
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                <ShieldCheck aria-hidden="true" className="h-3 w-3" />
                AAL2 · RLS Active
              </span>
            </div>

            {/* Workspace Switcher Pills */}
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {WORKSPACE_PILLS.map((pill) => (
                <span
                  key={pill.name}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    pill.active
                      ? "bg-nusa-gold text-[#071426]"
                      : "border border-white/10 bg-white/5 text-slate-300"
                  }`}
                >
                  <Layers aria-hidden="true" className="h-3 w-3" />
                  {pill.name}
                </span>
              ))}
            </div>

            {/* 2x2 Financial KPI Grid */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {HERO_METRICS.map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-white/10 bg-[#071426]/80 p-3.5"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {m.label}
                  </p>
                  <p className="mt-1 font-display text-base font-extrabold text-white">
                    {m.value}
                  </p>
                  <p
                    className={`mt-0.5 text-[11px] font-semibold ${
                      m.positive ? "text-emerald-400" : "text-amber-300"
                    }`}
                  >
                    {m.delta}
                  </p>
                </div>
              ))}
            </div>

            {/* Bottom Enterprise Module Status Strip */}
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#102A4C]/60 p-3 text-center text-[11px]">
              <div>
                <BookOpenCheck aria-hidden="true" className="mx-auto h-4 w-4 text-nusa-goldlight" />
                <p className="mt-1 font-bold text-white">Neraca Seimbang</p>
                <p className="text-[10px] text-emerald-300">A = L + E</p>
              </div>
              <div className="border-x border-white/10 px-1">
                <Landmark aria-hidden="true" className="mx-auto h-4 w-4 text-nusa-goldlight" />
                <p className="mt-1 font-bold text-white">NUSARTA Connect</p>
                <p className="text-[10px] text-slate-300">Dual Balance</p>
              </div>
              <div>
                <TrendingUp aria-hidden="true" className="mx-auto h-4 w-4 text-nusa-goldlight" />
                <p className="mt-1 font-bold text-white">AI CFO &amp; Pajak</p>
                <p className="text-[10px] text-slate-300">PPN · PPh UMKM</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
