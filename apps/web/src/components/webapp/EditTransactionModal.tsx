"use client";

import { useEffect, useState } from "react";
import { Hash, Loader2, X } from "lucide-react";
import {
  getShortCurrencyPrefix,
  numberToMoneyInput,
  parseMoneyInput,
} from "@/lib/currency-input";
import { updateTransaction } from "@/lib/finance-api";
import type { Transaction } from "@/lib/finance-types";
import { getSupabaseClient } from "@/lib/supabase";
import { CurrencyAmountInput } from "./CurrencyAmountInput";
import { useWorkspace } from "./WorkspaceContext";

const SUGGESTED_TAGS = ["#Kantor", "#Reimburse", "#Liburan", "#Keluarga", "#Usaha"];

export function EditTransactionModal({
  transaction,
  onClose,
}: {
  transaction: Transaction | null;
  onClose: () => void;
}) {
  const { user, data, refresh, localePrefs } = useWorkspace();
  const [kind, setKind] = useState<"income" | "expense">("expense");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedAccCurrency =
    data.accounts.find((a) => a.id === (accountId || transaction?.account_id))?.currency_code ||
    localePrefs.currency ||
    "IDR";

  useEffect(() => {
    if (!transaction) return;
    const accCur =
      data.accounts.find((a) => a.id === transaction.account_id)?.currency_code ||
      localePrefs.currency ||
      "IDR";
    setKind(transaction.kind === "income" ? "income" : "expense");
    setAccountId(transaction.account_id);
    setCategoryId(transaction.category_id ?? "");
    setAmount(numberToMoneyInput(transaction.amount, accCur));
    setTitle(transaction.title ?? "");
    setNote(transaction.note ?? "");
    setDate((transaction.occurred_at || new Date().toISOString()).slice(0, 10));
    setError(null);
  }, [transaction, data.accounts, localePrefs.currency]);

  if (!transaction) return null;

  const activeAccounts = data.accounts.filter((a) => !a.is_archived || a.id === transaction.account_id);
  const categories = data.categories.filter((c) => !c.is_archived && c.kind === kind);

  function toggleTag(tag: string) {
    const clean = note.trim();
    if (clean.toLowerCase().includes(tag.toLowerCase())) {
      setNote(
        clean
          .replace(new RegExp(`\\s*${tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "ig"), "")
          .trim(),
      );
    } else {
      setNote(clean ? `${clean} ${tag}` : tag);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!transaction || !user) return;
    const client = getSupabaseClient();
    if (!client) return;
    const num = parseMoneyInput(amount, selectedAccCurrency);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Masukkan nominal lebih dari 0.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const occurredAt = date
        ? new Date(`${date}T${(transaction.occurred_at || "12:00:00").slice(11, 19) || "12:00:00"}`).toISOString()
        : transaction.occurred_at;
      await updateTransaction(client, user.id, transaction.id, {
        accountId,
        categoryId: categoryId || null,
        kind,
        amount: num,
        title,
        note,
        occurredAt,
      });
      await refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui transaksi.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-tx-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <h2 id="edit-tx-title" className="font-display text-lg font-bold text-foreground">
            Edit Transaksi
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-muted p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setKind("expense")}
              className={`rounded-xl py-2 ${
                kind === "expense" ? "bg-negative text-white" : "text-muted-foreground"
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setKind("income")}
              className={`rounded-xl py-2 ${
                kind === "income" ? "bg-positive text-white" : "text-muted-foreground"
              }`}
            >
              Pemasukan
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                Nominal ({getShortCurrencyPrefix(selectedAccCurrency)} · {selectedAccCurrency})
              </label>
              <CurrencyAmountInput
                required
                value={amount}
                onChange={setAmount}
                currencyCode={selectedAccCurrency}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Judul</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Akun</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className={inputClass}
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.display_name || a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Kategori</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={inputClass}
              >
                <option value="">Tanpa kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Catatan &amp; #Tag</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tambah catatan atau #tag..."
              className={inputClass}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SUGGESTED_TAGS.map((tag) => {
                const active = note.toLowerCase().includes(tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "bg-nusa-primary text-white"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Hash className="h-3 w-3" />
                    {tag.slice(1)}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-xs text-negative">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-gold px-5 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
