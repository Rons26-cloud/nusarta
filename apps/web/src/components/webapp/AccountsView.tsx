"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  BellRing,
  CheckCircle2,
  FolderHeart,
  Landmark,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import {
  calibrateAccountBalance,
  createAccount,
  createTransaction,
  deleteAccount,
  formatDateTimeId,
  formatIdr,
  updateAccount,
} from "@/lib/finance-api";
import type { AccountType } from "@/lib/finance-types";
import {
  convertCurrency,
  getFxRatesSnapshot,
  refreshLiveFxRates,
  type FxRateTable,
} from "@/lib/fx-rates";
import { parseBankNotificationText } from "@/lib/smart-categorizer";
import { getSupabaseClient } from "@/lib/supabase";
import {
  INSTITUTION_PRESETS,
  InstitutionBadge,
  type InstitutionPreset,
} from "./InstitutionBadge";
import { PocketsPanel } from "./PocketsPanel";
import { useWorkspace } from "./WorkspaceContext";

const FILTER_TABS: Array<{ id: "all" | AccountType; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "bank", label: "Bank" },
  { id: "ewallet", label: "E-Wallet" },
  { id: "cash", label: "Tunai" },
  { id: "custom", label: "Lainnya" },
];

function accountSubtitle(type: AccountType, maskedNumber: string | null): string {
  if (maskedNumber) return maskedNumber;
  if (type === "cash") return "Uang Tunai";
  if (type === "bank") return "Rekening Bank";
  if (type === "ewallet") return "Dompet Digital";
  return "Akun Lainnya";
}

export function AccountsView() {
  const { user, data, hideBalance, openAddAccount, refresh, localePrefs } = useWorkspace();
  const [section, setSection] = useState<"accounts" | "pockets">("accounts");
  const [fxRates, setFxRates] = useState<FxRateTable>(() => getFxRatesSnapshot());
  const [filter, setFilter] = useState<"all" | AccountType>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [quickAdding, setQuickAdding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refreshLiveFxRates().then(setFxRates);
  }, []);

  // Read-only Bank / E-Wallet Notification Balance Sync
  const [syncOpen, setSyncOpen] = useState(false);
  const [notifText, setNotifText] = useState("");
  const [notifAccountId, setNotifAccountId] = useState("");
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);

  const activeAccounts = useMemo(
    () => data.accounts.filter((a) => !a.is_archived),
    [data.accounts],
  );
  const archivedAccounts = useMemo(
    () => data.accounts.filter((a) => a.is_archived),
    [data.accounts],
  );
  const filteredAccounts = useMemo(
    () =>
      filter === "all"
        ? activeAccounts
        : activeAccounts.filter((a) => a.type === filter),
    [activeAccounts, filter],
  );
  const institutionMap = useMemo(
    () => new Map(data.institutions.map((inst) => [inst.id, inst])),
    [data.institutions],
  );
  const parsedNotif = useMemo(
    () => parseBankNotificationText(notifText, data.categories),
    [notifText, data.categories],
  );

  const totalActive = activeAccounts.reduce(
    (sum, a) => sum + convertCurrency(a.balance, a.currency_code, localePrefs.currency, fxRates),
    0,
  );
  const masked = (val: string) =>
    hideBalance ? `${localePrefs.currency === "IDR" ? "Rp" : localePrefs.currency} ••••••••` : val;

  const existingNamesLower = useMemo(
    () => new Set(activeAccounts.map((a) => a.name.toLowerCase())),
    [activeAccounts],
  );

  async function handleQuickConnectPreset(preset: InstitutionPreset) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    setQuickAdding(preset.code);
    setError(null);
    try {
      const matchedInst = data.institutions.find(
        (i) =>
          i.code.toUpperCase() === preset.code ||
          i.name.toLowerCase().includes(preset.name.toLowerCase()),
      );
      await createAccount(client, user.id, {
        name: preset.name,
        type: preset.type,
        openingBalance: 0,
        institutionId: matchedInst?.id ?? null,
        isPrimary: activeAccounts.length === 0,
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Gagal menambah akun ${preset.name}.`);
    } finally {
      setQuickAdding(null);
    }
  }

  async function handleSyncNotification() {
    if (!parsedNotif || !user) return;
    const client = getSupabaseClient();
    if (!client) return;

    const matchedAcc =
      activeAccounts.find((a) => a.id === notifAccountId) ??
      activeAccounts.find((a) =>
        a.name.toLowerCase().includes(parsedNotif.institution.toLowerCase()),
      ) ??
      activeAccounts[0];

    if (!matchedAcc) {
      setNotifMsg("Tambahkan minimal 1 akun bank/e-wallet terlebih dahulu di atas.");
      return;
    }

    setNotifSaving(true);
    setNotifMsg(null);
    try {
      await createTransaction(client, user.id, {
        accountId: matchedAcc.id,
        categoryId: parsedNotif.suggestedCategoryId,
        kind: parsedNotif.kind,
        amount: parsedNotif.amount,
        title: parsedNotif.title,
        note: `Auto-Sync Notifikasi (${parsedNotif.institution})`,
      });
      if (parsedNotif.detectedBalance !== null) {
        await calibrateAccountBalance(client, user.id, matchedAcc.id, parsedNotif.detectedBalance);
      }
      await refresh();
      setNotifText("");
      setNotifMsg(
        parsedNotif.detectedBalance !== null
          ? `Transaksi ${parsedNotif.institution} (${formatIdr(parsedNotif.amount)}) dicatat & saldo ${matchedAcc.name} otomatis disinkronkan ke ${formatIdr(parsedNotif.detectedBalance)}!`
          : `Transaksi ${parsedNotif.institution} (${formatIdr(parsedNotif.amount)}) berhasil dicatat & saldo ${matchedAcc.name} otomatis diperbarui!`,
      );
    } catch (err) {
      setNotifMsg(err instanceof Error ? err.message : "Gagal menyinkronkan notifikasi.");
    } finally {
      setNotifSaving(false);
    }
  }

  async function handleSetPrimary(accountId: string) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    setBusyId(accountId);
    setError(null);
    try {
      await updateAccount(client, user.id, accountId, { is_primary: true });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menjadikan akun utama.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleArchive(accountId: string, nextArchived: boolean) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    setBusyId(accountId);
    setError(null);
    try {
      await updateAccount(client, user.id, accountId, { is_archived: nextArchived });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui status akun.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(accountId: string, name: string) {
    if (!window.confirm(`Hapus akun "${name}"? Transaksi terkait juga akan terhapus.`)) {
      return;
    }
    const client = getSupabaseClient();
    if (!client || !user) return;
    setBusyId(accountId);
    setError(null);
    try {
      await deleteAccount(client, user.id, accountId);
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Akun tidak dapat dihapus (kemungkinan masih terkait riwayat pindah saldo).",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <div
        data-tour="accounts-header"
        className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-nusa-gold/25 bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#063426] p-6 text-white shadow-md"
      >
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#B7CBBF]">
            Total Saldo Akun Aktif ({activeAccounts.length} akun)
          </p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-white">
            {masked(formatIdr(totalActive))}
          </p>
          <p className="mt-1 text-xs text-[#CFE0D7]">
            Tersinkronisasi otomatis di Web &amp; Android.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSyncOpen((prev) => !prev)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
          >
            <BellRing className="h-4 w-4 text-nusa-goldlight" />
            Sinkron Saldo Bank / E-Wallet
          </button>
          <button
            type="button"
            onClick={openAddAccount}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            <Plus className="h-4 w-4" />
            Tambah Akun
          </button>
        </div>
      </div>

      {/* Section Switcher: Rekening vs Kantong Tabungan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl bg-muted p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSection("accounts")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 transition-colors ${
              section === "accounts"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Landmark className="h-3.5 w-3.5" />
            Rekening ({activeAccounts.length})
          </button>
          <button
            type="button"
            onClick={() => setSection("pockets")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 transition-colors ${
              section === "pockets"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FolderHeart className="h-3.5 w-3.5" />
            Kantong Tabungan
          </button>
        </div>

        {section === "accounts" && (
          <div className="flex flex-wrap items-center gap-2">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-nusa-primary text-white shadow-sm"
                      : "border border-border bg-card text-muted-foreground hover:border-brand/40 hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {section === "pockets" && <PocketsPanel />}

      {section === "accounts" && (
      <>

      {/* Collapsible Read-Only Bank & E-Wallet Balance Sync Panel */}
      {syncOpen && (
        <section className="rounded-3xl border border-nusa-gold/30 bg-card p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/15 text-brand">
                <RefreshCw className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-foreground">
                  Sinkron Saldo dari Notifikasi Bank &amp; E-Wallet
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Tempel notifikasi bank atau e-wallet di bawah untuk memperbarui saldo tanpa
                  memasukkan PIN bank.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-nusa-primary/10 px-3 py-1 text-[11px] font-semibold text-brand">
              <ShieldCheck className="h-3.5 w-3.5" />
              Tanpa PIN Bank
            </span>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-2.5">
              <textarea
                rows={2}
                value={notifText}
                onChange={(e) => {
                  setNotifText(e.target.value);
                  setNotifMsg(null);
                }}
                placeholder="Tempel notifikasi bank/e-wallet (contoh: DANA: Pembayaran Rp 50.000 berhasil. Saldo akhir Rp 450.000)"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground outline-none focus:border-brand sm:text-sm"
              />
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setNotifText(
                      "DANA: Terima transfer Rp 250.000 dari BCA. Saldo akhir Rp 750.000",
                    )
                  }
                  className="rounded-full border border-border bg-muted px-3 py-1 font-medium text-foreground hover:border-brand"
                >
                  Contoh DANA
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setNotifText(
                      "BCA: Transfer masuk Rp 2.500.000 dari Gaji Bulanan. Saldo akhir Rp 10.950.000",
                    )
                  }
                  className="rounded-full border border-border bg-muted px-3 py-1 font-medium text-foreground hover:border-brand"
                >
                  Contoh BCA
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setNotifText(
                      "GoPay: Pembayaran QRIS Rp 45.000 di Kopi Kenangan. Sisa saldo Rp 305.000",
                    )
                  }
                  className="rounded-full border border-border bg-muted px-3 py-1 font-medium text-foreground hover:border-brand"
                >
                  Contoh GoPay
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setNotifText(
                      "SeaBank: Transfer masuk Rp 1.000.000 berhasil. Saldo akhir Rp 3.500.000",
                    )
                  }
                  className="rounded-full border border-border bg-muted px-3 py-1 font-medium text-foreground hover:border-brand"
                >
                  Contoh SeaBank
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-muted/40 p-3.5 text-xs">
              {parsedNotif ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <InstitutionBadge name={parsedNotif.institution} size="sm" />
                      <span className="font-semibold text-foreground">
                        {parsedNotif.institution}
                      </span>
                    </div>
                    <span
                      className={`font-display text-sm font-bold ${
                        parsedNotif.kind === "income" ? "text-positive" : "text-negative"
                      }`}
                    >
                      {parsedNotif.kind === "income" ? "+" : "-"}
                      {formatIdr(parsedNotif.amount)}
                    </span>
                  </div>
                  <p className="flex items-center gap-1 text-[11px] text-brand">
                    <Sparkles className="h-3.5 w-3.5" />
                    Kategori: {parsedNotif.suggestedCategoryName}
                  </p>
                  {parsedNotif.detectedBalance !== null && (
                    <p className="rounded-lg bg-nusa-primary/10 px-2.5 py-1 text-[11px] font-semibold text-brand">
                      Kalibrasi Saldo Otomatis: {formatIdr(parsedNotif.detectedBalance)}
                    </p>
                  )}
                  {activeAccounts.length > 0 && (
                    <select
                      value={notifAccountId}
                      onChange={(e) => setNotifAccountId(e.target.value)}
                      aria-label="Pilih akun tujuan sinkronisasi"
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-brand"
                    >
                      <option value="">Otomatis cocokkan ({parsedNotif.institution})</option>
                      {activeAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          Simpan ke: {acc.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={notifSaving}
                    onClick={() => void handleSyncNotification()}
                    className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-nusa-primary px-3 py-2 text-xs font-semibold text-white hover:bg-nusa-dark disabled:opacity-50"
                  >
                    {notifSaving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {notifSaving ? "Menyinkronkan..." : "Catat & Sinkronkan Saldo"}
                  </button>
                </div>
              ) : (
                <p className="py-5 text-center text-muted-foreground">
                  Tempel notifikasi transaksi atau pilih contoh di kiri untuk melihat kalibrasi
                  saldo otomatis.
                </p>
              )}
            </div>
          </div>

          {notifMsg && (
            <p className="mt-3 rounded-xl border border-nusa-primary/25 bg-nusa-primary/10 px-3.5 py-2 text-xs font-medium text-brand">
              {notifMsg}
            </p>
          )}
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-negative">
          {error}
        </p>
      )}

      {/* User's Active Accounts Grid FIRST — clean banking layout */}
      {filteredAccounts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
          <Landmark className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="mt-3 font-display text-lg font-bold text-foreground">
            {activeAccounts.length === 0
              ? "Belum ada akun aktif"
              : "Belum ada akun di kategori ini"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pilih cepat bank atau e-wallet di bawah, atau tekan Tambah Akun untuk memulai.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredAccounts.map((acc) => {
            const inst = acc.institution_id ? institutionMap.get(acc.institution_id) : null;
            const isSynced = Boolean(acc.last_synced_at);
            return (
              <div
                key={acc.id}
                className="flex flex-col justify-between rounded-3xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-brand/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <InstitutionBadge
                        name={acc.display_name || acc.name}
                        type={acc.type}
                        institutionCode={inst?.code}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base font-bold text-foreground">
                          {acc.display_name || acc.name}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">
                          {accountSubtitle(acc.type, acc.masked_account_number)}
                        </p>
                      </div>
                    </div>

                    {acc.is_primary ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-nusa-gold/15 px-2.5 py-1 text-[11px] font-semibold text-accent-foreground">
                        <Star className="h-3 w-3 fill-nusa-gold text-nusa-gold" />
                        Utama
                      </span>
                    ) : isSynced ? (
                      <span className="shrink-0 rounded-full bg-nusa-primary/12 px-2.5 py-1 text-[11px] font-semibold text-brand">
                        Auto-Sync
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-nusa-primary/10 px-2.5 py-1 text-[11px] font-semibold text-brand">
                        Manual
                      </span>
                    )}
                  </div>

                  <p className="mt-4 font-display text-2xl font-bold tabular-nums text-foreground">
                    {masked(formatIdr(acc.balance, acc.currency_code))}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {acc.last_synced_at
                      ? `Sinkron terakhir: ${formatDateTimeId(acc.last_synced_at)}`
                      : `Saldo awal: ${masked(formatIdr(acc.opening_balance, acc.currency_code))}`}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  {!acc.is_primary && (
                    <button
                      type="button"
                      disabled={busyId === acc.id}
                      onClick={() => handleSetPrimary(acc.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      <Star className="h-3.5 w-3.5" />
                      Utama
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === acc.id}
                    onClick={() => handleToggleArchive(acc.id, true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Arsipkan
                  </button>
                  <button
                    type="button"
                    disabled={busyId === acc.id}
                    onClick={() => handleDelete(acc.id, acc.name)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-negative hover:bg-negative/10 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Uniform Responsive Grid for Quick-Connect Bank & E-Wallet Presets */}
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">
              Tambah Cepat Bank &amp; E-Wallet Populer
            </h2>
            <p className="text-xs text-muted-foreground">
              Pilih logo bank atau e-wallet untuk langsung menambahkannya ke daftar akunmu.
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {INSTITUTION_PRESETS.map((preset) => {
            const alreadyAdded = existingNamesLower.has(preset.name.toLowerCase());
            const isBusy = quickAdding === preset.code;
            return (
              <button
                key={preset.code}
                type="button"
                disabled={isBusy}
                onClick={() => void handleQuickConnectPreset(preset)}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition-all disabled:opacity-50 ${
                  alreadyAdded
                    ? "border-nusa-primary/30 bg-nusa-primary/10 text-brand"
                    : "border-border bg-background text-foreground hover:border-brand/60 hover:bg-muted/60"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <InstitutionBadge
                    name={preset.name}
                    type={preset.type}
                    institutionCode={preset.code}
                    size="sm"
                  />
                  <span className="truncate">{preset.name}</span>
                </span>
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
                ) : alreadyAdded ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand" />
                ) : (
                  <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {archivedAccounts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-muted-foreground">
            Akun Diarsipkan ({archivedAccounts.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {archivedAccounts.map((acc) => {
              const inst = acc.institution_id ? institutionMap.get(acc.institution_id) : null;
              return (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/40 p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <InstitutionBadge
                      name={acc.display_name || acc.name}
                      type={acc.type}
                      institutionCode={inst?.code}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{acc.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {masked(formatIdr(acc.balance, acc.currency_code))}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === acc.id}
                    onClick={() => handleToggleArchive(acc.id, false)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" />
                    Aktifkan
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
      </>
      )}
    </div>
  );
}
