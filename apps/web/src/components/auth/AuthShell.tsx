"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertTriangle, ArrowLeft, ShieldCheck } from "lucide-react";
import { getSupabaseUrl, isSupabaseConfigured } from "@/lib/supabase";

export function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email atau kata sandi tidak cocok.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email belum diverifikasi. Cek kotak masuk atau folder spam kamu.";
  }
  if (lower.includes("already registered") || lower.includes("already exists")) {
    return "Email ini sudah terdaftar. Silakan masuk dengan akunmu.";
  }
  if (lower.includes("password should be at least")) {
    return "Kata sandi minimal 8 karakter.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  }
  return message;
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const configured = isSupabaseConfigured();

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#05291E] px-4 py-8 text-nusa-offwhite sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-nusa-gold/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-nusa-bright/20 blur-3xl"
      />

      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[#CFE0D7] transition-colors hover:text-white"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Kembali ke Beranda
        </Link>
        <Link href="/download" className="text-sm font-medium text-nusa-goldlight hover:underline">
          Download Android
        </Link>
      </div>

      <main className="relative mx-auto my-8 w-full max-w-md">
        <div className="rounded-3xl border border-white/15 bg-[#07261C]/90 p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl bg-white/10 p-1.5">
              <Image
                src="/nusarta02.webp"
                alt="Logo NUSARTA"
                fill
                className="object-contain p-1"
                sizes="44px"
                priority
              />
            </div>
            <div>
              <p className="font-display text-lg font-black tracking-tight text-white">
                NUS<span className="text-nusa-goldlight">A</span>RT
                <span className="text-nusa-goldlight">A</span>
              </p>
              <p className="text-xs text-[#9EB8AC]">Keuanganmu, Dalam Kendalimu.</p>
            </div>
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#B7CBBF]">{subtitle}</p>

          {!configured && (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100"
            >
              <p className="flex items-center gap-2 font-semibold text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Kunci Supabase publik belum dikonfigurasi
              </p>
              <p className="mt-1.5 text-amber-100/90">
                Setel environment variable <code className="rounded bg-black/30 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                (untuk <code className="rounded bg-black/30 px-1 py-0.5">{getSupabaseUrl()}</code>) di Cloudflare Workers /{" "}
                <code className="rounded bg-black/30 px-1 py-0.5">.env.local</code> lalu rebuild agar autentikasi &amp; database aktif.
              </p>
            </div>
          )}

          <div className="mt-6">{children}</div>

          {footer && (
            <div className="mt-6 border-t border-white/10 pt-5 text-center text-sm text-[#B7CBBF]">
              {footer}
            </div>
          )}
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-[#9EB8AC]">
          <ShieldCheck aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
          Dilindungi Supabase Auth &amp; Row Level Security (RLS)
        </p>
      </main>

      <footer className="relative text-center text-xs text-[#8AA598]">
        © {new Date().getFullYear()} NUSARTA · Bukan bank dan tidak menyimpan dana pengguna.
      </footer>
    </div>
  );
}
