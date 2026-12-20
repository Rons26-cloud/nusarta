/**
 * NUSARTA Smart Assistant Engine:
 * - Typo-tolerant Indonesian & English intent matcher covering 22+ product & troubleshooting topics
 * - Live inline currency conversion (166 world currencies) & safe arithmetic evaluation
 * - Private in-browser personal finance answers when used inside `/app` (no third-party data leak)
 * - Contextual quick-action deep-links (tabs, modals, spotlight tour, public routes)
 */

import { evaluateMathExpression } from "./calculator-engine";
import { formatCurrencyRate } from "./currency-input";
import { convertCurrency, getExchangeRate, type FxRateTable } from "./fx-rates";
import { formatIdr } from "./finance-api";

export interface BotAction {
  label: string;
  href?: string;
  tab?:
    | "dashboard"
    | "accounts"
    | "transactions"
    | "wealth"
    | "calendar"
    | "debts"
    | "business"
    | "calculators"
    | "import"
    | "hub"
    | "budgets"
    | "goals"
    | "reports"
    | "security"
    | "settings";
  command?: "openTour" | "addAccount" | "addTransaction" | "openPin";
}

export interface BotWorkspaceSnapshot {
  displayName: string;
  currency: string;
  totalBalance: number;
  accountCount: number;
  topAccounts: Array<{ name: string; balance: number; currency: string }>;
  monthIncome: number;
  monthExpense: number;
  topCategoryName: string | null;
  topCategoryAmount: number;
  healthScore: number;
  healthGrade: string;
  savingsRate: number;
  projectedEndBalance: number;
  isDeficitRisk: boolean;
  budgetAlertCount: number;
  topBudgetAlertText: string | null;
  duplicateCount: number;
  pinConfigured: boolean;
}

export interface BotReply {
  text: string;
  bullets?: string[];
  actions?: BotAction[];
  suggestions?: string[];
  topicId: string;
}

const SLANG_NORMALIZATIONS: Array<[RegExp, string]> = [
  [/\b(gmn|gmna|gimna|bgmn|bgm)\b/g, "bagaimana"],
  [/\b(gbs|gabisa|gk bisa|ga bisa|gak bisa|tdk bisa)\b/g, "tidak bisa"],
  [/\b(gk|ga|gak|ngga|nggak|tdk)\b/g, "tidak"],
  [/\b(knp|knpa|kenpa)\b/g, "kenapa"],
  [/\b(khurs|kurs|valas|tukar uang)\b/g, "kurs"],
  [/\b(ipon|ipone|iphn|ios)\b/g, "iphone"],
  [/\b(play\s*protek|playprotek|blokir)\b/g, "play protect"],
  [/\b(saldp|slado)\b/g, "saldo"],
  [/\b(tranfer|tf)\b/g, "transfer"],
  [/\b(pasword|pass|pw|sandi)\b/g, "kata sandi"],
  [/\b(lpa)\b/g, "lupa"],
  [/\b(eror|error|bug|kendala|masalah|keluhan|rusak)\b/g, "kendala"],
  [/\b(dobel|doel|duplikat|double|kembar)\b/g, "ganda"],
  [/\b(wa|whatsap)\b/g, "whatsapp"],
  [/\b(donlod|donwload|unduh)\b/g, "download"],
  [/\b(hp|hape|ponsel)\b/g, "hp"],
  [/\b(catat|catet|input|masukin|masukan)\b/g, "catat"],
  [/\b(bikin|buat|tambahin|nambah)\b/g, "buat"],
  [/\b(duit|uang)\b/g, "uang"],
];

export function normalizeQuery(raw: string): string {
  let q = raw.toLowerCase().replace(/[?!.,;:()"]/g, " ").replace(/\s+/g, " ").trim();
  for (const [pattern, replacement] of SLANG_NORMALIZATIONS) {
    q = q.replace(pattern, replacement);
  }
  return q;
}

const CURRENCY_ALIASES: Record<string, string> = {
  rp: "IDR",
  idr: "IDR",
  rupiah: "IDR",
  usd: "USD",
  dolar: "USD",
  dollar: "USD",
  sgd: "SGD",
  singapura: "SGD",
  myr: "MYR",
  ringgit: "MYR",
  malaysia: "MYR",
  eur: "EUR",
  euro: "EUR",
  gbp: "GBP",
  pound: "GBP",
  jpy: "JPY",
  yen: "JPY",
  sar: "SAR",
  riyal: "SAR",
  aud: "AUD",
  cny: "CNY",
  yuan: "CNY",
  krw: "KRW",
  won: "KRW",
  thb: "THB",
  baht: "THB",
  aed: "AED",
  dirham: "AED",
};

function tryLiveFxQuery(raw: string, fxTable?: FxRateTable): BotReply | null {
  if (!fxTable) return null;
  const lower = raw.toLowerCase();
  const hasFxIntent = /\b(kurs|khurs|konversi|berapa rupiah|ke rupiah|ke idr|ke usd|ke sgd|ke myr|ke eur|to idr|to usd|dolar|ringgit|riyal|yen|euro)\b/.test(
    lower,
  );
  if (!hasFxIntent) return null;

  // Match pattern like "100 usd ke idr" or "kurs usd ke idr" or "50 sgd berapa rupiah"
  const tokens = lower.replace(/,/g, ".").match(/[a-z]+|\d+(?:\.\d+)?/g) ?? [];
  let amount = 1;
  const foundCurrencies: string[] = [];

  for (const tok of tokens) {
    if (/^\d+(?:\.\d+)?$/.test(tok) && amount === 1) {
      const n = Number(tok);
      if (Number.isFinite(n) && n > 0) amount = n;
    } else if (tok in CURRENCY_ALIASES) {
      const code = CURRENCY_ALIASES[tok];
      if (foundCurrencies[foundCurrencies.length - 1] !== code) {
        foundCurrencies.push(code);
      }
    }
  }

  if (foundCurrencies.length === 0) return null;
  const from = foundCurrencies[0];
  const to = foundCurrencies[1] ?? (from === "IDR" ? "USD" : "IDR");
  const converted = convertCurrency(amount, from, to, fxTable);
  const unit = getExchangeRate(from, to, fxTable);

  return {
    topicId: "live-fx",
    text: `Hasil konversi kurs live: **${formatCurrencyRate(amount, from)} ${from} = ${
      to === "IDR" ? `Rp ${formatCurrencyRate(converted, "IDR")}` : `${formatCurrencyRate(converted, to)} ${to}`
    }**`,
    bullets: [
      `Kurs satuan: 1 ${from} = ${
        to === "IDR" ? `Rp ${formatCurrencyRate(unit, "IDR")}` : `${formatCurrencyRate(unit, to)} ${to}`
      }`,
      "Untuk melihat grafik tren 5H–5T (seperti Google) dan 166 mata uang lainnya, buka menu Kalkulator → Kurs Online.",
    ],
    actions: [{ label: "Buka Kurs Online & Grafik", tab: "calculators", href: "/app" }],
    suggestions: ["Cara pakai kalkulator KPR", "Cara ganti mata uang akun", "Cek saldo saya"],
  };
}

function tryInlineMathQuery(raw: string): BotReply | null {
  const cleaned = raw.trim();
  const match = cleaned.match(/^(?:hitung|berapa|hasil)?\s*([0-9.,+\-×÷*/^()%!\s]+)$/i);
  if (!match) return null;
  const expr = match[1].trim();
  if (!/[+\-×÷*/^%]/.test(expr)) return null;
  const res = evaluateMathExpression(expr);
  if (res.value === null) return null;
  return {
    topicId: "inline-math",
    text: `Hasil perhitungan **${expr}** adalah **${new Intl.NumberFormat("id-ID", {
      maximumFractionDigits: 6,
    }).format(res.value)}** (Rp ${formatCurrencyRate(res.value, "IDR")}).`,
    actions: [{ label: "Buka Kalkulator Lengkap", tab: "calculators", href: "/app" }],
    suggestions: ["Kurs 100 USD ke IDR", "Simulasi KPR & Cicilan"],
  };
}

function tryLiveWorkspaceQuery(
  q: string,
  ws?: BotWorkspaceSnapshot | null,
): BotReply | null {
  if (!ws) return null;
  const fmt = (v: number, cur = ws.currency) => formatIdr(v, cur);

  // 1. Live balance query
  if (
    /\b(cek saldo|total saldo|saldo saya|sisa saldo|uang saya berapa|saldo sekarang)\b/.test(q)
  ) {
    const topList = ws.topAccounts
      .slice(0, 4)
      .map((a) => `${a.name}: ${fmt(a.balance, a.currency)}`);
    return {
      topicId: "ws-balance",
      text: `Halo ${ws.displayName}, total saldo gabungan kamu saat ini dari **${ws.accountCount} akun aktif** adalah **${fmt(ws.totalBalance)}**.`,
      bullets:
        topList.length > 0
          ? topList
          : ["Belum ada akun aktif. Tambahkan akun Kas/Bank/E-Wallet pertamamu di menu Akun."],
      actions: [
        { label: "Lihat Semua Akun", tab: "accounts" },
        { label: "Tambah Akun Baru", command: "addAccount" },
      ],
      suggestions: ["Pengeluaran bulan ini berapa?", "Skor kesehatan keuangan saya?"],
    };
  }

  // 2. Live monthly expense / income / cashflow query
  if (
    /\b(pengeluaran bulan|pemasukan bulan|arus kas saya|belanja bulan|boros|kategori terbesar|rekap saya)\b/.test(
      q,
    )
  ) {
    const net = ws.monthIncome - ws.monthExpense;
    const bullets = [
      `Pemasukan bulan ini: ${fmt(ws.monthIncome)}`,
      `Pengeluaran bulan ini: ${fmt(ws.monthExpense)}`,
      `Arus kas bersih: ${fmt(net)} (Rasio tabungan ${ws.savingsRate}%)`,
    ];
    if (ws.topCategoryName) {
      bullets.push(`Pos terbesar: ${ws.topCategoryName} (${fmt(ws.topCategoryAmount)})`);
    }
    return {
      topicId: "ws-cashflow",
      text: `Ringkasan arus kas bulan ini untuk akun **${ws.displayName}**:`,
      bullets,
      actions: [
        { label: "Buka Laporan & Kartu Rekap", tab: "reports" },
        { label: "Lihat Riwayat Transaksi", tab: "transactions" },
      ],
      suggestions: ["Skor kesehatan keuangan saya?", "Ada budget yang hampir habis?"],
    };
  }

  // 3. Live financial health score & month-end forecast
  if (/\b(skor kesehatan|kesehatan keuangan|proyeksi saldo|akhir bulan|cukup sampai akhir)\b/.test(q)) {
    return {
      topicId: "ws-health",
      text: `Skor Kesehatan Keuanganmu saat ini **${ws.healthScore}/100 (${ws.healthGrade})**, dengan proyeksi saldo akhir bulan sekitar **${fmt(ws.projectedEndBalance)}**.`,
      bullets: [
        ws.isDeficitRisk
          ? "Peringatan: Pola belanja harian saat ini berisiko membuat saldo minus di akhir bulan. Kurangi pengeluaran non-prioritas."
          : "Status proyeksi akhir bulan terpantau aman.",
        `Rasio tabungan bulan ini: ${ws.savingsRate}%.`,
        ws.pinConfigured
          ? "Keamanan PIN 6 digit sudah aktif."
          : "Tip: Aktifkan PIN 6 digit untuk menaikkan skor keamananmu.",
      ],
      actions: [
        { label: "Lihat Beranda", tab: "dashboard" },
        ...(!ws.pinConfigured ? [{ label: "Pasang PIN 6 Digit", command: "openPin" as const }] : []),
      ],
      suggestions: ["Ada budget yang hampir habis?", "Cara buat budget 50/30/20"],
    };
  }

  // 4. Live budget alerts & duplicates check
  if (/\b(budget hampir habis|status budget|cek budget|transaksi ganda|cek dobel)\b/.test(q)) {
    return {
      topicId: "ws-alerts",
      text: "Hasil pemeriksaan cepat ruang kerja kamu:",
      bullets: [
        ws.budgetAlertCount > 0 && ws.topBudgetAlertText
          ? `Peringatan Budget (${ws.budgetAlertCount}): ${ws.topBudgetAlertText}`
          : "Semua budget bulan ini masih aman terkendali.",
        ws.duplicateCount > 0
          ? `Terdeteksi ${ws.duplicateCount} kemungkinan transaksi ganda. Kamu bisa hapus 1-klik di menu Transaksi.`
          : "Tidak ada transaksi ganda yang terdeteksi.",
      ],
      actions: [
        { label: "Buka Menu Budget", tab: "budgets" },
        { label: "Buka Menu Transaksi", tab: "transactions" },
      ],
      suggestions: ["Pengeluaran bulan ini berapa?", "Cara edit transaksi"],
    };
  }

  return null;
}

interface KnowledgeTopic {
  id: string;
  keywords: Array<[string, number]>;
  reply: (inWorkspace: boolean) => BotReply;
}

const KNOWLEDGE_BASE: KnowledgeTopic[] = [
  {
    id: "greeting",
    keywords: [
      ["halo", 3],
      ["hai", 3],
      ["hi", 2],
      ["hello", 2],
      ["assalamualaikum", 4],
      ["selamat pagi", 4],
      ["selamat siang", 4],
      ["selamat sore", 4],
      ["selamat malam", 4],
      ["siapa kamu", 5],
      ["apa yang bisa", 4],
    ],
    reply: (inApp) => ({
      topicId: "greeting",
      text: "Halo! Saya **Asisten NUSARTA** 🤖. Saya siap membantu menjawab semua pertanyaan, keluhan, dan panduan cara pakai NUSARTA tahap demi tahap.",
      bullets: inApp
        ? [
            "Tanya kondisi keuanganmu langsung (mis. \"Cek saldo saya\", \"Pengeluaran bulan ini?\")",
            "Tanya cara pakai fitur apa saja (Budget 50/30/20, Scan Struk, Tantangan Menabung, Kurs Online)",
            "Tanya solusi kendala (lupa PIN/sandi, saldo tidak cocok, pasang di iPhone/Android)",
          ]
        : [
            "Panduan langkah demi langkah mulai pakai NUSARTA",
            "Cara pasang di iPhone (Web-APK) & Android (APK Auto-Notif bebas blokir Play Protect)",
            "Solusi kendala daftar, login, lupa PIN/sandi, hingga lapor keluhan",
          ],
      actions: inApp
        ? [
            { label: "Mulai Panduan Spotlight", command: "openTour" },
            { label: "Catat Transaksi", command: "addTransaction" },
          ]
        : [
            { label: "Buka Tutorial Lengkap", href: "/how-it-works" },
            { label: "Buka Web App", href: "/app" },
          ],
      suggestions: inApp
        ? ["Cek saldo saya", "Cara mulai pakai NUSARTA", "Kurs 100 USD ke IDR", "Solusi lupa PIN"]
        : ["Cara mulai pakai NUSARTA", "Cara pasang di iPhone", "APK diblokir Play Protect", "Lupa kata sandi"],
    }),
  },
  {
    id: "getting-started",
    keywords: [
      ["cara pakai", 5],
      ["cara menggunakan", 5],
      ["cara mulai", 5],
      ["pemula", 4],
      ["bingung", 4],
      ["tidak paham", 5],
      ["tutorial", 4],
      ["panduan", 4],
      ["alur", 4],
      ["spotlight", 5],
    ],
    reply: (inApp) => ({
      topicId: "getting-started",
      text: "Berikut **4 langkah paling mudah** untuk mulai memakai NUSARTA:",
      bullets: [
        "1. Buat Akun Keuangan pertama di menu Akun (misal Dompet Tunai, BCA, atau GoPay) lengkap dengan saldo awal.",
        "2. Catat pemasukan/pengeluaran lewat tombol + emas, Catat Cepat 1-Ketuk, tombol Suara, atau Scan Foto Struk.",
        "3. Atur batas pengeluaran otomatis di menu Budget menggunakan Template 50/30/20 (cukup masukkan gaji bulanan).",
        "4. Pantau Skor Kesehatan Keuangan di Beranda dan unduh laporan PDF / Kartu Rekap PNG di menu Laporan.",
      ],
      actions: inApp
        ? [
            { label: "Mulai Panduan Spotlight (?)", command: "openTour" },
            { label: "Tambah Akun Pertama", command: "addAccount" },
          ]
        : [
            { label: "Lihat Halaman Tutorial", href: "/how-it-works" },
            { label: "Daftar Gratis Sekarang", href: "/register" },
          ],
      suggestions: ["Cara tambah akun bank/e-wallet", "Cara catat transaksi cepat", "Cara buat budget 50/30/20"],
    }),
  },
  {
    id: "iphone-pwa",
    keywords: [
      ["iphone", 6],
      ["safari", 5],
      ["layar utama", 5],
      ["home screen", 5],
      ["besar kecil", 6],
      ["zoom", 5],
      ["web apk", 4],
      ["pasang di hp", 4],
      ["install", 3],
    ],
    reply: () => ({
      topicId: "iphone-pwa",
      text: "NUSARTA sudah dioptimalkan penuh untuk **iPhone (bebas auto-zoom & tampil penuh seperti aplikasi asli)**:",
      bullets: [
        "1. Buka https://nusarta.nusarta-official.workers.dev/app di browser Safari iPhone.",
        "2. Ketuk ikon Bagikan (kotak dengan panah ke atas ↑) di bagian bawah Safari.",
        "3. Pilih \"Tambah ke Layar Utama\" (Add to Home Screen) lalu ketuk \"Tambah\".",
        "4. Buka ikon NUSARTA dari layar utama iPhone — tampil full-screen dengan navigasi bawah + tombol tengah emas persis seperti aplikasi App Store!",
      ],
      actions: [
        { label: "Buka Aplikasi Web", href: "/app" },
        { label: "Panduan Lengkap", href: "/how-it-works" },
      ],
      suggestions: ["Cara pasang APK Android", "Apakah data iPhone & Android sinkron?"],
    }),
  },
  {
    id: "android-apk-playprotect",
    keywords: [
      ["play protect", 7],
      ["apk", 5],
      ["android", 4],
      ["auto notif", 6],
      ["notifikasi bank", 5],
      ["izin dibatasi", 6],
      ["tidak terinstal", 6],
      ["download", 4],
      ["versi lama", 4],
    ],
    reply: () => ({
      topicId: "android-apk-playprotect",
      text: "Untuk memasang **NUSARTA.apk Edisi Auto-Notif** di Android tanpa diblokir Play Protect:",
      bullets: [
        "1. Buka Google Play Store → Foto Profil → Play Protect → Pengaturan (⚙️) → matikan sementara \"Pindai aplikasi dengan Play Protect\".",
        "2. Unduh & instal NUSARTA.apk versi terbaru dari halaman Download (versi lama memang dikunci developer demi keamanan).",
        "3. Buka NUSARTA dan aktifkan izin \"NUSARTA Auto-Catat Notifikasi Bank\".",
        "4. Khusus Android 13–16 jika tombol izin abu-abu: buka Pengaturan HP → Aplikasi → NUSARTA → titik tiga (⋮) → Izinkan setelan yang dibatasi, lalu aktifkan kembali. Setelah terpasang, Play Protect boleh dinyalakan lagi.",
      ],
      actions: [
        { label: "Halaman Download APK", href: "/download" },
        { label: "Panduan Bergambar 6 Langkah", href: "/how-it-works" },
      ],
      suggestions: ["Cara pasang di iPhone", "Cara tempel notifikasi bank di Web"],
    }),
  },
  {
    id: "auth-login-register",
    keywords: [
      ["daftar", 4],
      ["register", 4],
      ["tidak bisa daftar", 7],
      ["tidak bisa login", 7],
      ["tidak bisa masuk", 7],
      ["kata sandi", 5],
      ["lupa kata sandi", 7],
      ["reset", 5],
      ["otp", 5],
      ["jwt", 7],
      ["future", 6],
      ["google", 4],
    ],
    reply: () => ({
      topicId: "auth-login-register",
      text: "Solusi kendala **Daftar, Login, Lupa Kata Sandi, OTP, atau Google**:",
      bullets: [
        "Daftar Akun: Isi nama, email aktif, dan kata sandi minimal 6 karakter → langsung masuk ke Beranda tanpa perlu tunggu verifikasi email.",
        "Lupa Kata Sandi: Klik \"Lupa kata sandi?\" di halaman Masuk, masukkan emailmu, lalu cek kotak masuk / folder Spam untuk kode OTP atau tautan reset.",
        "Muncul pesan \"JWT issued at future\"? Jam di HP/laptop kamu tidak sinkron — aktifkan \"Tanggal & Waktu Otomatis\" di pengaturan perangkat lalu coba login lagi.",
        "Akun sudah terdaftar? Langsung masuk lewat halaman Login dengan email tersebut.",
      ],
      actions: [
        { label: "Halaman Masuk", href: "/login" },
        { label: "Reset Kata Sandi", href: "/forgot-password" },
        { label: "Daftar Baru", href: "/register" },
      ],
      suggestions: ["Solusi lupa PIN 6 digit", "Cara hubungi dukungan NUSARTA"],
    }),
  },
  {
    id: "pin-security",
    keywords: [
      ["pin", 5],
      ["lupa pin", 7],
      ["kunci", 4],
      ["biometrik", 5],
      ["face id", 5],
      ["sidik jari", 5],
      ["aman", 3],
      ["keamanan", 4],
      ["perangkat", 4],
      ["hack", 5],
      ["enkripsi", 4],
    ],
    reply: (inApp) => ({
      topicId: "pin-security",
      text: "NUSARTA melindungi datamu dengan **PIN 6 digit, Biometrik (Sidik Jari / Face ID), daftar perangkat aktif, dan enkripsi data**:",
      bullets: [
        "Pasang PIN: Buka menu Keamanan → klik Buat PIN 6 Digit (atau klik ikon gembok di bilah atas saat aktif).",
        "Lupa PIN? Klik tombol \"Lupa PIN?\" di layar kunci PIN untuk mereset aman menggunakan kata sandi akun atau kode OTP email.",
        "Cek Perangkat Aktif: Buka menu Keamanan untuk melihat daftar HP/browser & lokasi yang sedang login, dan keluarkan semua perangkat kapan saja.",
      ],
      actions: inApp
        ? [
            { label: "Buka Pusat Keamanan", tab: "security" },
            { label: "Pasang PIN Sekarang", command: "openPin" },
          ]
        : [{ label: "Pelajari Keamanan NUSARTA", href: "/security" }],
      suggestions: ["Cara hapus akun permanen", "Cara sembunyikan saldo di tempat umum"],
    }),
  },
  {
    id: "accounts-pockets",
    keywords: [
      ["akun", 4],
      ["tambah akun", 6],
      ["rekening", 5],
      ["bank", 4],
      ["ewallet", 5],
      ["e-wallet", 5],
      ["dana", 3],
      ["gopay", 4],
      ["bca", 4],
      ["seabank", 4],
      ["kantong", 6],
      ["pocket", 5],
      ["saldo tidak cocok", 7],
      ["kalibrasi", 6],
    ],
    reply: (inApp) => ({
      topicId: "accounts-pockets",
      text: "Cara mengelola **Akun Keuangan (Kas, Bank, E-Wallet)** dan **Kantong Tabungan**:",
      bullets: [
        "Buka menu Akun → klik Tambah Akun → pilih cepat BCA, BRI, Mandiri, SeaBank, GoPay, DANA, OVO, atau Tunai.",
        "Kolom Saldo Awal otomatis mengikuti mata uang pilihan (Rp / USD / SGD / MYR, dll.) dengan pemisah ribuan titik.",
        "Ingin pisahkan dana (misal Dana Darurat / Liburan)? Gunakan panel Kantong Tabungan di halaman Akun.",
        "Saldo berbeda dengan rekening asli? Tempel notifikasi mutasi bank di panel Sinkron Saldo untuk menyamakan saldo otomatis.",
      ],
      actions: inApp
        ? [
            { label: "Buka Menu Akun", tab: "accounts" },
            { label: "Tambah Akun Sekarang", command: "addAccount" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
      suggestions: ["Cara catat transaksi", "Cara pindah saldo antar rekening"],
    }),
  },
  {
    id: "transactions-edit-tags",
    keywords: [
      ["transaksi", 4],
      ["catat", 4],
      ["edit", 5],
      ["ubah", 4],
      ["salah ketik", 6],
      ["hapus", 4],
      ["pulihkan", 5],
      ["tong sampah", 6],
      ["tag", 5],
      ["suara", 5],
      ["mikrofon", 5],
      ["transfer", 4],
      ["pindah saldo", 5],
      ["ganda", 5],
    ],
    reply: (inApp) => ({
      topicId: "transactions-edit-tags",
      text: "Cara mencatat, mengubah, dan merapikan transaksi di NUSARTA:",
      bullets: [
        "Catat Cepat: Klik tombol + emas, gunakan Catat Cepat 1-Ketuk (Kopi/Makan/Bensin), atau klik tombol Suara lalu ucapkan \"Beli bensin 50 ribu pakai GoPay\".",
        "Tambah #Tag: Ketuk tombol #Kantor, #Reimburse, #Liburan, #Keluarga, atau #Usaha agar mudah difilter totalnya di menu Transaksi.",
        "Edit Transaksi Salah: Buka menu Transaksi → klik ikon pensil (✏️) di transaksi → simpan, saldo otomatis terkoreksi.",
        "Terhapus Tak Sengaja / Dobel? Transaksi terhapus bisa dipulihkan dari Tong Sampah (30 hari), dan catatan dobel terdeteksi otomatis dengan tombol Hapus Dobel 1-klik.",
      ],
      actions: inApp
        ? [
            { label: "Catat Transaksi Sekarang", command: "addTransaction" },
            { label: "Buka Menu Transaksi", tab: "transactions" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
      suggestions: ["Cara scan foto struk kamera", "Cara buat jadwal transaksi rutin"],
    }),
  },
  {
    id: "scan-receipt-import",
    keywords: [
      ["struk", 6],
      ["scan", 6],
      ["foto", 4],
      ["kamera", 5],
      ["impor", 5],
      ["csv", 5],
      ["excel", 4],
      ["tempel", 4],
    ],
    reply: (inApp) => ({
      topicId: "scan-receipt-import",
      text: "Cara **Scan Foto Struk Kamera**, **Tempel Notifikasi Bank**, dan **Impor CSV**:",
      bullets: [
        "Buka menu Impor & Struk → klik \"Foto / Pilih Struk\" untuk memotret struk kasir dari kamera HP atau galeri, lalu simpan transaksi + buktinya dalam 1 ketuk.",
        "Atau tempel teks notifikasi/struk QRIS ke kotak \"Tempel Struk atau Notifikasi\" agar nominal dan kategori terbaca otomatis.",
        "Punya riwayat transaksi banyak di Excel/CSV? Unggah file CSV untuk mengimpor puluhan transaksi sekaligus.",
      ],
      actions: inApp
        ? [{ label: "Buka Impor & Struk", tab: "import" }]
        : [{ label: "Lihat Tutorial", href: "/how-it-works" }],
      suggestions: ["Cara ekspor ke PDF / Google Sheets", "Cara edit transaksi"],
    }),
  },
  {
    id: "budget-goals-challenges",
    keywords: [
      ["budget", 6],
      ["anggaran", 6],
      ["50 30 20", 7],
      ["50/30/20", 7],
      ["tujuan", 5],
      ["target", 4],
      ["tabungan", 4],
      ["tantangan", 6],
      ["challenge", 6],
      ["52 minggu", 6],
      ["sisa anggaran", 6],
    ],
    reply: (inApp) => ({
      topicId: "budget-goals-challenges",
      text: "Cara mengatur **Budget 50/30/20**, **Tujuan Keuangan**, dan **Tantangan Menabung**:",
      bullets: [
        "Template 50/30/20: Buka menu Budget → masukkan gaji bulanan → klik Terapkan 50/30/20 untuk langsung membuat batas Kebutuhan (50%), Keinginan (30%), dan Tabungan (20%).",
        "Pindahkan Sisa Anggaran: Jika di akhir bulan budget masih tersisa, klik \"Pindahkan Sisa ke Tujuan\" langsung pada kartu budget.",
        "Tantangan Menabung: Buka menu Tujuan → pilih papan ceklis 30 Hari (Rp 20rb/hari), 12 Minggu (Dana Lebaran), atau 52 Minggu Bertahap. Ketuk kotak untuk bangun streak menabung!",
      ],
      actions: inApp
        ? [
            { label: "Buka Menu Budget", tab: "budgets" },
            { label: "Buka Tujuan & Tantangan", tab: "goals" },
          ]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
      suggestions: ["Cara atur jadwal rutin (gaji/kos)", "Cara lihat laporan bulanan"],
    }),
  },
  {
    id: "recurring-debts-splitbill",
    keywords: [
      ["rutin", 5],
      ["berulang", 6],
      ["jadwal", 5],
      ["tagihan", 5],
      ["gaji", 4],
      ["kos", 4],
      ["hutang", 6],
      ["piutang", 6],
      ["split bill", 7],
      ["patungan", 7],
      ["tagih", 5],
    ],
    reply: (inApp) => ({
      topicId: "recurring-debts-splitbill",
      text: "Cara memakai **Jadwal Transaksi Rutin**, **Hutang/Piutang**, dan **Patungan (Split Bill)**:",
      bullets: [
        "Jadwal Rutin: Buka menu Hutang & Tagihan → tab Tagihan & Rutin → pilih preset cepat (+ Gaji Bulanan, + Bayar Kos, + Wi-Fi, + Listrik). Saat jatuh tempo, muncul banner di Beranda untuk dicatat 1 ketuk.",
        "Hutang & Piutang: Catat uang dipinjam/meminjam, tandai cicilan atau lunas, dan kirim pengingat sopan 1 klik via WhatsApp.",
        "Patungan / Split Bill: Bagi tagihan makan bareng beserta pajak & layanan otomatis, lalu kirim rincian per orang ke WhatsApp atau simpan ke Piutang.",
      ],
      actions: inApp
        ? [{ label: "Buka Hutang, Tagihan & Split Bill", tab: "debts" }]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
      suggestions: ["Cara bagikan kartu rekap bulanan", "Cara buat budget 50/30/20"],
    }),
  },
  {
    id: "reports-recap-subscriptions",
    keywords: [
      ["laporan", 6],
      ["pdf", 6],
      ["google sheets", 6],
      ["rekap", 6],
      ["kartu", 4],
      ["png", 5],
      ["langganan", 6],
      ["netflix", 5],
      ["spotify", 5],
      ["perbandingan", 5],
      ["ekspor", 5],
    ],
    reply: (inApp) => ({
      topicId: "reports-recap-subscriptions",
      text: "Semua analisis dan ekspor tersedia di menu **Laporan**:",
      bullets: [
        "Kartu Rekap Bulanan: Unduh kartu ringkasan sebagai gambar PNG atau bagikan ke WhatsApp (bisa sembunyikan nominal demi privasi).",
        "Perbandingan Bulan Ini vs Bulan Lalu: Lihat persentase kategori mana yang naik atau lebih hemat dibanding bulan sebelumnya.",
        "Pelacak Langganan Bulanan: Mendeteksi otomatis pengeluaran rutin (streaming, internet, gym, dll.) beserta total per tahun.",
        "Ekspor 1-Klik: Cetak / Simpan PDF, Unduh CSV, atau salin langsung ke Google Sheets.",
      ],
      actions: inApp
        ? [{ label: "Buka Menu Laporan", tab: "reports" }]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
      suggestions: ["Cara pakai Kalkulator & Kurs Online", "Cara atur Mode Usaha UMKM"],
    }),
  },
  {
    id: "calculators-fx",
    keywords: [
      ["kalkulator", 6],
      ["kurs", 5],
      ["kpr", 6],
      ["cicilan", 5],
      ["zakat", 6],
      ["dana darurat", 6],
      ["pensiun", 6],
      ["investasi", 5],
      ["bunga", 4],
      ["diskon", 5],
      ["ppn", 5],
      ["gaji bersih", 6],
      ["satuan", 5],
    ],
    reply: (inApp) => ({
      topicId: "calculators-fx",
      text: "Menu **Kalkulator** di NUSARTA menyediakan **10 alat hitung lengkap + Kurs Online bergaya Google**:",
      bullets: [
        "Kalkulator Standar & Ilmiah (lengkap dengan riwayat, titik ribuan otomatis, dan tombol \"Ke Kurs\").",
        "Kurs Online Live: Konversi 2 arah untuk 166 mata uang dunia + grafik tren 5H, 1B, 3B, 1T, 5T.",
        "Simulasi keuangan lengkap: Investasi Majemuk, KPR & Cicilan, Diskon & PPN, Gaji Bersih (BPJS + PPh 21), Dana Pensiun, Dana Darurat, Zakat Maal, dan Konversi Satuan.",
        "Tip: Kamu juga bisa langsung tanya kurs di chat ini, contoh: \"100 USD ke IDR\" atau \"hitung 250000 * 12\".",
      ],
      actions: inApp
        ? [{ label: "Buka Kalkulator & Kurs Online", tab: "calculators" }]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
      suggestions: ["100 USD ke IDR", "hitung 150000 * 12", "Cara ganti mata uang aplikasi"],
    }),
  },
  {
    id: "business-umkm",
    keywords: [
      ["usaha", 6],
      ["umkm", 7],
      ["bisnis", 5],
      ["toko", 4],
      ["pajak", 5],
      ["pph", 6],
      ["spt", 6],
      ["bersama", 5],
      ["pasangan", 5],
      ["keluarga", 4],
    ],
    reply: (inApp) => ({
      topicId: "business-umkm",
      text: "Untuk pemilik usaha & keuangan keluarga, buka menu **Usaha & Bersama**:",
      bullets: [
        "Mode Usaha UMKM: Pisahkan pembukuan omzet dan biaya operasional dari keuangan pribadi.",
        "Pajak UMKM PPh Final 0,5%: Dihitung otomatis dari omzet bulanan dan siap ekspor ringkasan SPT PDF.",
        "Dompet Bersama: Kelola anggaran rumah tangga atau proyek bersama pasangan/tim.",
      ],
      actions: inApp
        ? [{ label: "Buka Usaha & Bersama", tab: "business" }]
        : [{ label: "Lihat Semua Fitur", href: "/features" }],
      suggestions: ["Cara cetak laporan PDF", "Cara buat #Tag #Usaha"],
    }),
  },
  {
    id: "language-currency-offline",
    keywords: [
      ["bahasa", 6],
      ["mata uang", 6],
      ["negara", 5],
      ["rupiah", 4],
      ["english", 5],
      ["offline", 6],
      ["tanpa internet", 6],
      ["sinkron", 5],
      ["sync", 5],
      ["beda perangkat", 5],
    ],
    reply: (inApp) => ({
      topicId: "language-currency-offline",
      text: "NUSARTA mendukung **17 bahasa dunia, 160+ mata uang, dan mode offline otomatis**:",
      bullets: [
        "Ganti Bahasa / Negara / Mata Uang: Ketuk ikon bendera/bahasa di bilah atas (atau di menu Pengaturan). Seluruh teks aplikasi & format nominal otomatis menyesuaikan.",
        "Mode Offline: Jika sinyal terputus, transaksi tetap bisa dicatat dan tersimpan sementara di perangkat, lalu otomatis tersinkron ke cloud saat internet kembali aktif.",
        "1 Akun Lintas Perangkat: Login dengan email yang sama di iPhone, Android, dan laptop — seluruh data selalu sama.",
      ],
      actions: inApp
        ? [{ label: "Buka Pengaturan", tab: "settings" }]
        : [{ label: "Buka Aplikasi Web", href: "/app" }],
      suggestions: ["Cara pasang di iPhone", "Cara pasang APK Android"],
    }),
  },
  {
    id: "delete-account-privacy",
    keywords: [
      ["hapus akun", 7],
      ["delete account", 7],
      ["tutup akun", 6],
      ["privasi", 5],
      ["sembunyikan saldo", 6],
      ["cookie", 5],
    ],
    reply: (inApp) => ({
      topicId: "delete-account-privacy",
      text: "Kontrol privasi dan data sepenuhnya berada di tanganmu:",
      bullets: [
        "Sembunyikan Saldo: Tekan ikon mata (👁) di bilah atas atau kartu saldo untuk menyamarkan seluruh angka saat di tempat umum.",
        "Pengaturan Cookie: Dapat diubah kapan saja melalui tautan \"Pengaturan Cookie\" di bagian bawah web utama.",
        "Hapus Akun Permanen: Buka halaman Hapus Akun (/delete-account) atau menu Pengaturan untuk menghapus akun beserta seluruh datamu secara permanen.",
      ],
      actions: inApp
        ? [
            { label: "Buka Pengaturan", tab: "settings" },
            { label: "Halaman Hapus Akun", href: "/delete-account" },
          ]
        : [
            { label: "Kebijakan Privasi", href: "/privacy" },
            { label: "Hapus Akun", href: "/delete-account" },
          ],
      suggestions: ["Cara pasang PIN 6 digit", "Lapor keluhan ke tim NUSARTA"],
    }),
  },
  {
    id: "complaint-support",
    keywords: [
      ["kendala", 4],
      ["lapor", 5],
      ["cs", 6],
      ["admin", 5],
      ["kontak", 6],
      ["hubungi", 6],
      ["bantuan", 4],
      ["support", 5],
      ["lambat", 5],
      ["lemot", 5],
      ["hilang", 5],
      ["tidak muncul", 5],
    ],
    reply: (inApp) => ({
      topicId: "complaint-support",
      text: "Mohon maaf atas kendala yang kamu alami. Coba langkah cepat ini terlebih dahulu, atau langsung kirim laporan ke tim dukungan NUSARTA:",
      bullets: [
        "1. Muat ulang halaman / tekan tombol Segarkan Data (atau Ctrl+Shift+R di desktop) agar versi terbaru langsung aktif.",
        "2. Jika transaksi belum muncul setelah offline, pastikan internet aktif lalu klik \"Sinkronkan\" di banner atas.",
        "3. Masih terkendala? Kirim detail perangkat (iPhone/Android/Laptop), halaman yang dibuka, dan keluhannya lewat halaman Kontak agar tim kami langsung menindaklanjuti.",
      ],
      actions: [
        { label: "Hubungi Tim Dukungan", href: "/contact" },
        ...(inApp ? [{ label: "Buka Panduan Spotlight", command: "openTour" as const }] : []),
      ],
      suggestions: ["Tidak bisa login / lupa sandi", "APK diblokir Play Protect", "Cara pasang di iPhone"],
    }),
  },
];

export function generateBotReply(
  userMessage: string,
  options?: {
    inWorkspace?: boolean;
    workspace?: BotWorkspaceSnapshot | null;
    fxTable?: FxRateTable;
  },
): BotReply {
  const inWorkspace = Boolean(options?.inWorkspace);
  const raw = userMessage.trim();
  if (!raw) {
    return KNOWLEDGE_BASE[0].reply(inWorkspace);
  }

  // 1. Live currency conversion in chat (e.g. "100 USD ke IDR", "kurs SGD ke Rupiah")
  const fxReply = tryLiveFxQuery(raw, options?.fxTable);
  if (fxReply) return fxReply;

  // 2. Inline safe math expression (e.g. "hitung 150000 * 12")
  const mathReply = tryInlineMathQuery(raw);
  if (mathReply) return mathReply;

  const normalized = normalizeQuery(raw);

  // 3. Live personal finance query inside `/app`
  const wsReply = tryLiveWorkspaceQuery(normalized, options?.workspace);
  if (wsReply) return wsReply;

  // 4. Weighted intent scoring across full NUSARTA knowledge base
  let bestTopic: KnowledgeTopic | null = null;
  let bestScore = 0;

  for (const topic of KNOWLEDGE_BASE) {
    let score = 0;
    for (const [kw, weight] of topic.keywords) {
      if (normalized.includes(kw)) {
        score += weight;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 3) {
    return bestTopic.reply(inWorkspace);
  }

  // Helpful smart fallback
  return {
    topicId: "fallback",
    text: "Saya belum menangkap maksud pertanyaanmu secara spesifik, tapi saya bisa langsung bantu soal fitur dan kendala NUSARTA berikut:",
    bullets: [
      "Cara pakai: daftar, tambah akun bank/e-wallet, catat transaksi, budget 50/30/20, tantangan menabung, scan struk, kalkulator & kurs live.",
      "Solusi kendala: lupa PIN/sandi, tidak bisa login, saldo tidak cocok, pasang di iPhone, atau APK Play Protect.",
      "Hitung cepat di chat: ketik mis. \"100 USD ke IDR\" atau \"hitung 75000 * 4\".",
    ],
    actions: inWorkspace
      ? [
          { label: "Mulai Panduan Spotlight", command: "openTour" },
          { label: "Hubungi Dukungan", href: "/contact" },
        ]
      : [
          { label: "Buka Halaman Tutorial", href: "/how-it-works" },
          { label: "Hubungi Dukungan", href: "/contact" },
        ],
    suggestions: inWorkspace
      ? ["Cek saldo saya", "Cara mulai pakai NUSARTA", "Kurs 100 USD ke IDR", "Lapor keluhan"]
      : ["Cara mulai pakai NUSARTA", "Cara pasang di iPhone", "APK diblokir Play Protect", "Hubungi dukungan"],
  };
}
