"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Hash,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import {
  createReceiptSignedUrl,
  createTransaction,
  deleteTransaction,
  exportTransactionsCsv,
  fetchTransactionReceiptMap,
  formatDateTimeId,
  formatIdr,
} from "@/lib/finance-api";
import type { Transaction } from "@/lib/finance-types";
import { detectDuplicateTransactions, extractTransactionTags } from "@/lib/insights-engine";
import { getSupabaseClient } from "@/lib/supabase";
import { EditTransactionModal } from "./EditTransactionModal";
import { QuickTemplatesBar } from "./QuickTemplatesBar";
import { useWorkspace } from "./WorkspaceContext";

interface TrashedTx {
  tx: Transaction;
  deletedAt: string;
}

const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function TransactionsView() {
  const { user, data, hideBalance, openAddTransaction, refresh } = useWorkspace();
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "income" | "expense" | "transfer">("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"active" | "trash">("active");
  const [trashed, setTrashed] = useState<TrashedTx[]>([]);
  const [receiptMap, setReceiptMap] = useState<
    Record<string, { storagePath: string; fileName: string }>
  >({});

  const trashKey = `nusarta.tx_trash.${user?.id ?? "anon"}`;

  const saveTrash = useCallback(
    (items: TrashedTx[]) => {
      const cutoff = Date.now() - TRASH_RETENTION_MS;
      const fresh = items.filter((i) => Date.parse(i.deletedAt) >= cutoff);
      setTrashed(fresh);
      try {
        window.localStorage.setItem(trashKey, JSON.stringify(fresh));
      } catch {
        /* ignore */
      }
    },
    [trashKey],
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(trashKey);
      if (raw) {
        const parsed = JSON.parse(raw) as TrashedTx[];
        const cutoff = Date.now() - TRASH_RETENTION_MS;
        setTrashed(parsed.filter((i) => Date.parse(i.deletedAt) >= cutoff));
      }
    } catch {
      /* ignore */
    }
    const client = getSupabaseClient();
    if (client && user) {
      void fetchTransactionReceiptMap(client, user.id).then(setReceiptMap);
    }
  }, [trashKey, user, data.transactions.length]);

  const accountMap = useMemo(
    () => new Map(data.accounts.map((a) => [a.id, a])),
    [data.accounts],
  );
  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );

  const allTags = useMemo(() => {
    const map = new Map<string, { label: string; count: number; total: number }>();
    for (const tx of data.transactions) {
      for (const tag of extractTransactionTags(tx)) {
        const key = tag.toLowerCase();
        const cur = map.get(key) ?? { label: tag, count: 0, total: 0 };
        cur.count += 1;
        cur.total += tx.amount;
        map.set(key, cur);
      }
    }
    return Array.from(map.entries()).map(([key, v]) => ({ key, ...v }));
  }, [data.transactions]);

  const duplicatePairs = useMemo(
    () => detectDuplicateTransactions(data.transactions),
    [data.transactions],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (kindFilter !== "all" && tx.kind !== kindFilter) return false;
      if (accountFilter !== "all" && tx.account_id !== accountFilter) return false;
      if (tagFilter !== "all") {
        const txTags = extractTransactionTags(tx).map((t) => t.toLowerCase());
        if (!txTags.includes(tagFilter)) return false;
      }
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
  }, [data.transactions, query, kindFilter, accountFilter, tagFilter, accountMap, categoryMap]);

  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  async function handleDelete(tx: Transaction) {
    if (
      !window.confirm(
        "Pindahkan transaksi ini ke Tong Sampah (dapat dipulihkan dalam 30 hari)? Saldo akun akan dihitung ulang otomatis.",
      )
    ) {
      return;
    }
    const client = getSupabaseClient();
    if (!client || !user) return;
    setBusyId(tx.id);
    try {
      await deleteTransaction(client, user.id, tx.id);
      if (tx.kind === "income" || tx.kind === "expense") {
        saveTrash([{ tx, deletedAt: new Date().toISOString() }, ...trashed]);
      }
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleRestoreFromTrash(item: TrashedTx) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    if (item.tx.kind !== "income" && item.tx.kind !== "expense") return;
    setBusyId(item.tx.id);
    try {
      await createTransaction(client, user.id, {
        accountId: item.tx.account_id,
        categoryId: item.tx.category_id,
        kind: item.tx.kind,
        amount: item.tx.amount,
        title: item.tx.title ?? undefined,
        note: item.tx.note ?? undefined,
        occurredAt: item.tx.occurred_at,
      });
      saveTrash(trashed.filter((t) => t.tx.id !== item.tx.id));
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleOpenReceipt(storagePath: string) {
    const client = getSupabaseClient();
    if (!client) return;
    const url = await createReceiptSignedUrl(client, storagePath);
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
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
      <div
        data-tour="transactions-toolbar"
        className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between"
      >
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

      <QuickTemplatesBar compact />

      {/* Duplicate Transaction Alert */}
      {duplicatePairs.length > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs">
          <p className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Terdeteksi {duplicatePairs.length} kemungkinan transaksi ganda di hari yang sama
          </p>
          <div className="mt-2 space-y-1.5">
            {duplicatePairs.slice(0, 3).map((pair) => (
              <div
                key={pair.duplicate.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/80 px-3 py-2"
              >
                <span className="text-foreground">
                  <strong>{pair.duplicate.title || "Transaksi"}</strong> ·{" "}
                  {masked(formatIdr(pair.duplicate.amount))}
                </span>
                <button
                  type="button"
                  disabled={busyId === pair.duplicate.id}
                  onClick={() => void handleDelete(pair.duplicate)}
                  className="rounded-lg bg-negative/15 px-2.5 py-1 font-bold text-negative hover:bg-negative/25"
                >
                  Hapus Dobel
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* #Tag Filter Bar */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTagFilter("all")}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              tagFilter === "all"
                ? "bg-nusa-primary text-white"
                : "border border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            Semua Tag
          </button>
          {allTags.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTagFilter(tagFilter === t.key ? "all" : t.key)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                tagFilter === t.key
                  ? "bg-nusa-primary text-white"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <Hash className="h-3 w-3" />
              {t.label.slice(1)} ({masked(formatIdr(t.total))})
            </button>
          ))}
        </div>
      )}

      {/* List or 30-day Trash */}
      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-xl bg-muted p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("active")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                viewMode === "active"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground"
              }`}
            >
              Aktif ({filtered.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("trash")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                viewMode === "trash"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground"
              }`}
            >
              Tong Sampah 30 Hari ({trashed.length})
            </button>
          </div>
          {viewMode === "trash" && trashed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Kosongkan semua transaksi di Tong Sampah secara permanen?")) {
                  saveTrash([]);
                }
              }}
              className="text-xs font-semibold text-negative hover:underline"
            >
              Kosongkan Tong Sampah
            </button>
          )}
        </div>

        {viewMode === "trash" ? (
          trashed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-sm text-muted-foreground">
              Tong Sampah kosong. Transaksi yang dihapus akan tersimpan di sini selama 30 hari agar bisa dipulihkan kapan saja.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {trashed.map((item) => (
                <li
                  key={`${item.tx.id}-${item.deletedAt}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {item.tx.title || (item.tx.kind === "income" ? "Pemasukan" : "Pengeluaran")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {masked(formatIdr(item.tx.amount))} · Dihapus {formatDateTimeId(item.deletedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.tx.id}
                      onClick={() => void handleRestoreFromTrash(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-nusa-dark disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Pulihkan
                    </button>
                    <button
                      type="button"
                      onClick={() => saveTrash(trashed.filter((t) => t.tx.id !== item.tx.id))}
                      className="rounded-xl border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-negative"
                    >
                      Hapus Permanen
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-sm text-muted-foreground">
            Tidak ada transaksi yang cocok dengan filter saat ini.
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((tx) => {
              const acc = accountMap.get(tx.account_id);
              const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
              const toAcc = tx.transfer ? accountMap.get(tx.transfer.to_account_id) : null;
              const receipt = receiptMap[tx.id];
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
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">{titleText}</p>
                        {receipt && (
                          <button
                            type="button"
                            onClick={() => void handleOpenReceipt(receipt.storagePath)}
                            className="inline-flex items-center gap-1 rounded-full bg-nusa-primary/10 px-2 py-0.5 text-[10px] font-semibold text-brand hover:bg-nusa-primary/20"
                          >
                            <Paperclip className="h-3 w-3" />
                            Struk
                          </button>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {acc?.name ?? "Akun"}
                        {cat ? ` · ${cat.name}` : ""} · {formatDateTimeId(tx.occurred_at)}
                      </p>
                      {tx.note && (
                        <p className="mt-0.5 truncate text-xs text-muted-foreground/80">{tx.note}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
                    {tx.kind !== "transfer" && (
                      <button
                        type="button"
                        onClick={() => setEditingTx(tx)}
                        aria-label="Edit transaksi"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === tx.id}
                      onClick={() => void handleDelete(tx)}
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

      <EditTransactionModal transaction={editingTx} onClose={() => setEditingTx(null)} />
    </div>
  );
}
