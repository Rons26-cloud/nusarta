import type { Account, Transaction } from "./finance-types";
import type { DebtRecord } from "./smart-features";

export type AssetType =
  | "gold"
  | "deposit"
  | "mutual_fund"
  | "stock"
  | "property"
  | "crypto"
  | "other";

export interface AssetRecord {
  id: string;
  assetType: AssetType;
  name: string;
  institution: string;
  units: number;
  unitLabel: string;
  purchaseValue: number;
  currentValue: number;
  note: string;
  updatedAt: string;
}

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  gold: "Emas",
  deposit: "Deposito",
  mutual_fund: "Reksa Dana",
  stock: "Saham",
  property: "Properti",
  crypto: "Aset Digital",
  other: "Aset Lainnya",
};

export interface NetWorthSummary {
  liquidCash: number;
  totalAssets: number;
  totalPurchaseCost: number;
  assetGainLoss: number;
  assetGainPercent: number;
  totalReceivables: number;
  totalPayables: number;
  netWorth: number;
}

export function computeNetWorthSummary(
  accounts: Account[],
  assets: AssetRecord[],
  debts: DebtRecord[],
): NetWorthSummary {
  const liquidCash = accounts
    .filter((a) => !a.is_archived)
    .reduce((sum, a) => sum + a.balance, 0);

  const totalAssets = assets.reduce((sum, a) => sum + Math.max(0, a.currentValue), 0);
  const totalPurchaseCost = assets.reduce((sum, a) => sum + Math.max(0, a.purchaseValue), 0);
  const assetGainLoss = totalAssets - totalPurchaseCost;
  const assetGainPercent =
    totalPurchaseCost > 0
      ? Math.round((assetGainLoss / totalPurchaseCost) * 1000) / 10
      : 0;

  const totalReceivables = debts
    .filter((d) => d.status === "open" && d.kind === "receivable")
    .reduce((sum, d) => sum + Math.max(0, d.amount - d.paidAmount), 0);

  const totalPayables = debts
    .filter((d) => d.status === "open" && d.kind === "payable")
    .reduce((sum, d) => sum + Math.max(0, d.amount - d.paidAmount), 0);

  const netWorth = liquidCash + totalAssets + totalReceivables - totalPayables;

  return {
    liquidCash,
    totalAssets,
    totalPurchaseCost,
    assetGainLoss,
    assetGainPercent,
    totalReceivables,
    totalPayables,
    netWorth,
  };
}

export interface CalendarDayCell {
  dateKey: string; // YYYY-MM-DD
  dayNumber: number;
  inCurrentMonth: boolean;
  income: number;
  expense: number;
  transactions: Transaction[];
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Builds a Monday-first calendar grid (35 or 42 cells) for a given year & 0-based month.
 */
export function buildCashflowCalendar(
  year: number,
  monthIndex: number,
  transactions: Transaction[],
): CalendarDayCell[] {
  const byDay = new Map<string, { income: number; expense: number; txs: Transaction[] }>();

  for (const tx of transactions) {
    const d = new Date(tx.occurred_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDateKey(d);
    const entry = byDay.get(key) ?? { income: 0, expense: 0, txs: [] };
    if (tx.kind === "income") entry.income += tx.amount;
    if (tx.kind === "expense") entry.expense += tx.amount;
    entry.txs.push(tx);
    byDay.set(key, entry);
  }

  const firstOfMonth = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  // Monday = 0 ... Sunday = 6
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startWeekday + i);
    const key = toLocalDateKey(cellDate);
    const bucket = byDay.get(key);
    cells.push({
      dateKey: key,
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
      income: bucket?.income ?? 0,
      expense: bucket?.expense ?? 0,
      transactions: bucket?.txs ?? [],
    });
  }

  return cells;
}

export interface ZakatResult {
  netZakatableWealth: number;
  nisabAmount: number;
  isWajibZakat: boolean;
  zakatAnnual: number;
  zakatMonthly: number;
}

/**
 * Indonesian standard Zakat Maal: 2.5% when net wealth >= 85 grams of gold.
 */
export function calculateZakatMaal(input: {
  liquidCash: number;
  goldAndAssets: number;
  receivables: number;
  shortTermDebts: number;
  goldPricePerGram: number;
}): ZakatResult {
  const safeGoldPrice = Math.max(0, input.goldPricePerGram);
  const nisabAmount = Math.round(safeGoldPrice * 85);
  const netZakatableWealth = Math.max(
    0,
    input.liquidCash + input.goldAndAssets + input.receivables - input.shortTermDebts,
  );
  const isWajibZakat = nisabAmount > 0 && netZakatableWealth >= nisabAmount;
  const zakatAnnual = isWajibZakat ? Math.round(netZakatableWealth * 0.025) : 0;
  const zakatMonthly = isWajibZakat ? Math.round(zakatAnnual / 12) : 0;

  return {
    netZakatableWealth,
    nisabAmount,
    isWajibZakat,
    zakatAnnual,
    zakatMonthly,
  };
}

export interface EmergencyFundResult {
  recommendedMonths: number;
  targetAmount: number;
  currentCoverageMonths: number;
  shortfall: number;
  progressPercent: number;
}

export function calculateEmergencyFund(input: {
  monthlyExpense: number;
  dependents: number;
  isFreelance: boolean;
  currentLiquidBalance: number;
}): EmergencyFundResult {
  const expense = Math.max(0, input.monthlyExpense);
  const baseMonths = input.dependents <= 0 ? 6 : input.dependents <= 2 ? 9 : 12;
  const recommendedMonths = input.isFreelance ? Math.min(12, baseMonths + 3) : baseMonths;
  const targetAmount = Math.round(expense * recommendedMonths);
  const current = Math.max(0, input.currentLiquidBalance);
  const currentCoverageMonths =
    expense > 0 ? Math.round((current / expense) * 10) / 10 : 0;
  const shortfall = Math.max(0, targetAmount - current);
  const progressPercent =
    targetAmount > 0 ? Math.min(100, Math.round((current / targetAmount) * 100)) : 0;

  return {
    recommendedMonths,
    targetAmount,
    currentCoverageMonths,
    shortfall,
    progressPercent,
  };
}

export interface LoanSimulationResult {
  monthlyInstallment: number;
  totalPayment: number;
  totalInterest: number;
  debtToIncomeRatio: number | null;
  isHealthyRatio: boolean;
}

export function calculateLoanInstallment(input: {
  principal: number;
  annualInterestPct: number;
  tenureMonths: number;
  monthlyIncome?: number;
}): LoanSimulationResult {
  const P = Math.max(0, input.principal);
  const n = Math.max(1, Math.round(input.tenureMonths));
  const r = Math.max(0, input.annualInterestPct) / 100 / 12;

  let monthlyInstallment: number;
  if (r === 0) {
    monthlyInstallment = P / n;
  } else {
    const factor = Math.pow(1 + r, n);
    monthlyInstallment = (P * (r * factor)) / (factor - 1);
  }

  const roundedMonthly = Math.round(monthlyInstallment);
  const totalPayment = roundedMonthly * n;
  const totalInterest = Math.max(0, totalPayment - P);
  const income = input.monthlyIncome ?? 0;
  const debtToIncomeRatio =
    income > 0 ? Math.round((roundedMonthly / income) * 1000) / 10 : null;
  const isHealthyRatio = debtToIncomeRatio === null ? true : debtToIncomeRatio <= 30;

  return {
    monthlyInstallment: roundedMonthly,
    totalPayment,
    totalInterest,
    debtToIncomeRatio,
    isHealthyRatio,
  };
}
