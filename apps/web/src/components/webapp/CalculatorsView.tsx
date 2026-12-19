"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Briefcase,
  Calculator,
  Home,
  Percent,
  PiggyBank,
  Ruler,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  calculateCompoundInvestment,
  calculateDiscountAndTax,
  calculateRetirementPlan,
  calculateSalaryNet,
  convertUnit,
  UNIT_CATALOG,
  type PtkpStatus,
  type UnitCategory,
} from "@/lib/calculator-engine";
import { formatIdr } from "@/lib/finance-api";
import {
  calculateEmergencyFund,
  calculateLoanInstallment,
  calculateZakatMaal,
} from "@/lib/wealth-tools";
import { GoogleFxPanel } from "./GoogleFxPanel";
import { StandardCalculatorPanel } from "./StandardCalculatorPanel";
import { useWorkspace } from "./WorkspaceContext";

type CalcTab =
  | "standard"
  | "fx"
  | "invest"
  | "loan"
  | "discount"
  | "salary"
  | "retirement"
  | "emergency"
  | "zakat"
  | "units";

const TABS: Array<{ id: CalcTab; label: string; icon: typeof Calculator }> = [
  { id: "standard", label: "Kalkulator", icon: Calculator },
  { id: "fx", label: "Kurs Online", icon: ArrowLeftRight },
  { id: "invest", label: "Investasi", icon: TrendingUp },
  { id: "loan", label: "KPR & Cicilan", icon: Home },
  { id: "discount", label: "Diskon & PPN", icon: Percent },
  { id: "salary", label: "Gaji Bersih", icon: Briefcase },
  { id: "retirement", label: "Dana Pensiun", icon: PiggyBank },
  { id: "emergency", label: "Dana Darurat", icon: ShieldCheck },
  { id: "zakat", label: "Zakat Maal", icon: Sparkles },
  { id: "units", label: "Konversi Satuan", icon: Ruler },
];

export function CalculatorsView() {
  const { data, localePrefs } = useWorkspace();
  const [tab, setTab] = useState<CalcTab>("standard");

  const realLiquidCash = useMemo(
    () =>
      data.accounts
        .filter((a) => !a.is_archived)
        .reduce((sum, a) => sum + a.balance, 0),
    [data.accounts],
  );

  // Investasi (Compound Interest) state
  const [invInitial, setInvInitial] = useState("10000000");
  const [invMonthly, setInvMonthly] = useState("1500000");
  const [invReturn, setInvReturn] = useState("10");
  const [invYears, setInvYears] = useState("10");

  // Diskon & PPN state
  const [discPrice, setDiscPrice] = useState("500000");
  const [discQty, setDiscQty] = useState("1");
  const [discPct1, setDiscPct1] = useState("20");
  const [discPct2, setDiscPct2] = useState("0");
  const [taxPct, setTaxPct] = useState("11");

  // Gaji Bersih state
  const [baseSalary, setBaseSalary] = useState("9000000");
  const [allowance, setAllowance] = useState("1500000");
  const [ptkp, setPtkp] = useState<PtkpStatus>("TK/0");
  const [includeBpjs, setIncludeBpjs] = useState(true);

  // Dana Pensiun state
  const [curAge, setCurAge] = useState("28");
  const [retAge, setRetAge] = useState("55");
  const [retExpense, setRetExpense] = useState("6000000");
  const [retInflation, setRetInflation] = useState("4");
  const [retReturn, setRetReturn] = useState("9");
  const [retSavings, setRetSavings] = useState(() => String(Math.max(0, Math.round(realLiquidCash))));

  // Zakat Maal state
  const [zCash, setZCash] = useState(() => String(Math.max(0, Math.round(realLiquidCash))));
  const [zAssets, setZAssets] = useState("0");
  const [zReceivables, setZReceivables] = useState("0");
  const [zDebts, setZDebts] = useState("0");
  const [goldPrice, setGoldPrice] = useState("1550000");

  // Emergency Fund state
  const [monthlyExpense, setMonthlyExpense] = useState("4500000");
  const [dependents, setDependents] = useState("0");
  const [isFreelance, setIsFreelance] = useState(false);

  // KPR / Loan Simulation state
  const [propertyPrice, setPropertyPrice] = useState("450000000");
  const [downPayment, setDownPayment] = useState("100000000");
  const [interestPct, setInterestPct] = useState("8.5");
  const [tenureYears, setTenureYears] = useState("15");
  const [monthlyIncome, setMonthlyIncome] = useState("12000000");

  // Unit Converter state
  const [unitCat, setUnitCat] = useState<UnitCategory>("length");
  const [unitVal, setUnitVal] = useState("1");
  const [unitFrom, setUnitFrom] = useState("km");
  const [unitTo, setUnitTo] = useState("m");

  const investRes = useMemo(
    () =>
      calculateCompoundInvestment({
        initialDeposit: Number(invInitial.replace(/\D/g, "")) || 0,
        monthlyContribution: Number(invMonthly.replace(/\D/g, "")) || 0,
        annualReturnPct: Number(invReturn.replace(",", ".")) || 0,
        years: Number(invYears) || 1,
      }),
    [invInitial, invMonthly, invReturn, invYears],
  );

  const discRes = useMemo(
    () =>
      calculateDiscountAndTax({
        unitPrice: Number(discPrice.replace(/\D/g, "")) || 0,
        quantity: Number(discQty) || 1,
        discountPct: Number(discPct1.replace(",", ".")) || 0,
        extraDiscountPct: Number(discPct2.replace(",", ".")) || 0,
        taxPct: Number(taxPct.replace(",", ".")) || 0,
      }),
    [discPrice, discQty, discPct1, discPct2, taxPct],
  );

  const salaryRes = useMemo(
    () =>
      calculateSalaryNet({
        baseSalary: Number(baseSalary.replace(/\D/g, "")) || 0,
        fixedAllowance: Number(allowance.replace(/\D/g, "")) || 0,
        ptkpStatus: ptkp,
        includeBpjs,
      }),
    [baseSalary, allowance, ptkp, includeBpjs],
  );

  const retRes = useMemo(
    () =>
      calculateRetirementPlan({
        currentAge: Number(curAge) || 25,
        retirementAge: Number(retAge) || 55,
        currentMonthlyExpense: Number(retExpense.replace(/\D/g, "")) || 0,
        inflationPct: Number(retInflation.replace(",", ".")) || 4,
        expectedReturnPct: Number(retReturn.replace(",", ".")) || 8,
        currentSavings: Number(retSavings.replace(/\D/g, "")) || 0,
      }),
    [curAge, retAge, retExpense, retInflation, retReturn, retSavings],
  );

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

  const effectiveLoanPrincipal = Math.max(
    0,
    (Number(propertyPrice.replace(/\D/g, "")) || 0) -
      (Number(downPayment.replace(/\D/g, "")) || 0),
  );

  const loanRes = useMemo(
    () =>
      calculateLoanInstallment({
        principal: effectiveLoanPrincipal,
        annualInterestPct: Number(interestPct.replace(",", ".")) || 0,
        tenureMonths: Math.max(1, (Number(tenureYears) || 1) * 12),
        monthlyIncome: Number(monthlyIncome.replace(/\D/g, "")) || 0,
      }),
    [effectiveLoanPrincipal, interestPct, tenureYears, monthlyIncome],
  );

  const unitConverted = useMemo(() => {
    const num = Number(unitVal.replace(",", ".")) || 0;
    return convertUnit(num, unitCat, unitFrom, unitTo);
  }, [unitVal, unitCat, unitFrom, unitTo]);

  function handleUnitCategoryChange(nextCat: UnitCategory) {
    setUnitCat(nextCat);
    const list = UNIT_CATALOG[nextCat].units;
    setUnitFrom(list[0]?.id ?? "");
    setUnitTo(list[1]?.id ?? list[0]?.id ?? "");
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div className="space-y-6">
      {/* Unified Calculator Suite Navigation */}
      <div className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-nusa-primary text-white shadow-sm"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Standard & Scientific Calculator */}
      {tab === "standard" && <StandardCalculatorPanel />}

      {/* 2. Google-Style Live Online Currency Converter */}
      {tab === "fx" && (
        <GoogleFxPanel
          defaultCurrency={localePrefs.currency || "IDR"}
          language={localePrefs.language || "id"}
        />
      )}

      {/* 3. Compound Interest & Investment Growth */}
      {tab === "invest" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Kalkulator Investasi &amp; Bunga Majemuk
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Modal Awal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={invInitial}
                  onChange={(e) => setInvInitial(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Setoran Rutin / Bulan (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={invMonthly}
                  onChange={(e) => setInvMonthly(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Estimasi Imbal Hasil (% / Tahun)
                </label>
                <input
                  type="text"
                  value={invReturn}
                  onChange={(e) => setInvReturn(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Jangka Waktu (Tahun)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={invYears}
                  onChange={(e) => setInvYears(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
              {[
                { label: "Deposito 5%", rate: "5" },
                { label: "SBN / Obligasi 6.5%", rate: "6.5" },
                { label: "Reksa Dana 10%", rate: "10" },
                { label: "Saham 14%", rate: "14" },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setInvReturn(preset.rate)}
                  className="rounded-lg border border-border bg-muted px-2.5 py-1 font-semibold text-muted-foreground hover:border-brand hover:text-foreground"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-nusa-gold/30 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-6 text-white shadow-lg">
            <p className="text-xs text-[#CFE0D7]">
              Estimasi Nilai Akhir ({invYears} Tahun)
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-nusa-goldlight">
              {formatIdr(investRes.finalBalance)}
            </p>
            <p className="mt-1 text-xs text-[#86DDB0]">
              Keuntungan majemuk: +{formatIdr(investRes.totalProfit)} ({investRes.roiPercent}%)
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-3.5 text-xs">
              <div>
                <p className="text-[#CFE0D7]">Total Modal Disetor</p>
                <p className="mt-1 font-bold">{formatIdr(investRes.totalContributed)}</p>
              </div>
              <div>
                <p className="text-[#CFE0D7]">Total Imbal Hasil</p>
                <p className="mt-1 font-bold text-nusa-goldlight">
                  {formatIdr(investRes.totalProfit)}
                </p>
              </div>
            </div>

            {investRes.yearlyBreakdown.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-[11px] font-semibold text-[#CFE0D7]">
                  Grafik Pertumbuhan per Tahun
                </p>
                <div className="flex h-24 items-end gap-1">
                  {investRes.yearlyBreakdown
                    .filter(
                      (_, idx, arr) =>
                        arr.length <= 12 ||
                        idx === arr.length - 1 ||
                        idx % Math.ceil(arr.length / 12) === 0,
                    )
                    .map((row) => {
                      const pct = Math.max(
                        8,
                        Math.round((row.balance / Math.max(1, investRes.finalBalance)) * 100),
                      );
                      return (
                        <div
                          key={row.year}
                          title={`Tahun ${row.year}: ${formatIdr(row.balance)}`}
                          className="flex flex-1 flex-col items-center gap-1"
                        >
                          <div
                            className="w-full rounded-t bg-gradient-to-t from-nusa-gold/70 to-nusa-goldlight"
                            style={{ height: `${pct}%` }}
                          />
                          <span className="text-[9px] text-[#CFE0D7]">T{row.year}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. KPR & Cicilan */}
      {tab === "loan" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Simulasi KPR &amp; Cicilan (Bunga Anuitas)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Harga Properti / Barang (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={propertyPrice}
                  onChange={(e) => setPropertyPrice(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Uang Muka / DP (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={downPayment}
                  onChange={(e) => setDownPayment(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Bunga Efektif (% / Tahun)
                </label>
                <input
                  type="text"
                  value={interestPct}
                  onChange={(e) => setInterestPct(e.target.value)}
                  className={inputClass}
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
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Pemasukan Bulanan (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">Estimasi Cicilan per Bulan</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-foreground">
              {formatIdr(loanRes.monthlyInstallment)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pokok pinjaman setelah DP: <strong>{formatIdr(effectiveLoanPrincipal)}</strong>
            </p>
            {loanRes.debtToIncomeRatio !== null && (
              <p
                className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold ${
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

      {/* 5. Diskon & PPN */}
      {tab === "discount" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Kalkulator Diskon Bertingkat &amp; PPN
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Harga Satuan (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={discPrice}
                  onChange={(e) => setDiscPrice(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Jumlah (Qty)</label>
                <input
                  type="number"
                  min={1}
                  value={discQty}
                  onChange={(e) => setDiscQty(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Diskon Utama (%)</label>
                <input
                  type="text"
                  value={discPct1}
                  onChange={(e) => setDiscPct1(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Diskon Tambahan (% · Opsional)
                </label>
                <input
                  type="text"
                  value={discPct2}
                  onChange={(e) => setDiscPct2(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Pajak / PPN (%)</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="text"
                  value={taxPct}
                  onChange={(e) => setTaxPct(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand"
                />
                {["0", "10", "11", "12"].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTaxPct(p)}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold ${
                      taxPct === p
                        ? "border-brand bg-nusa-primary/15 text-brand"
                        : "border-border bg-muted text-muted-foreground"
                    }`}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">Total yang Harus Dibayar</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-brand">
              {formatIdr(discRes.finalTotal)}
            </p>
            <span className="mt-2 inline-block rounded-full bg-positive/15 px-3 py-1 text-xs font-bold text-positive">
              Hemat {formatIdr(discRes.discountAmount)} ({discRes.effectiveDiscountPct}%)
            </span>

            <div className="mt-5 space-y-2 rounded-2xl bg-muted/50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Harga Awal (Subtotal)</span>
                <span className="font-semibold text-foreground">{formatIdr(discRes.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Potongan Diskon</span>
                <span className="font-semibold text-positive">
                  − {formatIdr(discRes.discountAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Setelah Diskon</span>
                <span className="font-semibold text-foreground">
                  {formatIdr(discRes.priceAfterDiscount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pajak / PPN ({taxPct}%)</span>
                <span className="font-semibold text-negative">+ {formatIdr(discRes.taxAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Gaji Bersih (Take-Home Pay) */}
      {tab === "salary" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Kalkulator Gaji Bersih (Take-Home Pay)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Gaji Pokok (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Tunjangan Tetap (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={allowance}
                  onChange={(e) => setAllowance(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Status PTKP</label>
              <select
                value={ptkp}
                onChange={(e) => setPtkp(e.target.value as PtkpStatus)}
                className={inputClass}
              >
                <option value="TK/0">TK/0 — Belum Menikah, 0 Tanggungan</option>
                <option value="K/0">K/0 — Menikah, 0 Tanggungan</option>
                <option value="K/1">K/1 — Menikah, 1 Tanggungan</option>
                <option value="K/2">K/2 — Menikah, 2 Tanggungan</option>
                <option value="K/3">K/3 — Menikah, 3 Tanggungan</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={includeBpjs}
                onChange={(e) => setIncludeBpjs(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              Hitung potongan BPJS Kesehatan (1%) + JHT (2%) + JP (1%)
            </label>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">Estimasi Gaji Bersih / Bulan</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-positive">
              {formatIdr(salaryRes.netMonthly)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Setahun: <strong>{formatIdr(salaryRes.netAnnual)}</strong>
            </p>
            <div className="mt-5 space-y-2 rounded-2xl bg-muted/50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gaji Kotor (Bruto)</span>
                <span className="font-semibold text-foreground">
                  {formatIdr(salaryRes.grossMonthly)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">BPJS Kesehatan (1%)</span>
                <span className="font-semibold text-negative">
                  − {formatIdr(salaryRes.bpjsKesehatan)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">BPJS Ketenagakerjaan (JHT + JP)</span>
                <span className="font-semibold text-negative">
                  − {formatIdr(salaryRes.bpjsKetenagakerjaan)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimasi PPh 21 / Bulan</span>
                <span className="font-semibold text-negative">
                  − {formatIdr(salaryRes.estimatedPph21Monthly)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. Dana Pensiun */}
      {tab === "retirement" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Perencana Dana Pensiun
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Usia Saat Ini</label>
                <input
                  type="number"
                  min={18}
                  max={70}
                  value={curAge}
                  onChange={(e) => setCurAge(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Target Usia Pensiun</label>
                <input
                  type="number"
                  min={25}
                  max={80}
                  value={retAge}
                  onChange={(e) => setRetAge(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Biaya Hidup Bulanan Kini (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={retExpense}
                  onChange={(e) => setRetExpense(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Tabungan Pensiun Saat Ini (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={retSavings}
                  onChange={(e) => setRetSavings(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Inflasi (% / Tahun)</label>
                <input
                  type="text"
                  value={retInflation}
                  onChange={(e) => setRetInflation(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Return Investasi (% / Tahun)
                </label>
                <input
                  type="text"
                  value={retReturn}
                  onChange={(e) => setRetReturn(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-nusa-gold/30 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-6 text-white shadow-lg">
            <p className="text-xs text-[#CFE0D7]">
              Target Dana Pensiun ({retRes.yearsToRetire} tahun lagi)
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold text-nusa-goldlight">
              {formatIdr(retRes.requiredCorpus)}
            </p>
            <p className="mt-2 text-xs text-[#CFE0D7]">
              Estimasi investasi rutin yang disarankan:{" "}
              <strong className="text-white">{formatIdr(retRes.monthlyInvestmentNeeded)} / bulan</strong>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-4 text-xs">
              <div>
                <p className="text-[#CFE0D7]">Biaya Hidup Saat Pensiun</p>
                <p className="mt-1 font-bold">{formatIdr(retRes.futureMonthlyExpense)} / bln</p>
              </div>
              <div>
                <p className="text-[#CFE0D7]">Proyeksi Tabungan Saat Ini</p>
                <p className="mt-1 font-bold text-[#86DDB0]">
                  {formatIdr(retRes.projectedExistingSavings)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Dana Darurat */}
      {tab === "emergency" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Perencana Dana Darurat
            </h2>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Pengeluaran Rutin per Bulan (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={monthlyExpense}
                onChange={(e) => setMonthlyExpense(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Jumlah Tanggungan (Anak/Keluarga)
              </label>
              <select
                value={dependents}
                onChange={(e) => setDependents(e.target.value)}
                className={inputClass}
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
              Penghasilan tidak tetap / Freelance / Pengusaha (+3 bulan cadangan)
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
                <span>Progres dari Saldo NUSARTA ({formatIdr(realLiquidCash)})</span>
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

      {/* 9. Zakat Maal */}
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
                <label className="text-xs font-medium text-muted-foreground">
                  Kas, Tabungan &amp; E-Wallet (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zCash}
                  onChange={(e) => setZCash(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Emas, Saham &amp; Investasi (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zAssets}
                  onChange={(e) => setZAssets(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Piutang Lancar (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zReceivables}
                  onChange={(e) => setZReceivables(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Hutang Jatuh Tempo (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={zDebts}
                  onChange={(e) => setZDebts(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Harga Emas per Gram Hari Ini (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={goldPrice}
                onChange={(e) => setGoldPrice(e.target.value)}
                className={inputClass}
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
                {zakatRes.isWajibZakat
                  ? "Sudah Mencapai Nisab · Wajib Zakat"
                  : "Belum Mencapai Nisab"}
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

      {/* 10. Konversi Satuan */}
      {tab === "units" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Konversi Satuan Lengkap
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(UNIT_CATALOG) as UnitCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleUnitCategoryChange(cat)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    unitCat === cat
                      ? "bg-nusa-primary text-white"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {UNIT_CATALOG[cat].label}
                </button>
              ))}
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Nilai</label>
              <input
                type="number"
                step="any"
                value={unitVal}
                onChange={(e) => setUnitVal(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Dari</label>
                <select
                  value={unitFrom}
                  onChange={(e) => setUnitFrom(e.target.value)}
                  className={inputClass}
                >
                  {UNIT_CATALOG[unitCat].units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                aria-label="Tukar satuan"
                onClick={() => {
                  const prev = unitFrom;
                  setUnitFrom(unitTo);
                  setUnitTo(prev);
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-muted text-foreground hover:border-brand"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Ke</label>
                <select
                  value={unitTo}
                  onChange={(e) => setUnitTo(e.target.value)}
                  className={inputClass}
                >
                  {UNIT_CATALOG[unitCat].units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">Hasil Konversi</p>
            <p className="mt-2 font-display text-3xl font-extrabold text-brand">
              {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 6 }).format(unitConverted)}{" "}
              <span className="text-lg font-bold text-foreground">
                {UNIT_CATALOG[unitCat].units.find((u) => u.id === unitTo)?.id.toUpperCase()}
              </span>
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {unitVal || 0}{" "}
              {UNIT_CATALOG[unitCat].units.find((u) => u.id === unitFrom)?.label} ={" "}
              {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 6 }).format(unitConverted)}{" "}
              {UNIT_CATALOG[unitCat].units.find((u) => u.id === unitTo)?.label}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
