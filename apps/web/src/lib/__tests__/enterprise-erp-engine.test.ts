import { describe, expect, it } from "vitest";
import {
  calculateDocumentTotals,
  computeArApAgingSummary,
  computeEnterpriseTaxSummary,
  computeInventoryValuation,
  computeStraightLineDepreciation,
  type CommercialDocumentRecord,
  type FixedAssetRecord,
  type ProductRecord,
  type TaxTransactionRecord,
} from "../enterprise-erp-engine";

describe("Phase 5 Enterprise Business ERP, Inventory, Fixed Assets & Tax Engine", () => {
  it("calculates commercial document subtotal, tax, and grand total accurately", () => {
    const totals = calculateDocumentTotals([
      { description: "Jasa Konsultasi", quantity: 2, unitPrice: 1_500_000, taxRatePct: 11 },
      { description: "Lisensi Tahunan", quantity: 1, unitPrice: 2_000_000, taxRatePct: 11 },
    ]);
    expect(totals.subtotal).toBe(5_000_000);
    expect(totals.taxAmount).toBe(550_000);
    expect(totals.totalAmount).toBe(5_550_000);
  });

  it("computes AR/AP outstanding balances and aging buckets cleanly", () => {
    const docs: CommercialDocumentRecord[] = [
      {
        id: "d-1",
        workspace_id: "ws-1",
        doc_type: "invoice",
        doc_number: "INV-001",
        contact_name: "PT Alpha",
        issue_date: "2026-11-01",
        due_date: "2026-11-15",
        currency_code: "IDR",
        subtotal: 2_000_000,
        tax_amount: 220_000,
        total_amount: 2_220_000,
        paid_amount: 220_000,
        status: "partially_paid",
      },
      {
        id: "d-2",
        workspace_id: "ws-1",
        doc_type: "bill",
        doc_number: "BILL-001",
        contact_name: "CV Supplier",
        issue_date: "2026-12-01",
        due_date: "2026-12-30",
        currency_code: "IDR",
        subtotal: 1_000_000,
        tax_amount: 110_000,
        total_amount: 1_110_000,
        paid_amount: 0,
        status: "issued",
      },
    ];
    const summary = computeArApAgingSummary(docs, new Date("2026-12-26T00:00:00Z"));
    expect(summary.totalReceivable).toBe(2_000_000);
    expect(summary.overdueInvoicesCount).toBe(1);
    expect(summary.agingBuckets.days31To60).toBe(2_000_000);
    expect(summary.totalPayable).toBe(1_110_000);
    expect(summary.overdueBillsCount).toBe(0);
  });

  it("computes inventory cost/retail valuation and flags low stock items", () => {
    const products: ProductRecord[] = [
      {
        id: "p-1",
        workspace_id: "ws-1",
        sku: "SKU-01",
        name: "Kopi Arabika 1kg",
        unit: "pack",
        cost_price: 120_000,
        selling_price: 185_000,
        stock_on_hand: 3,
        min_stock_alert: 5,
        track_inventory: true,
        is_active: true,
      },
      {
        id: "p-2",
        workspace_id: "ws-1",
        sku: "SKU-02",
        name: "Cup Kemasan",
        unit: "box",
        cost_price: 50_000,
        selling_price: 75_000,
        stock_on_hand: 20,
        min_stock_alert: 5,
        track_inventory: true,
        is_active: true,
      },
    ];
    const val = computeInventoryValuation(products);
    expect(val.totalSkuCount).toBe(2);
    expect(val.totalCostValue).toBe(1_360_000);
    expect(val.potentialRetailValue).toBe(2_055_000);
    expect(val.lowStockProducts).toHaveLength(1);
    expect(val.lowStockProducts[0].sku).toBe("SKU-01");
  });

  it("computes straight-line monthly depreciation and net book value", () => {
    const asset: FixedAssetRecord = {
      id: "fa-1",
      workspace_id: "ws-1",
      asset_code: "FA-001",
      name: "MacBook Pro Operasional",
      category: "Elektronik",
      acquisition_date: "2026-01-01",
      acquisition_cost: 24_000_000,
      salvage_value: 0,
      useful_life_months: 48,
      accumulated_depreciation: 6_000_000,
      status: "active",
    };
    const dep = computeStraightLineDepreciation(asset);
    expect(dep.monthlyDepreciation).toBe(500_000);
    expect(dep.netBookValue).toBe(18_000_000);
  });

  it("computes PPN Keluaran vs PPN Masukan net payable and total tax liability", () => {
    const txs: TaxTransactionRecord[] = [
      {
        id: "t-1",
        workspace_id: "ws-1",
        tax_code: "PPN-11",
        tax_type: "ppn",
        direction: "output",
        tax_base: 10_000_000,
        tax_amount: 1_100_000,
        reference_number: "FP-01",
        transaction_date: "2026-12-10",
      },
      {
        id: "t-2",
        workspace_id: "ws-1",
        tax_code: "PPN-11",
        tax_type: "ppn",
        direction: "input",
        tax_base: 4_000_000,
        tax_amount: 440_000,
        reference_number: "FP-02",
        transaction_date: "2026-12-12",
      },
      {
        id: "t-3",
        workspace_id: "ws-1",
        tax_code: "PPH-UMKM",
        tax_type: "pph_final",
        direction: "withholding",
        tax_base: 10_000_000,
        tax_amount: 50_000,
        reference_number: "NTPN-01",
        transaction_date: "2026-12-15",
      },
    ];
    const tax = computeEnterpriseTaxSummary(txs);
    expect(tax.ppnOutput).toBe(1_100_000);
    expect(tax.ppnInput).toBe(440_000);
    expect(tax.netPpnPayable).toBe(660_000);
    expect(tax.pphTotal).toBe(50_000);
    expect(tax.totalTaxLiability).toBe(710_000);
  });
});
