"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Calculator, Home, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { formatIdr } from "@/lib/finance-api";
import {
  convertCurrency,
  getExchangeRate,
  getFxRatesSnapshot,
  refreshLiveFxRates,
  type FxRateTable,
} from "@/lib/fx-rates";
import { getAllWorldCurrencies } from "@/lib/global-locale";
import {
  calculateEmergencyFund,
  calculateLoanInstallment,
  calculateZakatMaal,
} from "@/lib/wealth-tools";
import { useWorkspace } from "./WorkspaceContext";

type CalcTab = "zakat" | "emergency" | "loan" | "fx";

export function CalculatorsView() {
  const { data, localePrefs } = useWorkspace();
  const [tab, setTab] = useState<CalcTab>("zakat");

  // 4. FX Converter state
  const [fxTable, setFxTable] = useState<FxRateTable>(() => getFxRatesSnapshot());
  const [fxRefreshing, setFxRefreshing] = useState(false);
  const [fxAmount, setFxAmount] = useState("100");
  const [fxFrom, setFxFrom] = useState("USD");
  const [fxTo, setFxTo] = useState(localePrefs.currency || "IDR");

  useEffect(() => {
    void refreshLiveFxRates().then(setFxTable);
  }, []);

  const worldCurrencies = useMemo(
    () => getAllWorldCurrencies(localePrefs.language),
    [localePrefs.language],
  );
  const fxNumericAmount = Number(fxAmount.replace(/[^0-9.]/g, "")) || 0;
  const fxConverted = useMemo(
    () => convertCurrency(fxNumericAmount, fxFrom, fxTo, fxTable),
    [fxNumericAmount, fxFrom, fxTo, fxTable],
  );
  const fxUnitRate = useMemo(
    () => getExchangeRate(fxFrom, fxTo, fxTable),
    [fxFrom, fxTo, fxTable],
  );

  const realLiquidCash = useMemo(
    () =>
      data.accounts
        .filter((a) => !a.is_archived)
        .reduce((sum, a) => sum + a.balance, 0),
    [data.accounts],
  );

  // 1. Zakat Maal state
  const [zCash, setZCash] = useState(() => String(Math.max(0, Math.round(realLiquidCash))));
  const [zAssets, setZAssets] = useState("0");
  const [zReceivables, setZReceivables] = useState("0");
  const [zDebts, setZDebts] = useState("0");
  const [goldPrice, setGoldPrice] = useState("1550000");

  // 2. Emergency Fund state
  const [monthlyExpense, setMonthlyExpense] = useState("4500000");
  const [dependents, setDependents] = useState("0");
  const [isFreelance, setIsFreelance] = useState(false);

  // 3. KPR / Loan Simulation state
  const [principal, setPrincipal] = useState("350000000");
  const [interestPct, setInterestPct] = useState("8.5");
  const [tenureYears, setTenureYears] = useState("15");
  const [monthlyIncome, setMonthlyIncome] = useState("12000000");

  const zakatRes = useMemo(
    () =>
      calculateZakatMaal({
        liquidCash: Number(zCash.replace(/\D/g, "")) || 0,
        goldAndAssets: Number(zAssets.replace(/\D/g, "")) || 0,
        receivables: Number(zReceivables.replace(/\D/g, "")) || 0,
        shortTermDebts: Number(zDebts.replace(/\D/g, "")) || 0,
        goldPricePerGram: Number(goldPrice.replace(/\D/g, "")) || 1_550_000,
      }),
    [zCash, zAssets, zReceivables, zDebts, goldPrice],
  );

  const efRes = useMemo(
    () =>
      calculateEmergencyFund({
        monthlyExpense: Number(monthlyExpense.replace(/\D/g, "")) || 0,
        dependents: Number(dependents) || 0,
        isFreelance,
        currentLiquidBalance: realLiquidCash,
      }),
    [monthlyExpense, dependents, isFreelance, realLiquidCash],
  );

  const loanRes = useMemo(
    () =>
      calculateLoanInstallment({
        principal: Number(principal.replace(/\D/g, "")) || 0,
        annualInterestPct: Number(interestPct.replace(",", ".")) || 0,
        tenureMonths: Math.max(1, (Number(tenureYears) || 1) * 12),
        monthlyIncome: Number(monthlyIncome.replace(/\D/g, "")) || 0,
      }),
    [principal, interestPct, tenureYears, monthlyIncome],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-muted p-1">
          <button
            type="button"
            onClick={() => setTab("zakat")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "zakat"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Zakat Maal (2,5%)
          </button>
          <button
            type="button"
            onClick={() => setTab("emergency")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "emergency"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Dana Darurat
          </button>
          <button
            type="button"
            onClick={() => setTab("loan")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "loan"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            Simulasi KPR &amp; Cicilan
          </button>
          <button
            type="button"
            onClick={() => setTab("fx")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "fx"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Kurs Mata Uang
          </button>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calculator className="h-4 w-4 text-brand" />
          Perencana Keuangan Indonesia
        </span>
      </div>

      {tab === "zakat" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-foreground">
                Kalkulator Zakat Maal (Nisab 85g Emas)
              </h2>
              <button
                type="button"
                onClick={() => setZCash(String(Math.max(0, Math.round(realLiquidCash))))}
                className="rounded-xl bg-nusa-primary/10 px-3 py-1.5 text-[11px] font-semibold text-brand hover:bg-nusa-primary/20"
              >
                Isi dari Saldo NUSARTA
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Kas, Tabungan &amp; E-Wallet (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zCash}
                  onChange={(e) => setZCash(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Emas, Saham &amp; Investasi (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zAssets}
                  onChange={(e) => setZAssets(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Piutang Lancar (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zReceivables}
                  onChange={(e) => setZReceivables(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Hutang Jatuh Tempo (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zDebts}
                  onChange={(e) => setZDebts(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Harga Emas per Gram Hari Ini (Rp)</label>
              <input
                type="text"
                inputMode="numeric"
                value={goldPrice}
                onChange={(e) => setGoldPrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-nusa-gold/30 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-6 text-white shadow-lg">
            <div>
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                  zakatRes.isWajibZakat
                    ? "bg-nusa-gold text-nusa-deepest"
                    : "bg-white/15 text-[#CFE0D7]"
                }`}
              >
                {zakatRes.isWajibZakat ? "Sudah Mencapai Nisab · Wajib Zakat" : "Belum Mencapai Nisab"}
              </span>
              <p className="mt-4 text-xs text-[#CFE0D7]">Estimasi Zakat Maal (2,5% / Tahun)</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-nusa-goldlight">
                {formatIdr(zakatRes.zakatAnnual)}
              </p>
              {zakatRes.isWajibZakat && (
                <p className="mt-1 text-xs text-[#B7CBBF]">
                  Atau dicicil sekitar <strong>{formatIdr(zakatRes.zakatMonthly)} / bulan</strong>
                </p>
              )}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-4 text-xs">
              <div>
                <p className="text-[#CFE0D7]">Harta Kena Zakat</p>
                <p className="mt-1 font-bold">{formatIdr(zakatRes.netZakatableWealth)}</p>
              </div>
              <div>
                <p className="text-[#CFE0D7]">Batas Nisab (85g Emas)</p>
                <p className="mt-1 font-bold">{formatIdr(zakatRes.nisabAmount)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "emergency" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Perencana Dana Darurat
            </h2>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Pengeluaran Rutin per Bulan (Rp)</label>
              <input
                type="text"
                inputMode="numeric"
                value={monthlyExpense}
                onChange={(e) => setMonthlyExpense(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Jumlah Tanggungan (Anak/Keluarga)</label>
              <select
                value={dependents}
                onChange={(e) => setDependents(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              >
                <option value="0">Belum ada tanggungan (6 bulan)</option>
                <option value="1">1–2 tanggungan (9 bulan)</option>
                <option value="3">3+ tanggungan (12 bulan)</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={isFreelance}
                onChange={(e) => setIsFreelance(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Penghasilan tidak tetap / Freelance / Pengusaha (+3 bulan buffer)
            </label>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">
              Target Dana Darurat Ideal ({efRes.recommendedMonths}× pengeluaran bulanan)
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-brand">
              {formatIdr(efRes.targetAmount)}
            </p>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Progres dari Saldo Likuid NUSARTA ({formatIdr(realLiquidCash)})</span>
                <span className="text-brand">{efRes.progressPercent}%</span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-nusa-primary to-nusa-gold"
                  style={{ width: `${efRes.progressPercent}%` }}
                />
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted/50 p-4 text-xs">
              <div>
                <p className="text-muted-foreground">Ketahanan Saat Ini</p>
                <p className="mt-1 font-bold text-foreground">
                  {efRes.currentCoverageMonths} bulan
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Kekurangan Target</p>
                <p className="mt-1 font-bold text-negative">{formatIdr(efRes.shortfall)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "loan" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Simulasi KPR &amp; Cicilan (Bunga Anuitas)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Pokok Pinjaman (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Bunga Efektif (% / Tahun)</label>
                <input
                  type="text"
                  value={interestPct}
                  onChange={(e) => setInterestPct(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Tenor (Tahun)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={tenureYears}
                  onChange={(e) => setTenureYears(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Pemasukan Bulanan (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">Estimasi Cicilan per Bulan</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-foreground">
              {formatIdr(loanRes.monthlyInstallment)}
            </p>
            {loanRes.debtToIncomeRatio !== null && (
              <p
                className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                  loanRes.isHealthyRatio
                    ? "bg-positive/15 text-positive"
                    : "bg-negative/15 text-negative"
                }`}
              >
                Rasio Cicilan: {loanRes.debtToIncomeRatio}% dari pemasukan (
                {loanRes.isHealthyRatio ? "Sehat ≤ 30%" : "Waspada > 30%"})
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-muted/50 p-4 text-xs">
              <div>
                <p className="text-muted-foreground">Total Bunga</p>
                <p className="mt-1 font-bold text-negative">{formatIdr(loanRes.totalInterest)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Total Pembayaran</p>
                <p className="mt-1 font-bold text-foreground">{formatIdr(loanRes.totalPayment)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "fx" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-foreground">
                Konversi Kurs Mata Uang
              </h2>
              <button
                type="button"
                disabled={fxRefreshing}
                onClick={async () => {
                  setFxRefreshing(true);
                  try {
                    const updated = await refreshLiveFxRates(true);
                    setFxTable(updated);
                  } finally {
                    setFxRefreshing(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-[11px] font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${fxRefreshing ? "animate-spin" : ""}`} />
                Perbarui Kurs
              </button>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Nominal</label>
              <input
                type="number"
                min="0"
                step="any"
                value={fxAmount}
                onChange={(e) => setFxAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Dari</label>
                <select
                  data-no-translate="true"
                  value={fxFrom}
                  onChange={(e) => setFxFrom(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                >
                  {worldCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                aria-label="Tukar mata uang"
                onClick={() => {
                  setFxFrom(fxTo);
                  setFxTo(fxFrom);
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-muted text-foreground hover:border-brand"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Ke</label>
                <select
                  data-no-translate="true"
                  value={fxTo}
                  onChange={(e) => setFxTo(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                >
                  {worldCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">Hasil Konversi</p>
            <p className="mt-2 font-display text-3xl font-extrabold text-brand">
              {formatIdr(fxConverted, fxTo)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              1 {fxFrom} = {formatIdr(fxUnitRate, fxTo)}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {["USD", "EUR", "SGD", "MYR", "SAR", "JPY"].map((code) => (
                <div
                  key={code}
                  className="rounded-2xl border border-border bg-muted/40 p-3 text-xs"
                >
                  <p className="font-bold text-foreground">1 {code}</p>
                  <p className="mt-1 font-semibold text-brand">
                    {formatIdr(getExchangeRate(code, fxTo, fxTable), fxTo)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
