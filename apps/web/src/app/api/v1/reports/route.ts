import { type NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  isValidUuid,
} from "@/lib/api-v1-server";
import {
  buildDefaultChartOfAccounts,
  computeBalanceSheet,
  computeCashFlowStatement,
  computeGeneralLedger,
  computeProfitAndLoss,
  computeTrialBalance,
  deriveOperationalJournals,
  type ChartOfAccount,
  type JournalEntry,
  type JournalLine,
} from "@/lib/accounting-engine";
import type { Account, Category, Transaction } from "@/lib/finance-types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const { client, user } = auth.ctx;
  const sp = request.nextUrl.searchParams;
  const workspaceId = sp.get("workspace_id");
  const reportType = (sp.get("type") ?? "all").toLowerCase().trim();

  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id harus berupa UUID valid.", 400);
  }

  let coa: ChartOfAccount[] = [];
  let journals: JournalEntry[] = [];
  let source: "native_ledger" | "operational_bridge" = "native_ledger";

  const [coaRes, jRes, lRes] = await Promise.all([
    workspaceId
      ? client.from("chart_of_accounts").select("*").eq("workspace_id", workspaceId).order("code")
      : client.from("chart_of_accounts").select("*").order("code"),
    workspaceId
      ? client.from("journal_entries").select("*").eq("workspace_id", workspaceId).order("entry_date", { ascending: false })
      : client.from("journal_entries").select("*").order("entry_date", { ascending: false }),
    workspaceId
      ? client.from("journal_lines").select("*").eq("workspace_id", workspaceId).order("line_number")
      : client.from("journal_lines").select("*").order("line_number"),
  ]);

  if (!coaRes.error && !jRes.error && (jRes.data?.length ?? 0) > 0) {
    coa = (coaRes.data ?? []) as ChartOfAccount[];
    const lineMap = new Map<string, JournalLine[]>();
    for (const row of (lRes.data ?? []) as Array<Record<string, unknown>>) {
      const id = String(row.journal_entry_id);
      const list = lineMap.get(id) ?? [];
      list.push({
        id: String(row.id),
        journal_entry_id: id,
        account_id: String(row.account_id),
        line_number: Number(row.line_number ?? 1),
        description: (row.description as string | null) ?? null,
        debit: Number(row.debit ?? 0),
        credit: Number(row.credit ?? 0),
      });
      lineMap.set(id, list);
    }
    journals = ((jRes.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      workspace_id: String(row.workspace_id),
      entry_number: String(row.entry_number),
      entry_date: String(row.entry_date),
      description: String(row.description),
      reference: (row.reference as string | null) ?? null,
      source_type: String(row.source_type ?? "manual"),
      status: (row.status as JournalEntry["status"]) ?? "posted",
      currency_code: String(row.currency_code ?? "IDR"),
      total_debit: Number(row.total_debit ?? 0),
      total_credit: Number(row.total_credit ?? 0),
      lines: lineMap.get(String(row.id)) ?? [],
    }));
  } else {
    // Operational double-entry bridge from real user accounts & transactions
    source = "operational_bridge";
    const [accRes, txRes, catRes] = await Promise.all([
      client.from("accounts").select("*").eq("user_id", user.id),
      client.from("transactions").select("*").eq("user_id", user.id).order("occurred_at", { ascending: false }).limit(500),
      client.from("categories").select("*").eq("user_id", user.id),
    ]);
    const effectiveWsId = workspaceId ?? `personal-${user.id}`;
    coa =
      !coaRes.error && (coaRes.data?.length ?? 0) > 0
        ? (coaRes.data as ChartOfAccount[])
        : buildDefaultChartOfAccounts(effectiveWsId, "IDR");
    journals = deriveOperationalJournals({
      workspaceId: effectiveWsId,
      coa,
      accounts: (accRes.data ?? []) as Account[],
      transactions: (txRes.data ?? []) as Transaction[],
      categories: (catRes.data ?? []) as Category[],
    });
  }

  const payload: Record<string, unknown> = { source, journalCount: journals.length };
  if (reportType === "trial_balance" || reportType === "all") {
    payload.trialBalance = computeTrialBalance(coa, journals);
  }
  if (reportType === "profit_loss" || reportType === "all") {
    payload.profitAndLoss = computeProfitAndLoss(coa, journals);
  }
  if (reportType === "balance_sheet" || reportType === "all") {
    payload.balanceSheet = computeBalanceSheet(coa, journals);
  }
  if (reportType === "cash_flow" || reportType === "all") {
    payload.cashFlow = computeCashFlowStatement(coa, journals);
  }
  if (reportType === "general_ledger") {
    payload.generalLedger = computeGeneralLedger(coa, journals);
  }

  return apiV1Ok(payload);
}
