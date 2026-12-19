import { describe, expect, it } from "vitest";
import {
  WORLD_LANGUAGES,
  countryCodeToFlag,
  formatGlobalCompactMoney,
  formatGlobalMoney,
  getAllWorldCountries,
  getAllWorldCurrencies,
  getUiStrings,
  isRtlLanguage,
  setActiveGlobalLocale,
} from "../global-locale";

describe("worldwide currencies, countries, and languages", () => {
  it("provides 150+ official ISO-4217 world currencies and 190+ ISO-3166 countries with flags", () => {
    const currencies = getAllWorldCurrencies("id-ID");
    expect(currencies.length).toBeGreaterThanOrEqual(150);
    expect(currencies.some((c) => c.code === "IDR")).toBe(true);
    expect(currencies.some((c) => c.code === "USD")).toBe(true);
    expect(currencies.some((c) => c.code === "EUR")).toBe(true);
    expect(currencies.some((c) => c.code === "JPY")).toBe(true);
    expect(currencies.some((c) => c.code === "SAR")).toBe(true);
    expect(currencies.some((c) => c.code === "AED")).toBe(true);
    expect(currencies.some((c) => c.code === "GBP")).toBe(true);
    expect(currencies.some((c) => c.code === "BRL")).toBe(true);

    const countries = getAllWorldCountries("id-ID");
    expect(countries.length).toBeGreaterThanOrEqual(190);
    const idCountry = countries.find((c) => c.code === "ID");
    expect(idCountry?.flag).toBe("🇮🇩");
    expect(idCountry?.defaultCurrency).toBe("IDR");
    const jpCountry = countries.find((c) => c.code === "JP");
    expect(jpCountry?.flag).toBe("🇯🇵");
    expect(jpCountry?.defaultCurrency).toBe("JPY");
    expect(jpCountry?.defaultLanguage).toBe("ja");
    expect(countryCodeToFlag("US")).toBe("🇺🇸");
  });

  it("supports 17 world languages including RTL Arabic and formats any currency dynamically", () => {
    expect(WORLD_LANGUAGES).toHaveLength(17);
    expect(isRtlLanguage("ar")).toBe(true);
    expect(isRtlLanguage("id")).toBe(false);
    expect(getUiStrings("ja").nav.dashboard).toBe("ホーム");
    expect(getUiStrings("ar").nav.dashboard).toBe("الرئيسية");
    expect(getUiStrings("en").nav.dashboard).toBe("Dashboard");

    setActiveGlobalLocale({ language: "en", country: "US", currency: "USD" });
    expect(formatGlobalMoney(1250)).toContain("1,250");
    expect(formatGlobalCompactMoney(2_500_000)).toMatch(/\$2\.5M|US\$2\.5M/);

    setActiveGlobalLocale({ language: "ja", country: "JP", currency: "JPY" });
    expect(formatGlobalMoney(5000)).toMatch(/5,000/);

    // Reset back to IDR default
    setActiveGlobalLocale({ language: "id", country: "ID", currency: "IDR" });
    expect(formatGlobalMoney(50000)).toContain("50.000");
  });
});
