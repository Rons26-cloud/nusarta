"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, Landmark, Plus, Star, Trash2 } from "lucide-react";
import { deleteAccount, formatIdr, updateAccount } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function AccountsView() {
  const { user, data, hideBalance, openAddAccount, refresh } = useWorkspace();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeAccounts = data.accounts.filter((a) => !a.is_archived);
  const archivedAccounts = data.accounts.filter((a) => a.is_archived);
  const totalActive = activeAccounts.reduce((sum, a) => sum + a.balance, 0);
  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Saldo Akun Aktif
          </p>
          <p className="mt-1 font-display text-3xl font-bold text-foreground">
            {masked(formatIdr(totalActive))}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Saldo dihitung otomatis oleh ledger Supabase dari saldo awal dan seluruh transaksi.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddAccount}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
        >
          <Plus className="h-4 w-4" />
          Tambah Akun
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-negative">
          {error}
        </p>
      )}

      {activeAccounts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
          <Landmark className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="mt-3 font-display text-lg font-bold text-foreground">Belum ada akun aktif</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Mulai dengan menambahkan Kas, Rekening Bank, atau E-Wallet.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {activeAccounts.map((acc) => (
            <div
              key={acc.id}
              className="flex flex-col justify-between rounded-3xl border border-border bg-card p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-nusa-primary/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand">
                    {acc.type}
                  </span>
                  {acc.is_primary ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-nusa-gold/15 px-2.5 py-1 text-[11px] font-semibold text-accent-foreground">
                      <Star className="h-3 w-3 fill-nusa-gold text-nusa-gold" />
                      Utama
                    </span>
                  ) : (
                    <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
                      Manual
                    </span>
                  )}
                </div>

                <h3 className="mt-3 font-display text-lg font-bold text-foreground">{acc.name}</h3>
                {acc.masked_account_number && (
                  <p className="text-xs text-muted-foreground">{acc.masked_account_number}</p>
                )}

                <p className="mt-4 font-display text-2xl font-bold text-foreground">
                  {masked(formatIdr(acc.balance, acc.currency_code))}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Saldo awal: {masked(formatIdr(acc.opening_balance, acc.currency_code))}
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
                    Jadikan Utama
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
          ))}
        </div>
      )}

      {archivedAccounts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-muted-foreground">
            Akun Diarsipkan ({archivedAccounts.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {archivedAccounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/40 p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{acc.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {masked(formatIdr(acc.balance, acc.currency_code))}
                  </p>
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
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
