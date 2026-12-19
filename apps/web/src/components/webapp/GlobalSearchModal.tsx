"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Landmark,
  ReceiptText,
  Search,
  Target,
  X,
} from "lucide-react";
import { formatDateId, formatIdr } from "@/lib/finance-api";
import { type AppTab, useWorkspace } from "./WorkspaceContext";

const QUICK_ROUTES: Array<{ tab: AppTab; label: string; keywords: string }> = [
  { tab: "dashboard", label: "Beranda & Ringkasan", keywords: "home dashboard saldo" },
  { tab: "accounts", label: "Akun Bank & E-Wallet", keywords: "bca mandiri seabank gopay dana ovo" },
  { tab: "transactions", label: "Riwayat Transaksi & Tong Sampah", keywords: "pengeluaran pemasukan sampah struk" },
  { tab: "wealth", label: "Aset & Kekayaan Bersih (Net Worth)", keywords: "emas saham deposito reksa dana properti" },
  { tab: "calendar", label: "Kalender Arus Kas Bulanan", keywords: "tanggal jadwal bulanan" },
  { tab: "debts", label: "Hutang, Piutang & Tagihan Rutin", keywords: "pinjaman patungan cicilan kos listrik" },
  { tab: "business", label: "Mode Usaha UMKM & Dompet Bersama", keywords: "umkm laba rugi omzet hpp keluarga" },
  { tab: "calculators", label: "Kalkulator Zakat, Dana Darurat & KPR", keywords: "zakat maal nisab darurat kpr cicilan" },
  { tab: "import", label: "Impor CSV & Tempel Struk QRIS", keywords: "csv import qris struk notif" },
  { tab: "budgets", label: "Budget & Batas Pengeluaran", keywords: "anggaran batas limit" },
  { tab: "goals", label: "Tujuan Keuangan", keywords: "tabungan target impian" },
  { tab: "reports", label: "Laporan, Analitik & Ekspor PDF", keywords: "pdf csv grafik laporan" },
  { tab: "security", label: "Keamanan, PIN, 2FA & Perangkat", keywords: "pin biometrik 2fa totp perangkat pdp" },
  { tab: "settings", label: "Pengaturan & Profil", keywords: "profil tema akun" },
];

export function GlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { data, hideBalance, setActiveTab } = useWorkspace();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matchedRoutes = useMemo(() => {
    if (!q) return QUICK_ROUTES.slice(0, 6);
    return QUICK_ROUTES.filter(
      (r) => r.label.toLowerCase().includes(q) || r.keywords.includes(q),
    ).slice(0, 6);
  }, [q]);

  const matchedAccounts = useMemo(() => {
    if (!q) return [];
    return data.accounts
      .filter((a) => (a.display_name || a.name).toLowerCase().includes(q))
      .slice(0, 4);
  }, [data.accounts, q]);

  const matchedTransactions = useMemo(() => {
    if (!q) return [];
    return data.transactions
      .filter(
        (t) =>
          (t.title ?? "").toLowerCase().includes(q) ||
          (t.note ?? "").toLowerCase().includes(q) ||
          String(t.amount).includes(q),
      )
      .slice(0, 5);
  }, [data.transactions, q]);

  const matchedGoals = useMemo(() => {
    if (!q) return [];
    return data.goals
      .filter((g) => g.name.toLowerCase().includes(q))
      .slice(0, 3);
  }, [data.goals, q]);

  if (!open) return null;

  const masked = (val: string) => (hideBalance ? "Rp ••••••" : val);
  const goTo = (tab: AppTab) => {
    setActiveTab(tab);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat NUSARTA"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-16 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-brand" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari transaksi, akun, kalkulator zakat, UMKM, keamanan..."
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto p-4 text-xs">
          {matchedRoutes.length > 0 && (
            <div>
              <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Menu &amp; Fitur Cepat
              </p>
              <div className="space-y-1">
                {matchedRoutes.map((item) => (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => goTo(item.tab)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-muted"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedAccounts.length > 0 && (
            <div>
              <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Akun Keuangan
              </p>
              <div className="space-y-1">
                {matchedAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => goTo("accounts")}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-muted"
                  >
                    <span className="flex items-center gap-2 font-semibold text-foreground">
                      <Landmark className="h-3.5 w-3.5 text-brand" />
                      {acc.display_name || acc.name}
                    </span>
                    <span className="font-bold text-foreground">
                      {masked(formatIdr(acc.balance))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedTransactions.length > 0 && (
            <div>
              <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Transaksi
              </p>
              <div className="space-y-1">
                {matchedTransactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => goTo("transactions")}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-muted"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <ReceiptText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {tx.title || "Transaksi"}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatDateId(tx.occurred_at)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-bold ${
                        tx.kind === "income" ? "text-positive" : "text-negative"
                      }`}
                    >
                      {masked(formatIdr(tx.amount))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedGoals.length > 0 && (
            <div>
              <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Tujuan Keuangan
              </p>
              <div className="space-y-1">
                {matchedGoals.map((goal) => (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => goTo("goals")}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-muted"
                  >
                    <span className="flex items-center gap-2 font-semibold text-foreground">
                      <Target className="h-3.5 w-3.5 text-brand" />
                      {goal.name}
                    </span>
                    <span className="text-muted-foreground">
                      {masked(formatIdr(goal.current))} / {masked(formatIdr(goal.target))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {q &&
            matchedRoutes.length === 0 &&
            matchedAccounts.length === 0 &&
            matchedTransactions.length === 0 &&
            matchedGoals.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;.
              </p>
            )}
        </div>
      </div>
    </div>
  );
}
