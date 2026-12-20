"use client";

import {
  formatMoneyInput,
  getShortCurrencyPrefix,
  isZeroDecimalCurrency,
} from "@/lib/currency-input";

export function CurrencyAmountInput({
  id,
  value,
  onChange,
  currencyCode = "IDR",
  placeholder = "0",
  required = false,
  large = false,
  dark = false,
}: {
  id?: string;
  value: string;
  onChange: (formatted: string) => void;
  currencyCode?: string;
  placeholder?: string;
  required?: boolean;
  large?: boolean;
  dark?: boolean;
}) {
  const prefix = getShortCurrencyPrefix(currencyCode);
  const zeroDec = isZeroDecimalCurrency(currencyCode);

  return (
    <div
      className={`flex items-center rounded-xl border px-3.5 transition-colors ${
        dark
          ? "border-white/20 bg-black/25 focus-within:border-nusa-gold"
          : "border-border bg-background focus-within:border-brand"
      }`}
    >
      <span
        className={`mr-2 shrink-0 select-none font-bold ${
          large ? "text-base" : "text-xs"
        } ${dark ? "text-nusa-goldlight" : "text-muted-foreground"}`}
      >
        {prefix}
      </span>
      <input
        id={id}
        type="text"
        required={required}
        inputMode={zeroDec ? "numeric" : "decimal"}
        value={value}
        onChange={(e) => onChange(formatMoneyInput(e.target.value, currencyCode))}
        placeholder={placeholder}
        className={`w-full bg-transparent outline-none ${
          large
            ? "py-2.5 font-display text-lg font-bold"
            : "py-2.5 text-sm font-semibold"
        } ${
          dark
            ? "text-white placeholder:text-[#9EB8AC]"
            : "text-foreground placeholder:text-muted-foreground"
        }`}
      />
    </div>
  );
}
