"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Globe, RefreshCw, Search, TrendingDown, TrendingUp } from "lucide-react";
import {
  formatCurrencyRate,
  formatMoneyInput,
  getShortCurrencyPrefix,
  isZeroDecimalCurrency,
  numberToMoneyInput,
  parseMoneyInput,
} from "@/lib/currency-input";
import { formatIdr } from "@/lib/finance-api";
import {
  convertCurrency,
  getExchangeRate,
  getFxRatesSnapshot,
  refreshLiveFxRates,
  type FxRateTable,
} from "@/lib/fx-rates";
import { getAllWorldCurrencies } from "@/lib/global-locale";

type FxRange = "5D" | "1M" | "3M" | "1Y" | "5Y";

interface FxHistoryPoint {
  date: string;
  rate: number;
}

interface FxHistoryResponse {
  from: string;
  to: string;
  range: FxRange;
  updatedAt: string;
  spotRate: number | null;
  points: FxHistoryPoint[];
  change: number;
  changePercent: number;
  high: number;
  low: number;
  average: number;
  historySupported: boolean;
  source: "live" | "offline";
}

const RANGES: Array<{ id: FxRange; label: string; desc: string }> = [
  { id: "5D", label: "5H", desc: "5 hari terakhir" },
  { id: "1M", label: "1B", desc: "1 bulan terakhir" },
  { id: "3M", label: "3B", desc: "3 bulan terakhir" },
  { id: "1Y", label: "1T", desc: "1 tahun terakhir" },
  { id: "5Y", label: "5T", desc: "5 tahun terakhir" },
];

const POPULAR_PAIRS: Array<[string, string]> = [
  ["USD", "IDR"],
  ["SGD", "IDR"],
  ["MYR", "IDR"],
  ["EUR", "IDR"],
  ["JPY", "IDR"],
  ["SAR", "IDR"],
  ["GBP", "IDR"],
  ["AUD", "IDR"],
];

export function GoogleFxPanel({
  defaultCurrency,
  language,
  initialAmount,
  initialFrom,
}: {
  defaultCurrency: string;
  language: string;
  initialAmount?: number | null;
  initialFrom?: string | null;
}) {
  const [fxTable, setFxTable] = useState<FxRateTable>(() => getFxRatesSnapshot());
  const [fromCode, setFromCode] = useState(() => initialFrom || "USD");
  const [toCode, setToCode] = useState(() => {
    const startFrom = initialFrom || "USD";
    if (defaultCurrency && defaultCurrency !== startFrom) return defaultCurrency;
    return startFrom === "IDR" ? "USD" : "IDR";
  });
  const [topValue, setTopValue] = useState(() =>
    initialAmount && initialAmount > 0
      ? numberToMoneyInput(initialAmount, initialFrom || "USD")
      : "1",
  );
  const [bottomValue, setBottomValue] = useState("");
  const [lastEdited, setLastEdited] = useState<"top" | "bottom">("top");
  const [range, setRange] = useState<FxRange>("1M");
  const [history, setHistory] = useState<FxHistoryResponse | null>(null);
  const [loadingChart, setLoadingChart] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [currencySearch, setCurrencySearch] = useState("");

  useEffect(() => {
    if (initialAmount && initialAmount > 0 && initialFrom) {
      setFromCode(initialFrom);
      setToCode(initialFrom === "IDR" ? "USD" : "IDR");
      setTopValue(numberToMoneyInput(initialAmount, initialFrom));
      setLastEdited("top");
    }
  }, [initialAmount, initialFrom]);

  const worldCurrencies = useMemo(() => getAllWorldCurrencies(language), [language]);
  const currencyNameMap = useMemo(
    () => new Map(worldCurrencies.map((c) => [c.code, c.name])),
    [worldCurrencies],
  );

  const filteredCurrencies = useMemo(() => {
    const q = currencySearch.trim().toLowerCase();
    if (!q) return worldCurrencies;
    return worldCurrencies.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
    );
  }, [worldCurrencies, currencySearch]);

  const fetchHistory = useCallback(async (from: string, to: string, rng: FxRange) => {
    setLoadingChart(true);
    setHoverIdx(null);
    try {
      const res = await fetch(
        `/api/fx-history?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&range=${encodeURIComponent(rng)}`,
        { cache: "no-store" },
      );
      if (res.ok) {
        const json = (await res.json()) as FxHistoryResponse;
        setHistory(json);
      }
    } catch {
      /* keep fallback table */
    } finally {
      setLoadingChart(false);
    }
  }, []);

  useEffect(() => {
    void refreshLiveFxRates().then(setFxTable);
  }, []);

  useEffect(() => {
    void fetchHistory(fromCode, toCode, range);
  }, [fromCode, toCode, range, fetchHistory]);

  const liveUnitRate = useMemo(() => {
    if (history?.spotRate && history.from === fromCode && history.to === toCode) {
      return history.spotRate;
    }
    return getExchangeRate(fromCode, toCode, fxTable);
  }, [history, fromCode, toCode, fxTable]);

  // Synchronize two-way Google-style formatted inputs
  const displayTop = useMemo(() => {
    if (lastEdited === "top") return topValue;
    const bNum = parseMoneyInput(bottomValue, toCode);
    if (!bNum || liveUnitRate <= 0) return "";
    return numberToMoneyInput(bNum / liveUnitRate, fromCode);
  }, [lastEdited, topValue, bottomValue, liveUnitRate, fromCode, toCode]);

  const displayBottom = useMemo(() => {
    if (lastEdited === "bottom") return bottomValue;
    const tNum = parseMoneyInput(topValue, fromCode);
    if (!tNum) return "";
    return numberToMoneyInput(tNum * liveUnitRate, toCode);
  }, [lastEdited, topValue, bottomValue, liveUnitRate, fromCode, toCode]);

  async function handleRefreshAll() {
    setRefreshing(true);
    try {
      const [updated] = await Promise.all([
        refreshLiveFxRates(true),
        fetchHistory(fromCode, toCode, range),
      ]);
      setFxTable(updated);
    } finally {
      setRefreshing(false);
    }
  }

  function handleSwap() {
    const prevFrom = fromCode;
    const prevTo = toCode;
    const curVal = parseMoneyInput(displayTop, prevFrom);
    setFromCode(prevTo);
    setToCode(prevFrom);
    setTopValue(curVal > 0 ? numberToMoneyInput(curVal, prevTo) : "1");
    setLastEdited("top");
  }

  // Adaptive quick nominal buttons based on source currency
  const quickNominals = useMemo(() => {
    if (fromCode === "IDR") {
      return [
        { label: "Rp 100rb", val: 100_000 },
        { label: "Rp 500rb", val: 500_000 },
        { label: "Rp 1jt", val: 1_000_000 },
        { label: "Rp 5jt", val: 5_000_000 },
        { label: "Rp 10jt", val: 10_000_000 },
      ];
    }
    if (isZeroDecimalCurrency(fromCode)) {
      return [
        { label: "1.000", val: 1_000 },
        { label: "10.000", val: 10_000 },
        { label: "50.000", val: 50_000 },
        { label: "100.000", val: 100_000 },
      ];
    }
    return [
      { label: "1", val: 1 },
      { label: "10", val: 10 },
      { label: "50", val: 50 },
      { label: "100", val: 100 },
      { label: "500", val: 500 },
      { label: "1.000", val: 1_000 },
    ];
  }, [fromCode]);

  const quickTableUnits = useMemo(() => {
    if (fromCode === "IDR") {
      return [10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000];
    }
    if (isZeroDecimalCurrency(fromCode)) {
      return [100, 500, 1_000, 5_000, 10_000, 50_000, 100_000];
    }
    return [1, 5, 10, 50, 100, 500, 1_000];
  }, [fromCode]);

  // SVG Chart geometry
  const chartGeom = useMemo(() => {
    const chartPoints = history?.points ?? [];
    if (chartPoints.length < 2) return null;
    const W = 560;
    const H = 180;
    const padX = 12;
    const padY = 16;
    const rates = chartPoints.map((p) => p.rate);
    const min = Math.min(...rates);
    const max = Math.max(...rates);
    const span = max - min || min * 0.01 || 1;

    const coords = chartPoints.map((p, i) => {
      const x = padX + (i / (chartPoints.length - 1)) * (W - padX * 2);
      const y = H - padY - ((p.rate - min) / span) * (H - padY * 2);
      return { x, y, ...p };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(" ");
    const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${H - padY} L${coords[0].x.toFixed(1)},${H - padY} Z`;

    return { W, H, coords, linePath, areaPath };
  }, [history]);

  const isPositiveTrend = (history?.change ?? 0) >= 0;
  const activePoint =
    hoverIdx !== null && chartGeom?.coords[hoverIdx] ? chartGeom.coords[hoverIdx] : null;
  const activeRangeDesc = RANGES.find((r) => r.id === range)?.desc ?? "1 bulan terakhir";
  const fromName = currencyNameMap.get(fromCode) ?? fromCode;
  const toName = currencyNameMap.get(toCode) ?? toCode;
  const fromPrefix = getShortCurrencyPrefix(fromCode);
  const toPrefix = getShortCurrencyPrefix(toCode);

  return (
    <div className="space-y-6">
      {/* Google-Style Hero Converter + Live Trend Chart */}
      <div className="grid gap-6 lg:grid-cols-[1.05fr_1.25fr]">
        {/* Left: Google-Style Two-Way Converter Card */}
        <section className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-positive/12 px-2.5 py-1 text-[11px] font-bold text-positive">
                <span className="h-2 w-2 animate-pulse rounded-full bg-positive" />
                Kurs Online Live
              </span>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleRefreshAll()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-[11px] font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Perbarui Live
              </button>
            </div>

            {/* Google-style headline rate */}
            <div className="mt-4">
              <p className="text-xs font-medium text-muted-foreground">
                1 {fromName} sama dengan
              </p>
              <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                {toCode === "IDR" ? `Rp ${formatCurrencyRate(liveUnitRate, "IDR")}` : formatCurrencyRate(liveUnitRate, toCode)}{" "}
                <span className="text-lg font-bold text-brand">{toCode}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {history?.historySupported && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                      isPositiveTrend
                        ? "bg-positive/12 text-positive"
                        : "bg-negative/12 text-negative"
                    }`}
                  >
                    {isPositiveTrend ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    {isPositiveTrend ? "+" : ""}
                    {formatCurrencyRate(history.change, toCode)} ({isPositiveTrend ? "+" : ""}
                    {history.changePercent.toFixed(2)}%)
                  </span>
                )}
                <span className="text-muted-foreground">
                  {history?.historySupported
                    ? activeRangeDesc
                    : `Kurs pasar tengah · ${fxTable.source === "live" ? "Live" : "Offline"}`}
                </span>
              </div>
            </div>

            {/* Optional fast search filter for 160+ currencies */}
            <div className="relative mt-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={currencySearch}
                onChange={(e) => setCurrencySearch(e.target.value)}
                placeholder="Cari mata uang (mis. USD, Rupiah, Yen, Riyal...)"
                className="w-full rounded-xl border border-border bg-muted/40 py-2 pl-9 pr-3 text-xs text-foreground outline-none focus:border-brand"
              />
            </div>

            {/* Two-way synced formatted input rows (Google style) */}
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-[1.1fr_1.1fr] items-center gap-2 rounded-2xl border border-border bg-background p-2 focus-within:border-brand">
                <div className="flex items-center gap-1.5 pl-2">
                  <span className="shrink-0 text-xs font-bold text-muted-foreground">
                    {fromPrefix}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Nominal mata uang asal"
                    value={displayTop}
                    onChange={(e) => {
                      setLastEdited("top");
                      setTopValue(formatMoneyInput(e.target.value, fromCode));
                    }}
                    placeholder="0"
                    className="w-full bg-transparent py-1.5 font-display text-lg font-bold text-foreground outline-none"
                  />
                </div>
                <select
                  data-no-translate="true"
                  aria-label="Mata uang asal"
                  value={fromCode}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    const curNum = parseMoneyInput(displayTop, fromCode);
                    setFromCode(nextCode);
                    setTopValue(curNum > 0 ? numberToMoneyInput(curNum, nextCode) : "1");
                    setLastEdited("top");
                  }}
                  className="w-full rounded-xl border-l border-border bg-muted/50 px-2.5 py-2 text-xs font-semibold text-foreground outline-none"
                >
                  {!filteredCurrencies.some((c) => c.code === fromCode) && (
                    <option value={fromCode}>
                      {fromCode} — {fromName}
                    </option>
                  )}
                  {filteredCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Tukar mata uang"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-muted px-3 text-[11px] font-semibold text-foreground hover:border-brand hover:text-brand"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  Tukar ({fromCode} ↔ {toCode})
                </button>
              </div>

              <div className="grid grid-cols-[1.1fr_1.1fr] items-center gap-2 rounded-2xl border border-brand/40 bg-nusa-primary/5 p-2 focus-within:border-brand">
                <div className="flex items-center gap-1.5 pl-2">
                  <span className="shrink-0 text-xs font-bold text-brand">{toPrefix}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Nominal mata uang tujuan"
                    value={displayBottom}
                    onChange={(e) => {
                      setLastEdited("bottom");
                      setBottomValue(formatMoneyInput(e.target.value, toCode));
                    }}
                    placeholder="0"
                    className="w-full bg-transparent py-1.5 font-display text-lg font-bold text-brand outline-none"
                  />
                </div>
                <select
                  data-no-translate="true"
                  aria-label="Mata uang tujuan"
                  value={toCode}
                  onChange={(e) => setToCode(e.target.value)}
                  className="w-full rounded-xl border-l border-border bg-card px-2.5 py-2 text-xs font-semibold text-foreground outline-none"
                >
                  {!filteredCurrencies.some((c) => c.code === toCode) && (
                    <option value={toCode}>
                      {toCode} — {toName}
                    </option>
                  )}
                  {filteredCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Adaptive quick nominals */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {quickNominals.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    setLastEdited("top");
                    setTopValue(numberToMoneyInput(q.val, fromCode));
                  }}
                  className="rounded-lg border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:border-brand hover:text-foreground"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Popular pairs quick pills */}
          <div className="mt-5 border-t border-border pt-4">
            <p className="mb-2 text-[11px] font-semibold text-muted-foreground">Pasangan Populer</p>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_PAIRS.map(([a, b]) => {
                const active = fromCode === a && toCode === b;
                return (
                  <button
                    key={`${a}-${b}`}
                    type="button"
                    onClick={() => {
                      setFromCode(a);
                      setToCode(b);
                      setLastEdited("top");
                      if (!topValue) setTopValue("1");
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-brand bg-nusa-primary/15 text-brand"
                        : "border-border bg-muted/50 text-muted-foreground hover:border-brand hover:text-foreground"
                    }`}
                  >
                    {a}/{b}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Google-Style Interactive Historical Trend Chart */}
        <section className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                  <Globe className="h-4 w-4 text-brand" />
                  Grafik Kurs {fromCode} ke {toCode}
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {activePoint ? (
                    <>
                      <strong>{activePoint.date}</strong> · 1 {fromCode} ={" "}
                      <strong className="text-brand">
                        {formatCurrencyRate(activePoint.rate, toCode)} {toCode}
                      </strong>
                    </>
                  ) : (
                    "Arahkan kursor atau sentuh grafik untuk melihat kurs harian"
                  )}
                </p>
              </div>

              <div className="flex gap-1 rounded-xl bg-muted p-1">
                {RANGES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRange(r.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      range === r.id
                        ? "bg-card text-brand shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Chart container */}
            <div className="mt-4 rounded-2xl border border-border bg-background/70 p-3">
              {loadingChart ? (
                <div className="flex h-[180px] items-center justify-center text-xs text-muted-foreground">
                  Memuat grafik kurs online...
                </div>
              ) : chartGeom ? (
                <svg
                  viewBox={`0 0 ${chartGeom.W} ${chartGeom.H}`}
                  className="h-[180px] w-full overflow-visible"
                  onMouseLeave={() => setHoverIdx(null)}
                >
                  <defs>
                    <linearGradient id="nusartaFxGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={isPositiveTrend ? "#066D49" : "#B1302F"}
                        stopOpacity="0.28"
                      />
                      <stop
                        offset="100%"
                        stopColor={isPositiveTrend ? "#066D49" : "#B1302F"}
                        stopOpacity="0.01"
                      />
                    </linearGradient>
                  </defs>

                  <path d={chartGeom.areaPath} fill="url(#nusartaFxGrad)" />
                  <path
                    d={chartGeom.linePath}
                    fill="none"
                    stroke={isPositiveTrend ? "#07885B" : "#D63B3A"}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {activePoint && (
                    <>
                      <line
                        x1={activePoint.x}
                        y1={10}
                        x2={activePoint.x}
                        y2={chartGeom.H - 12}
                        stroke="currentColor"
                        strokeOpacity="0.25"
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={activePoint.x}
                        cy={activePoint.y}
                        r="5"
                        fill={isPositiveTrend ? "#07885B" : "#D63B3A"}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    </>
                  )}

                  {chartGeom.coords.map((pt, idx) => {
                    const colW = chartGeom.W / chartGeom.coords.length;
                    return (
                      <rect
                        key={pt.date}
                        x={pt.x - colW / 2}
                        y={0}
                        width={Math.max(6, colW)}
                        height={chartGeom.H}
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoverIdx(idx)}
                        onClick={() => setHoverIdx(idx)}
                      />
                    );
                  })}
                </svg>
              ) : (
                <div className="flex h-[180px] flex-col items-center justify-center px-4 text-center text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">
                    1 {fromCode} = {formatCurrencyRate(liveUnitRate, toCode)} {toCode}
                  </p>
                  <p className="mt-1">
                    Kurs live aktif. Grafik historis harian tersedia untuk mata uang utama dunia
                    (USD, IDR, EUR, SGD, MYR, JPY, GBP, AUD, CNY, KRW, dll.).
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* High / Low / Average summary cards */}
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Tertinggi ({range})</p>
              <p className="mt-1 font-display text-sm font-bold text-foreground">
                {formatCurrencyRate(history?.high || liveUnitRate, toCode)}
              </p>
            </div>
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Terendah ({range})</p>
              <p className="mt-1 font-display text-sm font-bold text-foreground">
                {formatCurrencyRate(history?.low || liveUnitRate, toCode)}
              </p>
            </div>
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Rata-rata</p>
              <p className="mt-1 font-display text-sm font-bold text-brand">
                {formatCurrencyRate(history?.average || liveUnitRate, toCode)}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Conversion Table + Major World Rates */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h3 className="font-display text-sm font-bold text-foreground">
            Tabel Cepat {fromCode} ke {toCode}
          </h3>
          <div className="mt-3 divide-y divide-border text-xs">
            {quickTableUnits.map((unit) => (
              <div key={unit} className="flex items-center justify-between py-2">
                <span className="font-semibold text-muted-foreground">
                  {fromCode === "IDR" ? `Rp ${unit.toLocaleString("id-ID")}` : `${unit.toLocaleString("id-ID")} ${fromCode}`}
                </span>
                <span className="font-bold text-foreground">
                  {toCode === "IDR"
                    ? `Rp ${formatCurrencyRate(unit * liveUnitRate, "IDR")}`
                    : `${formatCurrencyRate(unit * liveUnitRate, toCode)} ${toCode}`}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h3 className="font-display text-sm font-bold text-foreground">
            Kurs Mata Uang Utama ke {toCode}
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {["USD", "EUR", "GBP", "SGD", "MYR", "JPY", "SAR", "AUD", "CNY"].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setFromCode(code);
                  setLastEdited("top");
                }}
                className="rounded-2xl border border-border bg-muted/40 p-3 text-left text-xs transition-colors hover:border-brand"
              >
                <p className="font-bold text-foreground">1 {code}</p>
                <p className="mt-1 font-semibold text-brand">
                  {formatIdr(convertCurrency(1, code, toCode, fxTable), toCode)}
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
