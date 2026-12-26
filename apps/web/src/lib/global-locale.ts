/**
 * NUSARTA Worldwide Globalization Engine
 * - Supports ALL active ISO-4217 world currencies (160+)
 * - Supports ALL ISO-3166-1 world countries (195+) with flag emoji & default currency/language
 * - Supports 17 major world languages (including RTL Arabic)
 */

export type AppLanguageCode =
  | "id"
  | "en"
  | "ms"
  | "ar"
  | "zh"
  | "ja"
  | "ko"
  | "es"
  | "fr"
  | "de"
  | "pt"
  | "hi"
  | "th"
  | "vi"
  | "tr"
  | "ru"
  | "nl";

export interface WorldLanguage {
  code: AppLanguageCode;
  nativeName: string;
  englishName: string;
  bcp47: string;
  rtl?: boolean;
  flag: string;
}

export interface WorldCurrency {
  code: string;
  name: string;
  symbol: string;
}

export interface WorldCountry {
  code: string;
  name: string;
  flag: string;
  defaultCurrency: string;
  defaultLanguage: AppLanguageCode;
}

export interface GlobalLocalePrefs {
  language: AppLanguageCode;
  country: string;
  currency: string;
}

export const WORLD_LANGUAGES: WorldLanguage[] = [
  { code: "id", nativeName: "Bahasa Indonesia", englishName: "Indonesian", bcp47: "id-ID", flag: "🇮🇩" },
  { code: "en", nativeName: "English", englishName: "English", bcp47: "en-US", flag: "🇺🇸" },
  { code: "ms", nativeName: "Bahasa Melayu", englishName: "Malay", bcp47: "ms-MY", flag: "🇲🇾" },
  { code: "ar", nativeName: "العربية", englishName: "Arabic", bcp47: "ar-SA", rtl: true, flag: "🇸🇦" },
  { code: "zh", nativeName: "中文 (简体)", englishName: "Chinese", bcp47: "zh-CN", flag: "🇨🇳" },
  { code: "ja", nativeName: "日本語", englishName: "Japanese", bcp47: "ja-JP", flag: "🇯🇵" },
  { code: "ko", nativeName: "한국어", englishName: "Korean", bcp47: "ko-KR", flag: "🇰🇷" },
  { code: "es", nativeName: "Español", englishName: "Spanish", bcp47: "es-ES", flag: "🇪🇸" },
  { code: "fr", nativeName: "Français", englishName: "French", bcp47: "fr-FR", flag: "🇫🇷" },
  { code: "de", nativeName: "Deutsch", englishName: "German", bcp47: "de-DE", flag: "🇩🇪" },
  { code: "pt", nativeName: "Português", englishName: "Portuguese", bcp47: "pt-BR", flag: "🇧🇷" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", bcp47: "hi-IN", flag: "🇮🇳" },
  { code: "th", nativeName: "ภาษาไทย", englishName: "Thai", bcp47: "th-TH", flag: "🇹🇭" },
  { code: "vi", nativeName: "Tiếng Việt", englishName: "Vietnamese", bcp47: "vi-VN", flag: "🇻🇳" },
  { code: "tr", nativeName: "Türkçe", englishName: "Turkish", bcp47: "tr-TR", flag: "🇹🇷" },
  { code: "ru", nativeName: "Русский", englishName: "Russian", bcp47: "ru-RU", flag: "🇷🇺" },
  { code: "nl", nativeName: "Nederlands", englishName: "Dutch", bcp47: "nl-NL", flag: "🇳🇱" },
];

// Complete ISO-3166-1 alpha-2 country list (195+ UN countries & territories)
const ISO_COUNTRY_CODES: string[] = [
  "ID", "SG", "MY", "US", "GB", "AU", "JP", "KR", "CN", "SA", "AE", "TH", "VN", "PH", "IN",
  "DE", "FR", "NL", "ES", "IT", "PT", "BR", "CA", "CH", "TR", "RU", "HK", "TW", "NZ", "BN",
  "AF", "AL", "DZ", "AD", "AO", "AG", "AR", "AM", "AT", "AZ", "BS", "BH", "BD", "BB", "BY",
  "BE", "BZ", "BJ", "BT", "BO", "BA", "BW", "BG", "BF", "BI", "CV", "KH", "CM", "CF", "TD",
  "CL", "CO", "KM", "CG", "CD", "CR", "CI", "HR", "CU", "CY", "CZ", "DK", "DJ", "DM", "DO",
  "EC", "EG", "SV", "GQ", "ER", "EE", "SZ", "ET", "FJ", "FI", "GA", "GM", "GE", "GH", "GR",
  "GD", "GT", "GN", "GW", "GY", "HT", "HN", "HU", "IS", "IR", "IQ", "IE", "IL", "JM", "JO",
  "KZ", "KE", "KI", "KW", "KG", "LA", "LV", "LB", "LS", "LR", "LY", "LI", "LT", "LU", "MG",
  "MW", "MV", "ML", "MT", "MH", "MR", "MU", "MX", "FM", "MD", "MC", "MN", "ME", "MA", "MZ",
  "MM", "NA", "NR", "NP", "NI", "NE", "NG", "MK", "NO", "OM", "PK", "PW", "PS", "PA", "PG",
  "PY", "PE", "PL", "QA", "RO", "RW", "KN", "LC", "VC", "WS", "SM", "ST", "SN", "RS", "SC",
  "SL", "SK", "SI", "SB", "SO", "ZA", "SS", "LK", "SD", "SR", "SE", "SY", "TJ", "TZ", "TL",
  "TG", "TO", "TT", "TN", "TM", "TV", "UG", "UA", "UY", "UZ", "VU", "VA", "VE", "YE", "ZM",
  "ZW", "MO", "PR",
];

// Fallback comprehensive ISO-4217 list (used if Intl.supportedValuesOf is unavailable)
const FALLBACK_ISO_CURRENCIES: string[] = [
  "IDR", "USD", "SGD", "MYR", "EUR", "GBP", "JPY", "CNY", "KRW", "AUD", "CAD", "CHF", "SAR",
  "AED", "THB", "VND", "PHP", "INR", "BRL", "TRY", "RUB", "HKD", "TWD", "NZD", "BND", "QAR",
  "KWD", "BHD", "OMR", "PKR", "BDT", "LKR", "NPR", "MMK", "KHR", "LAK", "SEK", "NOK", "DKK",
  "PLN", "CZK", "HUF", "RON", "BGN", "ISK", "UAH", "ZAR", "EGP", "NGN", "KES", "MAD", "TND",
  "GHS", "MXN", "ARS", "CLP", "COP", "PEN", "UYU", "VES", "ILS", "JOD", "IQD", "LBP", "KZT",
  "UZS", "GEL", "AMD", "AZN", "AFN", "ALL", "AOA", "AWG", "BAM", "BBD", "BIF", "BMD", "BOB",
  "BSD", "BTN", "BWP", "BYN", "BZD", "CDF", "CRC", "CUP", "CVE", "DJF", "DOP", "DZD", "ERN",
  "ETB", "FJD", "FKP", "GIP", "GMD", "GNF", "GTQ", "GYD", "HNL", "HTG", "IRR", "JMD", "KGS",
  "KMF", "KPW", "KYD", "LRD", "LSL", "LYD", "MDL", "MGA", "MKD", "MNT", "MOP", "MRU", "MUR",
  "MVR", "MWK", "MZN", "NAD", "NIO", "PAB", "PGK", "PYG", "RSD", "RWF", "SBD", "SCR", "SDG",
  "SHP", "SLE", "SOS", "SRD", "SSP", "STN", "SYP", "SZL", "TJS", "TMT", "TOP", "TTD", "TZS",
  "UGX", "VUV", "WST", "XAF", "XCD", "XOF", "XPF", "YER", "ZMW", "ZWL",
];

const COUNTRY_DEFAULT_CURRENCY: Record<string, string> = {
  ID: "IDR", SG: "SGD", MY: "MYR", US: "USD", GB: "GBP", AU: "AUD", JP: "JPY", KR: "KRW",
  CN: "CNY", SA: "SAR", AE: "AED", TH: "THB", VN: "VND", PH: "PHP", IN: "INR", DE: "EUR",
  FR: "EUR", NL: "EUR", ES: "EUR", IT: "EUR", PT: "EUR", BE: "EUR", AT: "EUR", IE: "EUR",
  FI: "EUR", GR: "EUR", BR: "BRL", CA: "CAD", CH: "CHF", TR: "TRY", RU: "RUB", HK: "HKD",
  TW: "TWD", NZ: "NZD", BN: "BND", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR", PK: "PKR",
  BD: "BDT", LK: "LKR", NP: "NPR", MM: "MMK", KH: "KHR", LA: "LAK", SE: "SEK", NO: "NOK",
  DK: "DKK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", UA: "UAH", ZA: "ZAR", EG: "EGP",
  NG: "NGN", KE: "KES", MA: "MAD", MX: "MXN", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN",
  IL: "ILS", JO: "JOD", KZ: "KZT", UZ: "UZS", TL: "USD",
};

const COUNTRY_DEFAULT_LANGUAGE: Record<string, AppLanguageCode> = {
  ID: "id", MY: "ms", BN: "ms", SG: "en", US: "en", GB: "en", AU: "en", CA: "en", NZ: "en",
  PH: "en", SA: "ar", AE: "ar", QA: "ar", KW: "ar", BH: "ar", OM: "ar", EG: "ar", JO: "ar",
  MA: "ar", DZ: "ar", TN: "ar", IQ: "ar", LB: "ar", CN: "zh", TW: "zh", HK: "zh", MO: "zh",
  JP: "ja", KR: "ko", ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es", FR: "fr",
  BE: "fr", DE: "de", AT: "de", CH: "de", PT: "pt", BR: "pt", IN: "hi", TH: "th", VN: "vi",
  TR: "tr", RU: "ru", NL: "nl",
};

const ZERO_DECIMAL_CURRENCIES = new Set([
  "IDR", "JPY", "KRW", "VND", "CLP", "PYG", "UGX", "RWF", "GNF", "KMF", "MGA", "XAF", "XOF", "XPF",
]);

export function countryCodeToFlag(iso2: string): string {
  const clean = iso2.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return "🌐";
  return String.fromCodePoint(
    0x1f1e6 + (clean.charCodeAt(0) - 65),
    0x1f1e6 + (clean.charCodeAt(1) - 65),
  );
}

export function getBcp47Locale(language: AppLanguageCode, country?: string): string {
  const found = WORLD_LANGUAGES.find((l) => l.code === language);
  if (country && /^[A-Z]{2}$/i.test(country)) {
    return `${language}-${country.toUpperCase()}`;
  }
  return found?.bcp47 ?? "id-ID";
}

export function isRtlLanguage(language: AppLanguageCode): boolean {
  return WORLD_LANGUAGES.some((l) => l.code === language && Boolean(l.rtl));
}

export function getCurrencySymbol(currencyCode: string, locale = "en-US"): string {
  const code = currencyCode.trim().toUpperCase() || "IDR";
  if (code === "IDR") return "Rp";
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? code;
  } catch {
    return code;
  }
}

export function getAllWorldCurrencies(displayLocale = "id-ID"): WorldCurrency[] {
  let codes: string[] = FALLBACK_ISO_CURRENCIES;
  try {
    const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    if (typeof intlAny.supportedValuesOf === "function") {
      const supported = intlAny.supportedValuesOf("currency");
      if (Array.isArray(supported) && supported.length > 100) {
        // Put popular currencies first, then all remaining official ISO-4217 codes
        const seen = new Set<string>();
        const ordered: string[] = [];
        for (const c of FALLBACK_ISO_CURRENCIES.slice(0, 25)) {
          if (supported.includes(c) && !seen.has(c)) {
            seen.add(c);
            ordered.push(c);
          }
        }
        for (const c of supported) {
          if (/^[A-Z]{3}$/.test(c) && !seen.has(c)) {
            seen.add(c);
            ordered.push(c);
          }
        }
        codes = ordered;
      }
    }
  } catch {
    codes = FALLBACK_ISO_CURRENCIES;
  }

  let dn: Intl.DisplayNames | null = null;
  try {
    dn = new Intl.DisplayNames([displayLocale, "en"], { type: "currency" });
  } catch {
    dn = null;
  }

  return codes.map((code) => ({
    code,
    name: dn?.of(code) ?? code,
    symbol: getCurrencySymbol(code, displayLocale),
  }));
}

export function getAllWorldCountries(displayLocale = "id-ID"): WorldCountry[] {
  let dn: Intl.DisplayNames | null = null;
  try {
    dn = new Intl.DisplayNames([displayLocale, "en"], { type: "region" });
  } catch {
    dn = null;
  }

  return ISO_COUNTRY_CODES.map((code) => ({
    code,
    name: dn?.of(code) ?? code,
    flag: countryCodeToFlag(code),
    defaultCurrency: COUNTRY_DEFAULT_CURRENCY[code] ?? "USD",
    defaultLanguage: COUNTRY_DEFAULT_LANGUAGE[code] ?? "en",
  }));
}

// ============================================================================
// Runtime Global Locale & Currency State (reactive across formatters)
// ============================================================================
const STORAGE_KEY = "nusarta.global_locale.v1";
const DEFAULT_PREFS: GlobalLocalePrefs = {
  language: "id",
  country: "ID",
  currency: "IDR",
};

let activePrefs: GlobalLocalePrefs = { ...DEFAULT_PREFS };

export const GLOBAL_LOCALE_EVENT = "nusarta-locale-change";

export function loadSavedGlobalLocale(): GlobalLocalePrefs {
  if (typeof window === "undefined") return activePrefs;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return activePrefs;
    const parsed = JSON.parse(raw) as Partial<GlobalLocalePrefs>;
    const lang = WORLD_LANGUAGES.some((l) => l.code === parsed.language)
      ? (parsed.language as AppLanguageCode)
      : "id";
    const country =
      typeof parsed.country === "string" && /^[A-Z]{2}$/i.test(parsed.country)
        ? parsed.country.toUpperCase()
        : "ID";
    const currency =
      typeof parsed.currency === "string" && /^[A-Z]{3}$/i.test(parsed.currency)
        ? parsed.currency.toUpperCase()
        : "IDR";
    activePrefs = { language: lang, country, currency };
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtlLanguage(lang) ? "rtl" : "ltr";
    return activePrefs;
  } catch {
    return activePrefs;
  }
}

export function getActiveGlobalLocale(): GlobalLocalePrefs {
  return activePrefs;
}

export function setActiveGlobalLocale(next: Partial<GlobalLocalePrefs>): GlobalLocalePrefs {
  const updated: GlobalLocalePrefs = {
    language:
      next.language && WORLD_LANGUAGES.some((l) => l.code === next.language)
        ? next.language
        : activePrefs.language,
    country:
      next.country && /^[A-Z]{2}$/i.test(next.country)
        ? next.country.toUpperCase()
        : activePrefs.country,
    currency:
      next.currency && /^[A-Z]{3}$/i.test(next.currency)
        ? next.currency.toUpperCase()
        : activePrefs.currency,
  };
  activePrefs = updated;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      document.documentElement.lang = updated.language;
      document.documentElement.dir = isRtlLanguage(updated.language) ? "rtl" : "ltr";
      window.dispatchEvent(new CustomEvent(GLOBAL_LOCALE_EVENT, { detail: updated }));
    } catch {
      /* ignore */
    }
  }
  return updated;
}

export function formatGlobalMoney(
  amount: number,
  currencyOverride?: string,
  localeOverride?: string,
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const currency = (currencyOverride || activePrefs.currency || "IDR").toUpperCase();
  const locale = localeOverride || getBcp47Locale(activePrefs.language, activePrefs.country);
  const maxFrac = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: maxFrac,
      minimumFractionDigits: maxFrac === 0 ? 0 : Math.abs(safe % 1) > 0 ? 2 : 0,
    }).format(safe);
  } catch {
    return `${currency} ${Math.round(safe).toLocaleString("en-US")}`;
  }
}

export function formatGlobalCompactMoney(
  amount: number,
  currencyOverride?: string,
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const currency = (currencyOverride || activePrefs.currency || "IDR").toUpperCase();
  const locale = getBcp47Locale(activePrefs.language, activePrefs.country);
  if (currency === "IDR" && activePrefs.language === "id") {
    const abs = Math.abs(safe);
    const sign = safe < 0 ? "-" : "";
    if (abs >= 1_000_000_000) {
      return `${sign}Rp ${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}M`;
    }
    if (abs >= 1_000_000) {
      return `${sign}Rp ${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
    }
    if (abs >= 1_000) {
      return `${sign}Rp ${(abs / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })}rb`;
    }
    return formatGlobalMoney(safe, currency, locale);
  }
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(safe);
  } catch {
    return formatGlobalMoney(safe, currency, locale);
  }
}

// ============================================================================
// Core UI Translation Dictionary (17 World Languages)
// ============================================================================
export interface UiStrings {
  nav: {
    dashboard: string;
    accounts: string;
    transactions: string;
    wealth: string;
    calendar: string;
    debts: string;
    business: string;
    accounting?: string;
    tax?: string;
    calculators: string;
    import: string;
    hub: string;
    budgets: string;
    goals: string;
    reports: string;
    security: string;
    settings: string;
  };
  search: string;
  add: string;
  signOut: string;
  hello: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  slogan: string;
  more: string;
}

const ID_STRINGS: UiStrings = {
  nav: {
    dashboard: "Beranda",
    accounts: "Akun",
    transactions: "Transaksi",
    wealth: "Aset & Kekayaan",
    calendar: "Kalender",
    debts: "Hutang & Tagihan",
    business: "Usaha & Bersama",
    accounting: "Akuntansi",
    tax: "Pajak",
    calculators: "Kalkulator",
    import: "Impor & Struk",
    hub: "Transfer & Hub",
    budgets: "Budget",
    goals: "Tujuan",
    reports: "Laporan",
    security: "Keamanan",
    settings: "Pengaturan",
  },
  search: "Cari",
  add: "Catat",
  signOut: "Keluar",
  hello: "Halo",
  greetingMorning: "Selamat pagi!",
  greetingAfternoon: "Selamat siang!",
  greetingEvening: "Selamat malam!",
  slogan: "Keuangan yang baik, dimulai hari ini.",
  more: "Lainnya",
};

const EN_STRINGS: UiStrings = {
  nav: {
    dashboard: "Dashboard",
    accounts: "Accounts",
    transactions: "Transactions",
    wealth: "Net Worth & Assets",
    calendar: "Calendar",
    debts: "Debts & Bills",
    business: "Business & Shared",
    accounting: "Accounting",
    tax: "Tax",
    calculators: "Calculators",
    import: "Import & Receipts",
    hub: "Transfer & Hub",
    budgets: "Budgets",
    goals: "Goals",
    reports: "Reports",
    security: "Security",
    settings: "Settings",
  },
  search: "Search",
  add: "Record",
  signOut: "Sign Out",
  hello: "Hello",
  greetingMorning: "Good morning!",
  greetingAfternoon: "Good afternoon!",
  greetingEvening: "Good evening!",
  slogan: "Smart financial control starts today.",
  more: "More",
};

const TRANSLATIONS: Record<AppLanguageCode, UiStrings> = {
  id: ID_STRINGS,
  en: EN_STRINGS,
  ms: {
    ...ID_STRINGS,
    nav: {
      ...ID_STRINGS.nav,
      dashboard: "Utama",
      accounts: "Akaun",
      budgets: "Bajet",
      goals: "Matlamat",
      security: "Keselamatan",
      settings: "Tetapan",
    },
    add: "Rekod",
    signOut: "Log Keluar",
    slogan: "Kewangan teratur bermula hari ini.",
  },
  ar: {
    nav: {
      dashboard: "الرئيسية",
      accounts: "الحسابات",
      transactions: "المعاملات",
      wealth: "الأصول والثروة",
      calendar: "التقويم",
      debts: "الديون والفواتير",
      business: "الأعمال والمشترك",
      calculators: "الحاسبات",
      import: "الاستيراد والإيصالات",
      hub: "التحويلات",
      budgets: "الميزانية",
      goals: "الأهداف",
      reports: "التقارير",
      security: "الأمان",
      settings: "الإعدادات",
    },
    search: "بحث",
    add: "تسجيل",
    signOut: "تسجيل الخروج",
    hello: "مرحباً",
    greetingMorning: "صباح الخير!",
    greetingAfternoon: "مساء الخير!",
    greetingEvening: "مساء النور!",
    slogan: "أموالك تحت سيطرتك.",
    more: "المزيد",
  },
  zh: {
    nav: {
      dashboard: "首页",
      accounts: "账户",
      transactions: "交易记录",
      wealth: "资产净值",
      calendar: "收支日历",
      debts: "债务与账单",
      business: "商业与共享",
      calculators: "财务计算器",
      import: "导入与票据",
      hub: "转账中心",
      budgets: "预算",
      goals: "目标",
      reports: "报表",
      security: "安全中心",
      settings: "设置",
    },
    search: "搜索",
    add: "记一笔",
    signOut: "退出",
    hello: "你好",
    greetingMorning: "早上好！",
    greetingAfternoon: "下午好！",
    greetingEvening: "晚上好！",
    slogan: "您的财务，由您掌控。",
    more: "更多",
  },
  ja: {
    nav: {
      dashboard: "ホーム",
      accounts: "口座",
      transactions: "取引履歴",
      wealth: "資産・純資産",
      calendar: "カレンダー",
      debts: "貸借・定期支払",
      business: "事業・共有",
      calculators: "計算ツール",
      import: "取込・レシート",
      hub: "振替・連携",
      budgets: "予算",
      goals: "目標",
      reports: "レポート",
      security: "セキュリティ",
      settings: "設定",
    },
    search: "検索",
    add: "記録",
    signOut: "ログアウト",
    hello: "こんにちは",
    greetingMorning: "おはようございます！",
    greetingAfternoon: "こんにちは！",
    greetingEvening: "こんばんは！",
    slogan: "あなたのお金を、あなたの手に。",
    more: "その他",
  },
  ko: {
    nav: {
      dashboard: "홈",
      accounts: "계좌",
      transactions: "거래내역",
      wealth: "자산·순자산",
      calendar: "달력",
      debts: "채무·고정지출",
      business: "사업·공유지갑",
      calculators: "금융계산기",
      import: "가져오기·영수증",
      hub: "이체·연결",
      budgets: "예산",
      goals: "목표",
      reports: "리포트",
      security: "보안",
      settings: "설정",
    },
    search: "검색",
    add: "기록",
    signOut: "로그아웃",
    hello: "안녕하세요",
    greetingMorning: "좋은 아침입니다!",
    greetingAfternoon: "좋은 오후입니다!",
    greetingEvening: "좋은 저녁입니다!",
    slogan: "당신의 금융을 스스로 관리하세요.",
    more: "더보기",
  },
  es: {
    nav: {
      dashboard: "Inicio",
      accounts: "Cuentas",
      transactions: "Transacciones",
      wealth: "Patrimonio",
      calendar: "Calendario",
      debts: "Deudas y Pagos",
      business: "Negocio y Compartido",
      calculators: "Calculadoras",
      import: "Importar y Recibos",
      hub: "Transferencias",
      budgets: "Presupuestos",
      goals: "Metas",
      reports: "Informes",
      security: "Seguridad",
      settings: "Ajustes",
    },
    search: "Buscar",
    add: "Registrar",
    signOut: "Salir",
    hello: "Hola",
    greetingMorning: "¡Buenos días!",
    greetingAfternoon: "¡Buenas tardes!",
    greetingEvening: "¡Buenas noches!",
    slogan: "Tus finanzas bajo tu control.",
    more: "Más",
  },
  fr: {
    nav: {
      dashboard: "Accueil",
      accounts: "Comptes",
      transactions: "Transactions",
      wealth: "Patrimoine",
      calendar: "Calendrier",
      debts: "Dettes & Factures",
      business: "Pro & Partagé",
      calculators: "Calculateurs",
      import: "Import & Reçus",
      hub: "Virements",
      budgets: "Budgets",
      goals: "Objectifs",
      reports: "Rapports",
      security: "Sécurité",
      settings: "Paramètres",
    },
    search: "Rechercher",
    add: "Ajouter",
    signOut: "Déconnexion",
    hello: "Bonjour",
    greetingMorning: "Bonjour !",
    greetingAfternoon: "Bon après-midi !",
    greetingEvening: "Bonsoir !",
    slogan: "Vos finances, sous votre contrôle.",
    more: "Plus",
  },
  de: {
    nav: {
      dashboard: "Übersicht",
      accounts: "Konten",
      transactions: "Buchungen",
      wealth: "Vermögen",
      calendar: "Kalender",
      debts: "Schulden & Fixkosten",
      business: "Geschäft & Team",
      calculators: "Rechner",
      import: "Import & Belege",
      hub: "Überweisungen",
      budgets: "Budgets",
      goals: "Sparziele",
      reports: "Berichte",
      security: "Sicherheit",
      settings: "Einstellungen",
    },
    search: "Suchen",
    add: "Erfassen",
    signOut: "Abmelden",
    hello: "Hallo",
    greetingMorning: "Guten Morgen!",
    greetingAfternoon: "Guten Tag!",
    greetingEvening: "Guten Abend!",
    slogan: "Ihre Finanzen unter Ihrer Kontrolle.",
    more: "Mehr",
  },
  pt: {
    nav: {
      dashboard: "Início",
      accounts: "Contas",
      transactions: "Transações",
      wealth: "Patrimônio",
      calendar: "Calendário",
      debts: "Dívidas e Contas",
      business: "Negócios e Conjunto",
      calculators: "Calculadoras",
      import: "Importar e Recibos",
      hub: "Transferências",
      budgets: "Orçamentos",
      goals: "Metas",
      reports: "Relatórios",
      security: "Segurança",
      settings: "Configurações",
    },
    search: "Buscar",
    add: "Registrar",
    signOut: "Sair",
    hello: "Olá",
    greetingMorning: "Bom dia!",
    greetingAfternoon: "Boa tarde!",
    greetingEvening: "Boa noite!",
    slogan: "Suas finanças sob seu controle.",
    more: "Mais",
  },
  hi: {
    nav: {
      dashboard: "डैशबोर्ड",
      accounts: "खाते",
      transactions: "लेन-देन",
      wealth: "संपत्ति और नेट वर्थ",
      calendar: "कैलेंडर",
      debts: "कर्ज़ और बिल",
      business: "व्यापार और साझा",
      calculators: "कैलकुलेटर",
      import: "इम्पोर्ट और रसीद",
      hub: "ट्रांसफर",
      budgets: "बजट",
      goals: "लक्ष्य",
      reports: "रिपोर्ट",
      security: "सुरक्षा",
      settings: "सेटिंग्स",
    },
    search: "खोजें",
    add: "जोड़ें",
    signOut: "लॉग आउट",
    hello: "नमस्ते",
    greetingMorning: "सुप्रभात!",
    greetingAfternoon: "नमस्कार!",
    greetingEvening: "शुभ संध्या!",
    slogan: "आपका वित्त, आपके नियंत्रण में।",
    more: "अधिक",
  },
  th: {
    nav: {
      dashboard: "หน้าหลัก",
      accounts: "บัญชี",
      transactions: "รายการ",
      wealth: "ทรัพย์สินสุทธิ",
      calendar: "ปฏิทิน",
      debts: "หนี้สินและบิล",
      business: "ธุรกิจและกระเป๋าร่วม",
      calculators: "เครื่องคำนวณ",
      import: "นำเข้าและใบเสร็จ",
      hub: "โอนเงิน",
      budgets: "งบประมาณ",
      goals: "เป้าหมาย",
      reports: "รายงาน",
      security: "ความปลอดภัย",
      settings: "ตั้งค่า",
    },
    search: "ค้นหา",
    add: "บันทึก",
    signOut: "ออกจากระบบ",
    hello: "สวัสดี",
    greetingMorning: "สวัสดีตอนเช้า!",
    greetingAfternoon: "สวัสดีตอนบ่าย!",
    greetingEvening: "สวัสดีตอนเย็น!",
    slogan: "การเงินของคุณ อยู่ในมือคุณ",
    more: "เพิ่มเติม",
  },
  vi: {
    nav: {
      dashboard: "Tổng quan",
      accounts: "Tài khoản",
      transactions: "Giao dịch",
      wealth: "Tài sản ròng",
      calendar: "Lịch thu chi",
      debts: "Nợ & Hóa đơn",
      business: "Kinh doanh & Ví chung",
      calculators: "Công cụ tính",
      import: "Nhập & Hóa đơn",
      hub: "Chuyển khoản",
      budgets: "Ngân sách",
      goals: "Mục tiêu",
      reports: "Báo cáo",
      security: "Bảo mật",
      settings: "Cài đặt",
    },
    search: "Tìm kiếm",
    add: "Ghi chép",
    signOut: "Đăng xuất",
    hello: "Xin chào",
    greetingMorning: "Chào buổi sáng!",
    greetingAfternoon: "Chào buổi chiều!",
    greetingEvening: "Chào buổi tối!",
    slogan: "Tài chính trong tầm kiểm soát của bạn.",
    more: "Thêm",
  },
  tr: {
    nav: {
      dashboard: "Ana Sayfa",
      accounts: "Hesaplar",
      transactions: "İşlemler",
      wealth: "Varlık & Net Değer",
      calendar: "Takvim",
      debts: "Borç & Faturalar",
      business: "İşletme & Ortak",
      calculators: "Hesaplayıcılar",
      import: "İçe Aktar & Fiş",
      hub: "Transfer",
      budgets: "Bütçeler",
      goals: "Hedefler",
      reports: "Raporlar",
      security: "Güvenlik",
      settings: "Ayarlar",
    },
    search: "Ara",
    add: "Ekle",
    signOut: "Çıkış",
    hello: "Merhaba",
    greetingMorning: "Günaydın!",
    greetingAfternoon: "İyi günler!",
    greetingEvening: "İyi akşamlar!",
    slogan: "Finansınız sizin kontrolünüzde.",
    more: "Diğer",
  },
  ru: {
    nav: {
      dashboard: "Главная",
      accounts: "Счета",
      transactions: "Операции",
      wealth: "Активы и капитал",
      calendar: "Календарь",
      debts: "Долги и счета",
      business: "Бизнес и общий",
      calculators: "Калькуляторы",
      import: "Импорт и чеки",
      hub: "Переводы",
      budgets: "Бюджеты",
      goals: "Цели",
      reports: "Отчёты",
      security: "Безопасность",
      settings: "Настройки",
    },
    search: "Поиск",
    add: "Записать",
    signOut: "Выйти",
    hello: "Привет",
    greetingMorning: "Доброе утро!",
    greetingAfternoon: "Добрый день!",
    greetingEvening: "Добрый вечер!",
    slogan: "Ваши финансы под вашим контролем.",
    more: "Ещё",
  },
  nl: {
    nav: {
      dashboard: "Overzicht",
      accounts: "Rekeningen",
      transactions: "Transacties",
      wealth: "Vermogen",
      calendar: "Kalender",
      debts: "Schulden & Rekeningen",
      business: "Zakelijk & Gedeeld",
      calculators: "Calculators",
      import: "Import & Bonnen",
      hub: "Overboekingen",
      budgets: "Budgetten",
      goals: "Doelen",
      reports: "Rapporten",
      security: "Beveiliging",
      settings: "Instellingen",
    },
    search: "Zoeken",
    add: "Toevoegen",
    signOut: "Uitloggen",
    hello: "Hallo",
    greetingMorning: "Goedemorgen!",
    greetingAfternoon: "Goedemiddag!",
    greetingEvening: "Goedenavond!",
    slogan: "Jouw financiën, onder jouw controle.",
    more: "Meer",
  },
};

export function getUiStrings(lang: AppLanguageCode): UiStrings {
  return TRANSLATIONS[lang] ?? ID_STRINGS;
}
