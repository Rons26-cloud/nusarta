import { type NextRequest } from "next/server";
import {
  apiV1Error,
  apiV1Ok,
  authenticateApiV1Request,
  isValidUuid,
  parseJsonBody,
} from "@/lib/api-v1-server";
import {
  validateJournalLines,
  type ChartOfAccount,
  type JournalEntry,
  type JournalLine,
  type JournalLineInput,
} from "@/lib/accounting-engine";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const { client } = auth.ctx;
  const workspaceId = request.nextUrl.searchParams.get("workspace_id");
  if (workspaceId && !isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id harus berupa UUID valid.", 400);
  }

  let coaQuery = client
    .from("chart_of_accounts")
    .select("*")
    .order("code", { ascending: true });
  let journalsQuery = client
    .from("journal_entries")
    .select("*")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  let linesQuery = client
    .from("journal_lines")
    .select("*")
    .order("line_number", { ascending: true });
  let periodsQuery = client
    .from("accounting_periods")
    .select("*")
    .order("start_date", { ascending: false });

  if (workspaceId) {
    coaQuery = coaQuery.eq("workspace_id", workspaceId);
    journalsQuery = journalsQuery.eq("workspace_id", workspaceId);
    linesQuery = linesQuery.eq("workspace_id", workspaceId);
    periodsQuery = periodsQuery.eq("workspace_id", workspaceId);
  }

  const [coaRes, journalsRes, linesRes, periodsRes] = await Promise.all([
    coaQuery,
    journalsQuery,
    linesQuery,
    periodsQuery,
  ]);

  if (coaRes.error || journalsRes.error) {
    return apiV1Ok({
      chartOfAccounts: [],
      journals: [],
      periods: [],
      migrationRequired: true,
      message:
        "Jalankan migrasi 20261226000002_enterprise_accounting_engine.sql di Supabase SQL Editor untuk mengaktifkan ledger permanen.",
    });
  }

  const linesByEntry = new Map<string, JournalLine[]>();
  for (const row of (linesRes.data ?? []) as Array<Record<string, unknown>>) {
    const entryId = String(row.journal_entry_id);
    const list = linesByEntry.get(entryId) ?? [];
    list.push({
      id: String(row.id),
      journal_entry_id: entryId,
      account_id: String(row.account_id),
      line_number: Number(row.line_number ?? 1),
      description: (row.description as string | null) ?? null,
      debit: Number(row.debit ?? 0),
      credit: Number(row.credit ?? 0),
    });
    linesByEntry.set(entryId, list);
  }

  const journals: JournalEntry[] = ((journalsRes.data ?? []) as Array<Record<string, unknown>>).map(
    (row) => ({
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
      reversal_of_id: (row.reversal_of_id as string | null) ?? null,
      reversed_by_id: (row.reversed_by_id as string | null) ?? null,
      posted_at: (row.posted_at as string | null) ?? null,
      lines: linesByEntry.get(String(row.id)) ?? [],
    }),
  );

  return apiV1Ok({
    chartOfAccounts: (coaRes.data ?? []) as ChartOfAccount[],
    journals,
    periods: periodsRes.error ? [] : (periodsRes.data ?? []),
    migrationRequired: false,
  });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateApiV1Request(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const { client } = auth.ctx;
  const body = parsed.body;
  const action = typeof body.action === "string" ? body.action.trim().toLowerCase() : "post";

  if (action === "reverse") {
    const journalId = typeof body.journal_id === "string" ? body.journal_id.trim() : "";
    if (!isValidUuid(journalId)) {
      return apiV1Error("INVALID_JOURNAL_ID", "journal_id wajib berupa UUID valid.", 400);
    }
    const reversalDate =
      typeof body.reversal_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.reversal_date)
        ? body.reversal_date
        : new Date().toISOString().slice(0, 10);
    const reason =
      typeof body.reason === "string" && body.reason.trim().length > 0
        ? body.reason.trim().slice(0, 200)
        : "Jurnal Pembalik (Koreksi)";

    const { data, error } = await client.rpc("reverse_journal_entry", {
      p_journal_id: journalId,
      p_reversal_date: reversalDate,
      p_reason: reason,
    });
    if (error) {
      return apiV1Error("JOURNAL_REVERSAL_FAILED", error.message, 400);
    }
    return apiV1Ok({ reversalJournal: data }, 201);
  }

  // Default action: post a new balanced double-entry journal
  const workspaceId = typeof body.workspace_id === "string" ? body.workspace_id.trim() : "";
  if (!isValidUuid(workspaceId)) {
    return apiV1Error("INVALID_WORKSPACE_ID", "workspace_id wajib berupa UUID valid.", 400);
  }

  const entryDate =
    typeof body.entry_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.entry_date)
      ? body.entry_date
      : new Date().toISOString().slice(0, 10);

  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (description.length < 2 || description.length > 300) {
    return apiV1Error("INVALID_DESCRIPTION", "Deskripsi jurnal wajib 2–300 karakter.", 400);
  }

  const rawLines = Array.isArray(body.lines) ? (body.lines as JournalLineInput[]) : [];
  const check = validateJournalLines(rawLines);
  if (!check.ok) {
    return apiV1Error("JOURNAL_UNBALANCED", check.error ?? "Jurnal tidak seimbang.", 400, {
      totalDebit: check.totalDebit,
      totalCredit: check.totalCredit,
      difference: check.difference,
    });
  }

  const reference =
    typeof body.reference === "string" && body.reference.trim().length > 0
      ? body.reference.trim().slice(0, 80)
      : null;

  const { data, error } = await client.rpc("post_journal_entry", {
    p_workspace_id: workspaceId,
    p_entry_date: entryDate,
    p_description: description,
    p_lines: rawLines,
    p_reference: reference,
    p_source_type: "manual",
  });

  if (error) {
    return apiV1Error("JOURNAL_POST_FAILED", error.message, 400);
  }

  return apiV1Ok({ journal: data }, 201);
}
