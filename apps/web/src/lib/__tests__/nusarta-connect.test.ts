import { describe, expect, it } from "vitest";
import {
  applyTransferLifecycleTransition,
  assertZeroCredentialHarvesting,
  buildOfficialTransactionReceipt,
  calculateTransferBreakdown,
  computeDualBalance,
  CONNECT_PROVIDER_CATALOG,
  formatReceiptAsPlainText,
  maskAccountNumber,
  parseBankStatementCsv,
  reconcileStatementRows,
  signWebhookPayload,
  verifyWebhookSignature,
  type TransferOrderRecord,
} from "../nusarta-connect-engine";

describe("NUSARTA CONNECT — Enterprise Bank & E-Wallet Integration Engine", () => {
  it("enforces zero credential harvesting by rejecting PIN, bank password, and OTP fields", () => {
    expect(assertZeroCredentialHarvesting({ provider_code: "DANA", amount: 200000 })).toEqual({
      safe: true,
    });
    expect(assertZeroCredentialHarvesting({ dana_pin: "123456" })).toEqual({
      safe: false,
      blockedField: "dana_pin",
    });
    expect(assertZeroCredentialHarvesting({ atm_pin: "654321" }).safe).toBe(false);
    expect(assertZeroCredentialHarvesting({ otp: "998877" }).safe).toBe(false);
    expect(assertZeroCredentialHarvesting({ bank_password: "secret" }).safe).toBe(false);
  });

  it("includes required Indonesian banks & e-wallets in the provider catalog", () => {
    const codes = CONNECT_PROVIDER_CATALOG.map((p) => p.code);
    for (const required of ["DANA", "GOPAY", "OVO", "SHOPEEPAY", "BCA", "MANDIRI", "BRI", "BNI"]) {
      expect(codes).toContain(required);
    }
  });

  it("masks bank/e-wallet account numbers leaving only last 4 digits", () => {
    expect(maskAccountNumber("081234567890")).toBe("•••• •••• 7890");
    expect(maskAccountNumber("4821")).toBe("•••• 4821");
  });

  it("calculates DANA Rp1.000.000 -> Rp200.000 transfer with Rp0 and Rp2.500 admin fees accurately", () => {
    const freeBreakdown = calculateTransferBreakdown(200_000, 0, "ewallet_transfer");
    expect(freeBreakdown.totalDebit).toBe(200_000);
    expect(freeBreakdown.countsAsConsolidatedExpense).toBe(true);
    const totalDebitLines = freeBreakdown.journalLines.reduce((s, l) => s + l.debit, 0);
    const totalCreditLines = freeBreakdown.journalLines.reduce((s, l) => s + l.credit, 0);
    expect(totalDebitLines).toBe(totalCreditLines);

    // Pending reserves funds without finalizing deduction
    const pendingState = applyTransferLifecycleTransition(
      1_000_000,
      0,
      "awaiting_provider_auth",
      "pending",
      freeBreakdown.totalDebit,
    );
    expect(pendingState.nextProviderBalance).toBe(1_000_000);
    expect(pendingState.nextPendingReserve).toBe(200_000);
    expect(pendingState.postFinalJournal).toBe(false);

    // Succeeded deducts balance & releases reserve -> Rp800.000
    const settledFree = applyTransferLifecycleTransition(
      pendingState.nextProviderBalance,
      pendingState.nextPendingReserve,
      "pending",
      "succeeded",
      freeBreakdown.totalDebit,
    );
    expect(settledFree.nextProviderBalance).toBe(800_000);
    expect(settledFree.nextPendingReserve).toBe(0);
    expect(settledFree.postFinalJournal).toBe(true);

    // With Rp2.500 admin fee -> Rp797.500
    const feeBreakdown = calculateTransferBreakdown(200_000, 2_500, "bank_transfer");
    expect(feeBreakdown.totalDebit).toBe(202_500);
    const settledWithFee = applyTransferLifecycleTransition(
      1_000_000,
      202_500,
      "pending",
      "succeeded",
      feeBreakdown.totalDebit,
    );
    expect(settledWithFee.nextProviderBalance).toBe(797_500);

    // Internal transfer is NOT counted as consolidated expense
    const internal = calculateTransferBreakdown(500_000, 0, "internal_transfer");
    expect(internal.countsAsConsolidatedExpense).toBe(false);
  });

  it("releases reserve on failed transfer and restores balance with reversal journal on reversed transfer", () => {
    const failed = applyTransferLifecycleTransition(1_000_000, 200_000, "pending", "failed", 200_000);
    expect(failed.nextProviderBalance).toBe(1_000_000);
    expect(failed.nextPendingReserve).toBe(0);
    expect(failed.postFinalJournal).toBe(false);

    const reversed = applyTransferLifecycleTransition(800_000, 0, "succeeded", "reversed", 200_000);
    expect(reversed.nextProviderBalance).toBe(1_000_000);
    expect(reversed.postReversalJournal).toBe(true);
  });

  it("computes Dual Balance (Provider vs NUSARTA Ledger) & pending reserve", () => {
    const dual = computeDualBalance(1_000_000, 800_000, 200_000, "2026-12-26T10:00:00Z");
    expect(dual.availableProviderBalance).toBe(800_000);
    expect(dual.discrepancy).toBe(200_000);
    expect(dual.isReconciled).toBe(false);

    const synced = computeDualBalance(800_000, 800_000, 0, "2026-12-26T10:05:00Z");
    expect(synced.isReconciled).toBe(true);
  });

  it("builds official Transaction Receipt with masked account and verification badge", () => {
    const order: TransferOrderRecord = {
      id: "ord-1",
      workspaceId: "ws-1",
      idempotencyKey: "nusarta_trf_1234567890abcdef",
      nusartaTxRef: "NSR-20261226-ABC123",
      providerTxId: "DANA-998877",
      providerReferenceNo: "REF-77889900",
      transferType: "ewallet_transfer",
      integrationMode: "sandbox",
      sourceAccountName: "DANA (•••• 4821)",
      sourceProviderCode: "DANA",
      recipientName: "PT Supplier Nusantara",
      recipientProvider: "BCA",
      recipientAccountMasked: "•••• •••• 7890",
      amount: 200_000,
      adminFee: 2_500,
      totalDebit: 202_500,
      currency: "IDR",
      note: "Invoice #01",
      status: "succeeded",
      settledAt: "2026-12-26T12:00:00Z",
      createdAt: "2026-12-26T11:59:00Z",
    };

    const receipt = buildOfficialTransactionReceipt(order);
    expect(receipt.nusartaTransactionId).toBe("NSR-20261226-ABC123");
    expect(receipt.providerTransactionId).toBe("DANA-998877");
    expect(receipt.verificationMode).toBe("sandbox_simulated");
    const plain = formatReceiptAsPlainText(receipt);
    expect(plain).toContain("SANDBOX TEST RECEIPT");
    expect(plain).toContain("•••• •••• 7890");
  });

  it("parses CSV statements, matches ledger transactions, and prevents duplicates", () => {
    const csv = [
      "date,description,amount,direction,provider_tx_id",
      "2026-12-26,Bayar Supplier,200000,debit,DANA-001",
      "2026-12-26,Bayar Supplier,200000,debit,DANA-001",
      "2026-12-26,Pelunasan Klien,1500000,credit,BCA-002",
    ].join("\n");
    const rows = parseBankStatementCsv(csv);
    expect(rows).toHaveLength(3);

    const report = reconcileStatementRows(rows, [
      { id: "tx-1", date: "2026-12-26T08:00:00Z", amount: 200_000, type: "expense" },
    ]);
    expect(report.matchedCount).toBe(1);
    expect(report.duplicateCount).toBe(1);
    expect(report.unmatchedCount).toBe(1);
  });

  it("signs and verifies HMAC-SHA256 webhook payloads accurately and rejects tampering", async () => {
    const payload = JSON.stringify({ event_id: "evt_1", event_type: "transfer.succeeded" });
    const signingInput = "unit-test-hmac-demo-value";
    const sig = await signWebhookPayload(payload, signingInput);

    expect(await verifyWebhookSignature(payload, `sha256=${sig}`, signingInput)).toBe(true);
    expect(await verifyWebhookSignature(`${payload} `, `sha256=${sig}`, signingInput)).toBe(false);
    expect(await verifyWebhookSignature(payload, "sha256=deadbeef", signingInput)).toBe(false);
  });
});
