"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Unlink,
  Webhook,
  X,
} from "lucide-react";
import { createTransaction, formatIdr } from "@/lib/finance-api";
import {
  applyTransferLifecycleTransition,
  buildOfficialTransactionReceipt,
  calculateTransferBreakdown,
  computeDualBalance,
  CONNECT_PROVIDER_CATALOG,
  CONNECTION_STATUS_LABELS,
  formatReceiptAsPlainText,
  generateIdempotencyKey,
  generateNusartaTxRef,
  maskAccountNumber,
  parseBankStatementCsv,
  reconcileStatementRows,
  signWebhookPayload,
  TRANSFER_TYPE_LABELS,
  verifyWebhookSignature,
  type ConnectedAccountRecord,
  type ConnectionStatus,
  type FinancialProviderCatalogItem,
  type OfficialTransactionReceipt,
  type ReconciliationResultItem,
  type SyncLogRecord,
  type TransferOrderRecord,
  type TransferStatus,
  type TransferType,
  type WebhookLogRecord,
} from "@/lib/nusarta-connect-engine";
import { getSupabaseClient } from "@/lib/supabase";
import { GoogleSheetsSyncPanel } from "./GoogleSheetsSyncPanel";
import { useWorkspace } from "./WorkspaceContext";

const CONNECT_STATE_STORAGE_SLOT = "nusarta_enterprise_connect_v1";

interface LocalConnectBundle {
  connections: ConnectedAccountRecord[];
  transfers: TransferOrderRecord[];
  syncLogs: SyncLogRecord[];
  webhookLogs: WebhookLogRecord[];
}

function loadLocalConnectBundle(workspaceId: string): LocalConnectBundle {
  if (typeof window === "undefined") {
    return { connections: [], transfers: [], syncLogs: [], webhookLogs: [] };
  }
  try {
    const raw = window.localStorage.getItem(`${CONNECT_STATE_STORAGE_SLOT}:${workspaceId}`);
    if (!raw) return { connections: [], transfers: [], syncLogs: [], webhookLogs: [] };
    const parsed = JSON.parse(raw) as Partial<LocalConnectBundle>;
    return {
      connections: Array.isArray(parsed.connections) ? parsed.connections : [],
      transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
      syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
      webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs : [],
    };
  } catch {
    return { connections: [], transfers: [], syncLogs: [], webhookLogs: [] };
  }
}

function saveLocalConnectBundle(workspaceId: string, bundle: LocalConnectBundle) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${CONNECT_STATE_STORAGE_SLOT}:${workspaceId}`,
      JSON.stringify(bundle),
    );
  } catch {
    // ignore quota errors
  }
}

function statusPillClass(status: ConnectionStatus | TransferStatus): string {
  switch (status) {
    case "connected":
    case "succeeded":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    case "connecting":
    case "initiated":
    case "awaiting_provider_auth":
    case "pending":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    case "expired":
    case "reauthorization_required":
    case "reversed":
      return "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30";
    case "error":
    case "failed":
      return "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export function NusartaConnectView() {
  const { user, data, activeWorkspace, refresh } = useWorkspace();
  const workspaceId = activeWorkspace?.id ?? user?.id ?? "default";

  const [section, setSection] = useState<
    "accounts" | "transfer" | "sheets" | "reconciliation" | "webhooks"
  >("accounts");
  const [connections, setConnections] = useState<ConnectedAccountRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferOrderRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogRecord[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<WebhookLogRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Connect OAuth / Sandbox consent modal
  const [consentProvider, setConsentProvider] = useState<FinancialProviderCatalogItem | null>(
    null,
  );
  const [connectHolder, setConnectHolder] = useState("");
  const [connectAccNum, setConnectAccNum] = useState("");
  const [connectSandboxBalance, setConnectSandboxBalance] = useState("1000000");
  const [connectLinkedAccId, setConnectLinkedAccId] = useState("");
  const [connectingBusy, setConnectingBusy] = useState(false);

  // Transfer wizard state
  const [transferType, setTransferType] = useState<TransferType>("ewallet_transfer");
  const [sourceConnId, setSourceConnId] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientProvider, setRecipientProvider] = useState("BCA");
  const [recipientAccount, setRecipientAccount] = useState("");
  const [transferAmount, setTransferAmount] = useState("200000");
  const [transferAdminFee, setTransferAdminFee] = useState("0");
  const [transferNote, setTransferNote] = useState("");
  const [reviewingTransfer, setReviewingTransfer] = useState(false);
  const [pendingIdempotencyKey, setPendingIdempotencyKey] = useState("");
  const [authorizingOrder, setAuthorizingOrder] = useState<TransferOrderRecord | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<OfficialTransactionReceipt | null>(null);

  // Reconciliation CSV state
  const [csvInput, setCsvInput] = useState("");
  const [reconItems, setReconItems] = useState<ReconciliationResultItem[]>([]);
  const [reconSummary, setReconSummary] = useState<{
    matched: number;
    unmatched: number;
    duplicate: number;
  } | null>(null);
  const [reconcilingRowIdx, setReconcilingRowIdx] = useState<number | null>(null);

  // Webhook HMAC-SHA256 simulator
  const [webhookTestSecret, setWebhookTestSecret] = useState("nusarta-sandbox-hmac-demo");
  const [webhookTestPayload, setWebhookTestPayload] = useState(
    JSON.stringify(
      {
        event_id: "evt_sandbox_001",
        event_type: "transfer.succeeded",
        provider: "DANA",
        amount: 200000,
        currency: "IDR",
      },
      null,
      2,
    ),
  );
  const [webhookComputedSig, setWebhookComputedSig] = useState<string | null>(null);
  const [webhookVerifyResult, setWebhookVerifyResult] = useState<boolean | null>(null);

  const activeLedgerAccounts = useMemo(
    () => data.accounts.filter((a) => !a.is_archived),
    [data.accounts],
  );

  // Load persisted connections/transfers (Supabase + local fallback)
  const loadConnectState = useCallback(async () => {
    const local = loadLocalConnectBundle(workspaceId);
    setConnections(local.connections);
    setTransfers(local.transfers);
    setSyncLogs(local.syncLogs);
    setWebhookLogs(local.webhookLogs);

    const client = getSupabaseClient();
    if (!client || !activeWorkspace?.id) return;
    try {
      const [connRes, trfRes, logRes] = await Promise.all([
        client
          .from("connected_financial_accounts")
          .select("*")
          .eq("workspace_id", activeWorkspace.id)
          .order("updated_at", { ascending: false }),
        client
          .from("transfer_orders")
          .select("*")
          .eq("workspace_id", activeWorkspace.id)
          .order("created_at", { ascending: false })
          .limit(50),
        client
          .from("integration_sync_logs")
          .select("*")
          .eq("workspace_id", activeWorkspace.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      if (!connRes.error && Array.isArray(connRes.data) && connRes.data.length > 0) {
        const mapped: ConnectedAccountRecord[] = connRes.data.map((r) => ({
          id: String(r.id),
          workspaceId: String(r.workspace_id),
          providerCode: String(r.provider_code),
          providerName: String(r.provider_name),
          providerCategory: (r.provider_category as ConnectedAccountRecord["providerCategory"]) ?? "bank",
          integrationMode: (r.integration_mode as ConnectedAccountRecord["integrationMode"]) ?? "sandbox",
          connectionStatus: (r.connection_status as ConnectionStatus) ?? "connected",
          accountHolderName: String(r.account_holder_name ?? ""),
          accountNumberMasked: String(r.account_number_masked ?? "•••• 0000"),
          linkedAccountId: r.linked_account_id ? String(r.linked_account_id) : null,
          currency: String(r.currency ?? "IDR"),
          providerBalance: Number(r.provider_balance ?? 0),
          pendingReserve: Number(r.pending_reserve ?? 0),
          grantedScopes: Array.isArray(r.granted_scopes) ? (r.granted_scopes as string[]) : [],
          consentExpiresAt: r.consent_expires_at ? String(r.consent_expires_at) : null,
          lastSyncedAt: r.last_synced_at ? String(r.last_synced_at) : null,
          lastError: r.last_error ? String(r.last_error) : null,
        }));
        setConnections(mapped);
      }

      if (!trfRes.error && Array.isArray(trfRes.data) && trfRes.data.length > 0) {
        const mappedTrf: TransferOrderRecord[] = trfRes.data.map((t) => ({
          id: String(t.id),
          workspaceId: String(t.workspace_id),
          idempotencyKey: String(t.idempotency_key),
          nusartaTxRef: String(t.nusarta_tx_ref),
          providerTxId: t.provider_tx_id ? String(t.provider_tx_id) : null,
          providerReferenceNo: t.provider_reference_no ? String(t.provider_reference_no) : null,
          transferType: (t.transfer_type as TransferType) ?? "bank_transfer",
          integrationMode: (t.integration_mode as TransferOrderRecord["integrationMode"]) ?? "sandbox",
          sourceConnectionId: t.source_connection_id ? String(t.source_connection_id) : null,
          sourceAccountId: t.source_account_id ? String(t.source_account_id) : null,
          sourceAccountName: String(t.source_account_name),
          sourceProviderCode: String(t.source_provider_code),
          destinationAccountId: t.destination_account_id ? String(t.destination_account_id) : null,
          recipientName: String(t.recipient_name),
          recipientProvider: String(t.recipient_provider),
          recipientAccountMasked: String(t.recipient_account_masked),
          amount: Number(t.amount),
          adminFee: Number(t.admin_fee),
          totalDebit: Number(t.total_debit),
          currency: String(t.currency ?? "IDR"),
          note: t.note ? String(t.note) : undefined,
          status: (t.status as TransferStatus) ?? "initiated",
          providerAuthUrl: t.provider_auth_url ? String(t.provider_auth_url) : null,
          failureReason: t.failure_reason ? String(t.failure_reason) : null,
          authorizedAt: t.authorized_at ? String(t.authorized_at) : null,
          settledAt: t.settled_at ? String(t.settled_at) : null,
          reversedAt: t.reversed_at ? String(t.reversed_at) : null,
          createdAt: String(t.created_at),
        }));
        setTransfers(mappedTrf);
      }

      if (!logRes.error && Array.isArray(logRes.data) && logRes.data.length > 0) {
        setSyncLogs(
          logRes.data.map((l) => ({
            id: String(l.id),
            connectionId: l.connection_id ? String(l.connection_id) : null,
            providerCode: "SYNC",
            syncType: (l.sync_type as SyncLogRecord["syncType"]) ?? "manual",
            status: (l.status as SyncLogRecord["status"]) ?? "succeeded",
            matchedCount: Number(l.matched_count ?? 0),
            unmatchedCount: Number(l.unmatched_count ?? 0),
            duplicateCount: Number(l.duplicate_count ?? 0),
            durationMs: Number(l.duration_ms ?? 0),
            message: String(l.message ?? ""),
            createdAt: String(l.created_at),
          })),
        );
      }
    } catch {
      // Tables may not be migrated yet; local sandbox state stays operational.
    }
  }, [activeWorkspace?.id, workspaceId]);

  useEffect(() => {
    void loadConnectState();
  }, [loadConnectState]);

  const persistAll = useCallback(
    (
      nextConns: ConnectedAccountRecord[],
      nextTrfs: TransferOrderRecord[],
      nextSyncs: SyncLogRecord[],
      nextWebhooks: WebhookLogRecord[],
    ) => {
      setConnections(nextConns);
      setTransfers(nextTrfs);
      setSyncLogs(nextSyncs);
      setWebhookLogs(nextWebhooks);
      saveLocalConnectBundle(workspaceId, {
        connections: nextConns,
        transfers: nextTrfs,
        syncLogs: nextSyncs,
        webhookLogs: nextWebhooks,
      });
    },
    [workspaceId],
  );

  // Connect Account via OAuth / Sandbox consent modal
  async function handleCompleteProviderConsent(e: React.FormEvent) {
    e.preventDefault();
    if (!consentProvider) return;
    setErrorMsg(null);
    setNotice(null);
    setConnectingBusy(true);

    const parsedBal = Number(connectSandboxBalance.replace(/[^0-9.]/g, ""));
    const safeBalance = Number.isFinite(parsedBal) && parsedBal >= 0 ? parsedBal : 0;
    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + 90 * 86_400_000).toISOString();

    const newConn: ConnectedAccountRecord = {
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `conn-${Date.now()}`,
      workspaceId,
      providerCode: consentProvider.code,
      providerName: consentProvider.name,
      providerCategory: consentProvider.category,
      integrationMode: "sandbox",
      connectionStatus: "connected",
      accountHolderName:
        connectHolder.trim() || user?.email?.split("@")[0] || "Pemilik Rekening",
      accountNumberMasked: maskAccountNumber(connectAccNum || "8821"),
      linkedAccountId: connectLinkedAccId || null,
      currency: "IDR",
      providerBalance: safeBalance,
      pendingReserve: 0,
      grantedScopes: [...consentProvider.supportedScopes],
      consentExpiresAt: expiresIso,
      lastSyncedAt: nowIso,
      lastError: null,
    };

    const client = getSupabaseClient();
    if (client && user && activeWorkspace?.id) {
      try {
        const { data: inserted } = await client
          .from("connected_financial_accounts")
          .insert({
            workspace_id: activeWorkspace.id,
            user_id: user.id,
            provider_code: newConn.providerCode,
            provider_name: newConn.providerName,
            provider_category: newConn.providerCategory,
            integration_mode: "sandbox",
            connection_status: "connected",
            account_holder_name: newConn.accountHolderName,
            account_number_masked: newConn.accountNumberMasked,
            linked_account_id: newConn.linkedAccountId,
            currency: "IDR",
            provider_balance: newConn.providerBalance,
            pending_reserve: 0,
            granted_scopes: newConn.grantedScopes,
            token_vault_ref: `vault:sandbox:${newConn.providerCode.toLowerCase()}:${newConn.id}`,
            consent_granted_at: nowIso,
            consent_expires_at: expiresIso,
            last_synced_at: nowIso,
          })
          .select("id")
          .single();
        if (inserted?.id) newConn.id = String(inserted.id);
      } catch {
        // Persist locally if migration not yet applied
      }
    }

    const syncEntry: SyncLogRecord = {
      id: `sync-${Date.now()}`,
      connectionId: newConn.id,
      providerCode: newConn.providerCode,
      syncType: "manual",
      status: "succeeded",
      matchedCount: 0,
      unmatchedCount: 0,
      duplicateCount: 0,
      durationMs: 142,
      message: `Otorisasi OAuth Sandbox ${newConn.providerName} berhasil (${newConn.grantedScopes.join(", ")}).`,
      createdAt: nowIso,
    };

    persistAll([newConn, ...connections], transfers, [syncEntry, ...syncLogs], webhookLogs);
    setSourceConnId(newConn.id);
    setConsentProvider(null);
    setConnectHolder("");
    setConnectAccNum("");
    setConnectingBusy(false);
    setNotice(
      `${newConn.providerName} (${newConn.accountNumberMasked}) terhubung dalam mode Sandbox resmi. Token tersimpan aman tanpa PIN/OTP.`,
    );
  }

  async function handleUpdateConnectionStatus(
    conn: ConnectedAccountRecord,
    nextStatus: ConnectionStatus,
  ) {
    const nowIso = new Date().toISOString();
    const updated = connections.map((c) =>
      c.id === conn.id
        ? {
            ...c,
            connectionStatus: nextStatus,
            lastSyncedAt: nextStatus === "connected" ? nowIso : c.lastSyncedAt,
            consentExpiresAt:
              nextStatus === "connected"
                ? new Date(Date.now() + 90 * 86_400_000).toISOString()
                : c.consentExpiresAt,
            lastError:
              nextStatus === "error"
                ? "Timeout koneksi ke gateway penyedia (simulasi)."
                : null,
          }
        : c,
    );

    const logItem: SyncLogRecord = {
      id: `sync-${Date.now()}`,
      connectionId: conn.id,
      providerCode: conn.providerCode,
      syncType: "manual",
      status: nextStatus === "error" ? "failed" : "succeeded",
      matchedCount: 0,
      unmatchedCount: 0,
      duplicateCount: 0,
      durationMs: 95,
      message:
        nextStatus === "disconnected"
          ? `Token akses ${conn.providerName} dicabut (Disconnected).`
          : nextStatus === "connected"
            ? `Sinkronisasi & pembaruan izin ${conn.providerName} selesai.`
            : `Status ${conn.providerName} diperbarui menjadi ${CONNECTION_STATUS_LABELS[nextStatus]}.`,
      createdAt: nowIso,
    };

    const client = getSupabaseClient();
    if (client && activeWorkspace?.id) {
      try {
        await client
          .from("connected_financial_accounts")
          .update({
            connection_status: nextStatus,
            last_synced_at: nextStatus === "connected" ? nowIso : conn.lastSyncedAt,
            token_vault_ref: nextStatus === "disconnected" ? null : undefined,
          })
          .eq("id", conn.id);
      } catch {
        // fallback local
      }
    }

    persistAll(updated, transfers, [logItem, ...syncLogs], webhookLogs);
    setNotice(logItem.message);
  }

  // Active source connection for Transfer Wizard
  const activeSourceConn = useMemo(
    () =>
      connections.find((c) => c.id === sourceConnId && c.connectionStatus === "connected") ??
      connections.find((c) => c.connectionStatus === "connected") ??
      null,
    [connections, sourceConnId],
  );

  const parsedTransferAmount = Number(transferAmount.replace(/[^0-9.]/g, "")) || 0;
  const parsedTransferFee = Number(transferAdminFee.replace(/[^0-9.]/g, "")) || 0;

  const transferPreview = useMemo(() => {
    if (parsedTransferAmount <= 0) return null;
    try {
      return calculateTransferBreakdown(parsedTransferAmount, parsedTransferFee, transferType);
    } catch {
      return null;
    }
  }, [parsedTransferAmount, parsedTransferFee, transferType]);

  function handleOpenTransferReview(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!activeSourceConn) {
      setErrorMsg("Hubungkan minimal 1 rekening bank/e-wallet berstatus Connected terlebih dahulu.");
      return;
    }
    if (!recipientName.trim() || recipientAccount.replace(/\D/g, "").length < 4) {
      setErrorMsg("Isi nama penerima dan minimal 4 digit nomor rekening/HP tujuan.");
      return;
    }
    if (!transferPreview) {
      setErrorMsg("Nominal transfer harus lebih besar dari Rp0.");
      return;
    }
    const available = activeSourceConn.providerBalance - activeSourceConn.pendingReserve;
    if (transferPreview.totalDebit > available) {
      setErrorMsg(
        `Saldo tersedia ${activeSourceConn.providerName} (${formatIdr(available)}) tidak mencukupi untuk total debit ${formatIdr(transferPreview.totalDebit)}.`,
      );
      return;
    }
    setPendingIdempotencyKey(generateIdempotencyKey("trf"));
    setReviewingTransfer(true);
  }

  async function handleConfirmTransferToProvider() {
    if (!activeSourceConn || !transferPreview) return;
    setErrorMsg(null);

    // Idempotency guard: prevent duplicate submission with same idempotencyKey
    if (transfers.some((t) => t.idempotencyKey === pendingIdempotencyKey)) {
      setReviewingTransfer(false);
      return;
    }

    const nowIso = new Date().toISOString();
    const order: TransferOrderRecord = {
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `trf-${Date.now()}`,
      workspaceId,
      idempotencyKey: pendingIdempotencyKey,
      nusartaTxRef: generateNusartaTxRef("NSR"),
      providerTxId: null,
      providerReferenceNo: null,
      transferType,
      integrationMode: "sandbox",
      sourceConnectionId: activeSourceConn.id,
      sourceAccountId: activeSourceConn.linkedAccountId ?? null,
      sourceAccountName: `${activeSourceConn.providerName} (${activeSourceConn.accountNumberMasked})`,
      sourceProviderCode: activeSourceConn.providerCode,
      recipientName: recipientName.trim(),
      recipientProvider: recipientProvider.trim().toUpperCase(),
      recipientAccountMasked: maskAccountNumber(recipientAccount),
      amount: transferPreview.amount,
      adminFee: transferPreview.adminFee,
      totalDebit: transferPreview.totalDebit,
      currency: activeSourceConn.currency,
      note: transferNote.trim() || undefined,
      status: "awaiting_provider_auth",
      providerAuthUrl: `https://sandbox.nusarta.com/provider-auth/${activeSourceConn.providerCode.toLowerCase()}`,
      createdAt: nowIso,
    };

    const client = getSupabaseClient();
    if (client && user && activeWorkspace?.id) {
      try {
        const { data: ins } = await client
          .from("transfer_orders")
          .insert({
            workspace_id: activeWorkspace.id,
            user_id: user.id,
            idempotency_key: order.idempotencyKey,
            nusarta_tx_ref: order.nusartaTxRef,
            transfer_type: order.transferType,
            integration_mode: "sandbox",
            source_connection_id: order.sourceConnectionId,
            source_account_id: order.sourceAccountId,
            source_account_name: order.sourceAccountName,
            source_provider_code: order.sourceProviderCode,
            recipient_name: order.recipientName,
            recipient_provider: order.recipientProvider,
            recipient_account_masked: order.recipientAccountMasked,
            amount: order.amount,
            admin_fee: order.adminFee,
            total_debit: order.totalDebit,
            currency: order.currency,
            note: order.note ?? null,
            status: "awaiting_provider_auth",
            provider_auth_url: order.providerAuthUrl,
          })
          .select("id")
          .single();
        if (ins?.id) order.id = String(ins.id);
      } catch {
        // local state fallback
      }
    }

    persistAll(connections, [order, ...transfers], syncLogs, webhookLogs);
    setReviewingTransfer(false);
    setAuthorizingOrder(order);
  }

  async function handleTransitionTransfer(
    order: TransferOrderRecord,
    nextStatus: TransferStatus,
  ) {
    setErrorMsg(null);
    const conn = connections.find((c) => c.id === order.sourceConnectionId);
    const curBal = conn?.providerBalance ?? 0;
    const curRes = conn?.pendingReserve ?? 0;

    let result;
    try {
      result = applyTransferLifecycleTransition(
        curBal,
        curRes,
        order.status,
        nextStatus,
        order.totalDebit,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Transisi status gagal.");
      return;
    }

    const nowIso = new Date().toISOString();
    const providerTxId =
      nextStatus === "succeeded"
        ? order.providerTxId ?? `${order.sourceProviderCode}-${Date.now().toString(36).toUpperCase()}`
        : order.providerTxId;
    const providerRef =
      nextStatus === "succeeded"
        ? order.providerReferenceNo ?? `REF-${Date.now().toString().slice(-10)}`
        : order.providerReferenceNo;

    const updatedOrder: TransferOrderRecord = {
      ...order,
      status: result.nextStatus,
      providerTxId,
      providerReferenceNo: providerRef,
      authorizedAt: nextStatus === "pending" ? nowIso : order.authorizedAt,
      settledAt: nextStatus === "succeeded" ? nowIso : order.settledAt,
      reversedAt: nextStatus === "reversed" ? nowIso : order.reversedAt,
      failureReason:
        nextStatus === "failed"
          ? "Ditolak atau dibatalkan oleh penyedia (Sandbox). Reservasi saldo dilepas."
          : order.failureReason,
    };

    const nextConns = conn
      ? connections.map((c) =>
          c.id === conn.id
            ? {
                ...c,
                providerBalance: result.nextProviderBalance,
                pendingReserve: result.nextPendingReserve,
                lastSyncedAt: nowIso,
              }
            : c,
        )
      : connections;

    const nextTrfs = transfers.map((t) => (t.id === order.id ? updatedOrder : t));

    // Create signed HMAC-SHA256 webhook log for auditability
    const eventPayload = JSON.stringify({
      event_id: `evt_${Date.now().toString(36)}`,
      event_type: `transfer.${nextStatus}`,
      nusarta_tx_ref: updatedOrder.nusartaTxRef,
      provider_tx_id: updatedOrder.providerTxId,
      total_debit: updatedOrder.totalDebit,
    });
    const sigHex = await signWebhookPayload(eventPayload, webhookTestSecret);
    const sigOk = await verifyWebhookSignature(eventPayload, sigHex, webhookTestSecret);

    const newWebhookLog: WebhookLogRecord = {
      id: `wh-${Date.now()}`,
      providerCode: order.sourceProviderCode,
      eventId: `evt_${Date.now().toString(36)}`,
      eventType: `transfer.${nextStatus}`,
      signatureValid: sigOk,
      processingStatus: "processed",
      transferRef: updatedOrder.nusartaTxRef,
      createdAt: nowIso,
    };

    // Update Supabase + auto-record verified transaction in NUSARTA Ledger when succeeded
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await client
          .from("transfer_orders")
          .update({
            status: updatedOrder.status,
            provider_tx_id: updatedOrder.providerTxId,
            provider_reference_no: updatedOrder.providerReferenceNo,
            authorized_at: updatedOrder.authorizedAt,
            settled_at: updatedOrder.settledAt,
            reversed_at: updatedOrder.reversedAt,
            failure_reason: updatedOrder.failureReason,
          })
          .eq("id", updatedOrder.id);
        if (conn) {
          await client
            .from("connected_financial_accounts")
            .update({
              provider_balance: result.nextProviderBalance,
              pending_reserve: result.nextPendingReserve,
              last_synced_at: nowIso,
            })
            .eq("id", conn.id);
        }
        // Post confirmed transaction to ledger if linked to a NUSARTA account
        if (result.postFinalJournal && order.sourceAccountId && order.transferType !== "internal_transfer") {
          await createTransaction(client, user.id, {
            accountId: order.sourceAccountId,
            categoryId: null,
            kind: "expense",
            amount: order.totalDebit,
            title: `Transfer ${order.sourceProviderCode} → ${order.recipientName}`,
            note: `[${order.nusartaTxRef} | ${providerTxId}] Nominal ${formatIdr(order.amount)} + Admin ${formatIdr(order.adminFee)}${order.note ? ` · ${order.note}` : ""}`,
            occurredAt: nowIso,
            workspaceId: activeWorkspace?.id,
          });
          await refresh();
        }
      } catch {
        // Local state stays updated even if remote SQL not yet executed
      }
    }

    persistAll(nextConns, nextTrfs, syncLogs, [newWebhookLog, ...webhookLogs]);
    setAuthorizingOrder(null);

    if (nextStatus === "succeeded") {
      setActiveReceipt(buildOfficialTransactionReceipt(updatedOrder));
      setNotice(
        `Transfer ${updatedOrder.nusartaTxRef} terkonfirmasi berhasil (${providerTxId}). Saldo ${order.sourceProviderCode} diperbarui menjadi ${formatIdr(result.nextProviderBalance)}.`,
      );
    } else if (nextStatus === "pending") {
      setNotice(
        `Otorisasi diterima penyedia. Status PENDING — reservasi saldo ${formatIdr(order.totalDebit)} ditahan menunggu konfirmasi webhook.`,
      );
    } else if (nextStatus === "failed") {
      setNotice(
        `Transfer ${updatedOrder.nusartaTxRef} GAGAL. Tidak ada pengeluaran final dibukukan & reservasi saldo dilepas.`,
      );
    } else if (nextStatus === "reversed") {
      setNotice(
        `Reversal ${updatedOrder.nusartaTxRef} selesai. Saldo ${order.sourceProviderCode} dipulihkan menjadi ${formatIdr(result.nextProviderBalance)} dengan jurnal pembalik.`,
      );
    }
  }

  function handleRunReconciliation() {
    setErrorMsg(null);
    const rows = parseBankStatementCsv(csvInput);
    if (rows.length === 0) {
      setErrorMsg("Format CSV kosong atau tidak dikenali. Gunakan: YYYY-MM-DD,Deskripsi,Nominal,debit/credit,ProviderTxId");
      return;
    }
    const ledgerCandidates = data.transactions.map((tx) => ({
      id: tx.id,
      date: tx.occurred_at,
      amount: Number(tx.amount),
      type: tx.kind,
      description: tx.title ?? tx.note ?? "",
    }));
    const existingProviderIds = transfers
      .map((t) => t.providerTxId)
      .filter((x): x is string => Boolean(x));

    const report = reconcileStatementRows(rows, ledgerCandidates, existingProviderIds);
    setReconItems(report.items);
    setReconSummary({
      matched: report.matchedCount,
      unmatched: report.unmatchedCount,
      duplicate: report.duplicateCount,
    });

    const logItem: SyncLogRecord = {
      id: `recon-${Date.now()}`,
      connectionId: activeSourceConn?.id ?? null,
      providerCode: activeSourceConn?.providerCode ?? "CSV",
      syncType: "statement_import",
      status: report.unmatchedCount > 0 ? "partial" : "succeeded",
      matchedCount: report.matchedCount,
      unmatchedCount: report.unmatchedCount,
      duplicateCount: report.duplicateCount,
      durationMs: 42,
      message: `Rekonsiliasi CSV: ${report.matchedCount} cocok, ${report.unmatchedCount} belum tercatat, ${report.duplicateCount} duplikat dicegah.`,
      createdAt: new Date().toISOString(),
    };
    persistAll(connections, transfers, [logItem, ...syncLogs], webhookLogs);
  }

  async function handlePostUnmatchedToLedger(item: ReconciliationResultItem, idx: number) {
    const client = getSupabaseClient();
    const targetAcc = activeLedgerAccounts[0];
    if (!client || !user || !targetAcc) {
      setErrorMsg("Buat minimal 1 akun keuangan NUSARTA terlebih dahulu untuk mencatat mutasi.");
      return;
    }
    setReconcilingRowIdx(idx);
    try {
      await createTransaction(client, user.id, {
        accountId: targetAcc.id,
        categoryId: null,
        kind: item.direction === "credit" ? "income" : "expense",
        amount: item.amount,
        title: item.description,
        note: `Rekonsiliasi Mutasi${item.providerTxId ? ` [${item.providerTxId}]` : ""}`,
        occurredAt: new Date(`${item.statementDate}T12:00:00Z`).toISOString(),
        workspaceId: activeWorkspace?.id,
      });
      await refresh();
      setReconItems((prev) =>
        prev.map((row, i) =>
          i === idx
            ? {
                ...row,
                matchStatus: "matched",
                reason: "Berhasil dicatat & direkonsiliasi ke ledger NUSARTA",
              }
            : row,
        ),
      );
      setNotice(`Mutasi "${item.description}" (${formatIdr(item.amount)}) berhasil dicatat ke ledger.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mencatat mutasi.");
    } finally {
      setReconcilingRowIdx(null);
    }
  }

  async function handleTestWebhookSignature() {
    const sig = await signWebhookPayload(webhookTestPayload, webhookTestSecret);
    const verified = await verifyWebhookSignature(webhookTestPayload, `sha256=${sig}`, webhookTestSecret);
    setWebhookComputedSig(`sha256=${sig}`);
    setWebhookVerifyResult(verified);
  }

  function handleDownloadReceipt(receipt: OfficialTransactionReceipt) {
    const text = formatReceiptAsPlainText(receipt);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NUSARTA-Receipt-${receipt.nusartaTransactionId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleShareReceipt(receipt: OfficialTransactionReceipt) {
    const text = formatReceiptAsPlainText(receipt);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Bukti Transaksi NUSARTA ${receipt.nusartaTransactionId}`,
          text,
        });
        return;
      } catch {
        // fallback clipboard
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setNotice("Bukti transaksi disalin ke clipboard.");
    }
  }

  return (
    <div className="space-y-5">
      {/* Compliance & Security Guarantee Header */}
      <div className="rounded-3xl border border-nusa-gold/25 bg-gradient-to-br from-[#031D16] via-[#042A21] to-[#075C43] p-5 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-nusa-gold/20 text-nusa-goldlight">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-extrabold tracking-tight text-white">
                  NUSARTA CONNECT
                </h2>
                <span className="rounded-full border border-nusa-gold/40 bg-nusa-gold/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-nusa-goldlight">
                  Integrasi Resmi · Mode Uji Coba
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#CFE0D7]">
                Hubungkan rekening bank &amp; e-wallet, pantau saldo penyedia dan catatan pembukuan,
                ekspor ke Google Sheets, serta lakukan rekonsiliasi mutasi CSV.
              </p>
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2 text-[11px] text-emerald-100">
            <p className="font-bold">Tanpa PIN &amp; OTP Bank</p>
            <p className="text-[11px] text-emerald-100/85">
              NUSARTA tidak pernah meminta atau menyimpan PIN ATM, PIN m-Banking, PIN e-wallet, kata
              sandi bank, maupun OTP.
            </p>
          </div>
        </div>

        {/* Sub-module navigation */}
        <div className="mt-4 flex flex-wrap gap-1.5 rounded-2xl bg-white/10 p-1">
          {(
            [
              { id: "accounts", label: "Rekening Terhubung", icon: Link2 },
              { id: "transfer", label: "Transfer & Bayar", icon: Send },
              { id: "sheets", label: "Google Sheets", icon: FileSpreadsheet },
              { id: "reconciliation", label: "Rekonsiliasi CSV", icon: FileSpreadsheet },
              { id: "webhooks", label: "Riwayat Sinkronisasi", icon: Webhook },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-nusa-gold text-[#031D16] shadow-xs"
                    : "text-[#DCECE4] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Tutup notifikasi">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} aria-label="Tutup error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ==================== SECTION 1: CONNECTED FINANCIAL ACCOUNTS ==================== */}
      {section === "accounts" && (
        <div className="space-y-5">
          {/* Active Connected Accounts with Dual Balance */}
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  Rekening Bank &amp; E-Wallet Terhubung ({connections.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Menampilkan <strong>Saldo Penyedia</strong> (dari otorisasi resmi) berdampingan
                  dengan <strong>Saldo Tercatat</strong> di buku besar Anda.
                </p>
              </div>
              <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
                Sinkronisasi Terverifikasi
              </span>
            </div>

            {connections.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-xs text-muted-foreground">
                Belum ada rekening bank atau e-wallet yang terhubung. Pilih penyedia di katalog bawah
                (misalnya <strong>DANA</strong> atau <strong>BCA</strong>) lalu tekan{" "}
                <strong>Hubungkan</strong>.
              </div>
            ) : (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {connections.map((conn) => {
                  const linkedAcc = activeLedgerAccounts.find((a) => a.id === conn.linkedAccountId);
                  const dual = computeDualBalance(
                    conn.providerBalance,
                    linkedAcc ? Number(linkedAcc.balance) : conn.providerBalance,
                    conn.pendingReserve,
                    conn.lastSyncedAt ?? null,
                  );

                  return (
                    <div
                      key={conn.id}
                      className="rounded-2xl border border-border bg-background p-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-foreground">
                              {conn.providerName}
                            </span>
                            <span className="rounded-md bg-nusa-primary/12 px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand dark:bg-white/10 dark:text-[#DCECE4]">
                              {conn.integrationMode}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {conn.accountHolderName} ·{" "}
                            <span className="font-mono font-semibold">
                              {conn.accountNumberMasked}
                            </span>
                          </p>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusPillClass(
                            conn.connectionStatus,
                          )}`}
                        >
                          {CONNECTION_STATUS_LABELS[conn.connectionStatus]}
                        </span>
                      </div>

                      {/* Dual Balance Grid */}
                      <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-border/70 bg-card p-3">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Saldo Penyedia
                          </p>
                          <p className="mt-0.5 font-display text-base font-extrabold tabular-nums text-foreground">
                            {formatIdr(dual.providerBalance)}
                          </p>
                          {dual.pendingReserve > 0 && (
                            <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              Dana Ditahan: {formatIdr(dual.pendingReserve)}
                            </p>
                          )}
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Saldo Tercatat
                          </p>
                          <p className="mt-0.5 font-display text-base font-extrabold tabular-nums text-foreground">
                            {formatIdr(dual.ledgerBalance)}
                          </p>
                          <p
                            className={`text-[10px] font-semibold ${
                              dual.isReconciled
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {dual.isReconciled
                              ? "Cocok (Reconciled)"
                              : `Selisih: ${formatIdr(dual.discrepancy)}`}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>
                          Last Synced:{" "}
                          {conn.lastSyncedAt
                            ? new Date(conn.lastSyncedAt).toLocaleString("id-ID")
                            : "Belum sinkron"}
                        </span>
                        <span>Izin: {conn.grantedScopes.join(", ")}</span>
                      </div>

                      {/* Controls */}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleUpdateConnectionStatus(conn, "connected")}
                          className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-foreground hover:bg-muted"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Sync / Refresh
                        </button>
                        {conn.connectionStatus === "connected" && (
                          <button
                            type="button"
                            onClick={() => {
                              setSourceConnId(conn.id);
                              setTransferType(
                                conn.providerCategory === "ewallet"
                                  ? "ewallet_transfer"
                                  : "bank_transfer",
                              );
                              setSection("transfer");
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#052D22] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Transfer
                          </button>
                        )}
                        {conn.connectionStatus !== "reauthorization_required" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateConnectionStatus(conn, "reauthorization_required")
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-blue-500/30 bg-blue-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300"
                          >
                            Simulasi Reauth
                          </button>
                        )}
                        {conn.connectionStatus !== "disconnected" && (
                          <button
                            type="button"
                            onClick={() => handleUpdateConnectionStatus(conn, "disconnected")}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 dark:text-red-300"
                          >
                            <Unlink className="h-3.5 w-3.5" />
                            Putuskan
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Official Provider Catalog */}
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-display text-base font-bold text-foreground">
              Katalog Penyedia Bank &amp; E-Wallet Resmi (SNAP BI / OAuth 2.0)
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Pilih penyedia untuk membaca izin akses dan menghubungkan rekening melalui jalur resmi /
              Sandbox uji coba (tanpa dana nyata).
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {CONNECT_PROVIDER_CATALOG.map((provider) => {
                const connectedCount = connections.filter(
                  (c) => c.providerCode === provider.code && c.connectionStatus === "connected",
                ).length;
                return (
                  <div
                    key={provider.code}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-background p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-xs font-extrabold text-white"
                          style={{ backgroundColor: provider.accentColor }}
                        >
                          {provider.code.slice(0, 4)}
                        </span>
                        <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                          {provider.category}
                        </span>
                      </div>
                      <h4 className="mt-3 font-display text-sm font-bold text-foreground">
                        {provider.name}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{provider.protocol}</p>
                      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                        {provider.authNotice}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {connectedCount > 0
                          ? `${connectedCount} Terhubung`
                          : provider.officialPartnerStatus === "sandbox_ready"
                            ? "Siap Uji Coba"
                            : "Dalam Integrasi"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setConsentProvider(provider);
                          setConnectSandboxBalance(provider.code === "DANA" ? "1000000" : "5000000");
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#052D22] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Hubungkan
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SECTION 2: TRANSFER & PAYMENTS ==================== */}
      {section === "transfer" && (
        <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
          <form
            onSubmit={handleOpenTransferReview}
            className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm"
          >
            <div>
              <h3 className="font-display text-base font-bold text-foreground">
                Transfer &amp; Payments (Idempotent &amp; Provider-Authorized)
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Pengujian menggunakan lingkungan <strong>Sandbox</strong> (tanpa dana nyata). Otorisasi
                PIN/biometrik hanya terjadi di lingkungan resmi penyedia.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-foreground">Jenis Transfer</label>
                <select
                  value={transferType}
                  onChange={(e) => setTransferType(e.target.value as TransferType)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
                >
                  {(Object.keys(TRANSFER_TYPE_LABELS) as TransferType[]).map((key) => (
                    <option key={key} value={key}>
                      {TRANSFER_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Sumber Dana Terhubung</label>
                <select
                  value={activeSourceConn?.id ?? ""}
                  onChange={(e) => {
                    setSourceConnId(e.target.value);
                    const picked = connections.find((c) => c.id === e.target.value);
                    const cat = CONNECT_PROVIDER_CATALOG.find(
                      (p) => p.code === picked?.providerCode,
                    );
                    if (cat) setTransferAdminFee(String(cat.defaultAdminFee));
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
                >
                  {connections.filter((c) => c.connectionStatus === "connected").length === 0 ? (
                    <option value="">-- Hubungkan Rekening di tab Connected Accounts --</option>
                  ) : (
                    connections
                      .filter((c) => c.connectionStatus === "connected")
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.providerName} {c.accountNumberMasked} — Tersedia{" "}
                          {formatIdr(c.providerBalance - c.pendingReserve)}
                        </option>
                      ))
                  )}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Nama Penerima</label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Contoh: PT Supplier Nusantara"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Bank / E-Wallet Tujuan</label>
                <select
                  value={recipientProvider}
                  onChange={(e) => setRecipientProvider(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
                >
                  {CONNECT_PROVIDER_CATALOG.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">
                  No. Rekening / HP Tujuan
                </label>
                <input
                  type="text"
                  required
                  value={recipientAccount}
                  onChange={(e) => setRecipientAccount(e.target.value)}
                  placeholder="Minimal 4 digit terakhir"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Nominal (IDR)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-bold text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Biaya Admin Penyedia</label>
                <input
                  type="number"
                  min={0}
                  value={transferAdminFee}
                  onChange={(e) => setTransferAdminFee(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="Pembayaran Invoice #INV-01"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
                />
              </div>
            </div>

            {transferPreview && (
              <div className="rounded-2xl border border-border bg-muted/40 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Total Debit</span>
                  <span className="font-display text-base font-extrabold text-foreground">
                    {formatIdr(transferPreview.totalDebit)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Nominal {formatIdr(transferPreview.amount)} + Biaya Admin{" "}
                  {formatIdr(transferPreview.adminFee)} ·{" "}
                  {transferPreview.countsAsConsolidatedExpense
                    ? "Dicatat sebagai pengeluaran & biaya admin terpisah"
                    : "Transfer internal (tidak dihitung sebagai pengeluaran konsolidasi)"}
                </p>
              </div>
            )}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#052D22] px-4 py-3 text-xs font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Periksa Ringkasan &amp; Lanjut Otorisasi Penyedia
            </button>
          </form>

          {/* Payment History & Lifecycle Actions */}
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-display text-base font-bold text-foreground">
              Riwayat Transfer &amp; Konfirmasi Status ({transfers.length})
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Saldo &amp; jurnal hanya final setelah status <strong>SUCCEEDED</strong> dikonfirmasi.
            </p>

            {transfers.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Belum ada order transfer. Hubungkan rekening DANA/Bank di tab Connected Accounts lalu
                uji alur transfer Sandbox.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {transfers.map((trf) => (
                  <div
                    key={trf.id}
                    className="rounded-2xl border border-border bg-background p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-foreground">
                          {trf.recipientName}{" "}
                          <span className="font-normal text-muted-foreground">
                            ({trf.recipientProvider} {trf.recipientAccountMasked})
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {trf.nusartaTxRef} · {TRANSFER_TYPE_LABELS[trf.transferType]}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusPillClass(
                          trf.status,
                        )}`}
                      >
                        {trf.status}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        Sumber: {trf.sourceAccountName}
                      </span>
                      <span className="font-display text-sm font-extrabold text-foreground">
                        {formatIdr(trf.totalDebit)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border/60 pt-2.5">
                      {trf.status === "awaiting_provider_auth" && (
                        <button
                          type="button"
                          onClick={() => setAuthorizingOrder(trf)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#052D22] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Buka Otorisasi Penyedia
                        </button>
                      )}
                      {trf.status === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTransitionTransfer(trf, "succeeded")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Konfirmasi Berhasil (Webhook)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTransitionTransfer(trf, "failed")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-700 dark:text-red-300"
                          >
                            Simulasi Gagal
                          </button>
                        </>
                      )}
                      {trf.status === "succeeded" && (
                        <>
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(buildOfficialTransactionReceipt(trf))}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#052D22] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                          >
                            Lihat Bukti Transaksi
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTransitionTransfer(trf, "reversed")}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reversal
                          </button>
                        </>
                      )}
                      {trf.status === "reversed" && (
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(buildOfficialTransactionReceipt(trf))}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground"
                        >
                          Detail Reversal
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SECTION 2b: OPTIONAL GOOGLE SHEETS SYNC ==================== */}
      {section === "sheets" && <GoogleSheetsSyncPanel />}

      {/* ==================== SECTION 3: RECONCILIATION & STATEMENT IMPORT ==================== */}
      {section === "reconciliation" && (
        <div className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-foreground">
                Rekonsiliasi &amp; Impor Mutasi Bank / E-Wallet Resmi (CSV)
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Deteksi otomatis transaksi cocok, mutasi belum tercatat, dan pencegahan duplikat
                berbasis Provider Transaction ID.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setCsvInput(
                  [
                    "date,description,amount,direction,provider_tx_id",
                    `${new Date().toISOString().slice(0, 10)},Pembayaran Supplier Bahan Baku,200000,debit,DANA-MUT-9001`,
                    `${new Date().toISOString().slice(0, 10)},Pembayaran Invoice Pelanggan,1250000,credit,BCA-MUT-9002`,
                    `${new Date().toISOString().slice(0, 10)},Pembayaran Supplier Bahan Baku,200000,debit,DANA-MUT-9001`,
                  ].join("\n"),
                )
              }
              className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Isi Contoh CSV Mutasi
            </button>
          </div>

          <textarea
            rows={5}
            value={csvInput}
            onChange={(e) => setCsvInput(e.target.value)}
            placeholder="Tempel CSV mutasi: YYYY-MM-DD,Deskripsi,Nominal,debit/credit,ProviderTxId"
            className="w-full rounded-2xl border border-border bg-background p-3 font-mono text-xs text-foreground"
          />

          <button
            type="button"
            onClick={handleRunReconciliation}
            className="inline-flex items-center gap-2 rounded-xl bg-[#052D22] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Jalankan Pencocokan &amp; Deteksi Duplikat
          </button>

          {reconSummary && (
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center">
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Cocok (Matched)
                </p>
                <p className="font-display text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                  {reconSummary.matched}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-center">
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Belum Tercatat
                </p>
                <p className="font-display text-xl font-extrabold text-amber-700 dark:text-amber-300">
                  {reconSummary.unmatched}
                </p>
              </div>
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-center">
                <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                  Duplikat Dicegah
                </p>
                <p className="font-display text-xl font-extrabold text-red-700 dark:text-red-300">
                  {reconSummary.duplicate}
                </p>
              </div>
            </div>
          )}

          {reconItems.length > 0 && (
            <div className="space-y-2">
              {reconItems.map((item, idx) => (
                <div
                  key={`${item.statementDate}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-foreground">
                      {item.description}{" "}
                      <span className="font-mono text-[10px] font-normal text-muted-foreground">
                        {item.statementDate} {item.providerTxId ? `· ${item.providerTxId}` : ""}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">{item.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display font-bold ${
                        item.direction === "credit" ? "text-positive" : "text-negative"
                      }`}
                    >
                      {item.direction === "credit" ? "+" : "-"}
                      {formatIdr(item.amount)}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        item.matchStatus === "matched"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : item.matchStatus === "duplicate"
                            ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {item.matchStatus}
                    </span>
                    {item.matchStatus === "unmatched" && (
                      <button
                        type="button"
                        disabled={reconcilingRowIdx === idx}
                        onClick={() => handlePostUnmatchedToLedger(item, idx)}
                        className="rounded-lg bg-[#052D22] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50 hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
                      >
                        {reconcilingRowIdx === idx ? "..." : "Catat ke Ledger"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== SECTION 4: WEBHOOKS & SYNC LOGS ==================== */}
      {section === "webhooks" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-display text-base font-bold text-foreground">
              Verifikator Signature Webhook HMAC-SHA256
            </h3>
            <p className="text-xs text-muted-foreground">
              Endpoint produksi: <code className="rounded bg-muted px-1.5 py-0.5">POST /api/v1/webhooks</code>{" "}
              dengan header <code className="rounded bg-muted px-1.5 py-0.5">X-Nusarta-Signature</code>.
            </p>
            <div>
              <label className="text-xs font-semibold text-foreground">
                Signing Secret (Sandbox Uji Coba)
              </label>
              <input
                type="text"
                value={webhookTestSecret}
                onChange={(e) => setWebhookTestSecret(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Webhook JSON Payload</label>
              <textarea
                rows={5}
                value={webhookTestPayload}
                onChange={(e) => setWebhookTestPayload(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-mono text-xs text-foreground"
              />
            </div>
            <button
              type="button"
              onClick={handleTestWebhookSignature}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#052D22] px-4 py-2 text-xs font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Generate &amp; Verifikasi HMAC-SHA256
            </button>
            {webhookComputedSig && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 text-[11px]">
                <p className="font-bold text-foreground">
                  Status Verifikasi:{" "}
                  <span className={webhookVerifyResult ? "text-positive" : "text-negative"}>
                    {webhookVerifyResult ? "VALID (Constant-Time Match)" : "INVALID"}
                  </span>
                </p>
                <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">
                  X-Nusarta-Signature: {webhookComputedSig}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div>
              <h3 className="font-display text-base font-bold text-foreground">
                Log Webhook &amp; Sinkronisasi ({webhookLogs.length + syncLogs.length})
              </h3>
              <p className="text-xs text-muted-foreground">
                Jejak audit terverifikasi untuk setiap event webhook dan sinkronisasi rekening.
              </p>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {webhookLogs.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-foreground">
                      {w.providerCode} · {w.eventType}
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      {w.signatureValid ? "HMAC VALID" : "REJECTED"}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Event {w.eventId} {w.transferRef ? `· Ref ${w.transferRef}` : ""} ·{" "}
                    {new Date(w.createdAt).toLocaleString("id-ID")}
                  </p>
                </div>
              ))}
              {syncLogs.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-foreground">
                      [{s.syncType.toUpperCase()}] {s.providerCode}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{s.durationMs}ms</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{s.message}</p>
                </div>
              ))}
              {webhookLogs.length === 0 && syncLogs.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Belum ada aktivitas sinkronisasi atau webhook di workspace ini.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 1: OAUTH / SANDBOX CONSENT ==================== */}
      {consentProvider && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleCompleteProviderConsent}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-nusa-gold">
                  Otorisasi Koneksi Resmi (Sandbox)
                </p>
                <h3 className="font-display text-lg font-extrabold text-foreground">
                  Hubungkan {consentProvider.name}
                </h3>
                <p className="text-xs text-muted-foreground">{consentProvider.protocol}</p>
              </div>
              <button
                type="button"
                onClick={() => setConsentProvider(null)}
                className="rounded-full bg-muted p-1.5 text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-200">
              <p className="font-bold">Informasi Izin Akses (Read &amp; Redirect Only):</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px]">
                {consentProvider.supportedScopes.map((s) => (
                  <li key={s}>
                    <code>{s}</code>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] font-semibold">
                {consentProvider.authNotice}
              </p>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Nama Pemilik Akun</label>
                <input
                  type="text"
                  required
                  value={connectHolder}
                  onChange={(e) => setConnectHolder(e.target.value)}
                  placeholder="Nama sesuai akun bank/e-wallet"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-foreground">
                    4 Digit Terakhir Rekening / HP
                  </label>
                  <input
                    type="text"
                    required
                    value={connectAccNum}
                    onChange={(e) => setConnectAccNum(e.target.value)}
                    placeholder="Contoh: 4821"
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">
                    Saldo Uji Coba Sandbox (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={connectSandboxBalance}
                    onChange={(e) => setConnectSandboxBalance(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Tautkan ke Rekening Ledger NUSARTA (Opsional)
                </label>
                <select
                  value={connectLinkedAccId}
                  onChange={(e) => setConnectLinkedAccId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  <option value="">-- Tidak ditautkan (Terpisah) --</option>
                  {activeLedgerAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatIdr(Number(a.balance))})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConsentProvider(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={connectingBusy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#052D22] px-4 py-2 text-xs font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
              >
                {connectingBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                Setujui Izin &amp; Hubungkan (Sandbox)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL 2: TRANSFER SUMMARY REVIEW ==================== */}
      {reviewingTransfer && activeSourceConn && transferPreview && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-foreground">
              Konfirmasi Ringkasan Transfer
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Periksa penerima, nominal, biaya admin, dan total debit sebelum diarahkan ke penyedia.
            </p>
            <div className="mt-4 space-y-2 rounded-2xl border border-border bg-background p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sumber</span>
                <span className="font-bold text-foreground">
                  {activeSourceConn.providerName} {activeSourceConn.accountNumberMasked}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Penerima</span>
                <span className="font-bold text-foreground">{recipientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tujuan</span>
                <span className="font-mono font-semibold text-foreground">
                  {recipientProvider} {maskAccountNumber(recipientAccount)}
                </span>
              </div>
              <hr className="border-border" />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Nominal Transfer</span>
                <span className="font-bold text-foreground">
                  {formatIdr(transferPreview.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Biaya Admin</span>
                <span className="font-semibold text-foreground">
                  {formatIdr(transferPreview.adminFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-foreground">
                <span>Total Debit</span>
                <span>{formatIdr(transferPreview.totalDebit)}</span>
              </div>
              <p className="pt-1 font-mono text-[10px] text-muted-foreground">
                Idempotency Key: {pendingIdempotencyKey}
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewingTransfer(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={handleConfirmTransferToProvider}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#052D22] px-4 py-2 text-xs font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Lanjut ke Otorisasi Penyedia
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: EXTERNAL PROVIDER SANDBOX AUTH (ZERO PIN IN NUSARTA) ==================== */}
      {authorizingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-nusa-gold/40 bg-[#031D16] p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-nusa-goldlight" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-nusa-goldlight">
                    Otorisasi Penyedia Resmi (Mode Uji Coba)
                  </p>
                  <h3 className="font-display text-base font-extrabold text-white">
                    Otorisasi di Lingkungan Resmi {authorizingOrder.sourceProviderCode}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthorizingOrder(null)}
                className="rounded-full bg-white/10 p-1.5 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
              <p className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                Keamanan Mutlak: Tidak Ada Kolom PIN di NUSARTA
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-100/90">
                Pada koneksi produksi resmi, tombol di bawah membuka aplikasi/halaman resmi{" "}
                <strong>{authorizingOrder.sourceProviderCode}</strong> agar Anda memasukkan PIN
                langsung di penyedia. Pada mode <strong>Sandbox</strong> ini, tidak ada dana nyata
                yang berpindah.
              </p>
            </div>

            <div className="mt-4 space-y-1.5 rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs">
              <p className="font-mono text-[10px] text-slate-300">
                Ref: {authorizingOrder.nusartaTxRef}
              </p>
              <p>
                Kirim <strong>{formatIdr(authorizingOrder.amount)}</strong> (+ admin{" "}
                {formatIdr(authorizingOrder.adminFee)}) ke{" "}
                <strong>{authorizingOrder.recipientName}</strong> (
                {authorizingOrder.recipientProvider} {authorizingOrder.recipientAccountMasked}).
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleTransitionTransfer(authorizingOrder, "pending")}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-[#071426] hover:bg-amber-400"
              >
                Simulasikan Otorisasi → Status PENDING (Tahan Reserve)
              </button>
              <button
                type="button"
                onClick={() => handleTransitionTransfer(authorizingOrder, "succeeded")}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-[#071426] hover:bg-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4" />
                Simulasikan Konfirmasi Berhasil (Webhook Succeeded)
              </button>
              <button
                type="button"
                onClick={() => handleTransitionTransfer(authorizingOrder, "failed")}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/25"
              >
                Simulasikan Ditolak / Gagal (Tanpa Pengurangan Saldo)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: OFFICIAL TRANSACTION RECEIPT ==================== */}
      {activeReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                  {activeReceipt.verificationMode === "provider_webhook_confirmed"
                    ? "Terkonfirmasi Resmi Penyedia"
                    : "Bukti Transaksi Uji Coba"}
                </span>
                <h3 className="mt-2 font-display text-lg font-extrabold text-foreground">
                  Bukti Transaksi NUSARTA
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                className="rounded-full bg-muted p-1.5 text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-border bg-background p-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">NUSARTA Tx ID</span>
                <span className="font-mono font-bold text-foreground">
                  {activeReceipt.nusartaTransactionId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Provider Tx ID</span>
                <span className="font-mono font-semibold text-foreground">
                  {activeReceipt.providerTransactionId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Reference No.</span>
                <span className="font-mono text-foreground">{activeReceipt.referenceNumber}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Tanggal &amp; Jam</span>
                <span className="text-foreground">
                  {activeReceipt.dateLabel} · {activeReceipt.timeLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Status</span>
                <span className="font-bold uppercase text-emerald-600 dark:text-emerald-400">
                  {activeReceipt.status}
                </span>
              </div>
              <hr className="border-border" />
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Penyedia / Sumber</span>
                <span className="text-right font-semibold text-foreground">
                  {activeReceipt.sourceAccountName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Penerima</span>
                <span className="text-right font-semibold text-foreground">
                  {activeReceipt.recipientName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Rekening Tujuan</span>
                <span className="font-mono text-foreground">
                  {activeReceipt.recipientProvider} {activeReceipt.recipientAccountMasked}
                </span>
              </div>
              <hr className="border-border" />
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Nominal Transfer</span>
                <span className="font-semibold text-foreground">
                  {formatIdr(activeReceipt.amount)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Biaya Admin</span>
                <span className="text-foreground">{formatIdr(activeReceipt.adminFee)}</span>
              </div>
              <div className="flex justify-between gap-2 text-sm font-extrabold text-foreground">
                <span>Total Debit</span>
                <span>{formatIdr(activeReceipt.totalDebit)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Catatan</span>
                <span className="text-right text-foreground">{activeReceipt.note}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => handleDownloadReceipt(activeReceipt)}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#052D22] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#074434] dark:bg-nusa-gold dark:text-[#031D16]"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={() => handleShareReceipt(activeReceipt)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-border bg-background px-3 py-2 text-[11px] font-semibold text-foreground"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-border bg-background px-3 py-2 text-[11px] font-semibold text-foreground"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(formatReceiptAsPlainText(activeReceipt));
                  setNotice("Detail bukti transaksi disalin.");
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-border bg-background px-3 py-2 text-[11px] font-semibold text-foreground"
              >
                <Copy className="h-3.5 w-3.5" />
                Salin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
