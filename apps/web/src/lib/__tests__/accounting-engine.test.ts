import { describe, expect, it } from "vitest";
import {
  buildDefaultChartOfAccounts,
  buildReversalLines,
  computeBalanceSheet,
  computeCashFlowStatement,
  computeGeneralLedger,
  computeProfitAndLoss,
  computeTrialBalance,
  deriveOperationalJournals,
  validateJournalLines,
  type JournalEntry,
} from "../accounting-engine";
import type { Account, Category, Transaction } from "../finance-types";

describe("Phase 4 Double-Entry Accounting Engine invariants", () => {
  const coa = buildDefaultChartOfAccounts("ws-1", "IDR");
  const validIds = new Set(coa.map((c) => c.id));

  it("rejects unbalanced, single-line, zero, or both-sided journal entries", () => {
    expect(
      validateJournalLines([{ account_id: "coa-1101", debit: 100000, credit: 0 }], validIds).ok,
    ).toBe(false);

    expect(
      validateJournalLines(
        [
          { account_id: "coa-1101", debit: 100000, credit: 0 },
          { account_id: "coa-4101", debit: 0, credit: 90000 },
        ],
        validIds,
      ).ok,
    ).toBe(false);

    expect(
      validateJournalLines(
        [
          { account_id: "coa-1101", debit: 50000, credit: 50000 },
          { account_id: "coa-4101", debit: 0, credit: 0 },
        ],
        validIds,
      ).ok,
    ).toBe(false);

    expect(
      validateJournalLines(
        [
          { account_id: "invalid-acc", debit: 100000, credit: 0 },
          { account_id: "coa-4101", debit: 0, credit: 100000 },
        ],
        validIds,
      ).ok,
    ).toBe(false);
  });

  it("validates balanced compound journals and computes balanced Trial Balance, P&L, Balance Sheet, and Cash Flow", () => {
    const compoundLines = [
      { account_id: "coa-1102", debit: 1_110_000, credit: 0 }, // Bank
      { account_id: "coa-4101", debit: 0, credit: 1_000_000 }, // Revenue
      { account_id: "coa-2201", debit: 0, credit: 110_000 }, // PPN Keluaran 11%
    ];
    const check = validateJournalLines(compoundLines, validIds);
    expect(check.ok).toBe(true);
    expect(check.totalDebit).toBe(1_110_000);
    expect(check.totalCredit).toBe(1_110_000);

    const journals: JournalEntry[] = [
      {
        id: "j-1",
        workspace_id: "ws-1",
        entry_number: "JE-20261201-001",
        entry_date: "2026-12-01",
        description: "Setoran Modal Awal",
        reference: null,
        source_type: "manual",
        status: "posted",
        currency_code: "IDR",
        total_debit: 5_000_000,
        total_credit: 5_000_000,
        lines: [
          { id: "l-1", journal_entry_id: "j-1", account_id: "coa-1102", line_number: 1, description: null, debit: 5_000_000, credit: 0 },
          { id: "l-2", journal_entry_id: "j-1", account_id: "coa-3101", line_number: 2, description: null, debit: 0, credit: 5_000_000 },
        ],
      },
      {
        id: "j-2",
        workspace_id: "ws-1",
        entry_number: "JE-20261205-002",
        entry_date: "2026-12-05",
        description: "Penjualan Jasa + PPN 11%",
        reference: "INV-001",
        source_type: "invoice",
        status: "posted",
        currency_code: "IDR",
        total_debit: 1_110_000,
        total_credit: 1_110_000,
        lines: [
          { id: "l-3", journal_entry_id: "j-2", account_id: "coa-1102", line_number: 1, description: null, debit: 1_110_000, credit: 0 },
          { id: "l-4", journal_entry_id: "j-2", account_id: "coa-4101", line_number: 2, description: null, debit: 0, credit: 1_000_000 },
          { id: "l-5", journal_entry_id: "j-2", account_id: "coa-2201", line_number: 3, description: null, debit: 0, credit: 110_000 },
        ],
      },
      {
        id: "j-3",
        workspace_id: "ws-1",
        entry_number: "JE-20261210-003",
        entry_date: "2026-12-10",
        description: "Beban Operasional Server",
        reference: null,
        source_type: "manual",
        status: "posted",
        currency_code: "IDR",
        total_debit: 400_000,
        total_credit: 400_000,
        lines: [
          { id: "l-6", journal_entry_id: "j-3", account_id: "coa-6101", line_number: 1, description: null, debit: 400_000, credit: 0 },
          { id: "l-7", journal_entry_id: "j-3", account_id: "coa-1102", line_number: 2, description: null, debit: 0, credit: 400_000 },
        ],
      },
    ];

    const tb = computeTrialBalance(coa, journals);
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebit).toBe(tb.totalCredit);

    const pnl = computeProfitAndLoss(coa, journals);
    expect(pnl.totalRevenue).toBe(1_000_000);
    expect(pnl.totalExpenses).toBe(400_000);
    expect(pnl.netProfit).toBe(600_000);
    expect(pnl.netMarginPct).toBe(60);

    const bs = computeBalanceSheet(coa, journals);
    expect(bs.isBalanced).toBe(true);
    expect(bs.totalAssets).toBe(5_710_000);
    expect(bs.totalLiabilities).toBe(110_000);
    expect(bs.totalEquity).toBe(5_600_000);
    expect(bs.totalLiabilitiesAndEquity).toBe(bs.totalAssets);

    const cf = computeCashFlowStatement(coa, journals);
    expect(cf.financingCashFlow).toBe(5_000_000);
    expect(cf.operatingCashFlow).toBe(710_000);
    expect(cf.endingCashBalance).toBe(5_710_000);
  });

  it("cancels out an entry cleanly when reversed via Reversal Journal", () => {
    const orig: JournalEntry = {
      id: "j-orig",
      workspace_id: "ws-1",
      entry_number: "JE-001",
      entry_date: "2026-12-15",
      description: "Salah Catat Beban",
      reference: null,
      source_type: "manual",
      status: "reversed",
      currency_code: "IDR",
      total_debit: 250_000,
      total_credit: 250_000,
      lines: [
        { id: "o-1", journal_entry_id: "j-orig", account_id: "coa-6101", line_number: 1, description: null, debit: 250_000, credit: 0 },
        { id: "o-2", journal_entry_id: "j-orig", account_id: "coa-1101", line_number: 2, description: null, debit: 0, credit: 250_000 },
      ],
    };
    const revLines = buildReversalLines(orig);
    expect(validateJournalLines(revLines, validIds).ok).toBe(true);

    const rev: JournalEntry = {
      ...orig,
      id: "j-rev",
      entry_number: "JE-002",
      status: "posted",
      source_type: "reversal",
      lines: revLines.map((l, idx) => ({
        id: `r-${idx}`,
        journal_entry_id: "j-rev",
        account_id: l.account_id,
        line_number: idx + 1,
        description: l.description ?? null,
        debit: l.debit,
        credit: l.credit,
      })),
    };

    const tb = computeTrialBalance(coa, [orig, rev]);
    expect(tb.isBalanced).toBe(true);
    expect(tb.rows).toHaveLength(0);
    expect(computeGeneralLedger(coa, [orig, rev]).every((l) => l.endingBalance === 0)).toBe(true);
  });

  it("derives balanced double-entry journals from operational accounts and transactions", () => {
    const accounts: Account[] = [
      {
        id: "a-1",
        user_id: "u-1",
        name: "BCA",
        type: "bank",
        balance: 2_500_000,
        opening_balance: 2_000_000,
        currency_code: "IDR",
        is_archived: false,
        institution_id: null,
        masked_account_number: null,
        last_four: null,
        display_name: "BCA",
        is_primary: true,
        connection_type: "manual",
        connection_status: "manual",
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    ];
    const categories: Category[] = [];
    const txs: Transaction[] = [
      {
        id: "t-1",
        user_id: "u-1",
        account_id: "a-1",
        category_id: null,
        kind: "income",
        source: "manual",
        amount: 800_000,
        title: "Pendapatan Konsultasi",
        note: null,
        status: "completed",
        occurred_at: "2026-12-10T00:00:00Z",
        created_at: "2026-12-10T00:00:00Z",
        updated_at: "2026-12-10T00:00:00Z",
      },
      {
        id: "t-2",
        user_id: "u-1",
        account_id: "a-1",
        category_id: null,
        kind: "expense",
        source: "manual",
        amount: 300_000,
        title: "Biaya Internet",
        note: null,
        status: "completed",
        occurred_at: "2026-12-12T00:00:00Z",
        created_at: "2026-12-12T00:00:00Z",
        updated_at: "2026-12-12T00:00:00Z",
      },
    ];

    const derived = deriveOperationalJournals({
      workspaceId: "ws-1",
      coa,
      accounts,
      transactions: txs,
      categories,
    });
    expect(derived).toHaveLength(3);
    expect(computeTrialBalance(coa, derived).isBalanced).toBe(true);
    const bs = computeBalanceSheet(coa, derived);
    expect(bs.isBalanced).toBe(true);
    expect(bs.totalAssets).toBe(2_500_000);
    expect(bs.currentPeriodNetProfit).toBe(500_000);
  });
});
