"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Briefcase,
  Calculator,
  Coins,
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
import {
  formatMoneyInput,
  getShortCurrencyPrefix,
  numberToMoneyInput,
  parseMoneyInput,
} from "@/lib/currency-input";
import { formatIdr } from "@/lib/finance-api";
import {
  convertCurrency,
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

function MoneyInput({
  value,
  onChange,
  currencyCode,
  placeholder = "0",
}: {
  value: string;
  onChange: (formatted: string) => void;
  currencyCode: string;
  placeholder?: string;
}) {
  const prefix = getShortCurrencyPrefix(currencyCode);
  return (
    <div className="mt-1 flex items-center rounded-xl border border-border bg-background px-3 focus-within:border-brand">
      <span className="mr-2 shrink-0 text-xs font-bold text-muted-foreground">{prefix}</span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(formatMoneyInput(e.target.value, currencyCode))}
        placeholder={placeholder}
        className="w-full bg-transparent py-2.5 text-sm font-semibold text-foreground outline-none"
      />
    </div>
  );
}

export function CalculatorsView() {
  const { data, localePrefs } = useWorkspace();
  const [tab, setTab] = useState<CalcTab>("standard");
  const [fxTable, setFxTable] = useState<FxRateTable>(() => getFxRatesSnapshot());
  const [activeCurrency, setActiveCurrency] = useState<string>(
    () => localePrefs.currency || "IDR",
  );
  const [fxBridgeAmount, setFxBridgeAmount] = useState<number | null>(null);
  const [fxBridgeFrom, setFxBridgeFrom] = useState<string | null>(null);

  useEffect(() => {
    void refreshLiveFxRates().then(setFxTable);
  }, []);

  // Follow global currency change automatically
  useEffect(() => {
    if (localePrefs.currency && localePrefs.currency !== activeCurrency) {
      handleCurrencySwitch(localePrefs.currency);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localePrefs.currency]);

  const worldCurrencies = useMemo(
    () => getAllWorldCurrencies(localePrefs.language),
    [localePrefs.language],
  );

  // Real NUSARTA liquid cash converted to activeCurrency
  const realLiquidCash = useMemo(
    () =>
      data.accounts
        .filter((a) => !a.is_archived)
        .reduce(
          (sum, a) => sum + convertCurrency(a.balance, a.currency_code, activeCurrency, fxTable),
          0,
        ),
    [data.accounts, activeCurrency, fxTable],
  );

  const fmt = (val: number) => formatIdr(val, activeCurrency);
  const parseCur = (str: string) => parseMoneyInput(str, activeCurrency);
  const curPrefix = getShortCurrencyPrefix(activeCurrency);

  // 1. Investasi (Compound Interest) state — cleanly formatted with thousand dots
  const [invInitial, setInvInitial] = useState("10.000.000");
  const [invMonthly, setInvMonthly] = useState("1.500.000");
  const [invReturn, setInvReturn] = useState("10");
  const [invYears, setInvYears] = useState("10");

  // 2. Diskon & PPN state
  const [discPrice, setDiscPrice] = useState("500.000");
  const [discQty, setDiscQty] = useState("1");
  const [discPct1, setDiscPct1] = useState("20");
  const [discPct2, setDiscPct2] = useState("0");
  const [taxPct, setTaxPct] = useState("11");

  // 3. Gaji Bersih state
  const [baseSalary, setBaseSalary] = useState("9.000.000");
  const [allowance, setAllowance] = useState("1.500.000");
  const [ptkp, setPtkp] = useState<PtkpStatus>("TK/0");
  const [includeBpjs, setIncludeBpjs] = useState(true);

  // 4. Dana Pensiun state
  const [curAge, setCurAge] = useState("28");
  const [retAge, setRetAge] = useState("55");
  const [retExpense, setRetExpense] = useState("6.000.000");
  const [retInflation, setRetInflation] = useState("4");
  const [retReturn, setRetReturn] = useState("9");
  const [retSavings, setRetSavings] = useState(() =>
    realLiquidCash > 0 ? numberToMoneyInput(realLiquidCash, localePrefs.currency || "IDR") : "25.000.000",
  );

  // 5. Zakat Maal state
  const [zCash, setZCash] = useState(() =>
    realLiquidCash > 0 ? numberToMoneyInput(realLiquidCash, localePrefs.currency || "IDR") : "0",
  );
  const [zAssets, setZAssets] = useState("0");
  const [zReceivables, setZReceivables] = useState("0");
  const [zDebts, setZDebts] = useState("0");
  const [goldPrice, setGoldPrice] = useState("1.550.000");

  // 6. Emergency Fund state
  const [monthlyExpense, setMonthlyExpense] = useState("4.500.000");
  const [dependents, setDependents] = useState("0");
  const [isFreelance, setIsFreelance] = useState(false);

  // 7. KPR / Loan Simulation state
  const [propertyPrice, setPropertyPrice] = useState("450.000.000");
  const [downPayment, setDownPayment] = useState("100.000.000");
  const [interestPct, setInterestPct] = useState("8.5");
  const [tenureYears, setTenureYears] = useState("15");
  const [monthlyIncome, setMonthlyIncome] = useState("12.000.000");

  // 8. Unit Converter state
  const [unitCat, setUnitCat] = useState<UnitCategory>("length");
  const [unitVal, setUnitVal] = useState("1");
  const [unitFrom, setUnitFrom] = useState("km");
  const [unitTo, setUnitTo] = useState("m");

  // Smoothly convert all monetary calculator fields whenever user switches currency (e.g. IDR <-> USD/SGD/MYR)
  function handleCurrencySwitch(nextCurrency: string) {
    const prevCurrency = activeCurrency;
    if (nextCurrency === prevCurrency) return;
    const conv = (raw: string) => {
      const n = parseMoneyInput(raw, prevCurrency);
      if (n <= 0) return "";
      return numberToMoneyInput(convertCurrency(n, prevCurrency, nextCurrency, fxTable), nextCurrency);
    };
    setInvInitial((v) => conv(v));
    setInvMonthly((v) => conv(v));
    setDiscPrice((v) => conv(v));
    setBaseSalary((v) => conv(v));
    setAllowance((v) => conv(v));
    setRetExpense((v) => conv(v));
    setRetSavings((v) => conv(v));
    setZCash((v) => conv(v));
    setZAssets((v) => conv(v));
    setZReceivables((v) => conv(v));
    setZDebts((v) => conv(v));
    setGoldPrice((v) => conv(v));
    setMonthlyExpense((v) => conv(v));
    setPropertyPrice((v) => conv(v));
    setDownPayment((v) => conv(v));
    setMonthlyIncome((v) => conv(v));
    setActiveCurrency(nextCurrency);
  }

  const investRes = useMemo(
    () =>
      calculateCompoundInvestment({
        initialDeposit: parseCur(invInitial),
        monthlyContribution: parseCur(invMonthly),
        annualReturnPct: Number(invReturn.replace(",", ".")) || 0,
        years: Number(invYears) || 1,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invInitial, invMonthly, invReturn, invYears, activeCurrency],
  );

  const discRes = useMemo(
    () =>
      calculateDiscountAndTax({
        unitPrice: parseCur(discPrice),
        quantity: Number(discQty) || 1,
        discountPct: Number(discPct1.replace(",", ".")) || 0,
        extraDiscountPct: Number(discPct2.replace(",", ".")) || 0,
        taxPct: Number(taxPct.replace(",", ".")) || 0,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [discPrice, discQty, discPct1, discPct2, taxPct, activeCurrency],
  );

  // Salary BPJS & PPh 21 are computed in IDR statutory caps then converted back to activeCurrency if user switched currency
  const salaryRes = useMemo(() => {
    const baseIdr = convertCurrency(parseCur(baseSalary), activeCurrency, "IDR", fxTable);
    const allowIdr = convertCurrency(parseCur(allowance), activeCurrency, "IDR", fxTable);
    const idrRes = calculateSalaryNet({
      baseSalary: baseIdr,
      fixedAllowance: allowIdr,
      ptkpStatus: ptkp,
      includeBpjs,
    });
    if (activeCurrency === "IDR") return idrRes;
    const toCur = (v: number) => convertCurrency(v, "IDR", activeCurrency, fxTable);
    return {
      grossMonthly: toCur(idrRes.grossMonthly),
      bpjsKesehatan: toCur(idrRes.bpjsKesehatan),
      bpjsKetenagakerjaan: toCur(idrRes.bpjsKetenagakerjaan),
      estimatedPph21Monthly: toCur(idrRes.estimatedPph21Monthly),
      totalDeductions: toCur(idrRes.totalDeductions),
      netMonthly: toCur(idrRes.netMonthly),
      netAnnual: toCur(idrRes.netAnnual),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseSalary, allowance, ptkp, includeBpjs, activeCurrency, fxTable]);

  const retRes = useMemo(
    () =>
      calculateRetirementPlan({
        currentAge: Number(curAge) || 25,
        retirementAge: Number(retAge) || 55,
        currentMonthlyExpense: parseCur(retExpense),
        inflationPct: Number(retInflation.replace(",", ".")) || 4,
        expectedReturnPct: Number(retReturn.replace(",", ".")) || 8,
        currentSavings: parseCur(retSavings),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [curAge, retAge, retExpense, retInflation, retReturn, retSavings, activeCurrency],
  );

  const zakatRes = useMemo(
    () =>
      calculateZakatMaal({
        liquidCash: parseCur(zCash),
        goldAndAssets: parseCur(zAssets),
        receivables: parseCur(zReceivables),
        shortTermDebts: parseCur(zDebts),
        goldPricePerGram: parseCur(goldPrice) || convertCurrency(1_550_000, "IDR", activeCurrency, fxTable),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [zCash, zAssets, zReceivables, zDebts, goldPrice, activeCurrency, fxTable],
  );

  const efRes = useMemo(
    () =>
      calculateEmergencyFund({
        monthlyExpense: parseCur(monthlyExpense),
        dependents: Number(dependents) || 0,
        isFreelance,
        currentLiquidBalance: realLiquidCash,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monthlyExpense, dependents, isFreelance, realLiquidCash, activeCurrency],
  );

  const effectiveLoanPrincipal = Math.max(0, parseCur(propertyPrice) - parseCur(downPayment));

  const loanRes = useMemo(
    () =>
      calculateLoanInstallment({
        principal: effectiveLoanPrincipal,
        annualInterestPct: Number(interestPct.replace(",", ".")) || 0,
        tenureMonths: Math.max(1, (Number(tenureYears) || 1) * 12),
        monthlyIncome: parseCur(monthlyIncome),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveLoanPrincipal, interestPct, tenureYears, monthlyIncome, activeCurrency],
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
      {/* Unified Calculator Suite Navigation + Active Currency Switcher */}
      <div
        data-tour="calculators-nav"
        className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5"
      >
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

        {/* Currency adapter for all calculators */}
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted/40 px-3 py-1.5">
          <Coins className="h-3.5 w-3.5 shrink-0 text-nusa-gold" />
          <label htmlFor="calc-active-currency" className="text-[11px] font-semibold text-muted-foreground">
            Mata Uang:
          </label>
          <select
            id="calc-active-currency"
            data-no-translate="true"
            value={activeCurrency}
            onChange={(e) => handleCurrencySwitch(e.target.value)}
            className="bg-transparent text-xs font-bold text-foreground outline-none"
          >
            {worldCurrencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({getShortCurrencyPrefix(c.code)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 1. Standard & Scientific Calculator */}
      {tab === "standard" && (
        <StandardCalculatorPanel
          currencyCode={activeCurrency}
          onSendToFx={(amt, fromCur) => {
            setFxBridgeAmount(amt);
            setFxBridgeFrom(fromCur);
            setTab("fx");
          }}
        />
      )}

      {/* 2. Google-Style Live Online Currency Converter */}
      {tab === "fx" && (
        <GoogleFxPanel
          defaultCurrency={activeCurrency}
          language={localePrefs.language || "id"}
          initialAmount={fxBridgeAmount}
          initialFrom={fxBridgeFrom}
        />
      )}

      {/* 3. Compound Interest & Investment Growth */}
      {tab === "invest" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Kalkulator Investasi &amp; Bunga Majemuk ({curPrefix})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Modal Awal ({curPrefix})
                </label>
                <MoneyInput value={invInitial} onChange={setInvInitial} currencyCode={activeCurrency} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Setoran Rutin / Bulan ({curPrefix})
                </label>
                <MoneyInput value={invMonthly} onChange={setInvMonthly} currencyCode={activeCurrency} />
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
              {fmt(investRes.finalBalance)}
            </p>
            <p className="mt-1 text-xs text-[#86DDB0]">
              Keuntungan majemuk: +{fmt(investRes.totalProfit)} ({investRes.roiPercent}%)
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-3.5 text-xs">
              <div>
                <p className="text-[#CFE0D7]">Total Modal Disetor</p>
                <p className="mt-1 font-bold">{fmt(investRes.totalContributed)}</p>
              </div>
              <div>
                <p className="text-[#CFE0D7]">Total Imbal Hasil</p>
                <p className="mt-1 font-bold text-nusa-goldlight">
                  {fmt(investRes.totalProfit)}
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
                          title={`Tahun ${row.year}: ${fmt(row.balance)}`}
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
                  Harga Properti / Barang ({curPrefix})
                </label>
                <MoneyInput value={propertyPrice} onChange={setPropertyPrice} currencyCode={activeCurrency} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Uang Muka / DP ({curPrefix})
                </label>
                <MoneyInput value={downPayment} onChange={setDownPayment} currencyCode={activeCurrency} />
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
                Pemasukan Bulanan ({curPrefix})
              </label>
              <MoneyInput value={monthlyIncome} onChange={setMonthlyIncome} currencyCode={activeCurrency} />
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <p className="text-xs text-muted-foreground">Estimasi Cicilan per Bulan</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-foreground">
              {fmt(loanRes.monthlyInstallment)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pokok pinjaman setelah DP: <strong>{fmt(effectiveLoanPrincipal)}</strong>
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
                <p className="mt-1 font-bold text-negative">{fmt(loanRes.totalInterest)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Total Pembayaran</p>
                <p className="mt-1 font-bold text-foreground">{fmt(loanRes.totalPayment)}</p>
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
                <label className="text-xs font-medium text-muted-foreground">
                  Harga Satuan ({curPrefix})
                </label>
                <MoneyInput value={discPrice} onChange={setDiscPrice} currencyCode={activeCurrency} />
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
              {fmt(discRes.finalTotal)}
            </p>
            <span className="mt-2 inline-block rounded-full bg-positive/15 px-3 py-1 text-xs font-bold text-positive">
              Hemat {fmt(discRes.discountAmount)} ({discRes.effectiveDiscountPct}%)
            </span>

            <div className="mt-5 space-y-2 rounded-2xl bg-muted/50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Harga Awal (Subtotal)</span>
                <span className="font-semibold text-foreground">{fmt(discRes.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Potongan Diskon</span>
                <span className="font-semibold text-positive">
                  − {fmt(discRes.discountAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Setelah Diskon</span>
                <span className="font-semibold text-foreground">
                  {fmt(discRes.priceAfterDiscount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pajak / PPN ({taxPct}%)</span>
                <span className="font-semibold text-negative">+ {fmt(discRes.taxAmount)}</span>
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
                <label className="text-xs font-medium text-muted-foreground">
                  Gaji Pokok ({curPrefix})
                </label>
                <MoneyInput value={baseSalary} onChange={setBaseSalary} currencyCode={activeCurrency} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Tunjangan Tetap ({curPrefix})
                </label>
                <MoneyInput value={allowance} onChange={setAllowance} currencyCode={activeCurrency} />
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
              {fmt(salaryRes.netMonthly)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Setahun: <strong>{fmt(salaryRes.netAnnual)}</strong>
            </p>
            <div className="mt-5 space-y-2 rounded-2xl bg-muted/50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gaji Kotor (Bruto)</span>
                <span className="font-semibold text-foreground">
                  {fmt(salaryRes.grossMonthly)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">BPJS Kesehatan (1%)</span>
                <span className="font-semibold text-negative">
                  − {fmt(salaryRes.bpjsKesehatan)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">BPJS Ketenagakerjaan (JHT + JP)</span>
                <span className="font-semibold text-negative">
                  − {fmt(salaryRes.bpjsKetenagakerjaan)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimasi PPh 21 / Bulan</span>
                <span className="font-semibold text-negative">
                  − {fmt(salaryRes.estimatedPph21Monthly)}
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
                  Biaya Hidup Bulanan Kini ({curPrefix})
                </label>
                <MoneyInput value={retExpense} onChange={setRetExpense} currencyCode={activeCurrency} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Tabungan Pensiun Saat Ini ({curPrefix})
                </label>
                <MoneyInput value={retSavings} onChange={setRetSavings} currencyCode={activeCurrency} />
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
              {fmt(retRes.requiredCorpus)}
            </p>
            <p className="mt-2 text-xs text-[#CFE0D7]">
              Estimasi investasi rutin yang disarankan:{" "}
              <strong className="text-white">{fmt(retRes.monthlyInvestmentNeeded)} / bulan</strong>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-4 text-xs">
              <div>
                <p className="text-[#CFE0D7]">Biaya Hidup Saat Pensiun</p>
                <p className="mt-1 font-bold">{fmt(retRes.futureMonthlyExpense)} / bln</p>
              </div>
              <div>
                <p className="text-[#CFE0D7]">Proyeksi Tabungan Saat Ini</p>
                <p className="mt-1 font-bold text-[#86DDB0]">
                  {fmt(retRes.projectedExistingSavings)}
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
                Pengeluaran Rutin per Bulan ({curPrefix})
              </label>
              <MoneyInput value={monthlyExpense} onChange={setMonthlyExpense} currencyCode={activeCurrency} />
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
              {fmt(efRes.targetAmount)}
            </p>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Progres dari Saldo NUSARTA ({fmt(realLiquidCash)})</span>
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
                <p className="mt-1 font-bold text-negative">{fmt(efRes.shortfall)}</p>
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
                onClick={() => setZCash(numberToMoneyInput(realLiquidCash, activeCurrency))}
                className="rounded-xl bg-nusa-primary/10 px-3 py-1.5 text-[11px] font-semibold text-brand hover:bg-nusa-primary/20"
              >
                Isi dari Saldo NUSARTA
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Kas, Tabungan &amp; E-Wallet ({curPrefix})
                </label>
                <MoneyInput value={zCash} onChange={setZCash} currencyCode={activeCurrency} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Emas, Saham &amp; Investasi ({curPrefix})
                </label>
                <MoneyInput value={zAssets} onChange={setZAssets} currencyCode={activeCurrency} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Piutang Lancar ({curPrefix})
                </label>
                <MoneyInput value={zReceivables} onChange={setZReceivables} currencyCode={activeCurrency} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Hutang Jatuh Tempo ({curPrefix})
                </label>
                <MoneyInput value={zDebts} onChange={setZDebts} currencyCode={activeCurrency} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Harga Emas per Gram Hari Ini ({curPrefix})
              </label>
              <MoneyInput value={goldPrice} onChange={setGoldPrice} currencyCode={activeCurrency} />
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
                {fmt(zakatRes.zakatAnnual)}
              </p>
              {zakatRes.isWajibZakat && (
                <p className="mt-1 text-xs text-[#B7CBBF]">
                  Atau dicicil sekitar <strong>{fmt(zakatRes.zakatMonthly)} / bulan</strong>
                </p>
              )}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-white/10 p-4 text-xs">
              <div>
                <p className="text-[#CFE0D7]">Harta Kena Zakat</p>
                <p className="mt-1 font-bold">{fmt(zakatRes.netZakatableWealth)}</p>
              </div>
              <div>
                <p className="text-[#CFE0D7]">Batas Nisab (85g Emas)</p>
                <p className="mt-1 font-bold">{fmt(zakatRes.nisabAmount)}</p>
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
