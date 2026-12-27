"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Percent,
  Plus,
  Receipt,
  RefreshCw,
} from "lucide-react";
import {
  computeEnterpriseTaxSummary,
  DEFAULT_INDONESIA_TAX_RATES,
  type TaxRateRecord,
  type TaxTransactionRecord,
} from "@/lib/enterprise-erp-engine";
import { formatIdr } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function TaxCenterView() {
  const { user, activeWorkspace, localePrefs } = useWorkspace();
  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState(false);
  const [rates, setRates] = useState<TaxRateRecord[]>([]);
  const [taxTxs, setTaxTxs] = useState<TaxTransactionRecord[]>([]);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Add Tax Transaction form
  const [selectedCode, setSelectedCode] = useState("PPN-11");
  const [direction, setDirection] = useState<"output" | "input" | "withholding">("output");
  const [taxBase, setTaxBase] = useState("");
  const [refNo, setRefNo] = useState("");
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const wsId = activeWorkspace?.id ?? `personal-local-${user?.id ?? "anon"}`;
  const isPersistedWs = Boolean(activeWorkspace) && !activeWorkspace!.id.startsWith("personal-local-");

  const loadTax = useCallback(async () => {
    const client = getSupabaseClient();
    const fallbackRates: TaxRateRecord[] = DEFAULT_INDONESIA_TAX_RATES.map((r, i) => ({
      id: `tax-default-${i}`,
      workspace_id: wsId,
      code: r.code,
      name: r.name,
      tax_type: r.tax_type,
      rate_pct: r.rate_pct,
      is_default: r.is_default,
      is_active: true,
    }));

    if (!client || !user || !isPersistedWs) {
      setRates(fallbackRates);
      setTaxTxs([]);
      setDbReady(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [rRes, tRes] = await Promise.all([
        client.from("tax_rates").select("*").eq("workspace_id", wsId).order("code"),
        client
          .from("tax_transactions")
          .select("*")
          .eq("workspace_id", wsId)
          .order("transaction_date", { ascending: false })
          .limit(200),
      ]);
      if (rRes.error || tRes.error) {
        setRates(fallbackRates);
        setTaxTxs([]);
        setDbReady(false);
      } else {
        setRates((rRes.data?.length ?? 0) > 0 ? (rRes.data as TaxRateRecord[]) : fallbackRates);
        setTaxTxs((tRes.data ?? []) as TaxTransactionRecord[]);
        setDbReady(true);
      }
    } finally {
      setLoading(false);
    }
  }, [isPersistedWs, user, wsId]);

  useEffect(() => {
    void loadTax();
  }, [loadTax]);

  const summary = useMemo(() => computeEnterpriseTaxSummary(taxTxs), [taxTxs]);
  const selectedRate = useMemo(
    () => rates.find((r) => r.code === selectedCode) ?? rates[0] ?? null,
    [rates, selectedCode],
  );
  const previewTaxAmount = useMemo(() => {
    const base = Number(taxBase.replace(/[^\d.]/g, "")) || 0;
    const pct = selectedRate?.rate_pct ?? 11;
    return Math.round(base * (pct / 100));
  }, [taxBase, selectedRate]);

  async function handleAddTaxTransaction(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    const base = Number(taxBase.replace(/[^\d.]/g, ""));
    if (!Number.isFinite(base) || base <= 0 || !selectedRate) {
      setBanner({ kind: "err", text: "Masukkan Dasar Pengenaan Pajak (DPP) yang valid." });
      return;
    }
    const client = getSupabaseClient();
    if (!client || !user || !dbReady || !isPersistedWs) {
      setBanner({
        kind: "err",
        text: "Pilih ruang kerja aktif terlebih dahulu untuk menyimpan catatan pajak.",
      });
      return;
    }
    setSaving(true);
    try {
      const { error } = await client.from("tax_transactions").insert({
        workspace_id: wsId,
        tax_rate_id: selectedRate.id.startsWith("tax-default-") ? null : selectedRate.id,
        tax_code: selectedRate.code,
        tax_type: selectedRate.tax_type,
        direction: selectedRate.tax_type === "ppn" ? direction : "withholding",
        tax_base: base,
        tax_amount: previewTaxAmount,
        reference_number: refNo.trim() || null,
        transaction_date: txDate,
        created_by: user.id,
      });
      if (error) throw new Error(error.message);
      setTaxBase("");
      setRefNo("");
      setBanner({ kind: "ok", text: "Transaksi pajak berhasil dicatat." });
      await loadTax();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal mencatat transaksi pajak.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-nusa-gold/25 bg-gradient-to-br from-[#031D16] via-[#052D22] to-[#074A37] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-nusa-gold/35 bg-nusa-gold/15 px-3 py-1 text-[11px] font-bold text-nusa-goldlight">
              <Percent className="h-3.5 w-3.5" />
              Pajak · PPN &amp; PPh ({localePrefs.country})
            </p>
            <h1 className="mt-2 font-display text-lg font-extrabold sm:text-xl">
              Manajemen Pajak
            </h1>
            <p className="mt-1 text-xs text-[#CFE0D7]">
              Kelola tarif PPN dan PPh, catat faktur pajak keluaran atau masukan, serta pantau estimasi kewajiban pajak.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadTax()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Segarkan
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          <div className="min-w-0 rounded-xl bg-white/[0.07] p-3">
            <p className="text-[11px] text-[#CFE0D7]">PPN Keluaran</p>
            <p className="mt-1 truncate font-display text-sm font-extrabold tabular-nums text-white sm:text-lg">
              {formatIdr(summary.ppnOutput)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-white/[0.07] p-3">
            <p className="text-[11px] text-[#CFE0D7]">PPN Masukan</p>
            <p className="mt-1 truncate font-display text-sm font-extrabold tabular-nums text-[#7ADFA8] sm:text-lg">
              {formatIdr(summary.ppnInput)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-white/[0.07] p-3">
            <p className="text-[11px] text-[#CFE0D7]">
              {summary.netPpnPayable >= 0 ? "PPN Kurang Bayar" : "PPN Lebih Bayar"}
            </p>
            <p
              className={`mt-1 truncate font-display text-sm font-extrabold tabular-nums sm:text-lg ${
                summary.netPpnPayable >= 0 ? "text-nusa-goldlight" : "text-[#7ADFA8]"
              }`}
            >
              {formatIdr(Math.abs(summary.netPpnPayable))}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-white/[0.07] p-3">
            <p className="text-[11px] text-[#CFE0D7]">Kewajiban Pajak</p>
            <p className="mt-1 truncate font-display text-sm font-extrabold tabular-nums text-red-300 sm:text-lg">
              {formatIdr(summary.totalTaxLiability)}
            </p>
          </div>
        </div>
      </div>

      {banner && (
        <div
          role={banner.kind === "err" ? "alert" : "status"}
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            banner.kind === "ok"
              ? "border-emerald-500/35 bg-emerald-500/10 text-positive"
              : "border-red-500/35 bg-red-500/10 text-negative"
          }`}
        >
          {banner.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Record Tax Transaction */}
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-display text-base font-extrabold text-foreground">
            Catat Transaksi / Faktur Pajak
          </h2>
          <form onSubmit={handleAddTaxTransaction} className="mt-4 space-y-3.5 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tax-rate" className="mb-1 block font-semibold">
                  Jenis &amp; Tarif Pajak
                </label>
                <select
                  id="tax-rate"
                  value={selectedCode}
                  onChange={(e) => setSelectedCode(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-semibold"
                >
                  {rates.map((r) => (
                    <option key={r.id} value={r.code}>
                      {r.code} — {r.name} ({r.rate_pct}%)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tax-dir" className="mb-1 block font-semibold">
                  Kategori Pajak
                </label>
                <select
                  id="tax-dir"
                  value={selectedRate?.tax_type === "ppn" ? direction : "withholding"}
                  disabled={selectedRate?.tax_type !== "ppn"}
                  onChange={(e) =>
                    setDirection(e.target.value as "output" | "input" | "withholding")
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-semibold disabled:opacity-60"
                >
                  <option value="output">PPN Keluaran (Penjualan)</option>
                  <option value="input">PPN Masukan (Pembelian)</option>
                  <option value="withholding">PPh Potong / Setor</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="tax-base" className="mb-1 block font-semibold">
                  DPP / Dasar Pajak (Rp)
                </label>
                <input
                  id="tax-base"
                  type="number"
                  min={1}
                  required
                  value={taxBase}
                  onChange={(e) => setTaxBase(e.target.value)}
                  placeholder="10000000"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tax-ref" className="mb-1 block font-semibold">
                  No. Faktur / NTPN
                </label>
                <input
                  id="tax-ref"
                  type="text"
                  value={refNo}
                  onChange={(e) => setRefNo(e.target.value)}
                  placeholder="010.000-26.00000001"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label htmlFor="tax-date" className="mb-1 block font-semibold">
                  Tanggal Faktur
                </label>
                <input
                  id="tax-date"
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted px-4 py-3">
              <span className="text-muted-foreground">
                Estimasi Nilai Pajak ({selectedRate?.rate_pct ?? 11}%):
              </span>
              <span className="font-display text-sm font-extrabold tabular-nums text-foreground">
                {formatIdr(previewTaxAmount)}
              </span>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#052D22] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#074434] disabled:opacity-50 dark:bg-nusa-gold dark:text-[#031D16]"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-4 w-4" />}
              {saving ? "Menyimpan..." : "Simpan Transaksi Pajak"}
            </button>
          </form>
        </section>

        {/* Configurable Tax Rates */}
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-display text-base font-extrabold text-foreground">
            Tarif Pajak Terkonfigurasi ({rates.length})
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Tarif dapat disesuaikan mengikuti peraturan perpajakan terbaru di tiap workspace.
          </p>
          <div className="mt-4 space-y-2">
            {rates.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-background px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground">
                    <span className="font-mono text-brand dark:text-nusa-goldlight">
                      {r.code}
                    </span>{" "}
                    · {r.name}
                  </p>
                  <p className="text-[11px] uppercase text-muted-foreground">{r.tax_type}</p>
                </div>
                <span className="shrink-0 rounded-full bg-nusa-primary/12 px-2.5 py-1 font-mono text-xs font-extrabold text-brand dark:bg-nusa-gold/20 dark:text-nusa-goldlight">
                  {r.rate_pct}%
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Tax Transactions Ledger */}
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Receipt className="h-4 w-4 text-brand" />
          <h2 className="font-display text-base font-extrabold text-foreground">
            Riwayat Transaksi Pajak ({taxTxs.length})
          </h2>
        </div>
        {taxTxs.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground">
            Belum ada transaksi pajak tercatat pada workspace ini.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3">Tanggal</th>
                  <th className="py-2 pr-3">Kode</th>
                  <th className="py-2 pr-3">Jenis</th>
                  <th className="py-2 pr-3">Referensi</th>
                  <th className="py-2 pr-3 text-right">DPP</th>
                  <th className="py-2 text-right">Pajak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {taxTxs.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-3 tabular-nums">{t.transaction_date}</td>
                    <td className="py-2 pr-3 font-mono font-semibold">{t.tax_code}</td>
                    <td className="py-2 pr-3">
                      {t.direction === "output"
                        ? "Keluaran"
                        : t.direction === "input"
                          ? "Masukan"
                          : "Potong/Setor"}
                    </td>
                    <td className="py-2 pr-3 font-mono text-muted-foreground">
                      {t.reference_number || "—"}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatIdr(t.tax_base)}</td>
                    <td className="py-2 text-right font-bold tabular-nums">
                      {formatIdr(t.tax_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
