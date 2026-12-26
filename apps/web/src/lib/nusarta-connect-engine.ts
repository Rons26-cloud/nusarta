/**
 * NUSARTA CONNECT — Enterprise Bank & E-Wallet Integration, Transfer Engine,
 * Dual Balance Reconciliation, Official Receipt Builder & HMAC-SHA256 Webhook Verifier.
 *
 * ABSOLUTE SECURITY INVARIANTS:
 * 1. NUSARTA NEVER collects, prompts for, transmits, logs, or stores ATM PIN,
 *    mobile banking PIN, DANA/GoPay/OVO/ShopeePay PIN, bank passwords, or OTP.
 * 2. External provider authorization happens strictly inside the provider's official
 *    OAuth / SNAP BI redirect or Sandbox authorization environment.
 * 3. Never claims NUSARTA ledger balance equals real-time bank balance unless
 *    confirmed by an official provider sync (`lastSyncedAt`).
 * 4. Every transfer uses an `idempotencyKey` and only settles after confirmed status.
 */

export type ConnectionStatus =
  | "not_connected"
  | "connecting"
  | "connected"
  | "expired"
  | "reauthorization_required"
  | "disconnected"
  | "error";

export type ProviderCategory = "bank" | "ewallet" | "payment_gateway";

export type IntegrationMode = "sandbox" | "official_open_banking" | "statement_import";

export type TransferType =
  | "bank_transfer"
  | "ewallet_transfer"
  | "internal_transfer"
  | "business_payment"
  | "supplier_payment"
  | "customer_refund";

export type TransferStatus =
  | "initiated"
  | "awaiting_provider_auth"
  | "pending"
  | "succeeded"
  | "failed"
  | "reversed";

export interface FinancialProviderCatalogItem {
  code: string;
  name: string;
  category: ProviderCategory;
  protocol: string;
  defaultAdminFee: number;
  sandboxSupported: boolean;
  officialPartnerStatus: "sandbox_ready" | "partner_onboarding_required";
  supportedScopes: string[];
  accentColor: string;
  authNotice: string;
}

export const CONNECT_PROVIDER_CATALOG: readonly FinancialProviderCatalogItem[] = [
  {
    code: "DANA",
    name: "DANA Indonesia",
    category: "ewallet",
    protocol: "SNAP BI / DANA Open API OAuth 2.0",
    defaultAdminFee: 0,
    sandboxSupported: true,
    officialPartnerStatus: "sandbox_ready",
    supportedScopes: ["balance.read", "transactions.read", "transfer.initiate_redirect"],
    accentColor: "#118EEA",
    authNotice:
      "Otorisasi & PIN DANA hanya dimasukkan di aplikasi/halaman resmi DANA. NUSARTA tidak pernah meminta atau menyimpan PIN/OTP DANA.",
  },
  {
    code: "GOPAY",
    name: "GoPay",
    category: "ewallet",
    protocol: "SNAP BI / GoPay Partner OAuth",
    defaultAdminFee: 2500,
    sandboxSupported: true,
    officialPartnerStatus: "sandbox_ready",
    supportedScopes: ["balance.read", "transactions.read", "transfer.initiate_redirect"],
    accentColor: "#00AED6",
    authNotice:
      "Persetujuan transaksi dilakukan langsung di aplikasi GoPay/Gojek resmi menggunakan PIN/Biometrik penyedia.",
  },
  {
    code: "OVO",
    name: "OVO",
    category: "ewallet",
    protocol: "SNAP BI / OVO Official Partner API",
    defaultAdminFee: 2500,
    sandboxSupported: true,
    officialPartnerStatus: "partner_onboarding_required",
    supportedScopes: ["balance.read", "transactions.read"],
    accentColor: "#4C3494",
    authNotice:
      "Koneksi produksi OVO memerlukan aktivasi kemitraan resmi. Mode Sandbox & impor mutasi CSV tersedia untuk uji coba aman.",
  },
  {
    code: "SHOPEEPAY",
    name: "ShopeePay",
    category: "ewallet",
    protocol: "SNAP BI / ShopeePay Open API",
    defaultAdminFee: 0,
    sandboxSupported: true,
    officialPartnerStatus: "partner_onboarding_required",
    supportedScopes: ["balance.read", "transactions.read"],
    accentColor: "#EE4D2D",
    authNotice:
      "PIN ShopeePay hanya dimasukkan di aplikasi ShopeePay resmi. Mode Sandbox aman tanpa dana nyata tersedia untuk pengujian.",
  },
  {
    code: "BCA",
    name: "Bank Central Asia (BCA)",
    category: "bank",
    protocol: "SNAP BI Open Banking (myBCA / KlikBCA Bisnis)",
    defaultAdminFee: 2500,
    sandboxSupported: true,
    officialPartnerStatus: "sandbox_ready",
    supportedScopes: ["balance.read", "statement.read", "transfer.bi_fast_redirect"],
    accentColor: "#00529C",
    authNotice:
      "Koneksi BCA menggunakan standar SNAP BI OAuth & KeyBCA/m-BCA resmi. NUSARTA tidak pernah meminta PIN ATM, PIN m-BCA, atau token KeyBCA.",
  },
  {
    code: "MANDIRI",
    name: "Bank Mandiri",
    category: "bank",
    protocol: "SNAP BI / Kopra & Livin' Open API",
    defaultAdminFee: 2500,
    sandboxSupported: true,
    officialPartnerStatus: "sandbox_ready",
    supportedScopes: ["balance.read", "statement.read", "transfer.bi_fast_redirect"],
    accentColor: "#003D79",
    authNotice:
      "Autentikasi penuh di lingkungan resmi Bank Mandiri (Livin' / Kopra). Token akses tersimpan terenkripsi & dapat dicabut kapan saja.",
  },
  {
    code: "BRI",
    name: "Bank Rakyat Indonesia (BRI)",
    category: "bank",
    protocol: "BRIAPI / SNAP BI Open Banking",
    defaultAdminFee: 2500,
    sandboxSupported: true,
    officialPartnerStatus: "sandbox_ready",
    supportedScopes: ["balance.read", "statement.read", "transfer.bi_fast_redirect"],
    accentColor: "#00529B",
    authNotice:
      "Menggunakan OAuth resmi BRIAPI / SNAP BI. Tidak ada screen scraping dan tidak ada penyimpanan kata sandi BRImo.",
  },
  {
    code: "BNI",
    name: "Bank Negara Indonesia (BNI)",
    category: "bank",
    protocol: "BNI Open API / SNAP BI",
    defaultAdminFee: 2500,
    sandboxSupported: true,
    officialPartnerStatus: "sandbox_ready",
    supportedScopes: ["balance.read", "statement.read", "transfer.bi_fast_redirect"],
    accentColor: "#F15A23",
    authNotice:
      "Otorisasi dilakukan di kanal resmi BNI (wondr / BNIDirect). NUSARTA hanya menerima token izin terbatas dengan masa berlaku.",
  },
];

export const CONNECTION_STATUS_LABELS: Record<ConnectionStatus, string> = {
  not_connected: "Not Connected",
  connecting: "Connecting",
  connected: "Connected",
  expired: "Expired",
  reauthorization_required: "Reauthorization Required",
  disconnected: "Disconnected",
  error: "Error",
};

export const TRANSFER_TYPE_LABELS: Record<TransferType, string> = {
  bank_transfer: "Bank Transfer",
  ewallet_transfer: "E-Wallet Transfer",
  internal_transfer: "Internal Account Transfer",
  business_payment: "Business Payment",
  supplier_payment: "Supplier Payment",
  customer_refund: "Customer Refund",
};

export interface ConnectedAccountRecord {
  id: string;
  workspaceId: string;
  providerCode: string;
  providerName: string;
  providerCategory: ProviderCategory;
  integrationMode: IntegrationMode;
  connectionStatus: ConnectionStatus;
  accountHolderName: string;
  accountNumberMasked: string;
  linkedAccountId?: string | null;
  currency: string;
  providerBalance: number;
  pendingReserve: number;
  grantedScopes: string[];
  consentExpiresAt?: string | null;
  lastSyncedAt?: string | null;
  lastError?: string | null;
}

export interface TransferOrderRecord {
  id: string;
  workspaceId: string;
  idempotencyKey: string;
  nusartaTxRef: string;
  providerTxId?: string | null;
  providerReferenceNo?: string | null;
  transferType: TransferType;
  integrationMode: "sandbox" | "official_open_banking" | "manual_verified";
  sourceConnectionId?: string | null;
  sourceAccountId?: string | null;
  sourceAccountName: string;
  sourceProviderCode: string;
  destinationAccountId?: string | null;
  recipientName: string;
  recipientProvider: string;
  recipientAccountMasked: string;
  amount: number;
  adminFee: number;
  totalDebit: number;
  currency: string;
  note?: string;
  status: TransferStatus;
  providerAuthUrl?: string | null;
  failureReason?: string | null;
  authorizedAt?: string | null;
  settledAt?: string | null;
  reversedAt?: string | null;
  createdAt: string;
}

export interface SyncLogRecord {
  id: string;
  connectionId?: string | null;
  providerCode: string;
  syncType: "manual" | "scheduled" | "webhook" | "statement_import";
  status: "started" | "succeeded" | "partial" | "failed";
  matchedCount: number;
  unmatchedCount: number;
  duplicateCount: number;
  durationMs: number;
  message: string;
  createdAt: string;
}

export interface WebhookLogRecord {
  id: string;
  providerCode: string;
  eventId: string;
  eventType: string;
  signatureValid: boolean;
  processingStatus: "received" | "processed" | "duplicate" | "rejected";
  transferRef?: string;
  createdAt: string;
}

export interface DualBalanceSummary {
  providerBalance: number;
  ledgerBalance: number;
  pendingReserve: number;
  availableProviderBalance: number;
  discrepancy: number;
  isReconciled: boolean;
  lastSyncedAt: string | null;
}

export interface TransferBreakdown {
  amount: number;
  adminFee: number;
  totalDebit: number;
  countsAsConsolidatedExpense: boolean;
  journalLines: Array<{
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
  }>;
}

export interface TransferStateResult {
  nextStatus: TransferStatus;
  nextProviderBalance: number;
  nextPendingReserve: number;
  postFinalJournal: boolean;
  postReversalJournal: boolean;
  releaseReserve: boolean;
}

export interface OfficialTransactionReceipt {
  nusartaTransactionId: string;
  providerTransactionId: string;
  providerName: string;
  sourceAccountName: string;
  recipientName: string;
  recipientProvider: string;
  recipientAccountMasked: string;
  amount: number;
  adminFee: number;
  totalDebit: number;
  currency: string;
  dateLabel: string;
  timeLabel: string;
  status: TransferStatus;
  referenceNumber: string;
  verificationMode: "sandbox_simulated" | "provider_webhook_confirmed" | "pending_confirmation";
  note: string;
}

export interface StatementRow {
  statementDate: string;
  description: string;
  amount: number;
  direction: "credit" | "debit";
  providerTxId?: string;
}

export interface LedgerTxCandidate {
  id: string;
  date: string;
  amount: number;
  type: "income" | "expense" | "transfer";
  description?: string;
}

export interface ReconciliationResultItem extends StatementRow {
  matchStatus: "matched" | "unmatched" | "duplicate";
  matchedTransactionId: string | null;
  reason: string;
}

const FORBIDDEN_CREDENTIAL_KEYS = new Set([
  "pin",
  "atm_pin",
  "atmpin",
  "dana_pin",
  "danapin",
  "ewallet_pin",
  "mpin",
  "otp",
  "bank_otp",
  "sms_otp",
  "bank_password",
  "password_bank",
  "cvv",
  "cvc",
  "card_pin",
]);

/**
 * Security Guard: Ensures NO request/payload in NUSARTA Connect ever accepts
 * bank PINs, e-wallet PINs, bank passwords, or OTP codes.
 */
export function assertZeroCredentialHarvesting(payload: Record<string, unknown>): {
  safe: boolean;
  blockedField?: string;
} {
  for (const key of Object.keys(payload)) {
    const normalized = key.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (FORBIDDEN_CREDENTIAL_KEYS.has(normalized)) {
      return { safe: false, blockedField: key };
    }
  }
  return { safe: true };
}

/**
 * Masks bank account or phone number leaving only the last 4 digits visible.
 */
export function maskAccountNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length <= 4) {
    return digits.length > 0 ? `•••• ${digits}` : "•••• 0000";
  }
  const last4 = digits.slice(-4);
  return `•••• •••• ${last4}`;
}

/**
 * Generates an official-format NUSARTA transfer reference & idempotency key.
 */
export function generateNusartaTxRef(prefix = "NSR"): string {
  const stamp = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 6).toUpperCase()
      : Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

export function generateIdempotencyKey(scope = "trf"): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `nusarta_${scope}_${rand}`;
}

/**
 * Computes Dual Balance (Provider Balance vs NUSARTA Ledger Balance) with pending reserve.
 */
export function computeDualBalance(
  providerBalance: number,
  ledgerBalance: number,
  pendingReserve: number,
  lastSyncedAt: string | null,
): DualBalanceSummary {
  const safeProvider = Number.isFinite(providerBalance) ? providerBalance : 0;
  const safeLedger = Number.isFinite(ledgerBalance) ? ledgerBalance : 0;
  const safeReserve = Math.max(0, Number.isFinite(pendingReserve) ? pendingReserve : 0);
  const availableProviderBalance = Math.max(0, safeProvider - safeReserve);
  const discrepancy = Number((safeProvider - safeLedger).toFixed(2));
  return {
    providerBalance: safeProvider,
    ledgerBalance: safeLedger,
    pendingReserve: safeReserve,
    availableProviderBalance,
    discrepancy,
    isReconciled: Math.abs(discrepancy) < 0.01 && safeReserve === 0,
    lastSyncedAt,
  };
}

/**
 * Calculates transfer total debit and double-entry journal preview.
 * - Admin fee is separated as Bank/Transfer Admin Expense (5220).
 * - Internal Account Transfer is NOT counted as consolidated expense.
 */
export function calculateTransferBreakdown(
  amount: number,
  adminFee: number,
  transferType: TransferType,
): TransferBreakdown {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Nominal transfer harus lebih besar dari 0.");
  }
  if (!Number.isFinite(adminFee) || adminFee < 0) {
    throw new Error("Biaya administrasi tidak boleh negatif.");
  }
  const totalDebit = Number((amount + adminFee).toFixed(2));
  const countsAsConsolidatedExpense = transferType !== "internal_transfer";

  const debitTarget =
    transferType === "internal_transfer"
      ? { accountCode: "1120", accountName: "Rekening Tujuan Internal" }
      : transferType === "supplier_payment"
        ? { accountCode: "2110", accountName: "Utang Usaha (AP)" }
        : transferType === "customer_refund"
          ? { accountCode: "4190", accountName: "Retur & Pengembalian Pelanggan" }
          : { accountCode: "5100", accountName: "Beban / Pengeluaran Transfer" };

  const journalLines: TransferBreakdown["journalLines"] = [
    {
      accountCode: debitTarget.accountCode,
      accountName: debitTarget.accountName,
      debit: amount,
      credit: 0,
    },
  ];

  if (adminFee > 0) {
    journalLines.push({
      accountCode: "5220",
      accountName: "Beban Administrasi Bank & E-Wallet",
      debit: adminFee,
      credit: 0,
    });
  }

  journalLines.push({
    accountCode: "1110",
    accountName: "Kas / Bank / E-Wallet Sumber",
    debit: 0,
    credit: totalDebit,
  });

  return {
    amount,
    adminFee,
    totalDebit,
    countsAsConsolidatedExpense,
    journalLines,
  };
}

/**
 * Applies strict state-machine balance transitions for Transfer Orders:
 * - `pending`: reserves `totalDebit` in `pendingReserve`, does NOT finalize deduction.
 * - `succeeded`: releases reserve and deducts `totalDebit` from `providerBalance`.
 * - `failed`: releases reserve without touching `providerBalance` (no final expense).
 * - `reversed`: restores `totalDebit` to `providerBalance` and flags reversal journal.
 */
export function applyTransferLifecycleTransition(
  currentProviderBalance: number,
  currentPendingReserve: number,
  currentStatus: TransferStatus,
  nextStatus: TransferStatus,
  totalDebit: number,
): TransferStateResult {
  if (nextStatus === "pending") {
    const alreadyReserved = currentStatus === "pending";
    return {
      nextStatus: "pending",
      nextProviderBalance: currentProviderBalance,
      nextPendingReserve: alreadyReserved
        ? currentPendingReserve
        : Number((currentPendingReserve + totalDebit).toFixed(2)),
      postFinalJournal: false,
      postReversalJournal: false,
      releaseReserve: false,
    };
  }

  if (nextStatus === "succeeded") {
    if (currentStatus === "succeeded") {
      return {
        nextStatus: "succeeded",
        nextProviderBalance: currentProviderBalance,
        nextPendingReserve: currentPendingReserve,
        postFinalJournal: false,
        postReversalJournal: false,
        releaseReserve: false,
      };
    }
    const release = currentStatus === "pending" ? totalDebit : 0;
    return {
      nextStatus: "succeeded",
      nextProviderBalance: Number((currentProviderBalance - totalDebit).toFixed(2)),
      nextPendingReserve: Math.max(0, Number((currentPendingReserve - release).toFixed(2))),
      postFinalJournal: true,
      postReversalJournal: false,
      releaseReserve: release > 0,
    };
  }

  if (nextStatus === "failed") {
    const release = currentStatus === "pending" ? totalDebit : 0;
    return {
      nextStatus: "failed",
      nextProviderBalance: currentProviderBalance,
      nextPendingReserve: Math.max(0, Number((currentPendingReserve - release).toFixed(2))),
      postFinalJournal: false,
      postReversalJournal: false,
      releaseReserve: release > 0,
    };
  }

  if (nextStatus === "reversed") {
    if (currentStatus !== "succeeded") {
      throw new Error("Reversal hanya dapat dilakukan pada transaksi berstatus succeeded.");
    }
    return {
      nextStatus: "reversed",
      nextProviderBalance: Number((currentProviderBalance + totalDebit).toFixed(2)),
      nextPendingReserve: currentPendingReserve,
      postFinalJournal: false,
      postReversalJournal: true,
      releaseReserve: false,
    };
  }

  return {
    nextStatus,
    nextProviderBalance: currentProviderBalance,
    nextPendingReserve: currentPendingReserve,
    postFinalJournal: false,
    postReversalJournal: false,
    releaseReserve: false,
  };
}

/**
 * Builds an official Transaction Receipt object. Never fakes confirmation on pending/failed orders.
 */
export function buildOfficialTransactionReceipt(
  order: TransferOrderRecord,
): OfficialTransactionReceipt {
  const ts = order.settledAt ?? order.authorizedAt ?? order.createdAt;
  const dateObj = new Date(ts);
  const validDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;

  const dateLabel = validDate.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const timeLabel = validDate.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const verificationMode: OfficialTransactionReceipt["verificationMode"] =
    order.status !== "succeeded" && order.status !== "reversed"
      ? "pending_confirmation"
      : order.integrationMode === "official_open_banking"
        ? "provider_webhook_confirmed"
        : "sandbox_simulated";

  return {
    nusartaTransactionId: order.nusartaTxRef,
    providerTransactionId: order.providerTxId ?? "PENDING-PROVIDER-ID",
    providerName: order.sourceProviderCode,
    sourceAccountName: order.sourceAccountName,
    recipientName: order.recipientName,
    recipientProvider: order.recipientProvider,
    recipientAccountMasked: order.recipientAccountMasked,
    amount: order.amount,
    adminFee: order.adminFee,
    totalDebit: order.totalDebit,
    currency: order.currency,
    dateLabel,
    timeLabel,
    status: order.status,
    referenceNumber: order.providerReferenceNo ?? order.idempotencyKey.slice(0, 24).toUpperCase(),
    verificationMode,
    note: order.note?.trim() || "-",
  };
}

export function formatReceiptAsPlainText(receipt: OfficialTransactionReceipt): string {
  const badge =
    receipt.verificationMode === "provider_webhook_confirmed"
      ? "TERKONFIRMASI RESMI PENYEDIA"
      : receipt.verificationMode === "sandbox_simulated"
        ? "SANDBOX TEST RECEIPT (BUKAN TRANSAKSI DANA NYATA)"
        : "MENUNGGU KONFIRMASI PENYEDIA";

  return [
    "==========================================",
    "          NUSARTA TRANSACTION RECEIPT      ",
    `          [${badge}]`,
    "==========================================",
    `NUSARTA Tx ID   : ${receipt.nusartaTransactionId}`,
    `Provider Tx ID  : ${receipt.providerTransactionId}`,
    `Reference No    : ${receipt.referenceNumber}`,
    `Status          : ${receipt.status.toUpperCase()}`,
    `Tanggal & Jam   : ${receipt.dateLabel} ${receipt.timeLabel}`,
    "------------------------------------------",
    `Sumber Rekening : ${receipt.sourceAccountName} (${receipt.providerName})`,
    `Penerima        : ${receipt.recipientName}`,
    `Tujuan          : ${receipt.recipientProvider} ${receipt.recipientAccountMasked}`,
    "------------------------------------------",
    `Nominal Transfer: ${receipt.currency} ${receipt.amount.toLocaleString("id-ID")}`,
    `Biaya Admin     : ${receipt.currency} ${receipt.adminFee.toLocaleString("id-ID")}`,
    `Total Debit     : ${receipt.currency} ${receipt.totalDebit.toLocaleString("id-ID")}`,
    `Catatan         : ${receipt.note}`,
    "==========================================",
    "NUSARTA — Your Money. Your Business. Your Control.",
  ].join("\n");
}

/**
 * Parses CSV bank/e-wallet statement lines:
 * Expected columns (header optional): date,description,amount,direction[,provider_tx_id]
 * Example: 2026-12-26,Transfer DANA ke Supplier,200000,debit,DANA-TX-99182
 */
export function parseBankStatementCsv(csvText: string): StatementRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const rows: StatementRow[] = [];

  for (const line of lines) {
    // Skip header line
    if (/^(date|tanggal)[,;]/i.test(line)) continue;
    const sep = line.includes(";") && !line.includes(",") ? ";" : ",";
    const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (cols.length < 3) continue;

    const rawDate = cols[0];
    const description = cols[1] || "Mutasi Bank";
    const rawAmount = Number(cols[2].replace(/[^0-9.-]/g, ""));
    if (!Number.isFinite(rawAmount) || rawAmount === 0) continue;

    const rawDir = (cols[3] ?? "").toLowerCase();
    let direction: "credit" | "debit";
    if (rawDir === "credit" || rawDir === "cr" || rawDir === "masuk" || rawDir === "income") {
      direction = "credit";
    } else if (rawDir === "debit" || rawDir === "db" || rawDir === "keluar" || rawDir === "expense") {
      direction = "debit";
    } else {
      direction = rawAmount > 0 ? "credit" : "debit";
    }

    const statementDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);

    rows.push({
      statementDate,
      description,
      amount: Math.abs(rawAmount),
      direction,
      providerTxId: cols[4] || undefined,
    });
  }

  return rows;
}

/**
 * Reconciles imported statement rows against NUSARTA ledger transactions.
 * Detects duplicates (via providerTxId or identical row fingerprint) and matches by
 * amount + direction + date window (±2 days).
 */
export function reconcileStatementRows(
  statementRows: StatementRow[],
  ledgerTransactions: LedgerTxCandidate[],
  existingProviderTxIds: Iterable<string> = [],
): {
  items: ReconciliationResultItem[];
  matchedCount: number;
  unmatchedCount: number;
  duplicateCount: number;
} {
  const seenProviderIds = new Set<string>(existingProviderTxIds);
  const seenFingerprints = new Set<string>();
  const usedLedgerIds = new Set<string>();
  const items: ReconciliationResultItem[] = [];

  for (const row of statementRows) {
    const fingerprint = `${row.statementDate}|${row.direction}|${row.amount.toFixed(2)}|${row.description.toLowerCase()}`;
    if ((row.providerTxId && seenProviderIds.has(row.providerTxId)) || seenFingerprints.has(fingerprint)) {
      items.push({
        ...row,
        matchStatus: "duplicate",
        matchedTransactionId: null,
        reason: row.providerTxId
          ? `Duplikat Provider Transaction ID (${row.providerTxId})`
          : "Duplikat baris mutasi identik",
      });
      continue;
    }

    if (row.providerTxId) seenProviderIds.add(row.providerTxId);
    seenFingerprints.add(fingerprint);

    const rowTime = new Date(row.statementDate).getTime();
    const match = ledgerTransactions.find((tx) => {
      if (usedLedgerIds.has(tx.id)) return false;
      const expectedDir: "credit" | "debit" = tx.type === "income" ? "credit" : "debit";
      if (expectedDir !== row.direction) return false;
      if (Math.abs(Math.abs(tx.amount) - row.amount) > 0.01) return false;
      const txTime = new Date(tx.date.slice(0, 10)).getTime();
      if (Number.isNaN(txTime) || Number.isNaN(rowTime)) return true;
      const diffDays = Math.abs(txTime - rowTime) / 86_400_000;
      return diffDays <= 2;
    });

    if (match) {
      usedLedgerIds.add(match.id);
      items.push({
        ...row,
        matchStatus: "matched",
        matchedTransactionId: match.id,
        reason: "Cocok otomatis dengan transaksi ledger NUSARTA (±2 hari)",
      });
    } else {
      items.push({
        ...row,
        matchStatus: "unmatched",
        matchedTransactionId: null,
        reason: "Belum tercatat di ledger NUSARTA — siap direkonsiliasi",
      });
    }
  }

  return {
    items,
    matchedCount: items.filter((i) => i.matchStatus === "matched").length,
    unmatchedCount: items.filter((i) => i.matchStatus === "unmatched").length,
    duplicateCount: items.filter((i) => i.matchStatus === "duplicate").length,
  };
}

/**
 * Web Crypto HMAC-SHA256 Webhook Signer & Constant-Time Verifier
 * (Works natively in Cloudflare Workers, Edge Runtime, Node.js 20+, and Browsers).
 */
export async function signWebhookPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(payload));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyWebhookSignature(
  payload: string,
  providedSignatureHex: string,
  secret: string,
): Promise<boolean> {
  const cleaned = providedSignatureHex.trim().replace(/^sha256=/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleaned) || !secret) return false;
  const expected = await signWebhookPayload(payload, secret);
  if (expected.length !== cleaned.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ cleaned.charCodeAt(i);
  }
  return diff === 0;
}
