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
import { translateUiText } from "../i18n-translator";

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

  it("translates full-app UI phrases and dynamic templates cleanly across all 17 languages", () => {
    expect(translateUiText("Transaksi Terbaru", "en")).toBe("Recent Transactions");
    expect(translateUiText("Transaksi Terbaru", "ar")).toBe("أحدث المعاملات");
    expect(translateUiText("Transaksi Terbaru", "ja")).toBe("最近の取引");
    expect(translateUiText("Transaksi Terbaru", "zh")).toBe("最近交易");
    expect(translateUiText("Transaksi Terbaru", "ko")).toBe("최근 거래");
    expect(translateUiText("Transaksi Terbaru", "id")).toBe("Transaksi Terbaru");

    expect(translateUiText("Saldo Awal (USD)", "en", "USD")).toBe("Opening Balance (USD)");
    expect(translateUiText("Saldo Awal (SAR)", "ar", "SAR")).toBe("الرصيد الافتتاحي (SAR)");
    expect(translateUiText("Panduan Cepat Pengguna Baru (2/3 selesai)", "en")).toBe(
      "Quick Start Guide (2/3 done)",
    );
    expect(translateUiText("Nominal (Rp)", "id", "EUR")).toBe("Nominal (EUR)");

    // Emails & numbers stay untouched
    expect(translateUiText("user@example.com", "en")).toBe("user@example.com");
    expect(translateUiText("125.000", "ja")).toBe("125.000");
  });

  it("translates main website navigation, hero, features, security, download, and footer across world languages", () => {
    expect(translateUiText("Fitur", "en")).toBe("Features");
    expect(translateUiText("Cara Kerja", "en")).toBe("How It Works");
    expect(translateUiText("Daftar Gratis", "en")).toBe("Sign Up Free");
    expect(translateUiText("Daftar Gratis", "ar")).toBe("سجّل مجاناً");
    expect(translateUiText("Daftar Gratis", "ja")).toBe("無料登録");
    expect(translateUiText("Daftar Gratis", "zh")).toBe("免费注册");
    expect(translateUiText("Daftar Gratis", "ko")).toBe("무료 가입");
    expect(translateUiText("Daftar Gratis", "es")).toBe("Regístrate Gratis");
    expect(translateUiText("Daftar Gratis", "fr")).toBe("Inscription Gratuite");
    expect(translateUiText("Daftar Gratis", "de")).toBe("Kostenlos starten");
    expect(translateUiText("Keuanganmu, Dalam Kendalimu.", "en")).toBe("Your finances, in your control.");
    expect(translateUiText("Siap Mengelola Keuanganmu?", "en")).toBe("Ready to Take Control of Your Finances?");
    expect(translateUiText("Versi Lama Dikunci", "en")).toBe("Legacy Versions Locked");
    expect(translateUiText("7 versi lama terkunci", "en")).toBe("7 legacy versions locked");
    expect(
      translateUiText("© 2026 NUSARTA. Dari Nusantara, Untuk Masa Depan yang Lebih Baik.", "en"),
    ).toBe("© 2026 NUSARTA. From the Archipelago, For a Better Future.");
  });
});
