"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  deleteTransaction,
  exportTransactionsCsv,
  formatDateTimeId,
  formatIdr,
} from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function TransactionsView() {
  const { user, data, hideBalance, openAddTransaction, refresh } = useWorkspace();
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "income" | "expense" | "transfer">("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const accountMap = useMemo(
    () => new Map(data.accounts.map((a) => [a.id, a])),
    [data.accounts],
  );
  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (kindFilter !== "all" && tx.kind !== kindFilter) return false;
      if (accountFilter !== "all" && tx.account_id !== accountFilter) return false;
      if (!q) return true;
      const accName = accountMap.get(tx.account_id)?.name.toLowerCase() ?? "";
      const catName = tx.category_id
        ? (categoryMap.get(tx.category_id)?.name.toLowerCase() ?? "")
        : "";
      return (
        (tx.title ?? "").toLowerCase().includes(q) ||
        (tx.note ?? "").toLowerCase().includes(q) ||
        accName.includes(q) ||
        catName.includes(q)
      );
    });
  }, [data.transactions, query, kindFilter, accountFilter, accountMap, categoryMap]);

  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  async function handleDelete(id: string) {
    if (!window.confirm("Hapus transaksi ini? Saldo akun akan dihitung ulang otomatis.")) return;
    const client = getSupabaseClient();
    if (!client || !user) return;
    setBusyId(id);
    try {
      await deleteTransaction(client, user.id, id);
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  function handleExportCsv() {
    const csv = exportTransactionsCsv(filtered, data.accounts, data.categories);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nusarta-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, catatan, kategori, akun..."
              className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3.5 text-sm text-foreground outline-none focus:border-brand"
            />
          </div>
          <select
            aria-label="Filter jenis transaksi"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
            className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand"
          >
            <option value="all">Semua Jenis</option>
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
            <option value="transfer">Pindah Saldo</option>
          </select>
          <select
            aria-label="Filter akun"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand"
          >
            <option value="all">Semua Akun</option>
            {data.accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:border-brand disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => openAddTransaction("expense")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            <Plus className="h-4 w-4" />
            Catat
          </button>
        </div>
      </div>

      {/* List */}
      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <p className="mb-4 text-xs text-muted-foreground">
          Menampilkan <strong className="text-foreground">{filtered.length}</strong> transaksi
        </p>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-sm text-muted-foreground">
            Tidak ada transaksi yang cocok dengan filter saat ini.
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((tx) => {
              const acc = accountMap.get(tx.account_id);
              const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
              const toAcc = tx.transfer ? accountMap.get(tx.transfer.to_account_id) : null;
              const titleText =
                tx.title ||
                (tx.kind === "transfer"
                  ? `Pindah Saldo${toAcc ? ` → ${toAcc.name}` : ""}`
                  : cat?.name || (tx.kind === "income" ? "Pemasukan" : "Pengeluaran"));

              return (
                <li
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 sm:flex-nowrap"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        tx.kind === "income"
                          ? "bg-positive/15 text-positive"
                          : tx.kind === "transfer"
                            ? "bg-nusa-primary/15 text-brand"
                            : "bg-negative/15 text-negative"
                      }`}
                    >
                      {tx.kind === "income" ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : tx.kind === "transfer" ? (
                        <ArrowLeftRight className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{titleText}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {acc?.name ?? "Akun"}
                        {cat ? ` · ${cat.name}` : ""} · {formatDateTimeId(tx.occurred_at)}
                      </p>
                      {tx.note && (
                        <p className="mt-0.5 truncate text-xs text-muted-foreground/80">{tx.note}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`text-sm font-bold ${
                        tx.kind === "income"
                          ? "text-positive"
                          : tx.kind === "transfer"
                            ? "text-brand"
                            : "text-negative"
                      }`}
                    >
                      {tx.kind === "income" ? "+" : tx.kind === "expense" ? "−" : ""}{" "}
                      {masked(formatIdr(tx.amount))}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === tx.id}
                      onClick={() => handleDelete(tx.id)}
                      aria-label="Hapus transaksi"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-negative/10 hover:text-negative disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
