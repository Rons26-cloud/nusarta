"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Loader2,
  ReceiptText,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  calibrateAccountBalance,
  createTransaction,
  formatDateId,
  formatIdr,
  importTransactionsBatch,
} from "@/lib/finance-api";
import { sanitizeCsvCell } from "@/lib/security-guard";
import { parseCsvTransactions, type ParsedCsvRow } from "@/lib/smart-categorizer";
import {
  parseReceiptOrNotificationText,
  type ParsedReceiptOrNotif,
} from "@/lib/smart-features";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

const SAMPLE_CSV = [
  "Tanggal,Jenis,Judul,Jumlah,Catatan",
  "2026-09-10,income,Gaji Bulanan,8500000,Transfer payroll",
  "2026-09-11,expense,GoFood Makan Siang,48000,Ayam bakar",
  "2026-09-11,expense,Pertamina Pertamax,100000,Isi bensin motor",
  "2026-09-12,expense,Token Listrik PLN,200000,Tagihan rumah",
  "2026-09-12,expense,Netflix Bulanan,54000,Langganan streaming",
].join("\n");

interface EditableRow extends ParsedCsvRow {
  selected: boolean;
  categoryId: string;
}

export function SmartImportView() {
  const { user, data, openAddAccount, refresh } = useWorkspace();
  const activeAccounts = data.accounts.filter((a) => !a.is_archived);
  const [accountId, setAccountId] = useState(activeAccounts[0]?.id ?? "");
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receiptText, setReceiptText] = useState("");
  const [parsedReceipt, setParsedReceipt] = useState<ParsedReceiptOrNotif | null>(null);
  const [savingReceipt, setSavingReceipt] = useState(false);
  const [receiptSavedMsg, setReceiptSavedMsg] = useState<string | null>(null);

  function handleReceiptTextChange(val: string) {
    setReceiptText(val);
    setReceiptSavedMsg(null);
    setParsedReceipt(parseReceiptOrNotificationText(val, data.categories));
  }

  async function handlePasteClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) handleReceiptTextChange(clip);
    } catch {
      setError("Izin tempel otomatis ditolak browser. Tempel langsung (Ctrl+V) ke kotak teks.");
    }
  }

  async function handleSaveParsedReceipt() {
    setError(null);
    setReceiptSavedMsg(null);
    const client = getSupabaseClient();
    const targetAcc = accountId || activeAccounts[0]?.id;
    if (!client || !user || !targetAcc || !parsedReceipt) {
      setError("Pilih akun tujuan dan pastikan nominal struk/notifikasi terbaca.");
      return;
    }
    setSavingReceipt(true);
    try {
      await createTransaction(client, user.id, {
        accountId: targetAcc,
        categoryId: parsedReceipt.suggestedCategoryId,
        kind: parsedReceipt.kind,
        amount: parsedReceipt.amount,
        title: parsedReceipt.title,
        note: `Smart Struk/Notif (${parsedReceipt.institution})`,
      });
      if (parsedReceipt.detectedBalance !== null) {
        await calibrateAccountBalance(
          client,
          user.id,
          targetAcc,
          parsedReceipt.detectedBalance,
        );
      }
      await refresh();
      setReceiptSavedMsg(
        `Berhasil dicatat: ${parsedReceipt.title} (${formatIdr(parsedReceipt.amount)})${
          parsedReceipt.detectedBalance !== null ? " & saldo akhir disamakan." : "."
        }`,
      );
      setReceiptText("");
      setParsedReceipt(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan hasil scan teks.");
    } finally {
      setSavingReceipt(false);
    }
  }

  function loadCsvText(text: string) {
    setError(null);
    setImportedCount(null);
    const parsed = parseCsvTransactions(text, data.categories);
    if (parsed.length === 0) {
      setError(
        "Tidak ada baris transaksi valid yang terbaca. Pastikan file CSV memiliki header (Tanggal, Judul/Keterangan, Jumlah).",
      );
      setRows([]);
      return;
    }
    const MAX_IMPORT_ROWS = 500;
    const bounded = parsed.slice(0, MAX_IMPORT_ROWS);
    if (parsed.length > MAX_IMPORT_ROWS) {
      setError(
        `File berisi ${parsed.length} baris. Demi keamanan dan kestabilan, hanya ${MAX_IMPORT_ROWS} baris pertama yang dimuat per sesi.`,
      );
    }
    setRows(
      bounded.map((r) => ({
        ...r,
        title: sanitizeCsvCell(r.title, 120),
        note: sanitizeCsvCell(r.note, 200),
        selected: true,
        categoryId: r.suggestedCategoryId ?? "",
      })),
    );
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const MAX_CSV_BYTES = 2 * 1024 * 1024;
    if (file.size > MAX_CSV_BYTES) {
      setError("Ukuran file CSV melebihi batas keamanan 2 MB.");
      e.target.value = "";
      return;
    }
    const text = await file.text();
    loadCsvText(text);
    e.target.value = "";
  }

  function handleDownloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-impor-nusarta.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport() {
    setError(null);
    const client = getSupabaseClient();
    const targetAcc = accountId || activeAccounts[0]?.id;
    if (!client || !user || !targetAcc) {
      setError("Pilih akun tujuan terlebih dahulu.");
      return;
    }

    const selected = rows.filter((r) => r.selected);
    if (selected.length === 0) {
      setError("Pilih minimal satu transaksi untuk diimpor.");
      return;
    }

    setImporting(true);
    try {
      const count = await importTransactionsBatch(
        client,
        user.id,
        targetAcc,
        selected.map((r) => ({
          kind: r.kind,
          amount: r.amount,
          title: r.title,
          note: r.note,
          categoryId: r.categoryId || null,
          occurredAt: r.dateIso,
        })),
      );
      await refresh();
      setImportedCount(count);
      setRows([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengimpor transaksi.");
    } finally {
      setImporting(false);
    }
  }

  const selectedCount = rows.filter((r) => r.selected).length;

  return (
    <div className="space-y-6">
      {/* Smart Paste Bank Notification / QRIS Receipt Card */}
      <section className="rounded-3xl border border-nusa-primary/30 bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-nusa-gold/20 px-3 py-1 text-xs font-semibold text-nusa-deepest dark:text-nusa-goldlight">
              <ReceiptText className="h-3.5 w-3.5" />
              Catat Cepat 1-Ketuk · Struk QRIS &amp; Notifikasi Bank
            </span>
            <h2 className="mt-2.5 font-display text-lg font-bold text-foreground">
              Tempel Teks Struk Belanja, QRIS, atau Notif Bank/E-Wallet
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Tempel teks notifikasi BCA, Mandiri, BRI, BNI, SeaBank, GoPay, DANA, OVO, atau struk QRIS.
              Nominal, kategori, dan saldo akhir terbaca otomatis (kode OTP diabaikan).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handlePasteClipboard()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-muted px-3.5 py-2 text-xs font-semibold text-foreground hover:border-brand"
          >
            <ClipboardPaste className="h-4 w-4" />
            Tempel Clipboard
          </button>
        </div>

        <textarea
          rows={3}
          value={receiptText}
          onChange={(e) => handleReceiptTextChange(e.target.value)}
          placeholder="Contoh: Pembayaran QRIS di Kopi Kenangan sebesar Rp 32.000 melalui SeaBank berhasil. Saldo akhir Rp 2.468.000"
          className="mt-4 w-full rounded-2xl border border-border bg-background px-4 py-3 text-xs text-foreground placeholder:text-muted-foreground"
        />

        {receiptSavedMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-positive/30 bg-positive/10 px-3.5 py-2.5 text-xs font-medium text-positive">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{receiptSavedMsg}</span>
          </div>
        )}

        {parsedReceipt && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-nusa-primary/30 bg-nusa-primary/5 p-4">
            <div className="min-w-0 space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    parsedReceipt.kind === "income"
                      ? "bg-positive/15 text-positive"
                      : "bg-negative/15 text-negative"
                  }`}
                >
                  {parsedReceipt.kind === "income" ? "Pemasukan" : "Pengeluaran"}
                </span>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-semibold text-foreground">
                  {parsedReceipt.institution}
                </span>
              </div>
              <p className="font-display text-sm font-bold text-foreground">
                {parsedReceipt.title} &middot;{" "}
                <span className={parsedReceipt.kind === "income" ? "text-positive" : "text-negative"}>
                  {formatIdr(parsedReceipt.amount)}
                </span>
              </p>
              {parsedReceipt.detectedBalance !== null && (
                <p className="text-[11px] text-brand">
                  Saldo akhir terdeteksi: <strong>{formatIdr(parsedReceipt.detectedBalance)}</strong>{" "}
                  (otomatis menyamakan saldo akun)
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeAccounts.length > 0 && (
                <select
                  value={accountId || activeAccounts[0]?.id || ""}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  {activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.display_name || acc.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={savingReceipt || activeAccounts.length === 0}
                onClick={() => void handleSaveParsedReceipt()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
              >
                {savingReceipt ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                Simpan ke Transaksi
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Header banner */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-nusa-primary/10 px-3 py-1 text-xs font-semibold text-brand">
              <Sparkles className="h-3.5 w-3.5" />
              V2 Smart Finance · Impor CSV &amp; Kategorisasi Otomatis
            </span>
            <h2 className="mt-3 font-display text-xl font-bold text-foreground">
              Impor Transaksi &amp; Deteksi Kategori Otomatis
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Unggah file CSV mutasi rekening, e-wallet, atau spreadsheet. NUSARTA otomatis
              membaca tanggal, nominal, dan mencocokkan kategori transaksi Indonesia (GoFood,
              Pertamina, PLN, Tokopedia, Gaji, Netflix, dll.) sebelum disimpan ke ledger dengan
              sumber <code className="rounded bg-muted px-1 py-0.5 text-xs">imported</code>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:border-brand"
            >
              <Download className="h-4 w-4" />
              Unduh Template CSV
            </button>
            <button
              type="button"
              onClick={() => loadCsvText(SAMPLE_CSV)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand/40 bg-nusa-primary/10 px-4 py-2 text-xs font-semibold text-brand hover:bg-nusa-primary/15"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Coba Contoh Data
            </button>
          </div>
        </div>

        {activeAccounts.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Buat minimal satu akun keuangan terlebih dahulu sebagai tujuan impor transaksi.
            </p>
            <button
              type="button"
              onClick={openAddAccount}
              className="mt-3 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              Buat Akun Pertama
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-[1fr_1.4fr]">
            <div>
              <label
                htmlFor="import-account"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Akun Tujuan Impor
              </label>
              <select
                id="import-account"
                value={accountId || activeAccounts[0]?.id}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand"
              >
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatIdr(acc.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Pilih File CSV (.csv)
              </span>
              <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-brand hover:bg-muted">
                <Upload className="h-4 w-4 text-brand" />
                <span>Pilih file CSV dari perangkatmu</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-xs text-negative">
            {error}
          </p>
        )}

        {importedCount !== null && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-positive/30 bg-positive/10 px-4 py-3 text-xs font-semibold text-positive">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Berhasil mengimpor {importedCount} transaksi ke Supabase! Saldo akun otomatis diperbarui.
          </div>
        )}
      </section>

      {/* Preview Table */}
      {rows.length > 0 && (
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-foreground">
                Pratinjau Impor ({selectedCount} dari {rows.length} baris dipilih)
              </h3>
              <p className="text-xs text-muted-foreground">
                Periksa kategori otomatis sebelum menyimpan ke database.
              </p>
            </div>
            <button
              type="button"
              disabled={importing || selectedCount === 0}
              onClick={() => void handleImport()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {importing ? "Mengimpor..." : `Impor ${selectedCount} Transaksi`}
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2.5 pr-3">Pilih</th>
                  <th className="py-2.5 pr-3">Tanggal</th>
                  <th className="py-2.5 pr-3">Keterangan</th>
                  <th className="py-2.5 pr-3">Jenis</th>
                  <th className="py-2.5 pr-3">Kategori Otomatis</th>
                  <th className="py-2.5 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row, idx) => {
                  const catOptions = data.categories.filter(
                    (c) => !c.is_archived && c.kind === row.kind,
                  );
                  return (
                    <tr key={row.rowIndex} className={row.selected ? "" : "opacity-50"}>
                      <td className="py-3 pr-3">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, selected: e.target.checked } : item,
                              ),
                            )
                          }
                          className="h-4 w-4 accent-nusa-primary"
                        />
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-muted-foreground">
                        {formatDateId(row.dateIso)}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-foreground">{row.title}</p>
                        {row.note && <p className="text-[11px] text-muted-foreground">{row.note}</p>}
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          value={row.kind}
                          onChange={(e) => {
                            const nextKind = e.target.value as "income" | "expense";
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, kind: nextKind, categoryId: "" } : item,
                              ),
                            );
                          }}
                          className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                        >
                          <option value="expense">Pengeluaran</option>
                          <option value="income">Pemasukan</option>
                        </select>
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          value={row.categoryId}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, categoryId: e.target.value } : item,
                              ),
                            )
                          }
                          className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                        >
                          <option value="">Tanpa kategori</option>
                          {catOptions.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td
                        className={`py-3 text-right font-bold whitespace-nowrap ${
                          row.kind === "income" ? "text-positive" : "text-negative"
                        }`}
                      >
                        {row.kind === "income" ? "+" : "−"} {formatIdr(row.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
