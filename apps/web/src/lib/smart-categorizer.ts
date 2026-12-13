import type { Category } from "./finance-types";

interface Rule {
  kind: "income" | "expense";
  keywords: string[];
  categoryPatterns: string[];
}

const CATEGORY_RULES: Rule[] = [
  // Income
  {
    kind: "income",
    keywords: ["gaji", "salary", "payroll", "upah", "honor"],
    categoryPatterns: ["gaji", "salary"],
  },
  {
    kind: "income",
    keywords: ["bisnis", "usaha", "penjualan", "omzet", "invoice", "freelance", "proyek", "project"],
    categoryPatterns: ["bisnis", "business", "usaha"],
  },
  {
    kind: "income",
    keywords: ["bonus", "hadiah", "gift", "thr", "cashback", "dividen", "bunga", "reward"],
    categoryPatterns: ["bonus", "hadiah", "gift"],
  },
  // Expense
  {
    kind: "expense",
    keywords: [
      "makan", "minum", "kopi", "coffee", "cafe", "resto", "warung", "bakso", "mie", "nasi",
      "gofood", "grabfood", "shopeefood", "starbucks", "kenangan", "fore", "mcd", "kfc",
      "hokben", "mixue", "chatime", "warteg", "sate", "ayam", "sarapan", "lunch", "dinner",
    ],
    categoryPatterns: ["makan", "food", "dining"],
  },
  {
    kind: "expense",
    keywords: [
      "gojek", "grab", "goride", "gocar", "grabcar", "grabbike", "maxim", "indrive",
      "bensin", "pertamina", "pertalite", "pertamax", "shell", "spbu", "tol", "parkir",
      "krl", "mrt", "lrt", "transjakarta", "tj", "kai", "kereta", "bus", "ojek", "taksi", "bluebird",
    ],
    categoryPatterns: ["transport"],
  },
  {
    kind: "expense",
    keywords: [
      "indomaret", "alfamart", "alfamidi", "superindo", "hypermart", "transmart", "tokopedia",
      "shopee", "lazada", "blibli", "bukalapak", "uniqlo", "zara", "belanja", "mall", "baju", "sepatu",
    ],
    categoryPatterns: ["belanja", "shopping"],
  },
  {
    kind: "expense",
    keywords: [
      "pln", "listrik", "token", "pdam", "air", "telkomsel", "indosat", "xl", "tri", "smartfren",
      "by.u", "pulsa", "paket data", "kuota", "indihome", "biznet", "firstmedia", "myrepublic",
      "wifi", "internet", "tagihan", "gas", "pgn",
    ],
    categoryPatterns: ["tagihan", "utilit"],
  },
  {
    kind: "expense",
    keywords: ["kos", "kost", "kontrakan", "sewa rumah", "kpr", "cicilan rumah", "ipl", "rent"],
    categoryPatterns: ["tempat tinggal", "housing", "rent"],
  },
  {
    kind: "expense",
    keywords: [
      "dokter", "rumah sakit", "klinik", "apotek", "kimia farma", "k24", "halodoc", "alodokter",
      "obat", "vitamin", "bpjs", "kesehatan", "gigi", "lab",
    ],
    categoryPatterns: ["kesehatan", "health"],
  },
  {
    kind: "expense",
    keywords: [
      "kursus", "buku", "udemy", "coursera", "sekolah", "kuliah", "spp", "ukt", "les",
      "pendidikan", "seminar", "workshop",
    ],
    categoryPatterns: ["pendidikan", "education"],
  },
  {
    kind: "expense",
    keywords: [
      "bioskop", "xxi", "cgv", "cinepolis", "konser", "tiket", "game", "steam", "playstation",
      "nintendo", "karaoke", "wisata", "hiburan", "bowling",
    ],
    categoryPatterns: ["hiburan", "entertainment"],
  },
  {
    kind: "expense",
    keywords: [
      "netflix", "spotify", "youtube", "disney", "icloud", "google one", "chatgpt", "canva",
      "langganan", "subscription", "vidio", "viu", "prime video",
    ],
    categoryPatterns: ["langganan", "subscription"],
  },
  {
    kind: "expense",
    keywords: ["hotel", "pesawat", "garuda", "lion", "airasia", "traveloka", "tiket.com", "agoda", "airbnb"],
    categoryPatterns: ["travel", "hiburan"],
  },
  {
    kind: "expense",
    keywords: ["asuransi", "prudential", "allianz", "axa", "manulife", "insurance"],
    categoryPatterns: ["asuransi", "insurance"],
  },
];

export function suggestCategory(
  text: string,
  kind: "income" | "expense",
  categories: Category[],
): Category | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  const eligible = categories.filter((c) => !c.is_archived && c.kind === kind);
  if (eligible.length === 0) return null;

  // Direct category name mention first
  for (const cat of eligible) {
    if (normalized.includes(cat.name.toLowerCase())) {
      return cat;
    }
  }

  for (const rule of CATEGORY_RULES) {
    if (rule.kind !== kind) continue;
    const hit = rule.keywords.some((kw) => normalized.includes(kw));
    if (!hit) continue;
    const matched = eligible.find((cat) =>
      rule.categoryPatterns.some((pat) => cat.name.toLowerCase().includes(pat)),
    );
    if (matched) return matched;
  }

  return null;
}

export interface ParsedCsvRow {
  rowIndex: number;
  dateIso: string;
  title: string;
  amount: number;
  kind: "income" | "expense";
  note: string;
  suggestedCategoryId: string | null;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseFlexibleAmount(raw: string): number {
  const cleaned = raw
    .replace(/rp/gi, "")
    .replace(/idr/gi, "")
    .replace(/\s+/g, "")
    .trim();
  if (!cleaned) return 0;

  const isNegative = cleaned.startsWith("-") || cleaned.startsWith("(");
  const digitsOnly = cleaned.replace(/[()+-]/g, "");

  // Handle Indonesian "150.000,00" or "150.000" vs US "150,000.00"
  let normalized = digitsOnly;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(digitsOnly)) {
    normalized = digitsOnly.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(digitsOnly)) {
    normalized = digitsOnly.replace(/,/g, "");
  } else {
    normalized = digitsOnly.replace(",", ".");
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return isNegative ? -Math.abs(parsed) : parsed;
}

export function parseFlexibleDate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return new Date().toISOString();

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/.exec(trimmed);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    const yearRaw = Number(dmy[3]);
    const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
    const d = new Date(Date.UTC(year, month, day, 12, 0, 0));
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }

  const direct = Date.parse(trimmed);
  if (Number.isFinite(direct)) return new Date(direct).toISOString();
  return new Date().toISOString();
}

export function parseCsvTransactions(
  csvText: string,
  categories: Category[],
): ParsedCsvRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];

  const delimiter =
    (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  const headers = splitCsvLine(lines[0], delimiter).map((h) => h.toLowerCase());
  const findCol = (patterns: string[]) =>
    headers.findIndex((h) => patterns.some((p) => h.includes(p)));

  const dateIdx = findCol(["tanggal", "date", "waktu", "tgl"]);
  const titleIdx = findCol(["judul", "keterangan", "deskripsi", "description", "merchant", "nama", "title", "uraian"]);
  const amountIdx = findCol(["jumlah", "nominal", "amount", "nilai", "mutasi", "total"]);
  const kindIdx = findCol(["jenis", "tipe", "type", "kind", "db/cr", "posisi"]);
  const noteIdx = findCol(["catatan", "note", "memo"]);

  const resolvedTitle = titleIdx >= 0 ? titleIdx : Math.min(1, headers.length - 1);
  const resolvedAmount = amountIdx >= 0 ? amountIdx : headers.length - 1;

  const rows: ParsedCsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const rawAmount = cols[resolvedAmount] ?? "";
    const signedAmount = parseFlexibleAmount(rawAmount);
    if (signedAmount === 0) continue;

    const rawKind = kindIdx >= 0 ? (cols[kindIdx] ?? "").toLowerCase() : "";
    let kind: "income" | "expense";
    if (
      rawKind.includes("in") ||
      rawKind.includes("masuk") ||
      rawKind.includes("cr") ||
      rawKind.includes("kredit") ||
      rawKind.includes("credit")
    ) {
      kind = "income";
    } else if (
      rawKind.includes("ex") ||
      rawKind.includes("keluar") ||
      rawKind.includes("db") ||
      rawKind.includes("debit")
    ) {
      kind = "expense";
    } else {
      kind = signedAmount < 0 ? "expense" : "expense";
      if (rawAmount.trim().startsWith("+")) kind = "income";
    }

    const title = (cols[resolvedTitle] ?? "").trim() || `Transaksi Impor #${i}`;
    const note = noteIdx >= 0 ? (cols[noteIdx] ?? "").trim() : "";
    const dateIso = dateIdx >= 0 ? parseFlexibleDate(cols[dateIdx] ?? "") : new Date().toISOString();
    const suggested = suggestCategory(`${title} ${note}`, kind, categories);

    rows.push({
      rowIndex: i,
      dateIso,
      title,
      amount: Math.abs(signedAmount),
      kind,
      note,
      suggestedCategoryId: suggested?.id ?? null,
    });
  }

  return rows;
}

export interface ParsedBankNotif {
  institution: string;
  kind: "income" | "expense";
  amount: number;
  title: string;
  suggestedCategoryId: string | null;
  suggestedCategoryName: string;
  detectedBalance: number | null;
}

const BANK_KEYWORDS: Array<{ name: string; keys: string[] }> = [
  { name: "blu by BCA", keys: ["blu by bca", "blubca"] },
  { name: "BCA", keys: ["bca", "mybca", "m-bca", "flazz"] },
  { name: "Mandiri", keys: ["mandiri", "livin"] },
  { name: "BRI", keys: ["bri", "brimo"] },
  { name: "BNI", keys: ["bni", "wondr"] },
  { name: "BSI", keys: ["bsi", "byond"] },
  { name: "SeaBank", keys: ["seabank", "sea bank"] },
  { name: "Bank Jago", keys: ["jago"] },
  { name: "CIMB Niaga", keys: ["cimb", "octo"] },
  { name: "Jenius", keys: ["jenius", "btpn"] },
  { name: "HSBC", keys: ["hsbc"] },
  { name: "Maybank", keys: ["maybank"] },
  { name: "Permata", keys: ["permata"] },
  { name: "Danamon", keys: ["danamon"] },
  { name: "OCBC", keys: ["ocbc"] },
  { name: "BTN", keys: ["btn"] },
  { name: "Allo Bank", keys: ["allo"] },
  { name: "GoPay", keys: ["gopay", "gojek"] },
  { name: "OVO", keys: ["ovo"] },
  { name: "DANA", keys: ["dana"] },
  { name: "ShopeePay", keys: ["shopeepay", "shopee"] },
  { name: "LinkAja", keys: ["linkaja", "link aja"] },
  { name: "DOKU", keys: ["doku"] },
  { name: "AstraPay", keys: ["astrapay"] },
  { name: "Flip", keys: ["flip"] },
];

const INCOME_NOTIF_HINTS = [
  "transfer masuk",
  "dana masuk",
  "uang masuk",
  "diterima",
  "menerima",
  "kredit",
  "cashback",
  "gaji",
  "top up masuk",
  "masuk sebesar",
];

export function parseBankNotificationText(
  rawText: string,
  categories: Category[],
): ParsedBankNotif | null {
  const clean = rawText.trim();
  if (!clean) return null;
  if (/\b(otp|kode verifikasi|verification code|jangan berikan)\b/i.test(clean)) {
    return null;
  }

  const balanceMatch = clean.match(
    /(?:saldo(?:\s+akhir|\s+anda)?|sisa\s+saldo)\s*[:\-]?\s*(?:rp\.?|idr)\s*([0-9][0-9.,]*)/i,
  );
  const detectedBalance = balanceMatch ? Math.abs(parseFlexibleAmount(balanceMatch[1])) : null;

  const balanceStart = balanceMatch?.index ?? -1;
  const balanceEnd = balanceMatch ? balanceStart + balanceMatch[0].length : -1;

  let txAmount: number | null = null;
  const moneyRegex = /(?:rp\.?|idr)\s*([0-9][0-9.,]*)/gi;
  let match: RegExpExecArray | null;
  while ((match = moneyRegex.exec(clean)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (balanceStart >= 0 && start >= balanceStart && end <= balanceEnd) {
      continue;
    }
    const val = Math.abs(parseFlexibleAmount(match[1]));
    if (val > 0) {
      txAmount = val;
      break;
    }
  }
  if (!txAmount) return null;

  const lower = clean.toLowerCase();
  const kind: "income" | "expense" = INCOME_NOTIF_HINTS.some((k) => lower.includes(k))
    ? "income"
    : "expense";

  const institution =
    BANK_KEYWORDS.find((b) => b.keys.some((k) => lower.includes(k)))?.name ?? "Bank / E-Wallet";

  const suggested = suggestCategory(clean, kind, categories);
  const compact = clean.replace(/\s+/g, " ");
  const title = compact.length <= 56 ? compact : `${compact.slice(0, 53)}...`;

  return {
    institution,
    kind,
    amount: txAmount,
    title,
    suggestedCategoryId: suggested?.id ?? null,
    suggestedCategoryName:
      suggested?.name ?? (kind === "income" ? "Pemasukan Lainnya" : "Pengeluaran Lainnya"),
    detectedBalance,
  };
}
