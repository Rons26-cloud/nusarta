import Link from "next/link";
import Image from "next/image";
import { Download, LogIn, UserPlus } from "lucide-react";
import styles from "./Hero.module.css";

export function Hero() {
  return (
    <section aria-label="NUSARTA" className={styles.hero + " bg-background"}>
      <h1 className="sr-only">
        NUSARTA — Keuanganmu, Dalam Kendalimu. Your Money. Your Business. Your Control.
      </h1>
      <link
        rel="preload"
        as="image"
        href="/hero-480.webp"
        imageSrcSet="/hero-480.webp 480w, /hero-768.webp 768w, /hero-1200.webp 1200w, /hero-1536.webp 1536w"
        imageSizes="100vw"
        fetchPriority="high"
      />
      <picture>
        <source media="(max-width: 600px)" srcSet="/hero-480.webp" />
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
        <Link
          href="/register"
          className={
            styles.button +
            " rounded-full bg-nusa-gold font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nusa-gold"
          }
        >
          <UserPlus aria-hidden="true" className={styles.icon} />
          Daftar Gratis
        </Link>
        <Link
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
        </Link>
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
    </section>
  );
}
