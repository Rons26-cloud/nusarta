"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Globe, RefreshCw, Search, TrendingDown, TrendingUp } from "lucide-react";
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

function formatRateValue(val: number): string {
  if (!Number.isFinite(val)) return "0";
  const maxFrac = val >= 100 ? 2 : val >= 1 ? 4 : 6;
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: val >= 100 ? 2 : 0,
    maximumFractionDigits: maxFrac,
  }).format(val);
}

export function GoogleFxPanel({
  defaultCurrency,
  language,
}: {
  defaultCurrency: string;
  language: string;
}) {
  const [fxTable, setFxTable] = useState<FxRateTable>(() => getFxRatesSnapshot());
  const [fromCode, setFromCode] = useState("USD");
  const [toCode, setToCode] = useState(defaultCurrency === "USD" ? "IDR" : defaultCurrency || "IDR");
  const [topValue, setTopValue] = useState("1");
  const [bottomValue, setBottomValue] = useState("");
  const [lastEdited, setLastEdited] = useState<"top" | "bottom">("top");
  const [range, setRange] = useState<FxRange>("1M");
  const [history, setHistory] = useState<FxHistoryResponse | null>(null);
  const [loadingChart, setLoadingChart] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [currencySearch, setCurrencySearch] = useState("");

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

  // Synchronize two-way Google-style inputs
  const displayTop = useMemo(() => {
    if (lastEdited === "top") return topValue;
    const bNum = Number(bottomValue.replace(/[^0-9.]/g, "")) || 0;
    if (!bNum || liveUnitRate <= 0) return "";
    const calc = bNum / liveUnitRate;
    return String(Number(calc.toPrecision(8)));
  }, [lastEdited, topValue, bottomValue, liveUnitRate]);

  const displayBottom = useMemo(() => {
    if (lastEdited === "bottom") return bottomValue;
    const tNum = Number(topValue.replace(/[^0-9.]/g, "")) || 0;
    if (!tNum) return "";
    const calc = tNum * liveUnitRate;
    return String(Number(calc.toFixed(liveUnitRate >= 100 ? 2 : 4)));
  }, [lastEdited, topValue, bottomValue, liveUnitRate]);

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
    setFromCode(toCode);
    setToCode(prevFrom);
    setLastEdited("top");
  }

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
                {formatRateValue(liveUnitRate)}{" "}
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
                    {formatRateValue(history.change)} ({isPositiveTrend ? "+" : ""}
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

            {/* Two-way synced input rows (Google style) */}
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-[1fr_1.15fr] items-center gap-2 rounded-2xl border border-border bg-background p-2 focus-within:border-brand">
                <input
                  type="number"
                  min="0"
                  step="any"
                  aria-label="Nominal mata uang asal"
                  value={displayTop}
                  onChange={(e) => {
                    setLastEdited("top");
                    setTopValue(e.target.value);
                  }}
                  placeholder="0"
                  className="w-full bg-transparent px-2.5 py-1.5 font-display text-lg font-bold text-foreground outline-none"
                />
                <select
                  data-no-translate="true"
                  aria-label="Mata uang asal"
                  value={fromCode}
                  onChange={(e) => setFromCode(e.target.value)}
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

              <div className="grid grid-cols-[1fr_1.15fr] items-center gap-2 rounded-2xl border border-brand/40 bg-nusa-primary/5 p-2 focus-within:border-brand">
                <input
                  type="number"
                  min="0"
                  step="any"
                  aria-label="Nominal mata uang tujuan"
                  value={displayBottom}
                  onChange={(e) => {
                    setLastEdited("bottom");
                    setBottomValue(e.target.value);
                  }}
                  placeholder="0"
                  className="w-full bg-transparent px-2.5 py-1.5 font-display text-lg font-bold text-brand outline-none"
                />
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
                        {formatRateValue(activePoint.rate)} {toCode}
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

                  {/* Invisible interactive hover columns */}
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
                    1 {fromCode} = {formatRateValue(liveUnitRate)} {toCode}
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
                {formatRateValue(history?.high || liveUnitRate)}
              </p>
            </div>
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Terendah ({range})</p>
              <p className="mt-1 font-display text-sm font-bold text-foreground">
                {formatRateValue(history?.low || liveUnitRate)}
              </p>
            </div>
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Rata-rata</p>
              <p className="mt-1 font-display text-sm font-bold text-brand">
                {formatRateValue(history?.average || liveUnitRate)}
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
            {[1, 5, 10, 50, 100, 500, 1000].map((unit) => (
              <div key={unit} className="flex items-center justify-between py-2">
                <span className="font-semibold text-muted-foreground">
                  {unit.toLocaleString("id-ID")} {fromCode}
                </span>
                <span className="font-bold text-foreground">
                  {formatRateValue(unit * liveUnitRate)} {toCode}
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
