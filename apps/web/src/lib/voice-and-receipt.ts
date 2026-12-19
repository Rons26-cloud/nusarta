import type { Account, Category, TransactionKind } from "./finance-types";
import { suggestCategory } from "./smart-categorizer";

export interface ParsedVoiceTransaction {
  kind: TransactionKind;
  amount: number;
  title: string;
  accountId: string | null;
  categoryId: string | null;
}

const INCOME_KEYWORDS =
  /\b(terima|dapat|dapet|gaji|bonus|masuk|pemasukan|jual|penjualan|profit|komisi|transfer masuk|received|salary|income|earned)\b/i;
const TRANSFER_KEYWORDS = /\b(pindah saldo|transfer ke|pindah ke|top up|topup)\b/i;

/**
 * Parses spoken Indonesian or English amounts:
 * "32 ribu" -> 32000, "1,5 juta" -> 1500000, "250rb" -> 250000, "50k" -> 50000, "25.000" -> 25000
 */
export function parseSpokenAmount(text: string): number {
  const lower = text.toLowerCase().replace(/rp\.?\s*/g, "");

  // Match scaled numbers like "1,5 juta", "2.5 jt", "32 ribu", "250rb", "50k"
  const scaled = lower.match(
    /(\d+(?:[.,]\d+)?)\s*(miliar|milyar|juta|jt|ribu|rb|k|million|thousand)\b/i,
  );
  if (scaled) {
    const rawNum = Number(scaled[1].replace(",", "."));
    const unit = scaled[2].toLowerCase();
    if (Number.isFinite(rawNum) && rawNum > 0) {
      if (unit === "miliar" || unit === "milyar") return Math.round(rawNum * 1_000_000_000);
      if (unit === "juta" || unit === "jt" || unit === "million") {
        return Math.round(rawNum * 1_000_000);
      }
      return Math.round(rawNum * 1_000);
    }
  }

  // Match plain formatted numbers like "50.000", "1,250,000", or "25000"
  const plain = lower.match(/\b(\d{1,3}(?:[.,]\d{3})+|\d+(?:\.\d{1,2})?)\b/);
  if (plain) {
    const raw = plain[1];
    if (/^\d{1,3}(?:[.,]\d{3})+$/.test(raw)) {
      const cleaned = Number(raw.replace(/[.,]/g, ""));
      if (Number.isFinite(cleaned) && cleaned > 0) return cleaned;
    }
    const parsed = Number(raw.replace(",", "."));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  return 0;
}

export function parseVoiceTransaction(
  transcript: string,
  accounts: Account[],
  categories: Category[],
): ParsedVoiceTransaction | null {
  const clean = transcript.trim();
  if (!clean) return null;

  const amount = parseSpokenAmount(clean);
  if (amount <= 0) return null;

  const kind: TransactionKind = TRANSFER_KEYWORDS.test(clean)
    ? "transfer"
    : INCOME_KEYWORDS.test(clean)
      ? "income"
      : "expense";

  // Match mentioned account name
  const lower = clean.toLowerCase();
  const matchedAccount = accounts.find((acc) => {
    if (acc.is_archived) return false;
    const n = (acc.display_name || acc.name).toLowerCase();
    return n.length >= 2 && lower.includes(n);
  });

  // Clean up title by removing raw amount phrases & prepositions
  const titleRaw = clean
    .replace(/\b(rp\.?\s*)?\d+(?:[.,]\d+)*\s*(miliar|milyar|juta|jt|ribu|rb|k|rupiah|dollar|dollars|usd|idr)?\b/gi, "")
    .replace(/\b(pakai|pake|lewat|via|dari|masuk|ke|using|with)\s+\w+/gi, (m) => {
      if (matchedAccount && m.toLowerCase().includes(matchedAccount.name.toLowerCase())) {
        return "";
      }
      return m;
    })
    .replace(/\s+/g, " ")
    .trim();

  const title =
    titleRaw.length >= 2
      ? titleRaw.charAt(0).toUpperCase() + titleRaw.slice(1)
      : kind === "income"
        ? "Pemasukan"
        : "Pengeluaran";

  const categoryId =
    kind === "transfer" ? null : (suggestCategory(title, kind, categories)?.id ?? null);

  return {
    kind,
    amount,
    title: title.slice(0, 80),
    accountId: matchedAccount?.id ?? null,
    categoryId,
  };
}
