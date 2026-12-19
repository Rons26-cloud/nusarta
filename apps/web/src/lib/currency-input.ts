/**
 * Currency-aware number formatting & parsing helpers for NUSARTA Calculators & FX.
 * Automatically formats Indonesian Rupiah with thousand dots (e.g. 10.000.000)
 * and adapts decimals cleanly when users switch to foreign currencies (USD, EUR, SGD, MYR, etc.).
 */

import { getCurrencySymbol } from "./global-locale";

const ZERO_DECIMAL_SET = new Set([
  "IDR",
  "JPY",
  "KRW",
  "VND",
  "CLP",
  "PYG",
  "UGX",
  "RWF",
  "GNF",
  "KMF",
  "MGA",
  "XAF",
  "XOF",
  "XPF",
]);

export function isZeroDecimalCurrency(currencyCode: string): boolean {
  return ZERO_DECIMAL_SET.has((currencyCode || "IDR").toUpperCase());
}

export function getShortCurrencyPrefix(currencyCode: string): string {
  const code = (currencyCode || "IDR").toUpperCase();
  if (code === "IDR") return "Rp";
  if (code === "MYR") return "RM";
  if (code === "SGD") return "S$";
  if (code === "USD") return "$";
  if (code === "EUR") return "€";
  if (code === "GBP") return "£";
  if (code === "JPY" || code === "CNY") return "¥";
  if (code === "KRW") return "₩";
  if (code === "AUD") return "A$";
  if (code === "SAR") return "SAR";
  return getCurrencySymbol(code, "id-ID");
}

function addThousandDots(digits: string): string {
  const cleaned = digits.replace(/^0+(?=\d)/, "");
  return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Formats a user-typed money string with Indonesian thousand separators (`.`)
 * and optional comma (`,`) decimals for non-zero-decimal currencies.
 */
export function formatMoneyInput(raw: string, currencyCode = "IDR"): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (isZeroDecimalCurrency(currencyCode)) {
    const digits = trimmed.replace(/\D/g, "");
    if (!digits) return "";
    return addThousandDots(digits);
  }

  // Allow comma as decimal separator (Indonesian style) or single dot when pasting raw decimals like "12.50"
  let normalized = trimmed.replace(/[^0-9.,]/g, "");
  const hasComma = normalized.includes(",");
  if (hasComma) {
    // Dots are thousand separators, comma is decimal separator
    const [intPart, ...decParts] = normalized.split(",");
    const cleanInt = intPart.replace(/\./g, "");
    const cleanDec = decParts.join("").replace(/\./g, "").slice(0, 4);
    const formattedInt = cleanInt ? addThousandDots(cleanInt) : "0";
    return `${formattedInt},${cleanDec}`;
  }

  // If there is a single dot with 1-2 digits after it (e.g. "125.5" or "99.95") and no other dots,
  // treat it as decimal unless it's clearly a 3-digit thousand group like "1.000".
  const dotParts = normalized.split(".");
  if (dotParts.length === 2 && dotParts[1].length > 0 && dotParts[1].length <= 2) {
    const formattedInt = dotParts[0] ? addThousandDots(dotParts[0]) : "0";
    return `${formattedInt},${dotParts[1]}`;
  }

  normalized = normalized.replace(/\./g, "");
  if (!normalized) return "";
  return addThousandDots(normalized);
}

/**
 * Formats a numeric value cleanly for a controlled money input field.
 */
export function numberToMoneyInput(value: number, currencyCode = "IDR"): string {
  if (!Number.isFinite(value) || value === 0) return "";
  if (isZeroDecimalCurrency(currencyCode)) {
    return addThousandDots(String(Math.round(Math.abs(value))));
  }
  const fixed = Number(Math.abs(value).toFixed(2));
  const [intStr, decStr] = String(fixed).split(".");
  const formattedInt = addThousandDots(intStr || "0");
  return decStr ? `${formattedInt},${decStr}` : formattedInt;
}

/**
 * Parses a formatted money string (e.g. "10.000.000" or "1.250,75") into a JS number.
 */
export function parseMoneyInput(formatted: string, currencyCode = "IDR"): number {
  const trimmed = formatted.trim();
  if (!trimmed) return 0;

  if (isZeroDecimalCurrency(currencyCode)) {
    const digits = trimmed.replace(/\D/g, "");
    return digits ? Number(digits) : 0;
  }

  const cleaned = trimmed.replace(/[^0-9.,]/g, "");
  if (cleaned.includes(",")) {
    const [intPart, ...decParts] = cleaned.split(",");
    const num = Number(`${intPart.replace(/\./g, "") || "0"}.${decParts.join("").replace(/\./g, "")}`);
    return Number.isFinite(num) ? num : 0;
  }

  const parts = cleaned.split(".");
  if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) {
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : 0;
  }

  const num = Number(cleaned.replace(/\./g, ""));
  return Number.isFinite(num) ? num : 0;
}

/**
 * Formats an exchange rate or converted figure nicely according to the target currency.
 * Zero-decimal currencies (IDR, JPY, KRW, VND) avoid noisy ",00" when values are >= 100.
 */
export function formatCurrencyRate(value: number, targetCurrency = "IDR"): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  const zeroDec = isZeroDecimalCurrency(targetCurrency);

  if (zeroDec && abs >= 100) {
    const hasFraction = Math.abs(value - Math.round(value)) >= 0.05;
    return new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    }).format(value);
  }

  const maxFrac = abs >= 100 ? 2 : abs >= 1 ? 4 : 6;
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: abs >= 1 && !zeroDec ? 2 : 0,
    maximumFractionDigits: maxFrac,
  }).format(value);
}

/**
 * Adds Indonesian thousand dots inside a math expression for readable display
 * (e.g. "1500000+250000" -> "1.500.000 + 250.000") without mutating decimals.
 */
export function formatExpressionDisplay(expr: string): string {
  if (!expr) return "";
  return expr
    .replace(/\d+(?:\.\d+)?/g, (match) => {
      if (match.includes(".")) {
        const [intPart, decPart] = match.split(".");
        return `${addThousandDots(intPart)},${decPart}`;
      }
      return addThousandDots(match);
    })
    .replace(/\s*([+\-×÷−^])\s*/g, " $1 ")
    .replace(/\s+/g, " ")
    .trim();
}
