/**
 * NUSARTA Enterprise Double-Entry Accounting Engine — Phase 4.
 *
 * Enforces strict PSAK/IFRS double-entry accounting mathematics:
 * - Every journal entry MUST have >= 2 lines, one-sided lines (debit XOR credit),
 *   and exact equality `SUM(debit) === SUM(credit) > 0`.
 * - Posted journals are immutable; corrections generate mirror Reversal Journals.
 * - Derives General Ledger, Trial Balance, Profit & Loss, Balance Sheet
 *   (`Assets === Liabilities + Equity + CurrentNetIncome`), and Cash Flow Statement
 *   directly from posted journal lines (zero hardcoded/mock figures).
 */

import type { Account, Category, Transaction } from "./finance-types";

export type CoaAccountType =
  | "asset"
  | "liability"
  | "equity"
  | "revenue"
  | "cogs"
  | "expense";

export type NormalBalanceSide = "debit" | "credit";
export type JournalStatus = "draft" | "posted" | "reversed";
export type AccountingPeriodStatus = "open" | "closed" | "locked";

export interface ChartOfAccount {
  id: string;
  workspace_id: string;
  code: string;
  name: string;
  account_type: CoaAccountType;
  normal_balance: NormalBalanceSide;
  currency_code: string;
  is_system: boolean;
  is_active: boolean;
  description?: string | null;
}

export interface JournalLineInput {
  account_id: string;
  debit: number;
  credit: number;
  description?: string;
}

export interface JournalLine {
  id: string;
  journal_entry_id: string;
  account_id: string;
  line_number: number;
  description: string | null;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  workspace_id: string;
  entry_number: string;
  entry_date: string; // YYYY-MM-DD
  description: string;
  reference: string | null;
  source_type: string;
  status: JournalStatus;
  currency_code: string;
  total_debit: number;
  total_credit: number;
  reversal_of_id?: string | null;
  reversed_by_id?: string | null;
  posted_at?: string | null;
  lines: JournalLine[];
}

export interface AccountingPeriod {
  id: string;
  workspace_id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: AccountingPeriodStatus;
}

export const DEFAULT_PSAK_COA_TEMPLATES: Array<{
  code: string;
  name: string;
  account_type: CoaAccountType;
  normal_balance: NormalBalanceSide;
  description: string;
}> = [
  { code: "1101", name: "Kas", account_type: "asset", normal_balance: "debit", description: "Kas tunai di tangan" },
  { code: "1102", name: "Bank", account_type: "asset", normal_balance: "debit", description: "Saldo rekening bank operasional" },
  { code: "1103", name: "E-Wallet", account_type: "asset", normal_balance: "debit", description: "Saldo dompet digital" },
  { code: "1201", name: "Piutang Usaha (AR)", account_type: "asset", normal_balance: "debit", description: "Tagihan pelanggan belum lunas" },
  { code: "1301", name: "Persediaan Barang", account_type: "asset", normal_balance: "debit", description: "Nilai stok barang dagang" },
  { code: "1401", name: "Aset Tetap", account_type: "asset", normal_balance: "debit", description: "Peralatan, kendaraan, dan properti" },
  { code: "1402", name: "Akumulasi Penyusutan", account_type: "asset", normal_balance: "credit", description: "Kontra-aset depresiasi" },
  { code: "2101", name: "Hutang Usaha (AP)", account_type: "liability", normal_balance: "credit", description: "Kewajiban kepada pemasok" },
  { code: "2201", name: "Hutang PPN Keluaran", account_type: "liability", normal_balance: "credit", description: "PPN terutang" },
  { code: "2202", name: "Hutang PPh", account_type: "liability", normal_balance: "credit", description: "PPh Final / PPh 21 / PPh 23 terutang" },
  { code: "2301", name: "Hutang Bank & Pinjaman", account_type: "liability", normal_balance: "credit", description: "Pinjaman jangka pendek/panjang" },
  { code: "3101", name: "Modal Pemilik", account_type: "equity", normal_balance: "credit", description: "Setoran modal awal & ekuitas pemilik" },
  { code: "3201", name: "Laba Ditahan", account_type: "equity", normal_balance: "credit", description: "Akumulasi laba bersih periode sebelumnya" },
  { code: "4101", name: "Pendapatan Usaha", account_type: "revenue", normal_balance: "credit", description: "Penjualan produk, jasa & pemasukan utama" },
  { code: "4201", name: "Pendapatan Lain-lain", account_type: "revenue", normal_balance: "credit", description: "Bunga, cashback & selisih kurs" },
  { code: "5101", name: "Harga Pokok Penjualan (HPP)", account_type: "cogs", normal_balance: "debit", description: "Biaya langsung pembelian/produksi" },
  { code: "6101", name: "Beban Operasional", account_type: "expense", normal_balance: "debit", description: "Biaya operasional rutin" },
  { code: "6102", name: "Beban Gaji & Upah", account_type: "expense", normal_balance: "debit", description: "Gaji karyawan & tunjangan" },
  { code: "6103", name: "Beban Sewa & Utilitas", account_type: "expense", normal_balance: "debit", description: "Sewa, listrik, air & internet" },
  { code: "6104", name: "Beban Biaya Admin Bank", account_type: "expense", normal_balance: "debit", description: "Biaya transfer & payment gateway" },
  { code: "6105", name: "Beban Penyusutan", account_type: "expense", normal_balance: "debit", description: "Penyusutan periodik aset tetap" },
  { code: "6106", name: "Beban Pajak", account_type: "expense", normal_balance: "debit", description: "Beban pajak penghasilan" },
];

export function buildDefaultChartOfAccounts(
  workspaceId: string,
  currencyCode = "IDR",
): ChartOfAccount[] {
  return DEFAULT_PSAK_COA_TEMPLATES.map((tpl) => ({
    id: `coa-${tpl.code}`,
    workspace_id: workspaceId,
    code: tpl.code,
    name: tpl.name,
    account_type: tpl.account_type,
    normal_balance: tpl.normal_balance,
    currency_code: currencyCode.toUpperCase(),
    is_system: true,
    is_active: true,
    description: tpl.description,
  }));
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function validateJournalLines(
  lines: JournalLineInput[],
  validAccountIds?: Set<string>,
): {
  ok: boolean;
  totalDebit: number;
  totalCredit: number;
  difference: number;
  error: string | null;
} {
  if (!Array.isArray(lines) || lines.length < 2) {
    return {
      ok: false,
      totalDebit: 0,
      totalCredit: 0,
      difference: 0,
      error: "Jurnal double-entry minimal memiliki 2 baris (Debit & Kredit).",
    };
  }

  let totalDebit = 0;
  let totalCredit = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.account_id || (validAccountIds && !validAccountIds.has(line.account_id))) {
      return {
        ok: false,
        totalDebit: roundMoney(totalDebit),
        totalCredit: roundMoney(totalCredit),
        difference: roundMoney(totalDebit - totalCredit),
        error: `Baris ${i + 1}: akun Chart of Accounts tidak valid atau tidak aktif.`,
      };
    }

    const d = Number(line.debit ?? 0);
    const c = Number(line.credit ?? 0);
    if (!Number.isFinite(d) || !Number.isFinite(c) || d < 0 || c < 0) {
      return {
        ok: false,
        totalDebit: roundMoney(totalDebit),
        totalCredit: roundMoney(totalCredit),
        difference: roundMoney(totalDebit - totalCredit),
        error: `Baris ${i + 1}: nominal debit/kredit tidak valid.`,
      };
    }
    const hasDebit = d > 0;
    const hasCredit = c > 0;
    if (hasDebit === hasCredit) {
      return {
        ok: false,
        totalDebit: roundMoney(totalDebit),
        totalCredit: roundMoney(totalCredit),
        difference: roundMoney(totalDebit - totalCredit),
        error: `Baris ${i + 1}: isi salah satu saja (Debit > 0 ATAU Kredit > 0).`,
      };
    }

    totalDebit += d;
    totalCredit += c;
  }

  const rDebit = roundMoney(totalDebit);
  const rCredit = roundMoney(totalCredit);
  const diff = roundMoney(rDebit - rCredit);

  if (rDebit <= 0 || Math.abs(diff) >= 0.005) {
    return {
      ok: false,
      totalDebit: rDebit,
      totalCredit: rCredit,
      difference: diff,
      error: `Jurnal belum seimbang: Total Debit (${rDebit}) ≠ Total Kredit (${rCredit}).`,
    };
  }

  return {
    ok: true,
    totalDebit: rDebit,
    totalCredit: rCredit,
    difference: 0,
    error: null,
  };
}

export function buildReversalLines(entry: JournalEntry): JournalLineInput[] {
  return entry.lines.map((line) => ({
    account_id: line.account_id,
    debit: line.credit,
    credit: line.debit,
    description: `Pembalik ${entry.entry_number}${line.description ? ` — ${line.description}` : ""}`,
  }));
}

function cashCoaCodeForAccountType(accountType: Account["type"] | undefined): string {
  if (accountType === "bank") return "1102";
  if (accountType === "ewallet") return "1103";
  return "1101";
}

/**
 * Automatically bridges operational NUSARTA accounts & transactions into balanced
 * double-entry journals (read-only projection when native journals have not yet
 * been posted, ensuring every report matches real live user data 100%).
 */
export function deriveOperationalJournals(params: {
  workspaceId: string;
  currencyCode?: string;
  coa: ChartOfAccount[];
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
}): JournalEntry[] {
  const { workspaceId, coa, accounts, transactions, categories } = params;
  const currency = (params.currencyCode ?? "IDR").toUpperCase();
  const coaByCode = new Map(coa.map((c) => [c.code, c]));
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const entries: JournalEntry[] = [];

  // 1. Opening balances: Debit Cash/Bank/E-Wallet, Credit Owner's Equity (3101)
  const equityAcc = coaByCode.get("3101");
  if (equityAcc) {
    for (const acc of accounts) {
      if (acc.is_archived || acc.opening_balance <= 0) continue;
      const assetCode = cashCoaCodeForAccountType(acc.type);
      const assetAcc = coaByCode.get(assetCode);
      if (!assetAcc) continue;
      const amt = roundMoney(acc.opening_balance);
      const dateStr = (acc.created_at || new Date().toISOString()).slice(0, 10);
      const entryId = `op-open-${acc.id}`;
      entries.push({
        id: entryId,
        workspace_id: workspaceId,
        entry_number: `OP-${acc.id.slice(0, 6).toUpperCase()}`,
        entry_date: dateStr,
        description: `Saldo Awal — ${acc.display_name || acc.name}`,
        reference: acc.id,
        source_type: "transaction",
        status: "posted",
        currency_code: currency,
        total_debit: amt,
        total_credit: amt,
        lines: [
          {
            id: `${entryId}-1`,
            journal_entry_id: entryId,
            account_id: assetAcc.id,
            line_number: 1,
            description: `Saldo awal ${acc.display_name || acc.name}`,
            debit: amt,
            credit: 0,
          },
          {
            id: `${entryId}-2`,
            journal_entry_id: entryId,
            account_id: equityAcc.id,
            line_number: 2,
            description: `Ekuitas saldo awal ${acc.display_name || acc.name}`,
            debit: 0,
            credit: amt,
          },
        ],
      });
    }
  }

  // 2. Operational transactions -> Balanced Double-Entry Journals
  const revAcc = coaByCode.get("4101");
  const expAcc = coaByCode.get("6101");

  for (const tx of transactions) {
    if (tx.amount <= 0) continue;
    const amt = roundMoney(tx.amount);
    const dateStr = (tx.occurred_at || tx.created_at || new Date().toISOString()).slice(0, 10);
    const srcAcc = accMap.get(tx.account_id);
    const cat = tx.category_id ? catMap.get(tx.category_id) : undefined;
    const label = tx.title?.trim() || cat?.name || (tx.kind === "income" ? "Pemasukan" : "Pengeluaran");
    const entryId = `op-tx-${tx.id}`;

    if (tx.kind === "income" && revAcc) {
      const cashAcc = coaByCode.get(cashCoaCodeForAccountType(srcAcc?.type));
      if (!cashAcc) continue;
      entries.push({
        id: entryId,
        workspace_id: workspaceId,
        entry_number: `TX-${tx.id.slice(0, 6).toUpperCase()}`,
        entry_date: dateStr,
        description: label,
        reference: tx.id,
        source_type: "transaction",
        status: "posted",
        currency_code: currency,
        total_debit: amt,
        total_credit: amt,
        lines: [
          {
            id: `${entryId}-1`,
            journal_entry_id: entryId,
            account_id: cashAcc.id,
            line_number: 1,
            description: `Terima ke ${srcAcc?.display_name || srcAcc?.name || "Akun"}`,
            debit: amt,
            credit: 0,
          },
          {
            id: `${entryId}-2`,
            journal_entry_id: entryId,
            account_id: revAcc.id,
            line_number: 2,
            description: label,
            debit: 0,
            credit: amt,
          },
        ],
      });
    } else if (tx.kind === "expense" && expAcc) {
      const cashAcc = coaByCode.get(cashCoaCodeForAccountType(srcAcc?.type));
      if (!cashAcc) continue;
      entries.push({
        id: entryId,
        workspace_id: workspaceId,
        entry_number: `TX-${tx.id.slice(0, 6).toUpperCase()}`,
        entry_date: dateStr,
        description: label,
        reference: tx.id,
        source_type: "transaction",
        status: "posted",
        currency_code: currency,
        total_debit: amt,
        total_credit: amt,
        lines: [
          {
            id: `${entryId}-1`,
            journal_entry_id: entryId,
            account_id: expAcc.id,
            line_number: 1,
            description: label,
            debit: amt,
            credit: 0,
          },
          {
            id: `${entryId}-2`,
            journal_entry_id: entryId,
            account_id: cashAcc.id,
            line_number: 2,
            description: `Keluar dari ${srcAcc?.display_name || srcAcc?.name || "Akun"}`,
            debit: 0,
            credit: amt,
          },
        ],
      });
    } else if (tx.kind === "transfer" && tx.transfer) {
      const fromAcc = accMap.get(tx.transfer.from_account_id);
      const toAcc = accMap.get(tx.transfer.to_account_id);
      const fromCoa = coaByCode.get(cashCoaCodeForAccountType(fromAcc?.type));
      const toCoa = coaByCode.get(cashCoaCodeForAccountType(toAcc?.type));
      if (!fromCoa || !toCoa) continue;
      entries.push({
        id: entryId,
        workspace_id: workspaceId,
        entry_number: `TRF-${tx.id.slice(0, 6).toUpperCase()}`,
        entry_date: dateStr,
        description: `Transfer Internal: ${fromAcc?.name ?? "Asal"} → ${toAcc?.name ?? "Tujuan"}`,
        reference: tx.id,
        source_type: "transfer",
        status: "posted",
        currency_code: currency,
        total_debit: amt,
        total_credit: amt,
        lines: [
          {
            id: `${entryId}-1`,
            journal_entry_id: entryId,
            account_id: toCoa.id,
            line_number: 1,
            description: `Masuk ${toAcc?.name ?? "Tujuan"}`,
            debit: amt,
            credit: 0,
          },
          {
            id: `${entryId}-2`,
            journal_entry_id: entryId,
            account_id: fromCoa.id,
            line_number: 2,
            description: `Keluar ${fromAcc?.name ?? "Asal"}`,
            debit: 0,
            credit: amt,
          },
        ],
      });
    }
  }

  return entries.sort((a, b) => b.entry_date.localeCompare(a.entry_date));
}

export interface GeneralLedgerRow {
  entryId: string;
  entryNumber: string;
  entryDate: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface GeneralLedgerAccount {
  account: ChartOfAccount;
  totalDebit: number;
  totalCredit: number;
  endingBalance: number;
  rows: GeneralLedgerRow[];
}

export function computeGeneralLedger(
  coa: ChartOfAccount[],
  journals: JournalEntry[],
): GeneralLedgerAccount[] {
  // Include both `posted` and `reversed` originals because reversal entries offset them cleanly
  const posted = journals
    .filter((j) => j.status === "posted" || j.status === "reversed")
    .slice()
    .sort((a, b) => a.entry_date.localeCompare(b.entry_date));

  const map = new Map<string, GeneralLedgerAccount>();
  for (const account of coa) {
    map.set(account.id, {
      account,
      totalDebit: 0,
      totalCredit: 0,
      endingBalance: 0,
      rows: [],
    });
  }

  for (const journal of posted) {
    for (const line of journal.lines) {
      const ledger = map.get(line.account_id);
      if (!ledger) continue;
      ledger.totalDebit = roundMoney(ledger.totalDebit + line.debit);
      ledger.totalCredit = roundMoney(ledger.totalCredit + line.credit);
      const delta =
        ledger.account.normal_balance === "debit"
          ? line.debit - line.credit
          : line.credit - line.debit;
      ledger.endingBalance = roundMoney(ledger.endingBalance + delta);
      ledger.rows.push({
        entryId: journal.id,
        entryNumber: journal.entry_number,
        entryDate: journal.entry_date,
        description: line.description || journal.description,
        debit: line.debit,
        credit: line.credit,
        runningBalance: ledger.endingBalance,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.account.code.localeCompare(b.account.code),
  );
}

export interface TrialBalanceRow {
  account: ChartOfAccount;
  debit: number;
  credit: number;
}

export interface TrialBalanceReport {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
}

export function computeTrialBalance(
  coa: ChartOfAccount[],
  journals: JournalEntry[],
): TrialBalanceReport {
  const ledgers = computeGeneralLedger(coa, journals);
  const rows: TrialBalanceRow[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (const item of ledgers) {
    const netDebit = roundMoney(item.totalDebit - item.totalCredit);
    if (Math.abs(netDebit) < 0.005) continue;
    if (netDebit > 0) {
      rows.push({ account: item.account, debit: netDebit, credit: 0 });
      totalDebit = roundMoney(totalDebit + netDebit);
    } else {
      const creditVal = Math.abs(netDebit);
      rows.push({ account: item.account, debit: 0, credit: creditVal });
      totalCredit = roundMoney(totalCredit + creditVal);
    }
  }

  return {
    rows,
    totalDebit,
    totalCredit,
    isBalanced: Math.abs(totalDebit - totalCredit) < 0.005,
  };
}

export interface ProfitAndLossReport {
  revenues: Array<{ account: ChartOfAccount; amount: number }>;
  cogs: Array<{ account: ChartOfAccount; amount: number }>;
  expenses: Array<{ account: ChartOfAccount; amount: number }>;
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  grossMarginPct: number;
  netMarginPct: number;
}

export function computeProfitAndLoss(
  coa: ChartOfAccount[],
  journals: JournalEntry[],
): ProfitAndLossReport {
  const ledgers = computeGeneralLedger(coa, journals);
  const revenues: Array<{ account: ChartOfAccount; amount: number }> = [];
  const cogs: Array<{ account: ChartOfAccount; amount: number }> = [];
  const expenses: Array<{ account: ChartOfAccount; amount: number }> = [];

  for (const item of ledgers) {
    if (Math.abs(item.endingBalance) < 0.005) continue;
    if (item.account.account_type === "revenue") {
      revenues.push({ account: item.account, amount: item.endingBalance });
    } else if (item.account.account_type === "cogs") {
      cogs.push({ account: item.account, amount: item.endingBalance });
    } else if (item.account.account_type === "expense") {
      expenses.push({ account: item.account, amount: item.endingBalance });
    }
  }

  const totalRevenue = roundMoney(revenues.reduce((s, r) => s + r.amount, 0));
  const totalCogs = roundMoney(cogs.reduce((s, r) => s + r.amount, 0));
  const grossProfit = roundMoney(totalRevenue - totalCogs);
  const totalExpenses = roundMoney(expenses.reduce((s, r) => s + r.amount, 0));
  const netProfit = roundMoney(grossProfit - totalExpenses);

  return {
    revenues,
    cogs,
    expenses,
    totalRevenue,
    totalCogs,
    grossProfit,
    totalExpenses,
    netProfit,
    grossMarginPct: totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 1000) / 10 : 0,
    netMarginPct: totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0,
  };
}

export interface BalanceSheetReport {
  assets: Array<{ account: ChartOfAccount; amount: number }>;
  liabilities: Array<{ account: ChartOfAccount; amount: number }>;
  equity: Array<{ account: ChartOfAccount; amount: number }>;
  currentPeriodNetProfit: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  isBalanced: boolean;
}

export function computeBalanceSheet(
  coa: ChartOfAccount[],
  journals: JournalEntry[],
): BalanceSheetReport {
  const ledgers = computeGeneralLedger(coa, journals);
  const pnl = computeProfitAndLoss(coa, journals);

  const assets: Array<{ account: ChartOfAccount; amount: number }> = [];
  const liabilities: Array<{ account: ChartOfAccount; amount: number }> = [];
  const equity: Array<{ account: ChartOfAccount; amount: number }> = [];

  for (const item of ledgers) {
    if (Math.abs(item.endingBalance) < 0.005) continue;
    if (item.account.account_type === "asset") {
      // Contra-asset (credit normal balance like 1402 Accumulated Depreciation) reduces total assets
      const signed =
        item.account.normal_balance === "credit" ? -item.endingBalance : item.endingBalance;
      assets.push({ account: item.account, amount: signed });
    } else if (item.account.account_type === "liability") {
      liabilities.push({ account: item.account, amount: item.endingBalance });
    } else if (item.account.account_type === "equity") {
      equity.push({ account: item.account, amount: item.endingBalance });
    }
  }

  const totalAssets = roundMoney(assets.reduce((s, r) => s + r.amount, 0));
  const totalLiabilities = roundMoney(liabilities.reduce((s, r) => s + r.amount, 0));
  const baseEquity = roundMoney(equity.reduce((s, r) => s + r.amount, 0));
  const totalEquity = roundMoney(baseEquity + pnl.netProfit);
  const totalLiabilitiesAndEquity = roundMoney(totalLiabilities + totalEquity);

  return {
    assets,
    liabilities,
    equity,
    currentPeriodNetProfit: pnl.netProfit,
    totalAssets,
    totalLiabilities,
    totalEquity,
    totalLiabilitiesAndEquity,
    isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.005,
  };
}

export interface CashFlowStatementReport {
  operatingCashFlow: number;
  investingCashFlow: number;
  financingCashFlow: number;
  netCashChange: number;
  endingCashBalance: number;
}

export function computeCashFlowStatement(
  coa: ChartOfAccount[],
  journals: JournalEntry[],
): CashFlowStatementReport {
  const coaMap = new Map(coa.map((c) => [c.id, c]));
  const isCashCode = (code: string) =>
    code === "1101" || code === "1102" || code === "1103";

  let operatingCashFlow = 0;
  let investingCashFlow = 0;
  let financingCashFlow = 0;

  const activeJournals = journals.filter(
    (j) => j.status === "posted" || j.status === "reversed",
  );

  for (const journal of activeJournals) {
    let cashDelta = 0;
    const counterpartTypes = new Set<string>();
    const counterpartCodes = new Set<string>();

    for (const line of journal.lines) {
      const acc = coaMap.get(line.account_id);
      if (!acc) continue;
      if (isCashCode(acc.code)) {
        cashDelta += line.debit - line.credit;
      } else {
        counterpartTypes.add(acc.account_type);
        counterpartCodes.add(acc.code);
      }
    }

    if (Math.abs(cashDelta) < 0.005) continue;

    if (counterpartCodes.has("1401") || counterpartCodes.has("1402")) {
      investingCashFlow = roundMoney(investingCashFlow + cashDelta);
    } else if (
      counterpartTypes.has("equity") ||
      counterpartCodes.has("2301")
    ) {
      financingCashFlow = roundMoney(financingCashFlow + cashDelta);
    } else {
      operatingCashFlow = roundMoney(operatingCashFlow + cashDelta);
    }
  }

  const netCashChange = roundMoney(
    operatingCashFlow + investingCashFlow + financingCashFlow,
  );
  const ledgers = computeGeneralLedger(coa, journals);
  const endingCashBalance = roundMoney(
    ledgers
      .filter((l) => isCashCode(l.account.code))
      .reduce((sum, l) => sum + l.endingBalance, 0),
  );

  return {
    operatingCashFlow,
    investingCashFlow,
    financingCashFlow,
    netCashChange,
    endingCashBalance,
  };
}
