import Link from "next/link";
import Image from "next/image";
import { CheckCircle2, Download, LogIn, ShieldCheck, UserPlus } from "lucide-react";
import styles from "./Hero.module.css";

export function Hero() {
  return (
    <section aria-label="NUSARTA" className="bg-[#031D16]">
      <h1 className="sr-only">
        NUSARTA — Keuanganmu, Dalam Kendalimu. Your Money. Your Business. Your Control.
      </h1>

      {/* ==================== MOBILE HERO (< 768px): Large, Crisp, Thumb-Friendly ==================== */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#031D16] via-[#042A20] to-[#063E30] px-4 pb-8 pt-6 text-white md:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(217,169,59,0.16),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(16,164,116,0.22),transparent_45%)]"
        />
        <div className="relative mx-auto max-w-md">
          {/* Official NUSARTA Brand Header */}
          <div className="flex items-center gap-3">
            <Image
              src="/android-chrome-192x192.png"
              alt="Logo resmi NUSARTA"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-2xl border border-nusa-gold/40 shadow-lg"
              unoptimized
            />
            <div>
              <p className="font-display text-2xl font-black tracking-tight text-white">
                NUS<span className="text-nusa-goldlight">A</span>RT
                <span className="text-nusa-goldlight">A</span>
              </p>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-nusa-goldlight">
                Keuanganmu, Dalam Kendalimu.
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#DAEBE2]">
            Dipercaya lebih dari <strong className="text-white">5 juta pengguna</strong> untuk
            mencatat, memahami, dan mengelola keuangan{" "}
            <strong className="text-white">pribadi, keluarga, bisnis, akuntansi, dan pajak</strong>{" "}
            dengan rapi, aman, dan modern.
          </p>

          {/* Large Thumb-Friendly CTA Buttons (Zero Shrink!) */}
          <div className="mt-5 flex flex-col gap-2.5">
            <a
              href="/register"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-nusa-gold px-5 py-3 text-sm font-extrabold text-[#031D16] shadow-lg transition-colors hover:bg-nusa-goldlight"
            >
              <UserPlus aria-hidden="true" className="h-4 w-4" />
              Daftar Gratis
            </a>
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="/login"
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-nusa-gold/60 bg-white/10 px-4 py-3 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <LogIn aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
                Masuk
              </a>
              <Link
                href="/download"
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-black/25 px-4 py-3 text-sm font-bold text-[#E6F4EC] transition-colors hover:border-nusa-gold"
              >
                <Download aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
                Download
              </Link>
            </div>
          </div>

          {/* Crisp Full-Size Trust Badges */}
          <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-black/20 p-3 text-center text-[11px] font-semibold text-[#D6E8DF]">
            <div className="flex flex-col items-center gap-1">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
              <span>Aman &amp; Terpercaya</span>
            </div>
            <div className="flex flex-col items-center gap-1 border-x border-white/10 px-1">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-400" />
              <span>Data Milikmu</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
              <span>5 Juta+ Pengguna</span>
            </div>
          </div>

          {/* Clean Framed Visual Preview of Iconic NUSARTA Artwork */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-nusa-gold/30 shadow-xl">
            <Image
              src="/hero-768.webp"
              alt="Tampilan aplikasi NUSARTA di smartphone Android dan iOS"
              width={768}
              height={512}
              fetchPriority="high"
              className="block h-auto w-full object-cover"
              sizes="(max-width: 767px) 100vw, 1px"
              unoptimized
            />
          </div>
        </div>
      </div>

      {/* ==================== DESKTOP & TABLET HERO (>= 768px): Iconic NUSARTA Full Banner ==================== */}
      <div className={`${styles.hero} hidden bg-background md:block`}>
        <link
          rel="preload"
          as="image"
          href="/hero-1200.webp"
          imageSrcSet="/hero-768.webp 768w, /hero-1200.webp 1200w, /hero-1536.webp 1536w"
          imageSizes="100vw"
          fetchPriority="high"
        />
        <picture>
          <source media="(max-width: 1024px)" srcSet="/hero-768.webp" />
          <source media="(max-width: 1400px)" srcSet="/hero-1200.webp" />
          <Image
            src="/hero-1536.webp"
            alt="NUSARTA. Keuanganmu, Dalam Kendalimu. Ekosistem manajemen keuangan pribadi, keluarga, bisnis, akuntansi double-entry, dan integrasi pembayaran resmi."
            width={1536}
            height={1024}
            fetchPriority="high"
            className="block h-auto w-full object-contain"
            sizes="100vw"
            unoptimized
          />
        </picture>

        <div className={styles.cta}>
          <a
            href="/register"
            className={
              styles.button +
              " rounded-full bg-nusa-gold font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nusa-gold"
            }
          >
            <UserPlus aria-hidden="true" className={styles.icon} />
            Daftar Gratis
          </a>
          <a
            href="/login"
            className={
              styles.button +
              " " +
              styles.secondary +
              " rounded-full border-nusa-gold bg-nusa-deepest/50 font-semibold text-nusa-offwhite backdrop-blur-sm transition-colors hover:bg-nusa-gold/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nusa-gold"
            }
          >
            <LogIn aria-hidden="true" className={styles.icon} />
            Masuk
          </a>
          <Link
            href="/download"
            className={
              styles.button +
              " " +
              styles.secondary +
              " rounded-full border-white/35 bg-nusa-deepest/45 font-semibold text-nusa-offwhite backdrop-blur-sm transition-colors hover:border-nusa-gold hover:bg-nusa-gold/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nusa-gold"
            }
          >
            <Download aria-hidden="true" className={styles.icon} />
            Download
          </Link>
        </div>
      </div>
    </section>
  );
}
