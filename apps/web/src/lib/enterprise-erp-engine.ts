/**
 * NUSARTA Enterprise Business ERP, Inventory, Fixed Assets & Tax Engine — Phase 5.
 * Pure, deterministic calculations verified by unit tests (zero hardcoded numbers).
 */

export interface CommercialLineInput {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRatePct: number;
}

export interface CommercialDocumentRecord {
  id: string;
  workspace_id: string;
  doc_type: "invoice" | "bill";
  doc_number: string;
  contact_name: string;
  issue_date: string;
  due_date: string;
  currency_code: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  status: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "void";
  notes?: string | null;
}

export interface ProductRecord {
  id: string;
  workspace_id: string;
  sku: string;
  name: string;
  unit: string;
  cost_price: number;
  selling_price: number;
  stock_on_hand: number;
  min_stock_alert: number;
  track_inventory: boolean;
  is_active: boolean;
}

export interface FixedAssetRecord {
  id: string;
  workspace_id: string;
  asset_code: string;
  name: string;
  category: string;
  acquisition_date: string;
  acquisition_cost: number;
  salvage_value: number;
  useful_life_months: number;
  accumulated_depreciation: number;
  status: "active" | "disposed";
}

export interface TaxRateRecord {
  id: string;
  workspace_id: string;
  code: string;
  name: string;
  tax_type: "ppn" | "pph_final" | "pph_21" | "pph_23" | "other";
  rate_pct: number;
  is_default: boolean;
  is_active: boolean;
}

export interface TaxTransactionRecord {
  id: string;
  workspace_id: string;
  tax_code: string;
  tax_type: "ppn" | "pph_final" | "pph_21" | "pph_23" | "other";
  direction: "output" | "input" | "withholding";
  tax_base: number;
  tax_amount: number;
  reference_number: string | null;
  transaction_date: string;
  notes?: string | null;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateDocumentTotals(lines: CommercialLineInput[]): {
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
} {
  let subtotal = 0;
  let taxAmount = 0;
  for (const line of lines) {
    const qty = Math.max(0, Number(line.quantity || 0));
    const price = Math.max(0, Number(line.unitPrice || 0));
    const rate = Math.max(0, Math.min(100, Number(line.taxRatePct || 0)));
    const base = qty * price;
    subtotal += base;
    taxAmount += base * (rate / 100);
  }
  const rSub = round2(subtotal);
  const rTax = round2(taxAmount);
  return {
    subtotal: rSub,
    taxAmount: rTax,
    totalAmount: round2(rSub + rTax),
  };
}

export interface ArApAgingSummary {
  totalReceivable: number; // AR outstanding
  totalPayable: number; // AP outstanding
  overdueInvoicesCount: number;
  overdueInvoicesAmount: number;
  overdueBillsCount: number;
  agingBuckets: {
    current: number;
    days1To30: number;
    days31To60: number;
    daysOver60: number;
  };
}

export function computeArApAgingSummary(
  docs: CommercialDocumentRecord[],
  now = new Date(),
): ArApAgingSummary {
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let totalReceivable = 0;
  let totalPayable = 0;
  let overdueInvoicesCount = 0;
  let overdueInvoicesAmount = 0;
  let overdueBillsCount = 0;
  const agingBuckets = { current: 0, days1To30: 0, days31To60: 0, daysOver60: 0 };

  for (const doc of docs) {
    if (doc.status === "void" || doc.status === "draft") continue;
    const outstanding = round2(Math.max(0, doc.total_amount - doc.paid_amount));
    if (outstanding <= 0) continue;

    const dueMs = Date.parse(`${doc.due_date}T00:00:00`);
    const daysLate = Number.isFinite(dueMs)
      ? Math.floor((todayMs - dueMs) / (24 * 60 * 60 * 1000))
      : 0;

    if (doc.doc_type === "invoice") {
      totalReceivable = round2(totalReceivable + outstanding);
      if (daysLate > 0) {
        overdueInvoicesCount += 1;
        overdueInvoicesAmount = round2(overdueInvoicesAmount + outstanding);
      }
      if (daysLate <= 0) agingBuckets.current = round2(agingBuckets.current + outstanding);
      else if (daysLate <= 30) agingBuckets.days1To30 = round2(agingBuckets.days1To30 + outstanding);
      else if (daysLate <= 60) agingBuckets.days31To60 = round2(agingBuckets.days31To60 + outstanding);
      else agingBuckets.daysOver60 = round2(agingBuckets.daysOver60 + outstanding);
    } else if (doc.doc_type === "bill") {
      totalPayable = round2(totalPayable + outstanding);
      if (daysLate > 0) overdueBillsCount += 1;
    }
  }

  return {
    totalReceivable,
    totalPayable,
    overdueInvoicesCount,
    overdueInvoicesAmount,
    overdueBillsCount,
    agingBuckets,
  };
}

export function computeInventoryValuation(products: ProductRecord[]): {
  totalSkuCount: number;
  totalUnits: number;
  totalCostValue: number;
  potentialRetailValue: number;
  lowStockProducts: ProductRecord[];
} {
  const active = products.filter((p) => p.is_active);
  let totalUnits = 0;
  let totalCostValue = 0;
  let potentialRetailValue = 0;
  const lowStockProducts: ProductRecord[] = [];

  for (const p of active) {
    const qty = Math.max(0, Number(p.stock_on_hand || 0));
    totalUnits += qty;
    totalCostValue += qty * Math.max(0, Number(p.cost_price || 0));
    potentialRetailValue += qty * Math.max(0, Number(p.selling_price || 0));
    if (p.track_inventory && qty <= p.min_stock_alert) {
      lowStockProducts.push(p);
    }
  }

  return {
    totalSkuCount: active.length,
    totalUnits: round2(totalUnits),
    totalCostValue: round2(totalCostValue),
    potentialRetailValue: round2(potentialRetailValue),
    lowStockProducts,
  };
}

export function computeStraightLineDepreciation(asset: FixedAssetRecord): {
  monthlyDepreciation: number;
  depreciableBase: number;
  netBookValue: number;
} {
  const depreciableBase = Math.max(0, asset.acquisition_cost - asset.salvage_value);
  const life = Math.max(1, asset.useful_life_months);
  const monthlyDepreciation = round2(depreciableBase / life);
  const netBookValue = round2(
    Math.max(asset.salvage_value, asset.acquisition_cost - asset.accumulated_depreciation),
  );
  return { monthlyDepreciation, depreciableBase, netBookValue };
}

export interface EnterpriseTaxSummary {
  ppnOutput: number; // PPN Keluaran
  ppnInput: number; // PPN Masukan
  netPpnPayable: number; // >0 Kurang Bayar, <0 Lebih Bayar
  pphTotal: number;
  totalTaxLiability: number;
}

export function computeEnterpriseTaxSummary(
  transactions: TaxTransactionRecord[],
): EnterpriseTaxSummary {
  let ppnOutput = 0;
  let ppnInput = 0;
  let pphTotal = 0;

  for (const tx of transactions) {
    if (tx.tax_type === "ppn") {
      if (tx.direction === "output") ppnOutput += tx.tax_amount;
      else if (tx.direction === "input") ppnInput += tx.tax_amount;
    } else {
      pphTotal += tx.tax_amount;
    }
  }

  const rOut = round2(ppnOutput);
  const rIn = round2(ppnInput);
  const netPpnPayable = round2(rOut - rIn);
  const rPph = round2(pphTotal);

  return {
    ppnOutput: rOut,
    ppnInput: rIn,
    netPpnPayable,
    pphTotal: rPph,
    totalTaxLiability: round2(Math.max(0, netPpnPayable) + rPph),
  };
}

export const DEFAULT_INDONESIA_TAX_RATES: Array<{
  code: string;
  name: string;
  tax_type: TaxRateRecord["tax_type"];
  rate_pct: number;
  is_default: boolean;
}> = [
  { code: "PPN-11", name: "PPN Umum 11%", tax_type: "ppn", rate_pct: 11, is_default: true },
  { code: "PPN-12", name: "PPN Barang Mewah 12%", tax_type: "ppn", rate_pct: 12, is_default: false },
  { code: "PPH-UMKM", name: "PPh Final UMKM 0.5% (PP 55/2022)", tax_type: "pph_final", rate_pct: 0.5, is_default: false },
  { code: "PPH-23", name: "PPh Pasal 23 Jasa 2%", tax_type: "pph_23", rate_pct: 2, is_default: false },
  { code: "PPH-21", name: "PPh Pasal 21 (Konfigurasi)", tax_type: "pph_21", rate_pct: 5, is_default: false },
];
