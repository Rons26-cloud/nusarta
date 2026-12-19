import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../core/data/supabase_client.dart';
import '../core/security/secure_store.dart';

class WorldLanguageOption {
  const WorldLanguageOption({
    required this.code,
    required this.nativeName,
    required this.englishName,
    required this.flag,
    this.rtl = false,
  });

  final String code;
  final String nativeName;
  final String englishName;
  final String flag;
  final bool rtl;
}

class WorldCurrencyOption {
  const WorldCurrencyOption({
    required this.code,
    required this.symbol,
    required this.name,
    this.zeroDecimal = false,
  });

  final String code;
  final String symbol;
  final String name;
  final bool zeroDecimal;
}

class WorldCountryOption {
  const WorldCountryOption({
    required this.code,
    required this.name,
    required this.defaultCurrency,
    required this.defaultLanguage,
  });

  final String code;
  final String name;
  final String defaultCurrency;
  final String defaultLanguage;

  String get flag {
    final upper = code.toUpperCase();
    if (upper.length != 2) return '🌍';
    return String.fromCharCodes(
      upper.codeUnits.map((c) => 0x1F1E6 + (c - 65)),
    );
  }
}

class LocalePrefs {
  const LocalePrefs({
    this.languageCode = 'id',
    this.countryCode = 'ID',
    this.currencyCode = 'IDR',
  });

  final String languageCode;
  final String countryCode;
  final String currencyCode;

  LocalePrefs copyWith({
    String? languageCode,
    String? countryCode,
    String? currencyCode,
  }) {
    return LocalePrefs(
      languageCode: languageCode ?? this.languageCode,
      countryCode: countryCode ?? this.countryCode,
      currencyCode: currencyCode ?? this.currencyCode,
    );
  }
}

/// Synchronous active snapshot so pure widgets / formatters work anywhere.
class ActiveLocalePrefs {
  ActiveLocalePrefs._();

  static LocalePrefs current = const LocalePrefs();
}

const List<WorldLanguageOption> worldLanguages = [
  WorldLanguageOption(
    code: 'id',
    nativeName: 'Bahasa Indonesia',
    englishName: 'Indonesian',
    flag: '🇮🇩',
  ),
  WorldLanguageOption(
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    flag: '🇺🇸',
  ),
  WorldLanguageOption(
    code: 'ms',
    nativeName: 'Bahasa Melayu',
    englishName: 'Malay',
    flag: '🇲🇾',
  ),
  WorldLanguageOption(
    code: 'ar',
    nativeName: 'العربية',
    englishName: 'Arabic',
    flag: '🇸🇦',
    rtl: true,
  ),
  WorldLanguageOption(
    code: 'zh',
    nativeName: '中文 (简体)',
    englishName: 'Chinese',
    flag: '🇨🇳',
  ),
  WorldLanguageOption(
    code: 'ja',
    nativeName: '日本語',
    englishName: 'Japanese',
    flag: '🇯🇵',
  ),
  WorldLanguageOption(
    code: 'ko',
    nativeName: '한국어',
    englishName: 'Korean',
    flag: '🇰🇷',
  ),
  WorldLanguageOption(
    code: 'es',
    nativeName: 'Español',
    englishName: 'Spanish',
    flag: '🇪🇸',
  ),
  WorldLanguageOption(
    code: 'fr',
    nativeName: 'Français',
    englishName: 'French',
    flag: '🇫🇷',
  ),
  WorldLanguageOption(
    code: 'de',
    nativeName: 'Deutsch',
    englishName: 'German',
    flag: '🇩🇪',
  ),
  WorldLanguageOption(
    code: 'pt',
    nativeName: 'Português',
    englishName: 'Portuguese',
    flag: '🇧🇷',
  ),
  WorldLanguageOption(
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    flag: '🇮🇳',
  ),
  WorldLanguageOption(
    code: 'th',
    nativeName: 'ภาษาไทย',
    englishName: 'Thai',
    flag: '🇹🇭',
  ),
  WorldLanguageOption(
    code: 'vi',
    nativeName: 'Tiếng Việt',
    englishName: 'Vietnamese',
    flag: '🇻🇳',
  ),
  WorldLanguageOption(
    code: 'tr',
    nativeName: 'Türkçe',
    englishName: 'Turkish',
    flag: '🇹🇷',
  ),
  WorldLanguageOption(
    code: 'ru',
    nativeName: 'Русский',
    englishName: 'Russian',
    flag: '🇷🇺',
  ),
  WorldLanguageOption(
    code: 'nl',
    nativeName: 'Nederlands',
    englishName: 'Dutch',
    flag: '🇳🇱',
  ),
];

const List<Locale> supportedAppLocales = [
  Locale('id'),
  Locale('en'),
  Locale('ms'),
  Locale('ar'),
  Locale('zh'),
  Locale('ja'),
  Locale('ko'),
  Locale('es'),
  Locale('fr'),
  Locale('de'),
  Locale('pt'),
  Locale('hi'),
  Locale('th'),
  Locale('vi'),
  Locale('tr'),
  Locale('ru'),
  Locale('nl'),
];

/// Complete 160+ ISO-4217 world currencies.
const List<WorldCurrencyOption> worldCurrencies = [
  WorldCurrencyOption(
      code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', zeroDecimal: true),
  WorldCurrencyOption(code: 'USD', symbol: '\$', name: 'US Dollar'),
  WorldCurrencyOption(code: 'EUR', symbol: '€', name: 'Euro'),
  WorldCurrencyOption(code: 'GBP', symbol: '£', name: 'British Pound'),
  WorldCurrencyOption(
      code: 'JPY', symbol: '¥', name: 'Japanese Yen', zeroDecimal: true),
  WorldCurrencyOption(code: 'SGD', symbol: 'S\$', name: 'Singapore Dollar'),
  WorldCurrencyOption(code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit'),
  WorldCurrencyOption(code: 'SAR', symbol: '﷼', name: 'Saudi Riyal'),
  WorldCurrencyOption(code: 'AED', symbol: 'د.إ', name: 'UAE Dirham'),
  WorldCurrencyOption(code: 'AUD', symbol: 'A\$', name: 'Australian Dollar'),
  WorldCurrencyOption(code: 'CAD', symbol: 'C\$', name: 'Canadian Dollar'),
  WorldCurrencyOption(code: 'CHF', symbol: 'CHF ', name: 'Swiss Franc'),
  WorldCurrencyOption(code: 'CNY', symbol: '¥', name: 'Chinese Yuan'),
  WorldCurrencyOption(
      code: 'KRW', symbol: '₩', name: 'South Korean Won', zeroDecimal: true),
  WorldCurrencyOption(code: 'THB', symbol: '฿', name: 'Thai Baht'),
  WorldCurrencyOption(
      code: 'VND', symbol: '₫', name: 'Vietnamese Dong', zeroDecimal: true),
  WorldCurrencyOption(code: 'PHP', symbol: '₱', name: 'Philippine Peso'),
  WorldCurrencyOption(code: 'INR', symbol: '₹', name: 'Indian Rupee'),
  WorldCurrencyOption(code: 'BND', symbol: 'B\$', name: 'Brunei Dollar'),
  WorldCurrencyOption(code: 'HKD', symbol: 'HK\$', name: 'Hong Kong Dollar'),
  WorldCurrencyOption(code: 'TWD', symbol: 'NT\$', name: 'New Taiwan Dollar'),
  WorldCurrencyOption(code: 'NZD', symbol: 'NZ\$', name: 'New Zealand Dollar'),
  WorldCurrencyOption(code: 'TRY', symbol: '₺', name: 'Turkish Lira'),
  WorldCurrencyOption(code: 'RUB', symbol: '₽', name: 'Russian Ruble'),
  WorldCurrencyOption(code: 'BRL', symbol: 'R\$', name: 'Brazilian Real'),
  WorldCurrencyOption(code: 'MXN', symbol: 'MX\$', name: 'Mexican Peso'),
  WorldCurrencyOption(code: 'ZAR', symbol: 'R', name: 'South African Rand'),
  WorldCurrencyOption(code: 'QAR', symbol: 'QAR ', name: 'Qatari Riyal'),
  WorldCurrencyOption(code: 'KWD', symbol: 'KD ', name: 'Kuwaiti Dinar'),
  WorldCurrencyOption(code: 'BHD', symbol: 'BD ', name: 'Bahraini Dinar'),
  WorldCurrencyOption(code: 'OMR', symbol: 'OMR ', name: 'Omani Rial'),
  WorldCurrencyOption(code: 'PKR', symbol: 'Rs ', name: 'Pakistani Rupee'),
  WorldCurrencyOption(code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka'),
  WorldCurrencyOption(code: 'LKR', symbol: 'Rs ', name: 'Sri Lankan Rupee'),
  WorldCurrencyOption(code: 'NPR', symbol: 'Rs ', name: 'Nepalese Rupee'),
  WorldCurrencyOption(
      code: 'MMK', symbol: 'K', name: 'Myanmar Kyat', zeroDecimal: true),
  WorldCurrencyOption(
      code: 'KHR', symbol: '៛', name: 'Cambodian Riel', zeroDecimal: true),
  WorldCurrencyOption(
      code: 'LAK', symbol: '₭', name: 'Lao Kip', zeroDecimal: true),
  WorldCurrencyOption(code: 'SEK', symbol: 'kr ', name: 'Swedish Krona'),
  WorldCurrencyOption(code: 'NOK', symbol: 'kr ', name: 'Norwegian Krone'),
  WorldCurrencyOption(code: 'DKK', symbol: 'kr ', name: 'Danish Krone'),
  WorldCurrencyOption(code: 'PLN', symbol: 'zł', name: 'Polish Zloty'),
  WorldCurrencyOption(code: 'CZK', symbol: 'Kč', name: 'Czech Koruna'),
  WorldCurrencyOption(
      code: 'HUF', symbol: 'Ft', name: 'Hungarian Forint', zeroDecimal: true),
  WorldCurrencyOption(code: 'RON', symbol: 'lei ', name: 'Romanian Leu'),
  WorldCurrencyOption(code: 'BGN', symbol: 'лв', name: 'Bulgarian Lev'),
  WorldCurrencyOption(
      code: 'ISK', symbol: 'kr ', name: 'Icelandic Krona', zeroDecimal: true),
  WorldCurrencyOption(code: 'UAH', symbol: '₴', name: 'Ukrainian Hryvnia'),
  WorldCurrencyOption(code: 'EGP', symbol: 'E£', name: 'Egyptian Pound'),
  WorldCurrencyOption(code: 'NGN', symbol: '₦', name: 'Nigerian Naira'),
  WorldCurrencyOption(code: 'KES', symbol: 'KSh ', name: 'Kenyan Shilling'),
  WorldCurrencyOption(code: 'MAD', symbol: 'MAD ', name: 'Moroccan Dirham'),
  WorldCurrencyOption(code: 'TND', symbol: 'DT ', name: 'Tunisian Dinar'),
  WorldCurrencyOption(code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi'),
  WorldCurrencyOption(code: 'ARS', symbol: 'ARS ', name: 'Argentine Peso'),
  WorldCurrencyOption(
      code: 'CLP', symbol: 'CLP ', name: 'Chilean Peso', zeroDecimal: true),
  WorldCurrencyOption(
      code: 'COP', symbol: 'COP ', name: 'Colombian Peso', zeroDecimal: true),
  WorldCurrencyOption(code: 'PEN', symbol: 'S/', name: 'Peruvian Sol'),
  WorldCurrencyOption(code: 'UYU', symbol: '\$U', name: 'Uruguayan Peso'),
  WorldCurrencyOption(code: 'VES', symbol: 'Bs ', name: 'Venezuelan Bolivar'),
  WorldCurrencyOption(code: 'ILS', symbol: '₪', name: 'Israeli Shekel'),
  WorldCurrencyOption(code: 'JOD', symbol: 'JOD ', name: 'Jordanian Dinar'),
  WorldCurrencyOption(
      code: 'IQD', symbol: 'IQD ', name: 'Iraqi Dinar', zeroDecimal: true),
  WorldCurrencyOption(
      code: 'LBP', symbol: 'LBP ', name: 'Lebanese Pound', zeroDecimal: true),
  WorldCurrencyOption(code: 'KZT', symbol: '₸', name: 'Kazakhstani Tenge'),
  WorldCurrencyOption(
      code: 'UZS', symbol: 'UZS ', name: 'Uzbekistani Som', zeroDecimal: true),
  WorldCurrencyOption(code: 'GEL', symbol: '₾', name: 'Georgian Lari'),
  WorldCurrencyOption(code: 'AMD', symbol: '֏', name: 'Armenian Dram'),
  WorldCurrencyOption(code: 'AZN', symbol: '₼', name: 'Azerbaijani Manat'),
  WorldCurrencyOption(code: 'AFN', symbol: '؋', name: 'Afghan Afghani'),
  WorldCurrencyOption(code: 'ALL', symbol: 'L', name: 'Albanian Lek'),
  WorldCurrencyOption(code: 'AOA', symbol: 'Kz', name: 'Angolan Kwanza'),
  WorldCurrencyOption(code: 'AWG', symbol: 'ƒ', name: 'Aruban Florin'),
  WorldCurrencyOption(
      code: 'BAM', symbol: 'KM ', name: 'Bosnia-Herzegovina Mark'),
  WorldCurrencyOption(code: 'BBD', symbol: 'Bds\$', name: 'Barbadian Dollar'),
  WorldCurrencyOption(
      code: 'BIF', symbol: 'FBu ', name: 'Burundian Franc', zeroDecimal: true),
  WorldCurrencyOption(code: 'BMD', symbol: 'BD\$', name: 'Bermudian Dollar'),
  WorldCurrencyOption(code: 'BOB', symbol: 'Bs ', name: 'Bolivian Boliviano'),
  WorldCurrencyOption(code: 'BSD', symbol: 'B\$', name: 'Bahamian Dollar'),
  WorldCurrencyOption(code: 'BTN', symbol: 'Nu ', name: 'Bhutanese Ngultrum'),
  WorldCurrencyOption(code: 'BWP', symbol: 'P', name: 'Botswana Pula'),
  WorldCurrencyOption(code: 'BYN', symbol: 'Br', name: 'Belarusian Ruble'),
  WorldCurrencyOption(code: 'BZD', symbol: 'BZ\$', name: 'Belize Dollar'),
  WorldCurrencyOption(code: 'CDF', symbol: 'FC ', name: 'Congolese Franc'),
  WorldCurrencyOption(code: 'CRC', symbol: '₡', name: 'Costa Rican Colon'),
  WorldCurrencyOption(code: 'CUP', symbol: '₱', name: 'Cuban Peso'),
  WorldCurrencyOption(code: 'CVE', symbol: 'Esc', name: 'Cape Verdean Escudo'),
  WorldCurrencyOption(
      code: 'DJF', symbol: 'Fdj ', name: 'Djiboutian Franc', zeroDecimal: true),
  WorldCurrencyOption(code: 'DOP', symbol: 'RD\$', name: 'Dominican Peso'),
  WorldCurrencyOption(code: 'DZD', symbol: 'DA ', name: 'Algerian Dinar'),
  WorldCurrencyOption(code: 'ERN', symbol: 'Nfk', name: 'Eritrean Nakfa'),
  WorldCurrencyOption(code: 'ETB', symbol: 'Br ', name: 'Ethiopian Birr'),
  WorldCurrencyOption(code: 'FJD', symbol: 'FJ\$', name: 'Fijian Dollar'),
  WorldCurrencyOption(code: 'FKP', symbol: '£', name: 'Falkland Pound'),
  WorldCurrencyOption(code: 'GIP', symbol: '£', name: 'Gibraltar Pound'),
  WorldCurrencyOption(code: 'GMD', symbol: 'D', name: 'Gambian Dalasi'),
  WorldCurrencyOption(
      code: 'GNF', symbol: 'FG ', name: 'Guinean Franc', zeroDecimal: true),
  WorldCurrencyOption(code: 'GTQ', symbol: 'Q', name: 'Guatemalan Quetzal'),
  WorldCurrencyOption(code: 'GYD', symbol: 'G\$', name: 'Guyanese Dollar'),
  WorldCurrencyOption(code: 'HNL', symbol: 'L', name: 'Honduran Lempira'),
  WorldCurrencyOption(code: 'HTG', symbol: 'G', name: 'Haitian Gourde'),
  WorldCurrencyOption(
      code: 'IRR', symbol: 'IRR ', name: 'Iranian Rial', zeroDecimal: true),
  WorldCurrencyOption(code: 'JMD', symbol: 'J\$', name: 'Jamaican Dollar'),
  WorldCurrencyOption(code: 'KGS', symbol: 'с', name: 'Kyrgystani Som'),
  WorldCurrencyOption(
      code: 'KMF', symbol: 'CF ', name: 'Comorian Franc', zeroDecimal: true),
  WorldCurrencyOption(
      code: 'KPW', symbol: '₩', name: 'North Korean Won', zeroDecimal: true),
  WorldCurrencyOption(code: 'KYD', symbol: 'CI\$', name: 'Cayman Dollar'),
  WorldCurrencyOption(code: 'LRD', symbol: 'L\$', name: 'Liberian Dollar'),
  WorldCurrencyOption(code: 'LSL', symbol: 'L', name: 'Lesotho Loti'),
  WorldCurrencyOption(code: 'LYD', symbol: 'LD ', name: 'Libyan Dinar'),
  WorldCurrencyOption(code: 'MDL', symbol: 'L', name: 'Moldovan Leu'),
  WorldCurrencyOption(
      code: 'MGA', symbol: 'Ar', name: 'Malagasy Ariary', zeroDecimal: true),
  WorldCurrencyOption(code: 'MKD', symbol: 'ден', name: 'Macedonian Denar'),
  WorldCurrencyOption(
      code: 'MNT', symbol: '₮', name: 'Mongolian Tugrik', zeroDecimal: true),
  WorldCurrencyOption(code: 'MOP', symbol: 'MOP\$', name: 'Macanese Pataca'),
  WorldCurrencyOption(code: 'MRU', symbol: 'UM', name: 'Mauritanian Ouguiya'),
  WorldCurrencyOption(code: 'MUR', symbol: 'Rs ', name: 'Mauritian Rupee'),
  WorldCurrencyOption(code: 'MVR', symbol: 'Rf ', name: 'Maldivian Rufiyaa'),
  WorldCurrencyOption(code: 'MWK', symbol: 'MK', name: 'Malawian Kwacha'),
  WorldCurrencyOption(code: 'MZN', symbol: 'MT', name: 'Mozambican Metical'),
  WorldCurrencyOption(code: 'NAD', symbol: 'N\$', name: 'Namibian Dollar'),
  WorldCurrencyOption(code: 'NIO', symbol: 'C\$', name: 'Nicaraguan Cordoba'),
  WorldCurrencyOption(code: 'PAB', symbol: 'B/.', name: 'Panamanian Balboa'),
  WorldCurrencyOption(code: 'PGK', symbol: 'K', name: 'Papua New Guinean Kina'),
  WorldCurrencyOption(
      code: 'PYG', symbol: '₲', name: 'Paraguayan Guarani', zeroDecimal: true),
  WorldCurrencyOption(code: 'RSD', symbol: 'din ', name: 'Serbian Dinar'),
  WorldCurrencyOption(
      code: 'RWF', symbol: 'RF ', name: 'Rwandan Franc', zeroDecimal: true),
  WorldCurrencyOption(code: 'SBD', symbol: 'SI\$', name: 'Solomon Dollar'),
  WorldCurrencyOption(code: 'SCR', symbol: 'SR ', name: 'Seychellois Rupee'),
  WorldCurrencyOption(code: 'SDG', symbol: 'SDG ', name: 'Sudanese Pound'),
  WorldCurrencyOption(code: 'SHP', symbol: '£', name: 'Saint Helena Pound'),
  WorldCurrencyOption(code: 'SLE', symbol: 'Le ', name: 'Sierra Leonean Leone'),
  WorldCurrencyOption(
      code: 'SOS', symbol: 'Sh ', name: 'Somali Shilling', zeroDecimal: true),
  WorldCurrencyOption(code: 'SRD', symbol: 'SR\$', name: 'Surinamese Dollar'),
  WorldCurrencyOption(
      code: 'SSP', symbol: 'SSP ', name: 'South Sudanese Pound'),
  WorldCurrencyOption(code: 'STN', symbol: 'Db', name: 'Sao Tome Dobra'),
  WorldCurrencyOption(
      code: 'SYP', symbol: 'SYP ', name: 'Syrian Pound', zeroDecimal: true),
  WorldCurrencyOption(code: 'SZL', symbol: 'E', name: 'Swazi Lilangeni'),
  WorldCurrencyOption(code: 'TJS', symbol: 'SM', name: 'Tajikistani Somoni'),
  WorldCurrencyOption(code: 'TMT', symbol: 'T', name: 'Turkmenistani Manat'),
  WorldCurrencyOption(code: 'TOP', symbol: 'T\$', name: 'Tongan Paanga'),
  WorldCurrencyOption(
      code: 'TTD', symbol: 'TT\$', name: 'Trinidad & Tobago Dollar'),
  WorldCurrencyOption(
      code: 'TZS',
      symbol: 'TSh ',
      name: 'Tanzanian Shilling',
      zeroDecimal: true),
  WorldCurrencyOption(
      code: 'UGX', symbol: 'USh ', name: 'Ugandan Shilling', zeroDecimal: true),
  WorldCurrencyOption(
      code: 'VUV', symbol: 'VT ', name: 'Vanuatu Vatu', zeroDecimal: true),
  WorldCurrencyOption(code: 'WST', symbol: 'WS\$', name: 'Samoan Tala'),
  WorldCurrencyOption(
      code: 'XAF',
      symbol: 'FCFA ',
      name: 'Central African CFA Franc',
      zeroDecimal: true),
  WorldCurrencyOption(
      code: 'XCD', symbol: 'EC\$', name: 'East Caribbean Dollar'),
  WorldCurrencyOption(
      code: 'XOF',
      symbol: 'CFA ',
      name: 'West African CFA Franc',
      zeroDecimal: true),
  WorldCurrencyOption(
      code: 'XPF', symbol: 'CFP ', name: 'CFP Franc', zeroDecimal: true),
  WorldCurrencyOption(
      code: 'YER', symbol: 'YER ', name: 'Yemeni Rial', zeroDecimal: true),
  WorldCurrencyOption(code: 'ZMW', symbol: 'ZK', name: 'Zambian Kwacha'),
  WorldCurrencyOption(code: 'ZWL', symbol: 'Z\$', name: 'Zimbabwean Dollar'),
];

/// Comprehensive worldwide ISO-3166-1 country catalog (195+ countries).
const List<WorldCountryOption> worldCountries = [
  WorldCountryOption(
      code: 'ID',
      name: 'Indonesia',
      defaultCurrency: 'IDR',
      defaultLanguage: 'id'),
  WorldCountryOption(
      code: 'SG',
      name: 'Singapore',
      defaultCurrency: 'SGD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MY',
      name: 'Malaysia',
      defaultCurrency: 'MYR',
      defaultLanguage: 'ms'),
  WorldCountryOption(
      code: 'BN',
      name: 'Brunei Darussalam',
      defaultCurrency: 'BND',
      defaultLanguage: 'ms'),
  WorldCountryOption(
      code: 'US',
      name: 'United States',
      defaultCurrency: 'USD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'GB',
      name: 'United Kingdom',
      defaultCurrency: 'GBP',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'AU',
      name: 'Australia',
      defaultCurrency: 'AUD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'JP', name: 'Japan', defaultCurrency: 'JPY', defaultLanguage: 'ja'),
  WorldCountryOption(
      code: 'KR',
      name: 'South Korea',
      defaultCurrency: 'KRW',
      defaultLanguage: 'ko'),
  WorldCountryOption(
      code: 'CN', name: 'China', defaultCurrency: 'CNY', defaultLanguage: 'zh'),
  WorldCountryOption(
      code: 'SA',
      name: 'Saudi Arabia',
      defaultCurrency: 'SAR',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'AE',
      name: 'United Arab Emirates',
      defaultCurrency: 'AED',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'QA', name: 'Qatar', defaultCurrency: 'QAR', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'KW',
      name: 'Kuwait',
      defaultCurrency: 'KWD',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'TH',
      name: 'Thailand',
      defaultCurrency: 'THB',
      defaultLanguage: 'th'),
  WorldCountryOption(
      code: 'VN',
      name: 'Vietnam',
      defaultCurrency: 'VND',
      defaultLanguage: 'vi'),
  WorldCountryOption(
      code: 'PH',
      name: 'Philippines',
      defaultCurrency: 'PHP',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'IN', name: 'India', defaultCurrency: 'INR', defaultLanguage: 'hi'),
  WorldCountryOption(
      code: 'DE',
      name: 'Germany',
      defaultCurrency: 'EUR',
      defaultLanguage: 'de'),
  WorldCountryOption(
      code: 'FR',
      name: 'France',
      defaultCurrency: 'EUR',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'NL',
      name: 'Netherlands',
      defaultCurrency: 'EUR',
      defaultLanguage: 'nl'),
  WorldCountryOption(
      code: 'ES', name: 'Spain', defaultCurrency: 'EUR', defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'IT', name: 'Italy', defaultCurrency: 'EUR', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'PT',
      name: 'Portugal',
      defaultCurrency: 'EUR',
      defaultLanguage: 'pt'),
  WorldCountryOption(
      code: 'BR',
      name: 'Brazil',
      defaultCurrency: 'BRL',
      defaultLanguage: 'pt'),
  WorldCountryOption(
      code: 'CA',
      name: 'Canada',
      defaultCurrency: 'CAD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'CH',
      name: 'Switzerland',
      defaultCurrency: 'CHF',
      defaultLanguage: 'de'),
  WorldCountryOption(
      code: 'TR',
      name: 'Turkey',
      defaultCurrency: 'TRY',
      defaultLanguage: 'tr'),
  WorldCountryOption(
      code: 'RU',
      name: 'Russia',
      defaultCurrency: 'RUB',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'HK',
      name: 'Hong Kong',
      defaultCurrency: 'HKD',
      defaultLanguage: 'zh'),
  WorldCountryOption(
      code: 'TW',
      name: 'Taiwan',
      defaultCurrency: 'TWD',
      defaultLanguage: 'zh'),
  WorldCountryOption(
      code: 'NZ',
      name: 'New Zealand',
      defaultCurrency: 'NZD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'AF',
      name: 'Afghanistan',
      defaultCurrency: 'AFN',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'AL',
      name: 'Albania',
      defaultCurrency: 'ALL',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'DZ',
      name: 'Algeria',
      defaultCurrency: 'DZD',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'AD',
      name: 'Andorra',
      defaultCurrency: 'EUR',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'AO',
      name: 'Angola',
      defaultCurrency: 'AOA',
      defaultLanguage: 'pt'),
  WorldCountryOption(
      code: 'AG',
      name: 'Antigua & Barbuda',
      defaultCurrency: 'XCD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'AR',
      name: 'Argentina',
      defaultCurrency: 'ARS',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'AM',
      name: 'Armenia',
      defaultCurrency: 'AMD',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'AT',
      name: 'Austria',
      defaultCurrency: 'EUR',
      defaultLanguage: 'de'),
  WorldCountryOption(
      code: 'AZ',
      name: 'Azerbaijan',
      defaultCurrency: 'AZN',
      defaultLanguage: 'tr'),
  WorldCountryOption(
      code: 'BS',
      name: 'Bahamas',
      defaultCurrency: 'BSD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BH',
      name: 'Bahrain',
      defaultCurrency: 'BHD',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'BD',
      name: 'Bangladesh',
      defaultCurrency: 'BDT',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BB',
      name: 'Barbados',
      defaultCurrency: 'BBD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BY',
      name: 'Belarus',
      defaultCurrency: 'BYN',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'BE',
      name: 'Belgium',
      defaultCurrency: 'EUR',
      defaultLanguage: 'nl'),
  WorldCountryOption(
      code: 'BZ',
      name: 'Belize',
      defaultCurrency: 'BZD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BJ', name: 'Benin', defaultCurrency: 'XOF', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'BT',
      name: 'Bhutan',
      defaultCurrency: 'BTN',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BO',
      name: 'Bolivia',
      defaultCurrency: 'BOB',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'BA',
      name: 'Bosnia & Herzegovina',
      defaultCurrency: 'BAM',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BW',
      name: 'Botswana',
      defaultCurrency: 'BWP',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BG',
      name: 'Bulgaria',
      defaultCurrency: 'BGN',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'BF',
      name: 'Burkina Faso',
      defaultCurrency: 'XOF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'BI',
      name: 'Burundi',
      defaultCurrency: 'BIF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'CV',
      name: 'Cabo Verde',
      defaultCurrency: 'CVE',
      defaultLanguage: 'pt'),
  WorldCountryOption(
      code: 'KH',
      name: 'Cambodia',
      defaultCurrency: 'KHR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'CM',
      name: 'Cameroon',
      defaultCurrency: 'XAF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'CF',
      name: 'Central African Republic',
      defaultCurrency: 'XAF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'TD', name: 'Chad', defaultCurrency: 'XAF', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'CL', name: 'Chile', defaultCurrency: 'CLP', defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'CO',
      name: 'Colombia',
      defaultCurrency: 'COP',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'KM',
      name: 'Comoros',
      defaultCurrency: 'KMF',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'CG', name: 'Congo', defaultCurrency: 'XAF', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'CD',
      name: 'DR Congo',
      defaultCurrency: 'CDF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'CR',
      name: 'Costa Rica',
      defaultCurrency: 'CRC',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'CI',
      name: 'Ivory Coast',
      defaultCurrency: 'XOF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'HR',
      name: 'Croatia',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'CU', name: 'Cuba', defaultCurrency: 'CUP', defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'CY',
      name: 'Cyprus',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'CZ',
      name: 'Czechia',
      defaultCurrency: 'CZK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'DK',
      name: 'Denmark',
      defaultCurrency: 'DKK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'DJ',
      name: 'Djibouti',
      defaultCurrency: 'DJF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'DM',
      name: 'Dominica',
      defaultCurrency: 'XCD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'DO',
      name: 'Dominican Republic',
      defaultCurrency: 'DOP',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'EC',
      name: 'Ecuador',
      defaultCurrency: 'USD',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'EG', name: 'Egypt', defaultCurrency: 'EGP', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'SV',
      name: 'El Salvador',
      defaultCurrency: 'USD',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'GQ',
      name: 'Equatorial Guinea',
      defaultCurrency: 'XAF',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'ER',
      name: 'Eritrea',
      defaultCurrency: 'ERN',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'EE',
      name: 'Estonia',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SZ',
      name: 'Eswatini',
      defaultCurrency: 'SZL',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'ET',
      name: 'Ethiopia',
      defaultCurrency: 'ETB',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'FJ', name: 'Fiji', defaultCurrency: 'FJD', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'FI',
      name: 'Finland',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'GA', name: 'Gabon', defaultCurrency: 'XAF', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'GM',
      name: 'Gambia',
      defaultCurrency: 'GMD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'GE',
      name: 'Georgia',
      defaultCurrency: 'GEL',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'GH', name: 'Ghana', defaultCurrency: 'GHS', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'GR',
      name: 'Greece',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'GD',
      name: 'Grenada',
      defaultCurrency: 'XCD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'GT',
      name: 'Guatemala',
      defaultCurrency: 'GTQ',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'GN',
      name: 'Guinea',
      defaultCurrency: 'GNF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'GW',
      name: 'Guinea-Bissau',
      defaultCurrency: 'XOF',
      defaultLanguage: 'pt'),
  WorldCountryOption(
      code: 'GY',
      name: 'Guyana',
      defaultCurrency: 'GYD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'HT', name: 'Haiti', defaultCurrency: 'HTG', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'HN',
      name: 'Honduras',
      defaultCurrency: 'HNL',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'HU',
      name: 'Hungary',
      defaultCurrency: 'HUF',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'IS',
      name: 'Iceland',
      defaultCurrency: 'ISK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'IR', name: 'Iran', defaultCurrency: 'IRR', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'IQ', name: 'Iraq', defaultCurrency: 'IQD', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'IE',
      name: 'Ireland',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'IL',
      name: 'Israel',
      defaultCurrency: 'ILS',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'JM',
      name: 'Jamaica',
      defaultCurrency: 'JMD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'JO',
      name: 'Jordan',
      defaultCurrency: 'JOD',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'KZ',
      name: 'Kazakhstan',
      defaultCurrency: 'KZT',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'KE', name: 'Kenya', defaultCurrency: 'KES', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'KI',
      name: 'Kiribati',
      defaultCurrency: 'AUD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'KG',
      name: 'Kyrgyzstan',
      defaultCurrency: 'KGS',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'LA', name: 'Laos', defaultCurrency: 'LAK', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'LV',
      name: 'Latvia',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'LB',
      name: 'Lebanon',
      defaultCurrency: 'LBP',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'LS',
      name: 'Lesotho',
      defaultCurrency: 'LSL',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'LR',
      name: 'Liberia',
      defaultCurrency: 'LRD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'LY', name: 'Libya', defaultCurrency: 'LYD', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'LI',
      name: 'Liechtenstein',
      defaultCurrency: 'CHF',
      defaultLanguage: 'de'),
  WorldCountryOption(
      code: 'LT',
      name: 'Lithuania',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'LU',
      name: 'Luxembourg',
      defaultCurrency: 'EUR',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'MG',
      name: 'Madagascar',
      defaultCurrency: 'MGA',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'MW',
      name: 'Malawi',
      defaultCurrency: 'MWK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MV',
      name: 'Maldives',
      defaultCurrency: 'MVR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'ML', name: 'Mali', defaultCurrency: 'XOF', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'MT', name: 'Malta', defaultCurrency: 'EUR', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MH',
      name: 'Marshall Islands',
      defaultCurrency: 'USD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MR',
      name: 'Mauritania',
      defaultCurrency: 'MRU',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'MU',
      name: 'Mauritius',
      defaultCurrency: 'MUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MX',
      name: 'Mexico',
      defaultCurrency: 'MXN',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'FM',
      name: 'Micronesia',
      defaultCurrency: 'USD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MD',
      name: 'Moldova',
      defaultCurrency: 'MDL',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MC',
      name: 'Monaco',
      defaultCurrency: 'EUR',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'MN',
      name: 'Mongolia',
      defaultCurrency: 'MNT',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'ME',
      name: 'Montenegro',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MA',
      name: 'Morocco',
      defaultCurrency: 'MAD',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'MZ',
      name: 'Mozambique',
      defaultCurrency: 'MZN',
      defaultLanguage: 'pt'),
  WorldCountryOption(
      code: 'MM',
      name: 'Myanmar',
      defaultCurrency: 'MMK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'NA',
      name: 'Namibia',
      defaultCurrency: 'NAD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'NR', name: 'Nauru', defaultCurrency: 'AUD', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'NP', name: 'Nepal', defaultCurrency: 'NPR', defaultLanguage: 'hi'),
  WorldCountryOption(
      code: 'NI',
      name: 'Nicaragua',
      defaultCurrency: 'NIO',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'NE', name: 'Niger', defaultCurrency: 'XOF', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'NG',
      name: 'Nigeria',
      defaultCurrency: 'NGN',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MK',
      name: 'North Macedonia',
      defaultCurrency: 'MKD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'NO',
      name: 'Norway',
      defaultCurrency: 'NOK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'OM', name: 'Oman', defaultCurrency: 'OMR', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'PK',
      name: 'Pakistan',
      defaultCurrency: 'PKR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'PW', name: 'Palau', defaultCurrency: 'USD', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'PS',
      name: 'Palestine',
      defaultCurrency: 'ILS',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'PA',
      name: 'Panama',
      defaultCurrency: 'PAB',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'PG',
      name: 'Papua New Guinea',
      defaultCurrency: 'PGK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'PY',
      name: 'Paraguay',
      defaultCurrency: 'PYG',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'PE', name: 'Peru', defaultCurrency: 'PEN', defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'PL',
      name: 'Poland',
      defaultCurrency: 'PLN',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'RO',
      name: 'Romania',
      defaultCurrency: 'RON',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'RW',
      name: 'Rwanda',
      defaultCurrency: 'RWF',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'KN',
      name: 'Saint Kitts & Nevis',
      defaultCurrency: 'XCD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'LC',
      name: 'Saint Lucia',
      defaultCurrency: 'XCD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'VC',
      name: 'Saint Vincent',
      defaultCurrency: 'XCD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'WS', name: 'Samoa', defaultCurrency: 'WST', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SM',
      name: 'San Marino',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'ST',
      name: 'Sao Tome & Principe',
      defaultCurrency: 'STN',
      defaultLanguage: 'pt'),
  WorldCountryOption(
      code: 'SN',
      name: 'Senegal',
      defaultCurrency: 'XOF',
      defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'RS',
      name: 'Serbia',
      defaultCurrency: 'RSD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SC',
      name: 'Seychelles',
      defaultCurrency: 'SCR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SL',
      name: 'Sierra Leone',
      defaultCurrency: 'SLE',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SK',
      name: 'Slovakia',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SI',
      name: 'Slovenia',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SB',
      name: 'Solomon Islands',
      defaultCurrency: 'SBD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SO',
      name: 'Somalia',
      defaultCurrency: 'SOS',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'ZA',
      name: 'South Africa',
      defaultCurrency: 'ZAR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SS',
      name: 'South Sudan',
      defaultCurrency: 'SSP',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'LK',
      name: 'Sri Lanka',
      defaultCurrency: 'LKR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SD', name: 'Sudan', defaultCurrency: 'SDG', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'SR',
      name: 'Suriname',
      defaultCurrency: 'SRD',
      defaultLanguage: 'nl'),
  WorldCountryOption(
      code: 'SE',
      name: 'Sweden',
      defaultCurrency: 'SEK',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'SY', name: 'Syria', defaultCurrency: 'SYP', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'TJ',
      name: 'Tajikistan',
      defaultCurrency: 'TJS',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'TZ',
      name: 'Tanzania',
      defaultCurrency: 'TZS',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'TL',
      name: 'Timor-Leste',
      defaultCurrency: 'USD',
      defaultLanguage: 'id'),
  WorldCountryOption(
      code: 'TG', name: 'Togo', defaultCurrency: 'XOF', defaultLanguage: 'fr'),
  WorldCountryOption(
      code: 'TO', name: 'Tonga', defaultCurrency: 'TOP', defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'TT',
      name: 'Trinidad & Tobago',
      defaultCurrency: 'TTD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'TN',
      name: 'Tunisia',
      defaultCurrency: 'TND',
      defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'TM',
      name: 'Turkmenistan',
      defaultCurrency: 'TMT',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'TV',
      name: 'Tuvalu',
      defaultCurrency: 'AUD',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'UG',
      name: 'Uganda',
      defaultCurrency: 'UGX',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'UA',
      name: 'Ukraine',
      defaultCurrency: 'UAH',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'UY',
      name: 'Uruguay',
      defaultCurrency: 'UYU',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'UZ',
      name: 'Uzbekistan',
      defaultCurrency: 'UZS',
      defaultLanguage: 'ru'),
  WorldCountryOption(
      code: 'VU',
      name: 'Vanuatu',
      defaultCurrency: 'VUV',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'VA',
      name: 'Vatican City',
      defaultCurrency: 'EUR',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'VE',
      name: 'Venezuela',
      defaultCurrency: 'VES',
      defaultLanguage: 'es'),
  WorldCountryOption(
      code: 'YE', name: 'Yemen', defaultCurrency: 'YER', defaultLanguage: 'ar'),
  WorldCountryOption(
      code: 'ZM',
      name: 'Zambia',
      defaultCurrency: 'ZMW',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'ZW',
      name: 'Zimbabwe',
      defaultCurrency: 'ZWL',
      defaultLanguage: 'en'),
  WorldCountryOption(
      code: 'MO', name: 'Macao', defaultCurrency: 'MOP', defaultLanguage: 'zh'),
  WorldCountryOption(
      code: 'PR',
      name: 'Puerto Rico',
      defaultCurrency: 'USD',
      defaultLanguage: 'es'),
];

WorldCurrencyOption findWorldCurrency(String code) {
  final upper = code.toUpperCase();
  for (final item in worldCurrencies) {
    if (item.code == upper) return item;
  }
  return WorldCurrencyOption(code: upper, symbol: '$upper ', name: upper);
}

WorldCountryOption findWorldCountry(String code) {
  final upper = code.toUpperCase();
  for (final item in worldCountries) {
    if (item.code == upper) return item;
  }
  return worldCountries.first;
}

WorldLanguageOption findWorldLanguage(String code) {
  final lower = code.toLowerCase();
  for (final item in worldLanguages) {
    if (item.code == lower) return item;
  }
  return worldLanguages.first;
}

String formatWorldMoney(
  double amount, {
  String? currencyOverride,
  String? languageOverride,
}) {
  final prefs = ActiveLocalePrefs.current;
  final currencyCode = (currencyOverride ?? prefs.currencyCode).toUpperCase();
  final lang = (languageOverride ?? prefs.languageCode).toLowerCase();
  final meta = findWorldCurrency(currencyCode);
  final localeStr = lang == 'id' ? 'id_ID' : 'en_US';
  final decimals = meta.zeroDecimal ? 0 : 2;
  try {
    return NumberFormat.currency(
      locale: localeStr,
      symbol: meta.symbol,
      decimalDigits: decimals,
    ).format(amount);
  } catch (_) {
    return NumberFormat.currency(
      locale: 'en_US',
      symbol: meta.symbol,
      decimalDigits: decimals,
    ).format(amount);
  }
}

final localePrefsProvider =
    StateNotifierProvider<LocalePrefsController, LocalePrefs>((ref) {
  return LocalePrefsController();
});

class LocalePrefsController extends StateNotifier<LocalePrefs> {
  LocalePrefsController() : super(const LocalePrefs()) {
    _load();
  }

  Future<void> _load() async {
    final lang = await AppSecureStore.localeLanguage;
    final country = await AppSecureStore.localeCountry;
    final currency = await AppSecureStore.localeCurrency;
    final next = LocalePrefs(
      languageCode: lang,
      countryCode: country,
      currencyCode: currency,
    );
    ActiveLocalePrefs.current = next;
    state = next;
  }

  Future<void> update({
    String? languageCode,
    String? countryCode,
    String? currencyCode,
  }) async {
    final next = state.copyWith(
      languageCode: languageCode,
      countryCode: countryCode?.toUpperCase(),
      currencyCode: currencyCode?.toUpperCase(),
    );
    ActiveLocalePrefs.current = next;
    state = next;
    await AppSecureStore.setLocaleLanguage(next.languageCode);
    await AppSecureStore.setLocaleCountry(next.countryCode);
    await AppSecureStore.setLocaleCurrency(next.currencyCode);
    await _syncToSupabase(next);
  }

  Future<void> selectCountry(WorldCountryOption country) {
    return update(
      countryCode: country.code,
      currencyCode: country.defaultCurrency,
      languageCode: country.defaultLanguage,
    );
  }

  Future<void> _syncToSupabase(LocalePrefs prefs) async {
    if (!SupabaseConfig.isInitialized) return;
    final userId = SupabaseConfig.client.auth.currentUser?.id;
    if (userId == null) return;
    try {
      await SupabaseConfig.client.from('profiles').update({
        'currency_code': prefs.currencyCode,
        'country_code': prefs.countryCode,
        'language_code': prefs.languageCode,
      }).eq('id', userId);
    } catch (_) {
      // Graceful fallback if country_code / language_code migration not applied yet.
      try {
        await SupabaseConfig.client.from('profiles').update({
          'currency_code': prefs.currencyCode,
        }).eq('id', userId);
      } catch (_) {
        // Ignore offline/network sync failures.
      }
    }
  }
}
