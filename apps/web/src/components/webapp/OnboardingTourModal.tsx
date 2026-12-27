"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  Compass,
  Landmark,
  Lightbulb,
  PieChart,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { computeCoachmarkLayout, type RectBox, type TourPlacement } from "@/lib/tour-layout";
import { type AppTab, useWorkspace } from "./WorkspaceContext";

interface GuidedStep {
  id: string;
  tab: AppTab;
  tabLabel: string;
  selector: string;
  fallbackSelector?: string;
  preferredPlacement: Exclude<TourPlacement, "center">;
  title: string;
  description: string;
  example: string;
  icon: typeof Sparkles;
  tryLabel?: string;
  tryAction?: "addAccount" | "addTransaction" | "openPin";
}

const GUIDED_STEPS: GuidedStep[] = [
  {
    id: "hero-balance",
    tab: "dashboard",
    tabLabel: "Beranda",
    selector: '[data-tour="hero-balance"]',
    preferredPlacement: "bottom",
    title: "Total Saldo Gabungan & Privasi",
    description:
      "Semua saldo dari dompet tunai, rekening bank, dan e-wallet langsung terjumlah otomatis di kartu ini. Tekan ikon mata di pojok kanan kartu untuk menyembunyikan nominal saat berada di tempat umum.",
    example:
      "Tunai Rp 500.000 + BCA Rp 3.000.000 + GoPay Rp 250.000 otomatis tampil sebagai Total Saldo Rp 3.750.000.",
    icon: Sparkles,
  },
  {
    id: "quick-actions",
    tab: "dashboard",
    tabLabel: "Beranda",
    selector: '[data-tour="quick-actions"]',
    preferredPlacement: "bottom",
    title: "Tombol Aksi Cepat & Catat 1-Ketuk",
    description:
      "Gunakan 4 tombol utama (Tambah, Transfer, Budget, Laporan) untuk lompat cepat, lalu pakai bar Catat Cepat 1-Ketuk di bawahnya untuk pengeluaran harian yang berulang tanpa perlu mengisi formulir panjang.",
    example:
      "Habis beli kopi Rp 25.000? Cukup ketuk 1 kali tombol Kopi — langsung tercatat & saldo otomatis berkurang.",
    icon: Zap,
  },
  {
    id: "health-forecast",
    tab: "dashboard",
    tabLabel: "Beranda",
    selector: '[data-tour="health-forecast"]',
    preferredPlacement: "top",
    title: "Skor Kesehatan & Proyeksi Akhir Bulan",
    description:
      "NUSARTA otomatis menghitung Skor Kesehatan Keuangan (0–100) dari rasio tabungan & disiplin budget, sekaligus memproyeksikan sisa saldomu di akhir bulan berdasarkan rata-rata belanja harian.",
    example:
      "Jika rata-rata belanja Rp 120.000/hari dan tersisa 10 hari, kartu ini memperingatkan jika saldo berisiko kurang.",
    icon: Activity,
  },
  {
    id: "add-tx",
    tab: "dashboard",
    tabLabel: "Catat Transaksi",
    selector: '[data-tour="header-add-tx"]',
    fallbackSelector: '[data-tour="quick-actions"]',
    preferredPlacement: "bottom",
    title: "Catat Pemasukan, Pengeluaran & Suara",
    description:
      "Klik tombol emas Tambah untuk mencatat transaksi baru, pindah saldo antar rekening, melampirkan foto struk, menambahkan #Tag, atau cukup bicara lewat tombol Suara.",
    example:
      "Tekan ikon mikrofon lalu ucapkan: \"Beli bensin 50 ribu pakai GoPay\" — nominal, judul, dan kategori langsung terisi.",
    icon: PlusCircle,
    tryLabel: "Coba Catat Transaksi",
    tryAction: "addTransaction",
  },
  {
    id: "accounts",
    tab: "accounts",
    tabLabel: "Menu Akun",
    selector: '[data-tour="accounts-header"]',
    preferredPlacement: "bottom",
    title: "Kelola Bank, E-Wallet & Kantong Tabungan",
    description:
      "Di halaman Akun ini kamu bisa menambah dompet tunai, rekening bank (BCA, BRI, Mandiri, SeaBank), e-wallet (GoPay, DANA, OVO), memisahkan Kantong Tabungan, dan menyinkronkan notifikasi mutasi bank.",
    example:
      "Langkah awal terbaik: tambahkan minimal 1 akun (misal Dompet Tunai atau BCA) beserta saldo saat ini.",
    icon: Landmark,
    tryLabel: "Tambah Akun Sekarang",
    tryAction: "addAccount",
  },
  {
    id: "transactions",
    tab: "transactions",
    tabLabel: "Menu Transaksi",
    selector: '[data-tour="transactions-toolbar"]',
    preferredPlacement: "bottom",
    title: "Cari, Filter #Tag, Edit & Deteksi Dobel",
    description:
      "Semua riwayat transaksi tersimpan rapi di sini. Kamu bisa mencari transaksi, menyaring berdasarkan #Kantor atau #Liburan, mengubah transaksi salah lewat ikon pensil, dan menghapus catatan dobel otomatis.",
    example:
      "Salah ketik Rp 500.000 padahal Rp 50.000? Klik ikon pensil di transaksi tersebut, ubah angkanya, dan saldo langsung terkoreksi.",
    icon: Wallet,
  },
  {
    id: "budgets",
    tab: "budgets",
    tabLabel: "Menu Budget & Tujuan",
    selector: '[data-tour="budget-template"]',
    preferredPlacement: "bottom",
    title: "Budget 50/30/20 & Tantangan Menabung",
    description:
      "Masukkan pemasukan bulanan untuk membagi otomatis Kebutuhan (50%), Keinginan (30%), dan Tabungan (20%). Di tab Tujuan juga tersedia papan ceklis Tantangan Menabung 30 Hari & 52 Minggu, plus jadwal rutin 1-ketuk di Hutang & Tagihan.",
    example:
      "Isi gaji Rp 6.000.000 → otomatis terbentuk batas Kebutuhan Rp 3.000.000 & sisa budget bisa dialihkan 1 klik ke Tujuan.",
    icon: PieChart,
  },
  {
    id: "reports",
    tab: "reports",
    tabLabel: "Menu Laporan",
    selector: '[data-tour="reports-toolbar"]',
    preferredPlacement: "bottom",
    title: "Laporan Visual, Kartu Rekap PNG & Ekspor",
    description:
      "Lihat perbandingan bulan ini vs bulan lalu, pelacak langganan rutin, unduh Kartu Rekap Bulanan berbentuk gambar PNG atau bagikan ke WhatsApp (dengan opsi sembunyikan nominal), serta cetak PDF/CSV/Google Sheets.",
    example:
      "Klik \"Unduh Kartu PNG\" atau \"Bagikan ke WhatsApp\" di akhir bulan untuk menyimpan atau membagikan rekap keuanganmu.",
    icon: BarChart3,
  },
  {
    id: "calculators",
    tab: "calculators",
    tabLabel: "Menu Kalkulator",
    selector: '[data-tour="calculators-nav"]',
    preferredPlacement: "bottom",
    title: "Kalkulator Lengkap & Kurs Online Live",
    description:
      "Gunakan 10 kalkulator bawaan: Kalkulator Standar/Ilmiah, Kurs Online 166 mata uang bergaya Google + grafik tren, Investasi, KPR & Cicilan, Diskon & PPN, Gaji Bersih, Dana Pensiun, Dana Darurat, dan Zakat.",
    example:
      "Hitung harga belanja di Kalkulator lalu klik tombol \"Ke Kurs\" untuk langsung mengubah Rupiah ke USD/SGD/MYR.",
    icon: Calculator,
  },
  {
    id: "header-controls",
    tab: "dashboard",
    tabLabel: "Bilah Atas",
    selector: '[data-tour="header-controls"]',
    preferredPlacement: "bottom",
    title: "Cari Cepat, Bahasa/Mata Uang & Kunci PIN",
    description:
      "Di bar atas kanan kamu bisa mencari apa saja (Ctrl+K), mengganti negara/bahasa/mata uang, mengunci aplikasi dengan PIN 6 digit, mengganti tema terang/gelap, dan menekan ikon tanda tanya (?) kapan saja untuk mengulang panduan ini.",
    example:
      "Tekan ikon gembok saat meninggalkan perangkat agar saldo tetap terlindungi PIN 6 digit.",
    icon: ShieldCheck,
    tryLabel: "Pasang PIN 6 Digit",
    tryAction: "openPin",
  },
];

function findVisibleRect(selector: string, fallbackSelector?: string): RectBox | null {
  const trySelect = (sel?: string): HTMLElement | null => {
    if (!sel) return null;
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return el;
  };
  const el = trySelect(selector) ?? trySelect(fallbackSelector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function OnboardingTourModal() {
  const {
    tourOpen,
    closeTour,
    pinConfigured,
    openAddAccount,
    openAddTransaction,
    openPinSetup,
    setActiveTab,
  } = useWorkspace();

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  const [cardHeight, setCardHeight] = useState(310);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = GUIDED_STEPS[stepIndex] ?? GUIDED_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDED_STEPS.length - 1;

  // Reset to step 0 when opened
  useEffect(() => {
    if (!tourOpen) return;
    setStepIndex(0);
  }, [tourOpen]);

  // Navigate to the step's real tab & smoothly scroll target element into view
  useEffect(() => {
    if (!tourOpen) return;
    setActiveTab(step.tab);

    let cancelled = false;
    const measureAndScroll = (shouldScroll: boolean) => {
      if (cancelled) return;
      const el =
        document.querySelector<HTMLElement>(step.selector) ??
        (step.fallbackSelector ? document.querySelector<HTMLElement>(step.fallbackSelector) : null);

      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          if (shouldScroll) {
            const isOutOfView = rect.top < 84 || rect.bottom > window.innerHeight - 120;
            if (isOutOfView) {
              el.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          }
          const updated = el.getBoundingClientRect();
          setTargetRect({
            top: updated.top,
            left: updated.left,
            width: updated.width,
            height: updated.height,
          });
          return;
        }
      }
      setTargetRect(null);
    };

    // Multiple timed measurements to catch React tab mount + smooth scroll settle
    const t1 = window.setTimeout(() => measureAndScroll(true), 60);
    const t2 = window.setTimeout(() => measureAndScroll(false), 260);
    const t3 = window.setTimeout(() => measureAndScroll(false), 520);

    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [tourOpen, step, setActiveTab]);

  // Track viewport size, scroll, and DOM resizes so spotlight stays glued to the real element
  useEffect(() => {
    if (!tourOpen) return;

    const update = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      setTargetRect(findVisibleRect(step.selector, step.fallbackSelector));
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [tourOpen, step]);

  // Measure actual rendered card height so vertical clamping & top-placement never overlap
  useLayoutEffect(() => {
    if (!tourOpen || !cardRef.current) return;
    const h = cardRef.current.getBoundingClientRect().height;
    if (h > 100 && Math.abs(h - cardHeight) > 4) {
      setCardHeight(Math.round(h));
    }
  }, [tourOpen, stepIndex, viewport.width, cardHeight]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!tourOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTour();
      if (e.key === "ArrowRight") {
        setStepIndex((prev) => Math.min(GUIDED_STEPS.length - 1, prev + 1));
      }
      if (e.key === "ArrowLeft") {
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourOpen, closeTour]);

  const handleTryAction = useCallback(() => {
    closeTour();
    if (step.tryAction === "addAccount") openAddAccount();
    else if (step.tryAction === "addTransaction") openAddTransaction("expense");
    else if (step.tryAction === "openPin") openPinSetup();
  }, [closeTour, step.tryAction, openAddAccount, openAddTransaction, openPinSetup]);

  const [showExample, setShowExample] = useState(false);

  // Reset expandable example on step change
  useEffect(() => {
    setShowExample(false);
  }, [stepIndex, tourOpen]);

  const layout = useMemo(
    () =>
      computeCoachmarkLayout({
        targetRect,
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        preferredPlacement: step.preferredPlacement,
        desiredCardWidth: viewport.width < 640 ? Math.min(340, viewport.width - 24) : 330,
        estimatedCardHeight: Math.min(cardHeight, 210),
        gap: 12,
      }),
    [targetRect, viewport.width, viewport.height, step.preferredPlacement, cardHeight],
  );

  if (!tourOpen) return null;

  const StepIcon = step.icon;
  const showTryButton =
    Boolean(step.tryAction && step.tryLabel) && !(step.tryAction === "openPin" && pinConfigured);

  // On mobile or short viewports, dock compact coach-mark cleanly at the opposite safe edge
  // so it NEVER covers the highlighted spotlight target or clips the footer buttons.
  const isCompactViewport = viewport.width < 768 || viewport.height < 640;
  const targetMidY = layout.spotlight
    ? layout.spotlight.top + layout.spotlight.height / 2
    : viewport.height / 2;
  const dockAtTop = isCompactViewport && Boolean(layout.spotlight) && targetMidY > viewport.height * 0.52;
  const cardPositionStyle: React.CSSProperties = isCompactViewport
    ? {
        left: 12,
        right: 12,
        maxWidth: 420,
        marginInline: "auto",
        ...(dockAtTop
          ? { top: "max(12px, env(safe-area-inset-top))" }
          : { bottom: "max(12px, env(safe-area-inset-bottom))" }),
      }
    : {
        top: layout.cardTop,
        left: layout.cardLeft,
        width: layout.cardWidth,
      };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="coachmark-tour-title"
      className="fixed inset-0 z-[90]"
    >
      {/* Click-outside backdrop when centered (no spotlight box) */}
      {!layout.spotlight && (
        <div
          aria-hidden="true"
          onClick={closeTour}
          className="fixed inset-0 bg-[#02140F]/70 backdrop-blur-[1.5px] transition-opacity"
        />
      )}

      {/* Real glowing cutout spotlight locked onto the live feature element */}
      {layout.spotlight && (
        <>
          {/* Clickable dim capture layer behind popover */}
          <div aria-hidden="true" onClick={closeTour} className="fixed inset-0" />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-2xl border-2 border-[#F1C75B] transition-all duration-300 ease-out"
            style={{
              top: layout.spotlight.top,
              left: layout.spotlight.left,
              width: layout.spotlight.width,
              height: layout.spotlight.height,
              boxShadow:
                "0 0 0 9999px rgba(2, 20, 15, 0.68), 0 0 0 4px rgba(241, 199, 91, 0.25), 0 0 24px rgba(241, 199, 91, 0.3)",
            }}
          />
        </>
      )}

      {/* Sleek Compact Native-Style Coach-Mark Tooltip */}
      <div
        ref={cardRef}
        className="fixed z-10 flex max-h-[48dvh] flex-col overflow-hidden rounded-2xl border border-nusa-gold/45 bg-card text-foreground shadow-[0_18px_48px_rgba(0,0,0,0.45)] transition-all duration-300 ease-out"
        style={cardPositionStyle}
      >
        {/* Directional Pointer Arrow on desktop/tablet when positioned adjacent to target */}
        {!isCompactViewport && layout.arrow && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute h-3.5 w-3.5 rotate-45 border-nusa-gold/45 ${
              layout.arrow.side === "top"
                ? "-top-2 border-l border-t bg-[#053529]"
                : layout.arrow.side === "bottom"
                  ? "-bottom-2 border-b border-r bg-card"
                  : layout.arrow.side === "left"
                    ? "-left-2 border-b border-l bg-card"
                    : "-right-2 border-r border-t bg-card"
            }`}
            style={
              layout.arrow.side === "top" || layout.arrow.side === "bottom"
                ? { left: layout.arrow.offsetPx - 7 }
                : { top: layout.arrow.offsetPx - 7 }
            }
          />
        )}

        {/* Compact Single-Row Emerald Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 bg-gradient-to-r from-[#031D16] via-[#053529] to-[#075C43] px-3.5 py-2.5 text-white">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-nusa-gold/40 bg-white/10 text-nusa-goldlight">
              <StepIcon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#F6DF9A]">
                <Compass className="h-3 w-3 shrink-0" />
                <span>
                  {stepIndex + 1}/{GUIDED_STEPS.length} · {step.tabLabel}
                </span>
              </div>
              <h2
                id="coachmark-tour-title"
                className="truncate font-display text-xs font-extrabold leading-tight text-white sm:text-sm"
              >
                {step.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={closeTour}
            aria-label="Tutup panduan"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/90 transition-colors hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Slim Progress Strip */}
        <div className="flex shrink-0 items-center gap-0.5 bg-[#031D16] px-3.5 pb-1.5 pt-0.5">
          {GUIDED_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Lompat ke langkah ${idx + 1}: ${s.title}`}
              onClick={() => setStepIndex(idx)}
              className={`h-1 rounded-full transition-all ${
                idx === stepIndex
                  ? "flex-[2] bg-nusa-goldlight"
                  : idx < stepIndex
                    ? "flex-1 bg-white/60"
                    : "flex-1 bg-white/20 hover:bg-white/40"
              }`}
            />
          ))}
        </div>

        {/* Scrollable Compact Body */}
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3.5 py-2.5">
          <p className="text-xs leading-relaxed text-foreground">{step.description}</p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowExample((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-nusa-gold/35 bg-nusa-gold/10 px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-nusa-gold/15"
            >
              <Lightbulb className="h-3 w-3 shrink-0 text-nusa-gold" />
              {showExample ? "Sembunyikan contoh" : "Lihat contoh"}
            </button>
            {showTryButton && (
              <button
                type="button"
                onClick={handleTryAction}
                className="inline-flex items-center gap-1 rounded-lg border border-brand/35 bg-nusa-primary/10 px-2.5 py-1 text-[11px] font-bold text-brand hover:bg-nusa-primary/15"
              >
                <CheckCircle2 className="h-3 w-3" />
                {step.tryLabel}
              </button>
            )}
          </div>

          {showExample && (
            <div className="rounded-xl border border-nusa-gold/30 bg-nusa-gold/10 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              {step.example}
            </div>
          )}
        </div>

        {/* Guaranteed-Visible Compact Navigation Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-muted/40 px-3.5 py-2">
          <div className="flex items-center gap-1.5">
            {!isFirst ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali
              </button>
            ) : (
              <button
                type="button"
                onClick={closeTour}
                className="inline-flex min-h-8 items-center rounded-xl px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Lewati
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isLast ? (
              <button
                type="button"
                onClick={() =>
                  setStepIndex((prev) => Math.min(GUIDED_STEPS.length - 1, prev + 1))
                }
                className="inline-flex min-h-8 items-center gap-1 rounded-xl bg-nusa-gold px-3.5 py-1 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                Lanjut
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("dashboard");
                  closeTour();
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-xl bg-nusa-primary px-3.5 py-1 text-xs font-bold text-white hover:bg-nusa-primarydark"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Selesai
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
