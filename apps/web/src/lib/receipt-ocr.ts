import type { Category } from "./finance-types";
import { suggestCategory } from "./smart-categorizer";

export interface ParsedReceiptOcrResult {
  merchant: string;
  amount: number;
  dateIso: string | null;
  suggestedCategoryId: string | null;
  source: "qris" | "ocr-receipt";
  confidence: "high" | "medium";
}

const KNOWN_MERCHANTS: Array<[RegExp, string]> = [
  [/\bindomaret\b/i, "Indomaret"],
  [/\balfamart\b/i, "Alfamart"],
  [/\balfamidi\b/i, "Alfamidi"],
  [/\bsuper\s*indo\b/i, "Super Indo"],
  [/\bfamily\s*mart\b/i, "FamilyMart"],
  [/\blawson\b/i, "Lawson"],
  [/\bstarbucks\b/i, "Starbucks"],
  [/\bkopi\s*kenangan\b/i, "Kopi Kenangan"],
  [/\bfore\s*coffee\b/i, "Fore Coffee"],
  [/\bjanji\s*jiwa\b/i, "Janji Jiwa"],
  [/\bchatime\b/i, "Chatime"],
  [/\bmixue\b/i, "Mixue"],
  [/\bkfc\b/i, "KFC"],
  [/\bmcdonald|mcd\b/i, "McDonald's"],
  [/\bhokben\b/i, "HokBen"],
  [/\bsolaria\b/i, "Solaria"],
  [/\bpertamina|spbu\b/i, "SPBU Pertamina"],
  [/\bshell\b/i, "SPBU Shell"],
  [/\bapotek\s*k-?24\b/i, "Apotek K-24"],
  [/\bkimia\s*farma\b/i, "Apotek Kimia Farma"],
  [/\bguardian\b/i, "Guardian"],
  [/\bwatsons?\b/i, "Watsons"],
  [/\bgrab\b/i, "Grab"],
  [/\bgojek|gofood\b/i, "Gojek"],
  [/\bshopee\b/i, "Shopee"],
  [/\btokopedia\b/i, "Tokopedia"],
  [/\bpln\b/i, "PLN Listrik"],
  [/\bpdam\b/i, "PDAM Air"],
];

/**
 * Parses official EMVCo QRIS payloads (TLV format: tag 2 digits, len 2 digits, value).
 * Tag 59 = Merchant Name, Tag 60 = City, Tag 54 = Amount.
 */
export function parseQrisPayload(
  payload: string,
  categories: Category[],
): ParsedReceiptOcrResult | null {
  const clean = payload.trim();
  if (!clean.startsWith("000201") || clean.length < 24) return null;

  const tags = new Map<string, string>();
  let idx = 0;
  while (idx + 4 <= clean.length) {
    const tag = clean.slice(idx, idx + 2);
    const len = Number(clean.slice(idx + 2, idx + 4));
    if (!Number.isInteger(len) || len < 0 || idx + 4 + len > clean.length) break;
    const value = clean.slice(idx + 4, idx + 4 + len);
    tags.set(tag, value);
    idx += 4 + len;
  }

  const rawMerchant = tags.get("59")?.trim();
  if (!rawMerchant) return null;
  const city = tags.get("60")?.trim();
  const rawAmt = tags.get("54")?.trim();
  const amount = rawAmt && /^\d+(?:\.\d+)?$/.test(rawAmt) ? Math.round(Number(rawAmt)) : 0;

  const merchant = city ? `QRIS ${rawMerchant} (${city})` : `QRIS ${rawMerchant}`;
  const suggestedCategoryId = suggestCategory(rawMerchant, "expense", categories)?.id ?? null;

  return {
    merchant: merchant.slice(0, 64),
    amount,
    dateIso: null,
    suggestedCategoryId,
    source: "qris",
    confidence: "high",
  };
}

function extractNumberFromLine(line: string): number {
  // Match Indonesian/global currency numbers like 125.000, 48,500, 48.500,00, Rp 35.000
  const matches = line.match(/(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{3,8})/gi);
  if (!matches || matches.length === 0) return 0;
  const last = matches[matches.length - 1].replace(/^rp\.?\s*/i, "").trim();
  // Handle decimal cents like 45.000,00 or 45,000.00
  let normalized = last;
  if (/[.,]\d{2}$/.test(normalized) && normalized.length > 5) {
    normalized = normalized.slice(0, -3);
  }
  const digits = normalized.replace(/[.,\s]/g, "");
  const val = Number(digits);
  if (!Number.isFinite(val) || val < 100 || val > 500_000_000) return 0;
  return val;
}

function extractReceiptDate(text: string): string | null {
  const iso = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) {
    const [, y, m, d] = iso;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const dmy = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/);
  if (dmy) {
    const [, d, m, yRaw] = dmy;
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
    const monthNum = Number(m);
    const dayNum = Number(d);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
  }
  return null;
}

/**
 * Parses multi-line OCR text extracted from Indonesian or international cash register receipts:
 * extracts Merchant Name, Grand Total / Payment Amount, Receipt Date, and Best Category.
 */
export function parseIndonesianReceiptOcr(
  rawText: string,
  categories: Category[],
): ParsedReceiptOcrResult | null {
  const text = rawText.trim();
  if (!text) return null;

  // Check if raw text is an EMVCo QRIS string first
  const qris = parseQrisPayload(text, categories);
  if (qris) return qris;

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Detect merchant name
  let merchant = "";
  for (const [re, label] of KNOWN_MERCHANTS) {
    if (re.test(text)) {
      merchant = label;
      break;
    }
  }
  if (!merchant) {
    const candidate = lines.find(
      (l) =>
        l.length >= 3 &&
        l.length <= 42 &&
        !/^(pt\.|cv\.|npwp|jl\.|jalan|telp|hp|no\.|trx|kasir|tgl|tanggal|str|receipt|\d)/i.test(l) &&
        /[a-zA-Z]{3,}/.test(l),
    );
    merchant = candidate ? candidate.replace(/[^a-zA-Z0-9 &'-]/g, "").trim() : "Belanja Struk";
  }

  // 2. Detect grand total / payment line with highest priority
  const PRIORITY_TOTAL_PATTERNS = [
    /\b(grand\s*total|total\s*bayar|total\s*belanja|total\s*tagihan|jumlah\s*bayar|net\s*total)\b/i,
    /\b(total|subtotal|bayar|qris|debit|tunai|cash|amount\s*due)\b/i,
  ];

  let amount = 0;
  let confidence: "high" | "medium" = "medium";

  for (let p = 0; p < PRIORITY_TOTAL_PATTERNS.length && amount === 0; p++) {
    const re = PRIORITY_TOTAL_PATTERNS[p];
    // Scan from bottom up (receipt totals are usually near the bottom)
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (/\b(kembali|kembalian|change|diskon|discount|hemat|poin|point|ppn|tax)\b/i.test(line)) {
        continue;
      }
      if (re.test(line)) {
        const found = extractNumberFromLine(line);
        if (found > 0) {
          amount = found;
          confidence = p === 0 ? "high" : "medium";
          break;
        }
        // Sometimes the amount is on the very next line after "TOTAL"
        if (i + 1 < lines.length) {
          const nextFound = extractNumberFromLine(lines[i + 1]);
          if (nextFound > 0) {
            amount = nextFound;
            confidence = "high";
            break;
          }
        }
      }
    }
  }

  // Fallback: pick largest reasonable currency number on the receipt
  if (amount === 0) {
    let maxVal = 0;
    for (const line of lines) {
      if (/\b(npwp|telp|no\.|trx|id|ref|kembali|kembalian)\b/i.test(line)) continue;
      const v = extractNumberFromLine(line);
      if (v > maxVal) maxVal = v;
    }
    amount = maxVal;
  }

  if (amount <= 0) return null;

  const dateIso = extractReceiptDate(text);
  const suggestedCategoryId =
    suggestCategory(`${merchant} ${text.slice(0, 120)}`, "expense", categories)?.id ?? null;

  return {
    merchant: merchant || "Belanja Struk",
    amount,
    dateIso,
    suggestedCategoryId,
    source: "ocr-receipt",
    confidence,
  };
}
