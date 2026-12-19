"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Loader2, Paperclip, Plus, Sparkles, X } from "lucide-react";
import {
  createInternalTransfer,
  createTransaction,
  formatIdr,
  uploadTransactionReceipt,
} from "@/lib/finance-api";
import { suggestCategory } from "@/lib/smart-categorizer";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

const QUICK_AMOUNTS = [25_000, 50_000, 100_000, 250_000, 500_000];

export function AddTransactionModal() {
  const {
    txModalOpen,
    txModalDefaultKind,
    closeTxModal,
    openAddAccount,
    user,
    data,
    refresh,
  } = useWorkspace();

  const activeAccounts = data.accounts.filter((a) => !a.is_archived);
  const [kind, setKind] = useState<"expense" | "income" | "transfer">(txModalDefaultKind);
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!txModalOpen) return;
    setKind(txModalDefaultKind);
    setError(null);
    if (activeAccounts.length > 0 && !accountId) {
      setAccountId(activeAccounts[0].id);
    }
    if (activeAccounts.length > 1 && !toAccountId) {
      setToAccountId(activeAccounts[1].id);
    }
  }, [txModalOpen, txModalDefaultKind, activeAccounts, accountId, toAccountId]);

  const smartSuggestion = useMemo(() => {
    if (kind === "transfer") return null;
    const text = `${title} ${note}`.trim();
    if (!text) return null;
    return suggestCategory(text, kind, data.categories);
  }, [title, note, kind, data.categories]);

  if (!txModalOpen) return null;

  const filteredCategories = data.categories.filter(
    (c) => !c.is_archived && c.kind === kind,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const client = getSupabaseClient();
    if (!client || !user) return;

    const numericAmount = Number(amount.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Masukkan nominal lebih dari Rp 0.");
      return;
    }

    const chosenFrom = accountId || activeAccounts[0]?.id;
    if (!chosenFrom) {
      setError("Tambahkan minimal satu akun keuangan terlebih dahulu.");
      return;
    }

    setSaving(true);
    try {
      if (kind === "transfer") {
        const chosenTo = toAccountId || activeAccounts.find((a) => a.id !== chosenFrom)?.id;
        if (!chosenTo || chosenTo === chosenFrom) {
          setError("Pilih akun tujuan yang berbeda dari akun asal.");
          setSaving(false);
          return;
        }
        await createInternalTransfer(client, {
          fromAccountId: chosenFrom,
          toAccountId: chosenTo,
          amount: numericAmount,
          note: note.trim() || title.trim() || undefined,
        });
      } else {
        const occurredAt = date
          ? new Date(`${date}T${new Date().toTimeString().slice(0, 8)}`).toISOString()
          : new Date().toISOString();
        const createdTxId = await createTransaction(client, user.id, {
          accountId: chosenFrom,
          categoryId: categoryId || null,
          kind,
          amount: numericAmount,
          title: title.trim() || undefined,
          note: note.trim() || undefined,
          occurredAt,
        });
        if (receiptFile && createdTxId) {
          try {
            await uploadTransactionReceipt(client, user.id, createdTxId, receiptFile);
          } catch {
            /* Transaction already saved; receipt upload requires receipts bucket migration */
          }
        }
      }
      await refresh();
      setAmount("");
      setTitle("");
      setNote("");
      setCategoryId("");
      setReceiptFile(null);
      closeTxModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan transaksi.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-brand";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-tx-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="add-tx-title" className="font-display text-lg font-bold text-foreground">
            Catat Transaksi
          </h2>
          <button
            type="button"
            onClick={closeTxModal}
            aria-label="Tutup modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {activeAccounts.length === 0 ? (
          <div className="mt-6 space-y-4 rounded-2xl border border-border bg-muted/50 p-5 text-center">
            <p className="text-sm text-muted-foreground">
              Kamu belum memiliki akun keuangan aktif. Buat akun pertama (misalnya Dompet Tunai atau
              Bank) sebelum mencatat transaksi.
            </p>
            <button
              type="button"
              onClick={() => {
                closeTxModal();
                openAddAccount();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              <Plus className="h-4 w-4" />
              Buat Akun Pertama
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Kind selector */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setKind("expense");
                  setCategoryId("");
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  kind === "expense"
                    ? "bg-card text-negative shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setKind("income");
                  setCategoryId("");
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  kind === "income"
                    ? "bg-card text-positive shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ArrowDownLeft className="h-3.5 w-3.5" />
                Pemasukan
              </button>
              <button
                type="button"
                onClick={() => setKind("transfer")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
                  kind === "transfer"
                    ? "bg-card text-brand shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Pindah Saldo
              </button>
            </div>

            {/* Amount */}
            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Nominal (Rp)
              </label>
              <input
                id="tx-amount"
                type="number"
                required
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 50000"
                className={`${inputClass} font-display text-lg font-bold`}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmount(String(val))}
                    className="rounded-lg border border-border bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:border-brand hover:text-foreground"
                  >
                    +{(val / 1000).toLocaleString("id-ID")}rb
                  </button>
                ))}
              </div>
            </div>

            {/* Account(s) */}
            <div>
              <label
                htmlFor="tx-account"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                {kind === "transfer" ? "Dari Akun" : "Akun"}
              </label>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className={inputClass}
              >
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatIdr(acc.balance)})
                  </option>
                ))}
              </select>
            </div>

            {kind === "transfer" ? (
              <div>
                <label
                  htmlFor="tx-to-account"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Ke Akun
                </label>
                {activeAccounts.length < 2 ? (
                  <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                    Butuh minimal 2 akun aktif untuk pindah saldo internal.
                  </p>
                ) : (
                  <select
                    id="tx-to-account"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className={inputClass}
                  >
                    {activeAccounts
                      .filter((a) => a.id !== accountId)
                      .map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({formatIdr(acc.balance)})
                        </option>
                      ))}
                  </select>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="tx-category"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      Kategori
                    </label>
                    <select
                      id="tx-category"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Tanpa kategori</option>
                      {filteredCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="tx-date"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      Tanggal
                    </label>
                    <input
                      id="tx-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="tx-title"
                    className="mb-1.5 block text-xs font-medium text-muted-foreground"
                  >
                    Judul (Opsional)
                  </label>
                  <input
                    id="tx-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: GoFood makan siang / Gaji bulanan"
                    className={inputClass}
                  />
                  {smartSuggestion && smartSuggestion.id !== categoryId && (
                    <button
                      type="button"
                      onClick={() => setCategoryId(smartSuggestion.id)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-brand/30 bg-nusa-primary/10 px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-nusa-primary/15"
                    >
                      <Sparkles className="h-3 w-3" />
                      Saran otomatis: {smartSuggestion.name} (Gunakan)
                    </button>
                  )}
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="tx-note"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Catatan (Opsional)
              </label>
              <input
                id="tx-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Tambahkan detail singkat..."
                className={inputClass}
              />
            </div>

            {kind !== "transfer" && (
              <div>
                <label
                  htmlFor="tx-receipt"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                >
                  <Paperclip className="h-3.5 w-3.5 text-brand" />
                  Lampirkan Foto Struk / Bukti QRIS (Opsional · Maks 5 MB)
                </label>
                <input
                  id="tx-receipt"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    if (f && f.size > 5 * 1024 * 1024) {
                      setError("Ukuran file struk melebihi 5 MB.");
                      e.target.value = "";
                      return;
                    }
                    setReceiptFile(f);
                  }}
                  className="w-full rounded-xl border border-dashed border-border bg-background px-3 py-2 text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-nusa-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand"
                />
                {receiptFile && (
                  <p className="mt-1 text-[11px] text-brand">
                    Terlampir: <strong>{receiptFile.name}</strong> (disimpan di storage privat terenkripsi)
                  </p>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-negative">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeTxModal}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || (kind === "transfer" && activeAccounts.length < 2)}
                className="inline-flex items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
