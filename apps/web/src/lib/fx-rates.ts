/**
 * Worldwide currency exchange rate engine:
 * - Instant offline baseline rates (relative to 1 USD) for major & world currencies
 * - Optional cached live refresh (6h TTL) with silent offline fallback
 */

const FX_CACHE_NAME = "nusarta.fx_rates.v1";
const FX_TTL_MS = 6 * 60 * 60 * 1000;

export interface FxRateTable {
  base: "USD";
  updatedAt: string;
  source: "live" | "baseline";
  rates: Record<string, number>;
}

/** Baseline mid-market rates relative to 1 USD (ensures 100% offline reliability). */
export const BASELINE_USD_RATES: Record<string, number> = {
  USD: 1,
  IDR: 18420,
  SGD: 1.34,
  MYR: 4.45,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 154,
  CNY: 7.25,
  KRW: 1380,
  AUD: 1.54,
  CAD: 1.39,
  CHF: 0.88,
  SAR: 3.75,
  AED: 3.67,
  QAR: 3.64,
  KWD: 0.31,
  BHD: 0.38,
  OMR: 0.38,
  THB: 34.5,
  VND: 25400,
  PHP: 58.5,
  INR: 84.5,
  BND: 1.34,
  HKD: 7.78,
  TWD: 32.4,
  NZD: 1.68,
  TRY: 34.5,
  RUB: 98,
  BRL: 5.8,
  MXN: 20.1,
  ZAR: 18.1,
  PKR: 278,
  BDT: 119.5,
  LKR: 292,
  NPR: 135,
  MMK: 2100,
  KHR: 4060,
  LAK: 21900,
  SEK: 10.8,
  NOK: 11.0,
  DKK: 6.88,
  PLN: 4.05,
  CZK: 23.4,
  HUF: 378,
  RON: 4.6,
  BGN: 1.8,
  ISK: 138,
  UAH: 41.3,
  EGP: 49.3,
  NGN: 1650,
  KES: 129,
  MAD: 9.9,
  TND: 3.12,
  GHS: 15.8,
  ARS: 1005,
  CLP: 970,
  COP: 4380,
  PEN: 3.78,
  UYU: 42.5,
  ILS: 3.72,
  JOD: 0.71,
  KZT: 495,
  UZS: 12800,
  GEL: 2.73,
  AZN: 1.7,
};

let cachedTable: FxRateTable = {
  base: "USD",
  updatedAt: new Date().toISOString(),
  source: "baseline",
  rates: { ...BASELINE_USD_RATES },
};

export function getFxRatesSnapshot(): FxRateTable {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(FX_CACHE_NAME);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FxRateTable>;
        if (parsed.rates && typeof parsed.rates.IDR === "number") {
          cachedTable = {
            base: "USD",
            updatedAt: parsed.updatedAt ?? cachedTable.updatedAt,
            source: parsed.source === "live" ? "live" : "baseline",
            rates: { ...BASELINE_USD_RATES, ...parsed.rates },
          };
        }
      }
    } catch {
      /* ignore */
    }
  }
  return cachedTable;
}

export async function refreshLiveFxRates(force = false): Promise<FxRateTable> {
  const current = getFxRatesSnapshot();
  if (!force && current.source === "live") {
    const age = Date.now() - Date.parse(current.updatedAt);
    if (Number.isFinite(age) && age < FX_TTL_MS) {
      return current;
    }
  }
  if (typeof fetch !== "function") return current;
  const applyRates = (rates: Record<string, number>): FxRateTable => {
    const merged: Record<string, number> = { ...BASELINE_USD_RATES };
    for (const [code, val] of Object.entries(rates)) {
      if (/^[A-Z]{3}$/.test(code) && typeof val === "number" && Number.isFinite(val) && val > 0) {
        merged[code] = val;
      }
    }
    const next: FxRateTable = {
      base: "USD",
      updatedAt: new Date().toISOString(),
      source: "live",
      rates: merged,
    };
    cachedTable = next;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(FX_CACHE_NAME, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    }
    return next;
  };

  // Primary in browser: same-origin server endpoint (fast, zero CORS/timeout issues)
  if (typeof window !== "undefined") {
    try {
      const apiRes = await fetch("/api/fx-history?mode=latest", { cache: "no-store" });
      if (apiRes.ok) {
        const json = (await apiRes.json()) as { rates?: Record<string, number> };
        if (json.rates && typeof json.rates.IDR === "number") {
          return applyRates(json.rates);
        }
      }
    } catch {
      /* fallback below */
    }
  }

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      cache: "no-store",
    });
    if (!res.ok) return current;
    const json = (await res.json()) as {
      result?: string;
      rates?: Record<string, number>;
    };
    if (json.result !== "success" || !json.rates) return current;
    return applyRates(json.rates);
  } catch {
    return current;
  }
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  table: FxRateTable = cachedTable,
): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  const from = (fromCurrency || "IDR").toUpperCase();
  const to = (toCurrency || "IDR").toUpperCase();
  if (from === to) return safe;

  const fromRate = table.rates[from];
  const toRate = table.rates[to];
  if (!fromRate || !toRate || fromRate <= 0 || toRate <= 0) {
    return safe;
  }
  const inUsd = safe / fromRate;
  return inUsd * toRate;
}

export function getExchangeRate(
  fromCurrency: string,
  toCurrency: string,
  table: FxRateTable = cachedTable,
): number {
  return convertCurrency(1, fromCurrency, toCurrency, table);
}
