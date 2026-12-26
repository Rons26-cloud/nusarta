/**
 * NUSARTA Smart Assistant Engine (2,000+ Q&A + Visual Tutorial Engine):
 * - Typo-tolerant Indonesian & English NLP matcher backed by 2,600+ indexed questions
 * - Attaches official NUSARTA tutorial images automatically when teaching features
 * - Live inline currency conversion (166 world currencies) & safe arithmetic evaluation
 * - Private in-browser personal finance answers when used inside `/app`
 * - Contextual quick-action deep-links (tabs, modals, spotlight tour, public routes)
 */

import { evaluateMathExpression } from "./calculator-engine";
import { formatCurrencyRate } from "./currency-input";
import { convertCurrency, getExchangeRate, type FxRateTable } from "./fx-rates";
import { formatIdr } from "./finance-api";
import {
  detectMentionedInstitution,
  getKnowledgeCatalog,
  getKnowledgeCatalogCount,
  KNOWLEDGE_TOPICS,
  type BotAction,
  type BotTutorialImage,
  type KnowledgeQuestionEntry,
  type KnowledgeTopicSpec,
} from "./chatbot-knowledge";

export type { BotAction, BotTutorialImage, KnowledgeQuestionEntry };
export { getKnowledgeCatalog, getKnowledgeCatalogCount };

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
  todayExpense?: number;
  todayTxCount?: number;
  weekExpense?: number;
  lastMonthExpense?: number;
  expenseDeltaPercent?: number | null;
  goalsSummary?: Array<{ name: string; current: number; target: number; remaining: number }>;
  upcomingBills?: Array<{ title: string; amount: number; urgencyLabel: string }>;
  workspaceName?: string;
  workspaceType?: string;
  workspaceCount?: number;
}

export interface BotReply {
  text: string;
  bullets?: string[];
  example?: string;
  images?: BotTutorialImage[];
  actions?: BotAction[];
  suggestions?: string[];
  topicId: string;
}

const SLANG_NORMALIZATIONS: Array<[RegExp, string]> = [
  [/\b(gmn|gmna|gimna|bgmn|bgm|gimana)\b/g, "bagaimana"],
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
  [/\b(ajarin|ajari|jelasin|jelaskan|tunjukin|tunjukkan)\b/g, "ajari"],
  [/\b(kucnci|kunci|terkunci|dikunci)\b/g, "dikunci"],
  [/\b(turoial|turotial|tutor)\b/g, "tutorial"],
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

  // If user explicitly asks "ajari/cara/grafik/ganti mata uang", let the visual guide answer unless they typed a concrete number+currency conversion
  const hasConcreteAmount = /\b\d+(?:[.,]\d+)?\s*(?:usd|sgd|myr|eur|gbp|jpy|sar|aud|cny|krw|thb|aed|idr|rp|rupiah|dolar|dollar|ringgit|riyal|yen|euro)\b/i.test(
    lower,
  );
  const asksHowTo = /\b(ajari|cara|bagaimana|fungsi|tutorial|panduan|ganti mata uang|grafik tren)\b/.test(
    normalizeQuery(raw),
  );
  if (asksHowTo && !hasConcreteAmount) return null;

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
      "Untuk melihat grafik tren 5H–5T (bergaya Google) dan 166 mata uang lainnya, buka menu Kalkulator → Kurs Online.",
    ],
    images: [
      {
        src: "/tutorials/guide-kalkulator-kurs.svg",
        stepBadge: "Kurs & Grafik",
        caption: "Buka menu Kalkulator → Kurs Online untuk grafik tren 5H–5T & 166 mata uang",
      },
    ],
    actions: [{ label: "Buka Kurs Online & Grafik", tab: "calculators", href: "/app" }],
    suggestions: ["Ajari fungsi kalkulator KPR", "Ajari cara ganti mata uang akun", "Cek saldo saya"],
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
    suggestions: ["100 USD ke IDR", "Ajari fungsi kalkulator 10 mode"],
  };
}

function tryLiveWorkspaceQuery(
  q: string,
  ws?: BotWorkspaceSnapshot | null,
): BotReply | null {
  if (!ws) return null;
  const fmt = (v: number, cur = ws.currency) => formatIdr(v, cur);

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
      suggestions: ["Ada budget yang hampir habis?", "Ajari fungsi budget 50/30/20"],
    };
  }

  if (/\b(budget hampir habis|status budget|cek budget|transaksi ganda|cek dobel|ada transaksi dobel)\b/.test(q)) {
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
      suggestions: ["Pengeluaran bulan ini berapa?", "Ajari cara edit transaksi"],
    };
  }

  // 5. Today & This Week spending breakdown
  if (
    /\b(hari ini habis|pengeluaran hari ini|belanja hari ini|transaksi hari ini|minggu ini berapa|pengeluaran minggu ini|belanja minggu ini)\b/.test(
      q,
    )
  ) {
    const todayExp = ws.todayExpense ?? 0;
    const todayCnt = ws.todayTxCount ?? 0;
    const weekExp = ws.weekExpense ?? 0;
    return {
      topicId: "ws-today-week",
      text: `Ringkasan belanja terbaru akun **${ws.displayName}**:`,
      bullets: [
        `Pengeluaran hari ini: **${fmt(todayExp)}** (${todayCnt} transaksi tercatat hari ini).`,
        `Total pengeluaran 7 hari terakhir: **${fmt(weekExp)}** (rata-rata ${fmt(Math.round(weekExp / 7))}/hari).`,
        `Total pengeluaran bulan ini: **${fmt(ws.monthExpense)}**.`,
      ],
      actions: [
        { label: "Catat Transaksi Baru", command: "addTransaction" },
        { label: "Lihat Riwayat Transaksi", tab: "transactions" },
      ],
      suggestions: ["Bandingkan bulan ini vs bulan lalu", "Tagihan saya yang jatuh tempo?"],
    };
  }

  // 6b. Enterprise Tax Estimator (PPN 11%/12% & PPh Final UMKM 0.5%)
  if (
    /\b(pajak|ppn|pph|faktur pajak|estimasi pajak|pajak umkm|tax center|kewajiban pajak)\b/.test(q)
  ) {
    const rev = ws.monthIncome;
    const pphUmkm = Math.round(rev * 0.005);
    const ppn11 = Math.round(rev * 0.11);
    return {
      topicId: "ws-enterprise-tax",
      text: `Estimasi pajak berdasarkan pemasukan bulan ini (${fmt(rev)}) pada ruang kerja **${ws.workspaceName ?? ws.displayName}**:`,
      bullets: [
        `Estimasi **PPh Final UMKM (0,5%)**: **${fmt(pphUmkm)}** / bulan (PP 55/2022 untuk omzet UMKM).`,
        `Estimasi **PPN Keluaran (11%)** jika PKP: **${fmt(ppn11)}** (tarif dapat dikonfigurasi 11% / 12% di Tax Center).`,
        "Seluruh tarif & transaksi pajak dapat disesuaikan dan diaudit di menu **TAX → Manajemen Pajak**.",
      ],
      actions: [
        { label: "Buka Tax Center", tab: "tax" },
        { label: "Buka Laporan Keuangan", tab: "reports" },
      ],
      suggestions: ["Analisis laba rugi & runway bisnis", "Cara hubungkan DANA / BCA aman?"],
    };
  }

  // 6c. Enterprise CFO Accounting, Profit/Loss & Cash Runway Analysis
  if (
    /\b(laba rugi|neraca|buku besar|jurnal|double entry|runway|burn rate|profit|rugi bulan ini|arus kas bisnis)\b/.test(
      q,
    )
  ) {
    const netProfit = ws.monthIncome - ws.monthExpense;
    const marginPct = ws.monthIncome > 0 ? Math.round((netProfit / ws.monthIncome) * 100) : 0;
    const runwayMonths =
      ws.monthExpense > 0 ? Number((ws.totalBalance / ws.monthExpense).toFixed(1)) : null;
    return {
      topicId: "ws-enterprise-accounting",
      text: `Analisis Akuntansi & Laba Rugi cepat untuk **${ws.workspaceName ?? ws.displayName}**:`,
      bullets: [
        `Laba / (Rugi) Bersih bulan ini: **${netProfit >= 0 ? "+" : "-"}${fmt(Math.abs(netProfit))}** (margin ${marginPct}%).`,
        runwayMonths !== null
          ? `Ketahanan Kas (*Cash Runway*): **±${runwayMonths} bulan** pada pola pengeluaran saat ini (${fmt(ws.monthExpense)}/bulan).`
          : "Belum ada pengeluaran tercatat bulan ini untuk menghitung Cash Runway.",
        "Jurnal umum double-entry, Trial Balance, Laba Rugi, dan Neraca (Aset = Kewajiban + Ekuitas) tersedia di menu **ACCOUNTING**.",
      ],
      actions: [
        { label: "Buka Akuntansi Double-Entry", tab: "accounting" },
        { label: "Buka Enterprise ERP", tab: "business" },
      ],
      suggestions: ["Hitung estimasi pajak PPh UMKM", "Skor kesehatan keuangan saya?"],
    };
  }

  // 6d. Enterprise NUSARTA Connect & Zero-PIN Safe Transfer Guidance
  if (
    /\b(nusarta connect|hubungkan dana|hubungkan bca|koneksi bank|transfer aman|bukti transaksi|rekonsiliasi mutasi|webhook)\b/.test(
      q,
    )
  ) {
    return {
      topicId: "ws-enterprise-connect",
      text: "Panduan integrasi **NUSARTA CONNECT** (Bank & E-Wallet Resmi / Sandbox):",
      bullets: [
        "Mendukung katalog DANA, GoPay, OVO, ShopeePay, BCA, Mandiri, BRI, dan BNI via protokol SNAP BI / OAuth 2.0.",
        "**Keamanan Mutlak**: NUSARTA tidak pernah meminta atau menyimpan PIN ATM, PIN m-Banking, PIN DANA, password bank, atau OTP.",
        "Menampilkan **Dual Balance** (Provider Balance vs NUSARTA Ledger Balance), Bukti Transaksi resmi (Download/Share/Print), dan Rekonsiliasi CSV anti-duplikat.",
      ],
      actions: [{ label: "Buka NUSARTA Connect", tab: "hub" }],
      suggestions: ["Analisis laba rugi & runway bisnis", "Hitung estimasi pajak PPh UMKM"],
    };
  }

  // 6. Month-over-Month spending comparison
  if (
    /\b(bandingkan bulan|dibanding bulan lalu|bulan lalu|lebih boros|lebih hemat|perbandingan bulan|naik atau turun)\b/.test(
      q,
    )
  ) {
    const lastExp = ws.lastMonthExpense ?? 0;
    const diff = ws.monthExpense - lastExp;
    const deltaPct = ws.expenseDeltaPercent;
    const verdict =
      lastExp <= 0
        ? "Belum ada catatan pengeluaran di bulan lalu sebagai pembanding."
        : diff > 0
          ? `Bulan ini lebih tinggi **+${fmt(diff)}** (${deltaPct !== null && deltaPct !== undefined ? `+${deltaPct}%` : ""}) dibanding bulan lalu.`
          : diff < 0
            ? `Keren! Bulan ini lebih hemat **${fmt(Math.abs(diff))}** (${deltaPct !== null && deltaPct !== undefined ? `${deltaPct}%` : ""}) dibanding bulan lalu.`
            : "Pengeluaran bulan ini persis sama dengan bulan lalu.";
    return {
      topicId: "ws-mom",
      text: `Perbandingan pengeluaran **${ws.displayName}** bulan ini vs bulan lalu:`,
      bullets: [
        `Pengeluaran bulan ini: **${fmt(ws.monthExpense)}**`,
        `Pengeluaran bulan lalu: **${fmt(lastExp)}**`,
        verdict,
      ],
      actions: [
        { label: "Lihat Perbandingan Lengkap di Laporan", tab: "reports" },
        { label: "Atur Budget 50/30/20", tab: "budgets" },
      ],
      suggestions: ["Hari ini habis berapa?", "Skor kesehatan keuangan saya?"],
    };
  }

  // 7. Active Goals ETA & Monthly Saving Simulator
  if (
    /\b(kapan target|berapa bulan lagi|kalau nabung|progres tujuan saya|status target saya|target tabungan saya)\b/.test(
      q,
    )
  ) {
    const goals = ws.goalsSummary ?? [];
    // Parse optional monthly saving pace from query (e.g. "kalau nabung 1 juta", "500 ribu", "2000000")
    let monthlyPace = Math.max(0, ws.monthIncome - ws.monthExpense);
    const paceMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb|k)?\b/);
    if (paceMatch && /\b(nabung|menabung|sisihkan|per bulan|sebulan)\b/.test(q)) {
      const n = Number(paceMatch[1].replace(",", "."));
      const u = (paceMatch[2] ?? "").toLowerCase();
      if (Number.isFinite(n) && n > 0) {
        if (u === "juta" || u === "jt") monthlyPace = Math.round(n * 1_000_000);
        else if (u === "ribu" || u === "rb" || u === "k") monthlyPace = Math.round(n * 1_000);
        else if (n >= 10_000) monthlyPace = Math.round(n);
      }
    }

    if (goals.length === 0) {
      return {
        topicId: "ws-goals-eta",
        text: "Kamu belum membuat Tujuan Keuangan aktif. Yuk buat target pertamamu agar NUSARTA bisa menghitung estimasi waktu tercapainya!",
        bullets: [
          "Buka menu Tujuan → Tambah Tujuan (misal Dana Darurat Rp 10.000.000 atau DP Rumah).",
          "Atau mulai dari Papan Tantangan Menabung 30 Hari / 52 Minggu.",
        ],
        actions: [{ label: "Buat Tujuan Keuangan", tab: "goals" }],
        suggestions: ["Ajari fungsi budget 50/30/20", "Cek saldo saya"],
      };
    }

    const goalBullets = goals.slice(0, 4).map((g) => {
      const pct = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
      if (g.remaining <= 0) {
        return `**${g.name}**: Tercapai 100% (${fmt(g.current)})!`;
      }
      const monthsText =
        monthlyPace > 0
          ? `≈ **${Math.ceil(g.remaining / monthlyPace)} bulan lagi** (dengan nabung ${fmt(monthlyPace)}/bln)`
          : "isi pemasukan/setoran bulanan untuk estimasi waktu";
      return `**${g.name}**: ${pct}% terkumpul (kurang ${fmt(g.remaining)}) → ${monthsText}.`;
    });

    return {
      topicId: "ws-goals-eta",
      text: `Simulasi estimasi tercapainya **${goals.length} Tujuan Keuangan** aktif milik ${ws.displayName}:`,
      bullets: goalBullets,
      actions: [{ label: "Buka Menu Tujuan & Tantangan", tab: "goals" }],
      suggestions: ["Pengeluaran bulan ini berapa?", "Bandingkan bulan ini vs bulan lalu"],
    };
  }

  // 8. Upcoming Due Bills & Recurring Schedules
  if (
    /\b(tagihan jatuh tempo|tagihan saya|jadwal rutin saya|apa yang harus dibayar|hutang jatuh tempo|tagihan besok)\b/.test(
      q,
    )
  ) {
    const bills = ws.upcomingBills ?? [];
    return {
      topicId: "ws-upcoming-bills",
      text:
        bills.length > 0
          ? `Ada **${bills.length} tagihan/jadwal** yang jatuh tempo hari ini, besok (H-1), atau terlewat:`
          : "Aman! Tidak ada tagihan rutin atau hutang yang jatuh tempo hari ini maupun besok (H-1).",
      bullets:
        bills.length > 0
          ? bills
              .slice(0, 5)
              .map((b) => `**${b.title}** — ${fmt(b.amount)} (${b.urgencyLabel})`)
          : [
              "Kamu bisa menambah jadwal rutin (gaji, kos, Wi-Fi, listrik) di menu Hutang & Tagihan.",
              "Aktifkan Pengingat Harian & H-1 di menu Pengaturan agar selalu diingatkan otomatis.",
            ],
      actions: [
        { label: "Buka Hutang & Tagihan", tab: "debts" },
        { label: "Atur Pengingat H-1", tab: "settings" },
      ],
      suggestions: ["Cek saldo saya", "Hari ini habis berapa?"],
    };
  }

  return null;
}

const STOP_WORDS = new Set([
  "di",
  "ke",
  "dari",
  "yang",
  "dan",
  "atau",
  "untuk",
  "dengan",
  "pada",
  "ini",
  "itu",
  "saya",
  "aku",
  "kamu",
  "apa",
  "ada",
  "bisa",
  "mau",
  "tolong",
  "bantu",
  "dong",
  "ya",
  "nih",
  "cara",
  "bagaimana",
  "ajari",
  "fungsi",
  "nusarta",
]);

/** Fast search across 2,600+ indexed questions for live autocomplete & smart matching */
export function searchKnowledgeQuestions(rawQuery: string, limit = 6): KnowledgeQuestionEntry[] {
  const norm = normalizeQuery(rawQuery);
  if (norm.length < 2) return [];
  const allTokens = norm.split(" ").filter((t) => t.length >= 2);
  const meaningful = allTokens.filter((t) => !STOP_WORDS.has(t));
  const tokens = meaningful.length > 0 ? meaningful : allTokens;
  if (tokens.length === 0) return [];

  const catalog = getKnowledgeCatalog();
  const scored: Array<{ entry: KnowledgeQuestionEntry; score: number }> = [];

  for (const entry of catalog) {
    let score = 0;
    if (entry.normalized === norm) {
      score += 50;
    } else if (entry.normalized.includes(norm)) {
      score += 18;
    }
    let matchedTokens = 0;
    for (const tok of tokens) {
      if (entry.normalized.includes(tok)) {
        matchedTokens++;
        score += tok.length >= 5 ? 5 : 3;
      }
    }
    if (matchedTokens === tokens.length && tokens.length >= 2) {
      score += 8;
    }
    if (score >= 4) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.question.length - b.entry.question.length);

  // Deduplicate by topic for diverse helpful autocomplete suggestions (max 2 per topic)
  const perTopic = new Map<string, number>();
  const results: KnowledgeQuestionEntry[] = [];
  for (const item of scored) {
    const count = perTopic.get(item.entry.topicId) ?? 0;
    if (count >= 2 && scored.length > limit) continue;
    perTopic.set(item.entry.topicId, count + 1);
    results.push(item.entry);
    if (results.length >= limit) break;
  }
  return results;
}

function formatTopicReply(
  topic: KnowledgeTopicSpec,
  inWorkspace: boolean,
  institution?: string,
): BotReply {
  return {
    topicId: topic.id,
    text: topic.summary(inWorkspace, institution),
    bullets: topic.steps(inWorkspace, institution),
    example: topic.example,
    images: topic.images,
    actions: topic.actions(inWorkspace),
    suggestions: topic.suggestions(inWorkspace),
  };
}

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
    return formatTopicReply(KNOWLEDGE_TOPICS[0], inWorkspace);
  }

  // 0. Instant friendly ping / casual greeting (e.g. "p", "pp", "oi", "bot", "min")
  if (/^(p+|oi+|woy|bot|min|admin|kak|bang|bro|gan|sis)$/i.test(raw)) {
    const pingTopic = KNOWLEDGE_TOPICS.find((t) => t.id === "casual-thanks-ping") ?? KNOWLEDGE_TOPICS[0];
    return formatTopicReply(pingTopic, inWorkspace);
  }

  // 1. Live currency conversion in chat (e.g. "100 USD ke IDR", "50 SGD berapa rupiah")
  const fxReply = tryLiveFxQuery(raw, options?.fxTable);
  if (fxReply) return fxReply;

  // 2. Inline safe math expression (e.g. "hitung 150000 * 4")
  const mathReply = tryInlineMathQuery(raw);
  if (mathReply) return mathReply;

  const normalized = normalizeQuery(raw);
  const institution = detectMentionedInstitution(raw);

  // 3. Live personal finance query inside `/app`
  const wsReply = tryLiveWorkspaceQuery(normalized, options?.workspace);
  if (wsReply) return wsReply;

  // 4. Weighted intent scoring across all topics + 2,600+ indexed catalog boost
  const topicScores = new Map<string, number>();
  for (const topic of KNOWLEDGE_TOPICS) {
    let score = 0;
    for (const [kw, weight] of topic.keywords) {
      if (normalized.includes(kw)) {
        score += weight;
      }
    }
    topicScores.set(topic.id, score);
  }

  // Boost from specific bank/e-wallet mention if user asks about connecting/adding/syncing
  if (institution) {
    const wantsAutoNotif = /\b(notif|notifikasi|otomatis|auto|play protect|apk)\b/.test(normalized);
    const wantsPaste = /\b(tempel|web|iphone|struk|qris)\b/.test(normalized);
    const targetId = wantsAutoNotif
      ? "android-apk-playprotect"
      : wantsPaste
        ? "scan-receipt-import"
        : "accounts-pockets";
    topicScores.set(targetId, (topicScores.get(targetId) ?? 0) + 5);
  }

  // Boost from 2,600+ question catalog match when keyword score is uncertain
  const catalogHits = searchKnowledgeQuestions(raw, 3);
  if (catalogHits.length > 0) {
    const topHit = catalogHits[0];
    const queryTokens = normalized
      .split(" ")
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
    const matchedMeaningful = queryTokens.filter((t) => topHit.normalized.includes(t)).length;
    if (matchedMeaningful >= 2 || topHit.normalized === normalized) {
      topicScores.set(topHit.topicId, (topicScores.get(topHit.topicId) ?? 0) + 4);
    } else if (queryTokens.length === 1 && matchedMeaningful === 1 && queryTokens[0].length >= 4) {
      topicScores.set(topHit.topicId, (topicScores.get(topHit.topicId) ?? 0) + 3);
    }
  }

  let bestTopic: KnowledgeTopicSpec | null = null;
  let bestScore = 0;
  for (const topic of KNOWLEDGE_TOPICS) {
    const sc = topicScores.get(topic.id) ?? 0;
    if (sc > bestScore) {
      bestScore = sc;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 3) {
    return formatTopicReply(bestTopic, inWorkspace, institution);
  }

  // Helpful smart fallback with tutorial gallery preview
  return {
    topicId: "fallback",
    text: `Saya belum menangkap maksud pertanyaanmu secara spesifik, tapi saya punya **${getKnowledgeCatalogCount().toLocaleString("id-ID")}+ panduan tanya-jawab bergambar** tentang NUSARTA. Coba ketik salah satu topik berikut:`,
    bullets: [
      "Ajari fungsi: daftar, tambah akun bank/e-wallet, catat transaksi, scan foto struk, budget 50/30/20, tantangan menabung, jadwal rutin, split bill, kalkulator & kurs live.",
      "Solusi kendala: lupa PIN/kata sandi, error JWT, saldo tidak cocok, pasang di iPhone, atau APK Play Protect 6 langkah bergambar.",
      "Hitung cepat langsung di chat: ketik mis. \"100 USD ke IDR\" atau \"hitung 75000 * 4\".",
    ],
    images: [
      {
        src: "/hero.webp",
        stepBadge: "Panduan NUSARTA",
        caption: "Ketuk topik di bawah atau ketik 'Ajari fungsi ...' untuk melihat panduan bergambar",
      },
    ],
    actions: inWorkspace
      ? [
          { label: "Mulai Panduan Spotlight (?)", command: "openTour" },
          { label: "Hubungi Dukungan", href: "/contact" },
        ]
      : [
          { label: "Buka Halaman Tutorial", href: "/how-it-works" },
          { label: "Hubungi Dukungan", href: "/contact" },
        ],
    suggestions: inWorkspace
      ? [
          "Cek saldo saya",
          "Ajari cara mulai pakai NUSARTA",
          "Ajari pasang APK Auto-Notif",
          "Ajari fungsi kalkulator & kurs",
        ]
      : [
          "Ajari cara mulai pakai NUSARTA",
          "Ajari cara pasang di iPhone",
          "Ajari pasang APK Auto-Notif Play Protect",
          "Ajari fungsi budget 50/30/20",
        ],
  };
}
