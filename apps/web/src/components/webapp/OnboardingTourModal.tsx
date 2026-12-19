"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  Globe,
  Landmark,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useWorkspace } from "./WorkspaceContext";

export function OnboardingTourModal() {
  const {
    tourOpen,
    closeTour,
    data,
    pinConfigured,
    openAddAccount,
    openAddTransaction,
    openPinSetup,
    setActiveTab,
  } = useWorkspace();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!tourOpen) return;
    setStepIndex(0);
  }, [tourOpen]);

  useEffect(() => {
    if (!tourOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTour();
      if (e.key === "ArrowRight") setStepIndex((prev) => Math.min(4, prev + 1));
      if (e.key === "ArrowLeft") setStepIndex((prev) => Math.max(0, prev - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourOpen, closeTour]);

  if (!tourOpen) return null;

  const activeAccounts = data.accounts.filter((a) => !a.is_archived);
  const checklist = [
    {
      id: "acc",
      label: "Buat akun keuangan pertama (Kas / Bank / E-Wallet)",
      done: activeAccounts.length > 0,
      cta: "Buat Akun",
      onAction: () => {
        closeTour();
        openAddAccount();
      },
    },
    {
      id: "tx",
      label: "Catat transaksi pemasukan atau pengeluaran pertama",
      done: data.transactions.length > 0,
      cta: "Catat Transaksi",
      onAction: () => {
        closeTour();
        openAddTransaction("expense");
      },
    },
    {
      id: "pin",
      label: "Amankan ruang kerja dengan PIN 6 digit",
      done: pinConfigured,
      cta: "Pasang PIN",
      onAction: () => {
        closeTour();
        openPinSetup();
      },
    },
  ];
  const doneCount = checklist.filter((item) => item.done).length;
  const progressPct = Math.round((doneCount / checklist.length) * 100);

  const slides = [
    {
      badge: "Langkah 1 dari 5 · Mulai Cepat",
      title: `Panduan Cepat Pengguna Baru (${doneCount}/3 selesai)`,
      description:
        "Selesaikan 3 langkah singkat berikut untuk mulai mengelola keuanganmu di NUSARTA.",
      icon: Sparkles,
      accent: "from-[#042A21] via-[#064534] to-[#0B664A]",
      content: (
        <div className="space-y-3">
          <div className="rounded-2xl border border-border bg-muted/40 p-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-foreground">Progres Awal Akunmu</span>
              <span className="text-brand">{progressPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0B6E4F] to-nusa-gold transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-2">
            {checklist.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3 text-xs transition-colors ${
                  item.done
                    ? "border-positive/30 bg-positive/5"
                    : "border-border bg-background hover:border-brand/40"
                }`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      item.done ? "text-positive" : "text-muted-foreground/40"
                    }`}
                  />
                  <span
                    className={
                      item.done
                        ? "font-semibold text-positive line-through"
                        : "font-medium text-foreground"
                    }
                  >
                    {item.label}
                  </span>
                </div>
                {item.done ? (
                  <span className="shrink-0 rounded-full bg-positive/15 px-2.5 py-1 text-[10px] font-bold text-positive">
                    Selesai
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={item.onAction}
                    className="shrink-0 rounded-xl bg-nusa-gold px-3 py-1.5 text-[11px] font-bold text-nusa-deepest hover:bg-nusa-goldlight"
                  >
                    {item.cta}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      badge: "Langkah 2 dari 5 · Multi-Akun Global",
      title: "Akun Bank, E-Wallet & 160+ Mata Uang",
      description:
        "Tambahkan BCA, BRI, Mandiri, SeaBank, DANA, GoPay, OVO, atau rekening luar negeri dengan mata uang berbeda untuk tiap akun.",
      icon: Landmark,
      accent: "from-[#063E30] via-[#0B5D45] to-[#117A5A]",
      content: (
        <div className="space-y-3 text-xs text-muted-foreground">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="font-bold text-foreground">Pilih Cepat Logo Bank</p>
              <p className="mt-1 leading-relaxed">
                Ketuk preset BCA, BRI, Mandiri, SeaBank, DANA, GoPay, atau OVO untuk membuat akun
                dalam 5 detik.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="font-bold text-foreground">160+ Mata Uang Dunia</p>
              <p className="mt-1 leading-relaxed">
                Setiap rekening mendukung IDR, USD, EUR, SAR, JPY, SGD, MYR, hingga seluruh mata
                uang ISO-4217.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              closeTour();
              setActiveTab("accounts");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary/12 px-3.5 py-2 text-xs font-bold text-brand hover:bg-nusa-primary/20"
          >
            Buka Menu Akun
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      badge: "Langkah 3 dari 5 · Catat & Struk",
      title: "Catat Transaksi, Foto Struk & Impor Cepat",
      description:
        "Gunakan tombol + Catat kapan saja, lampirkan foto struk terenkripsi, tempel notifikasi QRIS/bank, atau pulihkan data di Tong Sampah 30 hari.",
      icon: FileSpreadsheet,
      accent: "from-[#074435] via-[#0C664C] to-[#147F60]",
      content: (
        <div className="space-y-3 text-xs text-muted-foreground">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="font-bold text-foreground">Tempel Struk &amp; CSV</p>
              <p className="mt-1 leading-relaxed">
                Tempel teks mutasi/QRIS dari BCA, GoPay, DANA, atau Mandiri agar nominal &amp;
                kategori terisi otomatis.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="font-bold text-foreground">Tong Sampah 30 Hari</p>
              <p className="mt-1 leading-relaxed">
                Salah hapus transaksi? Buka tab Transaksi lalu pulihkan kapan saja dalam 30 hari.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              closeTour();
              setActiveTab("import");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary/12 px-3.5 py-2 text-xs font-bold text-brand hover:bg-nusa-primary/20"
          >
            Buka Impor &amp; Struk
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      badge: "Langkah 4 dari 5 · Analitik & Bisnis",
      title: "Laporan PDF, Budget, UMKM & Kalkulator",
      description:
        "Pantau kekayaan bersih, kalender arus kas, pembukuan laba rugi UMKM, dompet keluarga bersama, serta kalkulator Zakat, Dana Darurat & KPR.",
      icon: BarChart3,
      accent: "from-[#042A21] via-[#084D3A] to-[#0E6D51]",
      content: (
        <div className="space-y-3 text-xs text-muted-foreground">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="font-bold text-foreground">Ekspor PDF &amp; CSV</p>
              <p className="mt-1 leading-relaxed">
                Cetak laporan keuangan bulanan &amp; laba rugi UMKM profesional dalam 1 ketukan.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="font-bold text-foreground">Cari Cepat (Ctrl+K)</p>
              <p className="mt-1 leading-relaxed">
                Tekan Ctrl+K atau tombol Cari di atas untuk melompat cepat ke transaksi, akun, atau
                fitur apa pun.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              closeTour();
              setActiveTab("reports");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary/12 px-3.5 py-2 text-xs font-bold text-brand hover:bg-nusa-primary/20"
          >
            Buka Laporan
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      badge: "Langkah 5 dari 5 · Keamanan & Global",
      title: "Keamanan Tingkat Bank & 17 Bahasa Dunia",
      description:
        "Dilindungi PIN 6 digit (PBKDF2 210k), Biometrik, 2FA Authenticator, Tirai Privasi anti-intip, dan pemilih 195+ negara & 17 bahasa di bar atas.",
      icon: ShieldCheck,
      accent: "from-[#031F18] via-[#064232] to-[#0A6248]",
      content: (
        <div className="space-y-3 text-xs text-muted-foreground">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="flex items-center gap-1.5 font-bold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                PIN, Biometrik &amp; 2FA
              </p>
              <p className="mt-1 leading-relaxed">
                Pantau perangkat aktif &amp; aktifkan 2FA TOTP kapan saja di Pusat Keamanan.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-3">
              <p className="flex items-center gap-1.5 font-bold text-foreground">
                <Globe className="h-3.5 w-3.5 text-brand" />
                17 Bahasa &amp; 195+ Negara
              </p>
              <p className="mt-1 leading-relaxed">
                Ketuk ikon bendera di header untuk langsung ganti bahasa, negara, atau mata uang.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              closeTour();
              setActiveTab("security");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary/12 px-3.5 py-2 text-xs font-bold text-brand hover:bg-nusa-primary/20"
          >
            Buka Pusat Keamanan
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const activeSlide = slides[stepIndex] ?? slides[0];
  const SlideIcon = activeSlide.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === slides.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeTour();
      }}
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-nusa-gold/30 bg-card text-foreground shadow-2xl">
        {/* Floating Emerald-Gold Header */}
        <div className={`relative bg-gradient-to-br ${activeSlide.accent} px-6 pb-5 pt-5 text-white`}>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#F6DF9A]">
              <BookOpen className="h-3.5 w-3.5" />
              {activeSlide.badge}
            </span>
            <button
              type="button"
              onClick={closeTour}
              aria-label="Tutup modal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/90 transition-colors hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-3.5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-nusa-gold/40 bg-white/10 shadow-inner">
              {stepIndex === 0 ? (
                <Image
                  src="/nusarta02.webp"
                  alt="NUSARTA"
                  width={34}
                  height={34}
                  className="object-contain"
                />
              ) : (
                <SlideIcon className="h-6 w-6 text-nusa-goldlight" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="onboarding-tour-title"
                className="font-display text-lg font-extrabold leading-snug text-white"
              >
                {activeSlide.title}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#D2E5DC]">
                {activeSlide.description}
              </p>
            </div>
          </div>

          {/* Interactive Step Indicators */}
          <div className="mt-4 flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.badge}
                type="button"
                aria-label={`Langkah ${idx + 1}`}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? "w-7 bg-nusa-goldlight"
                    : idx < stepIndex
                      ? "w-3 bg-white/60"
                      : "w-3 bg-white/25 hover:bg-white/45"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Floating Body */}
        <div className="max-h-[55vh] overflow-y-auto p-6">{activeSlide.content}</div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/35 px-6 py-4">
          <div className="flex items-center gap-2">
            {!isFirst ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </button>
            ) : (
              <button
                type="button"
                onClick={closeTour}
                className="inline-flex min-h-9 items-center rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Lewati
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.min(slides.length - 1, prev + 1))}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                Lanjut
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={closeTour}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-nusa-primary px-4 py-2 text-xs font-bold text-white hover:bg-nusa-primarydark"
              >
                Mulai Pakai NUSARTA
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
