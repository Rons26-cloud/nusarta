"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  buildDefaultChartOfAccounts,
  computeBalanceSheet,
  computeCashFlowStatement,
  computeGeneralLedger,
  computeProfitAndLoss,
  computeTrialBalance,
  deriveOperationalJournals,
  validateJournalLines,
  type AccountingPeriod,
  type ChartOfAccount,
  type CoaAccountType,
  type JournalEntry,
  type JournalLine,
  type JournalLineInput,
} from "@/lib/accounting-engine";
import { formatIdr } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

type AccountingSubTab = "journal" | "coa" | "ledger" | "trial" | "statements" | "periods";

const COA_TYPE_LABELS: Record<CoaAccountType, string> = {
  asset: "Aset (Asset)",
  liability: "Kewajiban (Liability)",
  equity: "Ekuitas (Equity)",
  revenue: "Pendapatan (Revenue)",
  cogs: "HPP (COGS)",
  expense: "Beban (Expense)",
};

export function AccountingView() {
  const { user, data, activeWorkspace, localePrefs } = useWorkspace();
  const [subTab, setSubTab] = useState<AccountingSubTab>("statements");
  const [loading, setLoading] = useState(true);
  const [nativeLedgerReady, setNativeLedgerReady] = useState(false);
  const [coa, setCoa] = useState<ChartOfAccount[]>([]);
  const [nativeJournals, setNativeJournals] = useState<JournalEntry[]>([]);
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState<string>("");
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // New Journal Entry Form State
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryDesc, setEntryDesc] = useState("");
  const [entryRef, setEntryRef] = useState("");
  const [lines, setLines] = useState<JournalLineInput[]>([
    { account_id: "", debit: 0, credit: 0, description: "" },
    { account_id: "", debit: 0, credit: 0, description: "" },
  ]);
  const [posting, setPosting] = useState(false);
  const [reversingId, setReversingId] = useState<string | null>(null);

  // New Custom CoA Form State
  const [newCoaCode, setNewCoaCode] = useState("");
  const [newCoaName, setNewCoaName] = useState("");
  const [newCoaType, setNewCoaType] = useState<CoaAccountType>("expense");
  const [addingCoa, setAddingCoa] = useState(false);

  const effectiveWorkspaceId = activeWorkspace?.id ?? `personal-local-${user?.id ?? "anon"}`;
  const isPersistedWorkspace =
    Boolean(activeWorkspace) && !activeWorkspace!.id.startsWith("personal-local-");

  const loadAccountingData = useCallback(async () => {
    const client = getSupabaseClient();
    const fallbackCoa = buildDefaultChartOfAccounts(effectiveWorkspaceId, localePrefs.currency);
    if (!client || !user || !isPersistedWorkspace) {
      setCoa(fallbackCoa);
      setNativeJournals([]);
      setPeriods([]);
      setNativeLedgerReady(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [coaRes, jRes, lRes, pRes] = await Promise.all([
        client
          .from("chart_of_accounts")
          .select("*")
          .eq("workspace_id", effectiveWorkspaceId)
          .order("code", { ascending: true }),
        client
          .from("journal_entries")
          .select("*")
          .eq("workspace_id", effectiveWorkspaceId)
          .order("entry_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(200),
        client
          .from("journal_lines")
          .select("*")
          .eq("workspace_id", effectiveWorkspaceId)
          .order("line_number", { ascending: true }),
        client
          .from("accounting_periods")
          .select("*")
          .eq("workspace_id", effectiveWorkspaceId)
          .order("start_date", { ascending: false }),
      ]);

      if (coaRes.error || jRes.error) {
        setCoa(fallbackCoa);
        setNativeJournals([]);
        setPeriods([]);
        setNativeLedgerReady(false);
      } else {
        const loadedCoa =
          (coaRes.data?.length ?? 0) > 0
            ? (coaRes.data as ChartOfAccount[])
            : fallbackCoa;
        const lineMap = new Map<string, JournalLine[]>();
        for (const row of (lRes.data ?? []) as Array<Record<string, unknown>>) {
          const eid = String(row.journal_entry_id);
          const list = lineMap.get(eid) ?? [];
          list.push({
            id: String(row.id),
            journal_entry_id: eid,
            account_id: String(row.account_id),
            line_number: Number(row.line_number ?? 1),
            description: (row.description as string | null) ?? null,
            debit: Number(row.debit ?? 0),
            credit: Number(row.credit ?? 0),
          });
          lineMap.set(eid, list);
        }
        const loadedJournals: JournalEntry[] = (
          (jRes.data ?? []) as Array<Record<string, unknown>>
        ).map((row) => ({
          id: String(row.id),
          workspace_id: String(row.workspace_id),
          entry_number: String(row.entry_number),
          entry_date: String(row.entry_date),
          description: String(row.description),
          reference: (row.reference as string | null) ?? null,
          source_type: String(row.source_type ?? "manual"),
          status: (row.status as JournalEntry["status"]) ?? "posted",
          currency_code: String(row.currency_code ?? localePrefs.currency),
          total_debit: Number(row.total_debit ?? 0),
          total_credit: Number(row.total_credit ?? 0),
          reversal_of_id: (row.reversal_of_id as string | null) ?? null,
          reversed_by_id: (row.reversed_by_id as string | null) ?? null,
          posted_at: (row.posted_at as string | null) ?? null,
          lines: lineMap.get(String(row.id)) ?? [],
        }));

        setCoa(loadedCoa);
        setNativeJournals(loadedJournals);
        setPeriods(pRes.error ? [] : ((pRes.data ?? []) as AccountingPeriod[]));
        setNativeLedgerReady(true);
      }
    } finally {
      setLoading(false);
    }
  }, [effectiveWorkspaceId, isPersistedWorkspace, localePrefs.currency, user]);

  useEffect(() => {
    void loadAccountingData();
  }, [loadAccountingData]);

  // Pre-select default accounts for the journal entry form & general ledger
  useEffect(() => {
    if (coa.length < 2) return;
    setSelectedLedgerAccountId((prev) => prev || coa[0].id);
    setLines((prev) =>
      prev.map((line, idx) => ({
        ...line,
        account_id: line.account_id || coa[Math.min(idx, coa.length - 1)].id,
      })),
    );
  }, [coa]);

  const operationalBridgeJournals = useMemo(
    () =>
      deriveOperationalJournals({
        workspaceId: effectiveWorkspaceId,
        currencyCode: localePrefs.currency,
        coa,
        accounts: data.accounts,
        transactions: data.transactions,
        categories: data.categories,
      }),
    [effectiveWorkspaceId, localePrefs.currency, coa, data.accounts, data.transactions, data.categories],
  );

  // Merge posted native journals with operational projection when no native journals exist yet
  const activeJournals = nativeJournals.length > 0 ? nativeJournals : operationalBridgeJournals;
  const usingOperationalBridge = nativeJournals.length === 0;

  const coaMap = useMemo(() => new Map(coa.map((c) => [c.id, c])), [coa]);
  const validCoaIds = useMemo(() => new Set(coa.filter((c) => c.is_active).map((c) => c.id)), [coa]);
  const journalCheck = useMemo(() => validateJournalLines(lines, validCoaIds), [lines, validCoaIds]);

  const generalLedger = useMemo(() => computeGeneralLedger(coa, activeJournals), [coa, activeJournals]);
  const trialBalance = useMemo(() => computeTrialBalance(coa, activeJournals), [coa, activeJournals]);
  const profitLoss = useMemo(() => computeProfitAndLoss(coa, activeJournals), [coa, activeJournals]);
  const balanceSheet = useMemo(() => computeBalanceSheet(coa, activeJournals), [coa, activeJournals]);
  const cashFlow = useMemo(() => computeCashFlowStatement(coa, activeJournals), [coa, activeJournals]);

  const selectedLedger = useMemo(
    () => generalLedger.find((l) => l.account.id === selectedLedgerAccountId) ?? generalLedger[0] ?? null,
    [generalLedger, selectedLedgerAccountId],
  );

  async function handlePostJournal(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!journalCheck.ok) {
      setBanner({ kind: "err", text: journalCheck.error ?? "Jurnal tidak seimbang." });
      return;
    }
    const client = getSupabaseClient();
    if (!client || !nativeLedgerReady || !isPersistedWorkspace) {
      setBanner({
        kind: "err",
        text: "Jalankan migrasi SQL Phase 2 & Phase 4 di Supabase SQL Editor untuk memposting jurnal permanen ke database.",
      });
      return;
    }
    setPosting(true);
    try {
      const { error } = await client.rpc("post_journal_entry", {
        p_workspace_id: effectiveWorkspaceId,
        p_entry_date: entryDate,
        p_description: entryDesc.trim(),
        p_lines: lines.map((l) => ({
          account_id: l.account_id,
          debit: Number(l.debit || 0),
          credit: Number(l.credit || 0),
          description: l.description?.trim() || null,
        })),
        p_reference: entryRef.trim() || null,
        p_source_type: "manual",
      });
      if (error) throw new Error(error.message);
      setEntryDesc("");
      setEntryRef("");
      setLines([
        { account_id: coa[0]?.id ?? "", debit: 0, credit: 0, description: "" },
        { account_id: coa[1]?.id ?? "", debit: 0, credit: 0, description: "" },
      ]);
      setBanner({ kind: "ok", text: "Jurnal double-entry berhasil diposting (immutable & tercatat di Audit Trail)." });
      await loadAccountingData();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal memposting jurnal.",
      });
    } finally {
      setPosting(false);
    }
  }

  async function handleReverseJournal(journalId: string) {
    const client = getSupabaseClient();
    if (!client || !nativeLedgerReady) return;
    setBanner(null);
    setReversingId(journalId);
    try {
      const { error } = await client.rpc("reverse_journal_entry", {
        p_journal_id: journalId,
        p_reversal_date: new Date().toISOString().slice(0, 10),
        p_reason: "Jurnal Pembalik (Koreksi Akuntansi)",
      });
      if (error) throw new Error(error.message);
      setBanner({ kind: "ok", text: "Jurnal pembalik berhasil dibuat. Jurnal asli dikunci dengan status Reversed." });
      await loadAccountingData();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal membuat jurnal pembalik.",
      });
    } finally {
      setReversingId(null);
    }
  }

  async function handleAddCoa(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    const client = getSupabaseClient();
    if (!client || !nativeLedgerReady || !isPersistedWorkspace) {
      setBanner({
        kind: "err",
        text: "Jalankan migrasi SQL Phase 4 di Supabase SQL Editor untuk menambah akun Chart of Accounts.",
      });
      return;
    }
    const normalBalance =
      newCoaType === "asset" || newCoaType === "cogs" || newCoaType === "expense"
        ? "debit"
        : "credit";
    setAddingCoa(true);
    try {
      const { error } = await client.from("chart_of_accounts").insert({
        workspace_id: effectiveWorkspaceId,
        code: newCoaCode.trim(),
        name: newCoaName.trim(),
        account_type: newCoaType,
        normal_balance: normalBalance,
        currency_code: localePrefs.currency,
        is_system: false,
        is_active: true,
      });
      if (error) throw new Error(error.message);
      setNewCoaCode("");
      setNewCoaName("");
      setBanner({ kind: "ok", text: "Akun Chart of Accounts berhasil ditambahkan." });
      await loadAccountingData();
    } catch (err) {
      setBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Gagal menambah akun CoA.",
      });
    } finally {
      setAddingCoa(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Integrity Status Banner */}
      <div className="rounded-3xl border border-navy-800/20 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-5 text-white shadow-lg sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-nusa-gold/35 bg-nusa-gold/15 px-3 py-1 text-[11px] font-bold text-nusa-goldlight">
              <Scale className="h-3.5 w-3.5" />
              Double-Entry Accounting Engine · PSAK / IFRS
            </p>
            <h1 className="mt-2 font-display text-xl font-extrabold sm:text-2xl">
              Sistem Akuntansi Enterprise
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              {usingOperationalBridge
                ? `Menampilkan proyeksi double-entry otomatis dari ${activeJournals.length} transaksi & saldo operasional real Anda. Posting jurnal manual akan tersimpan di buku besar permanen.`
                : `Terhubung langsung ke ${nativeJournals.length} jurnal terposting permanen (immutable + reversal audit trail).`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                trialBalance.isBalanced && balanceSheet.isBalanced
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-red-500/20 text-red-300"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {trialBalance.isBalanced && balanceSheet.isBalanced
                ? "Neraca & Jurnal Seimbang (100%)"
                : "Perlu Rekonsiliasi"}
            </span>
            <button
              type="button"
              onClick={() => void loadAccountingData()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Segarkan
            </button>
          </div>
        </div>

        {/* Top Accounting KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/[0.06] p-3">
            <p className="text-[11px] text-slate-300">Total Aset (Neraca)</p>
            <p className="mt-1 font-display text-base font-extrabold tabular-nums text-white sm:text-lg">
              {formatIdr(balanceSheet.totalAssets)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.06] p-3">
            <p className="text-[11px] text-slate-300">Total Pendapatan</p>
            <p className="mt-1 font-display text-base font-extrabold tabular-nums text-emerald-300 sm:text-lg">
              {formatIdr(profitLoss.totalRevenue)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.06] p-3">
            <p className="text-[11px] text-slate-300">Laba Bersih (Net Profit)</p>
            <p
              className={`mt-1 font-display text-base font-extrabold tabular-nums sm:text-lg ${
                profitLoss.netProfit >= 0 ? "text-nusa-goldlight" : "text-red-300"
              }`}
            >
              {formatIdr(profitLoss.netProfit)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.06] p-3">
            <p className="text-[11px] text-slate-300">Neraca Saldo (D = K)</p>
            <p className="mt-1 font-display text-base font-extrabold tabular-nums text-white sm:text-lg">
              {formatIdr(trialBalance.totalDebit)}
            </p>
          </div>
        </div>
      </div>

      {/* Sub-module Navigation Pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: "statements", label: "Laba Rugi & Neraca", icon: FileSpreadsheet },
            { id: "trial", label: "Neraca Saldo", icon: Scale },
            { id: "journal", label: "Jurnal Umum", icon: BookOpen },
            { id: "ledger", label: "Buku Besar", icon: Layers },
            { id: "coa", label: "Chart of Accounts", icon: ShieldCheck },
            { id: "periods", label: "Periode & Audit", icon: Lock },
          ] as Array<{ id: AccountingSubTab; label: string; icon: typeof Scale }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                active
                  ? "bg-navy-900 text-white shadow-xs dark:bg-nusa-gold dark:text-navy-950"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {banner && (
        <div
          role={banner.kind === "err" ? "alert" : "status"}
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            banner.kind === "ok"
              ? "border-emerald-500/35 bg-emerald-500/10 text-positive"
              : "border-red-500/35 bg-red-500/10 text-negative"
          }`}
        >
          {banner.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* 1. FINANCIAL STATEMENTS: P&L + BALANCE SHEET + CASH FLOW */}
      {subTab === "statements" && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Profit & Loss */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-foreground">
                  Laporan Laba Rugi (Profit &amp; Loss)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Margin Kotor {profitLoss.grossMarginPct}% · Margin Bersih {profitLoss.netMarginPct}%
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <p className="font-bold uppercase tracking-wider text-muted-foreground">Pendapatan</p>
                {profitLoss.revenues.length === 0 ? (
                  <p className="mt-1 text-muted-foreground">Belum ada pendapatan tercatat.</p>
                ) : (
                  profitLoss.revenues.map((r) => (
                    <div key={r.account.id} className="mt-1.5 flex justify-between gap-2">
                      <span className="text-foreground">
                        {r.account.code} · {r.account.name}
                      </span>
                      <span className="font-semibold tabular-nums text-positive">
                        {formatIdr(r.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {profitLoss.cogs.length > 0 && (
                <div className="border-t border-border pt-2">
                  <p className="font-bold uppercase tracking-wider text-muted-foreground">HPP (COGS)</p>
                  {profitLoss.cogs.map((c) => (
                    <div key={c.account.id} className="mt-1.5 flex justify-between gap-2">
                      <span>
                        {c.account.code} · {c.account.name}
                      </span>
                      <span className="font-semibold tabular-nums text-negative">
                        ({formatIdr(c.amount)})
                      </span>
                    </div>
                  ))}
                  <div className="mt-2 flex justify-between font-bold text-foreground">
                    <span>Laba Kotor (Gross Profit)</span>
                    <span className="tabular-nums">{formatIdr(profitLoss.grossProfit)}</span>
                  </div>
                </div>
              )}

              <div className="border-t border-border pt-2">
                <p className="font-bold uppercase tracking-wider text-muted-foreground">Beban Operasional</p>
                {profitLoss.expenses.length === 0 ? (
                  <p className="mt-1 text-muted-foreground">Belum ada beban tercatat.</p>
                ) : (
                  profitLoss.expenses.map((e) => (
                    <div key={e.account.id} className="mt-1.5 flex justify-between gap-2">
                      <span>
                        {e.account.code} · {e.account.name}
                      </span>
                      <span className="font-semibold tabular-nums text-negative">
                        ({formatIdr(e.amount)})
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-muted px-3.5 py-3 text-sm font-extrabold">
                <span>Laba / (Rugi) Bersih</span>
                <span
                  className={`tabular-nums ${
                    profitLoss.netProfit >= 0 ? "text-positive" : "text-negative"
                  }`}
                >
                  {formatIdr(profitLoss.netProfit)}
                </span>
              </div>
            </div>
          </section>

          {/* Balance Sheet + Cash Flow Summary */}
          <div className="space-y-6">
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="font-display text-base font-extrabold text-foreground">
                    Neraca (Balance Sheet)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Aset = Kewajiban + Ekuitas
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    balanceSheet.isBalanced
                      ? "bg-emerald-500/15 text-positive"
                      : "bg-red-500/15 text-negative"
                  }`}
                >
                  {balanceSheet.isBalanced ? "BALANCE" : "UNBALANCED"}
                </span>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <p className="font-bold uppercase tracking-wider text-muted-foreground">Aset</p>
                  {balanceSheet.assets.map((a) => (
                    <div key={a.account.id} className="mt-1.5 flex justify-between gap-2">
                      <span>
                        {a.account.code} · {a.account.name}
                      </span>
                      <span className="font-semibold tabular-nums">{formatIdr(a.amount)}</span>
                    </div>
                  ))}
                  <div className="mt-2 flex justify-between border-t border-border/60 pt-1.5 font-bold">
                    <span>Total Aset</span>
                    <span className="tabular-nums">{formatIdr(balanceSheet.totalAssets)}</span>
                  </div>
                </div>

                <div className="border-t border-border pt-2">
                  <p className="font-bold uppercase tracking-wider text-muted-foreground">
                    Kewajiban &amp; Ekuitas
                  </p>
                  {balanceSheet.liabilities.map((l) => (
                    <div key={l.account.id} className="mt-1.5 flex justify-between gap-2">
                      <span>
                        {l.account.code} · {l.account.name}
                      </span>
                      <span className="font-semibold tabular-nums">{formatIdr(l.amount)}</span>
                    </div>
                  ))}
                  {balanceSheet.equity.map((eq) => (
                    <div key={eq.account.id} className="mt-1.5 flex justify-between gap-2">
                      <span>
                        {eq.account.code} · {eq.account.name}
                      </span>
                      <span className="font-semibold tabular-nums">{formatIdr(eq.amount)}</span>
                    </div>
                  ))}
                  <div className="mt-1.5 flex justify-between gap-2">
                    <span>Laba Bersih Periode Berjalan</span>
                    <span className="font-semibold tabular-nums">
                      {formatIdr(balanceSheet.currentPeriodNetProfit)}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-between border-t border-border/60 pt-1.5 font-bold">
                    <span>Total Kewajiban + Ekuitas</span>
                    <span className="tabular-nums">
                      {formatIdr(balanceSheet.totalLiabilitiesAndEquity)}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-display text-base font-extrabold text-foreground">
                Laporan Arus Kas (Cash Flow Statement)
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Aktivitas Operasi (Operating)</span>
                  <span className="font-bold tabular-nums">{formatIdr(cashFlow.operatingCashFlow)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Aktivitas Investasi (Investing)</span>
                  <span className="font-bold tabular-nums">{formatIdr(cashFlow.investingCashFlow)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Aktivitas Pendanaan (Financing)</span>
                  <span className="font-bold tabular-nums">{formatIdr(cashFlow.financingCashFlow)}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-muted px-3 py-2 font-extrabold text-foreground">
                  <span>Saldo Kas, Bank &amp; E-Wallet Akhir</span>
                  <span className="tabular-nums">{formatIdr(cashFlow.endingCashBalance)}</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* 2. TRIAL BALANCE */}
      {subTab === "trial" && (
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <div>
              <h2 className="font-display text-base font-extrabold text-foreground">
                Neraca Saldo (Trial Balance)
              </h2>
              <p className="text-xs text-muted-foreground">
                Verifikasi otomatis keseimbangan seluruh akun buku besar
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                trialBalance.isBalanced
                  ? "bg-emerald-500/15 text-positive"
                  : "bg-red-500/15 text-negative"
              }`}
            >
              {trialBalance.isBalanced ? "Debit = Kredit (BALANCE)" : "TIDAK SEIMBANG"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2.5 pr-3 font-bold">Kode</th>
                  <th className="py-2.5 pr-3 font-bold">Nama Akun</th>
                  <th className="py-2.5 pr-3 text-right font-bold">Debit</th>
                  <th className="py-2.5 text-right font-bold">Kredit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {trialBalance.rows.map((row) => (
                  <tr key={row.account.id} className="hover:bg-muted/40">
                    <td className="py-2.5 pr-3 font-mono font-semibold">{row.account.code}</td>
                    <td className="py-2.5 pr-3 font-medium text-foreground">{row.account.name}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {row.debit > 0 ? formatIdr(row.debit) : "—"}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      {row.credit > 0 ? formatIdr(row.credit) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/60 font-extrabold text-foreground">
                  <td colSpan={2} className="py-3 pr-3">
                    TOTAL NERACA SALDO
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums">
                    {formatIdr(trialBalance.totalDebit)}
                  </td>
                  <td className="py-3 text-right tabular-nums">
                    {formatIdr(trialBalance.totalCredit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* 3. GENERAL JOURNAL (CREATE + IMMUTABLE LIST + REVERSAL) */}
      {subTab === "journal" && (
        <div className="space-y-6">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-foreground">
                  Buat Jurnal Umum Baru (Double-Entry)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Total Debit wajib sama persis dengan Total Kredit sebelum dapat diposting.
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  journalCheck.ok
                    ? "bg-emerald-500/15 text-positive"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                {journalCheck.ok
                  ? `BALANCE · ${formatIdr(journalCheck.totalDebit)}`
                  : `Selisih: ${formatIdr(Math.abs(journalCheck.difference))}`}
              </span>
            </div>

            <form onSubmit={handlePostJournal} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="je-date" className="mb-1 block text-xs font-semibold">
                    Tanggal Jurnal
                  </label>
                  <input
                    id="je-date"
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="je-desc" className="mb-1 block text-xs font-semibold">
                    Deskripsi / Keterangan Jurnal
                  </label>
                  <input
                    id="je-desc"
                    type="text"
                    required
                    minLength={2}
                    value={entryDesc}
                    onChange={(e) => setEntryDesc(e.target.value)}
                    placeholder="Contoh: Pembayaran sewa kantor bulan Desember"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {lines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-2xl border border-border bg-background p-3 sm:grid-cols-[1.5fr_1fr_1fr_auto]"
                  >
                    <select
                      aria-label={`Akun baris ${idx + 1}`}
                      value={line.account_id}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, account_id: e.target.value } : item,
                          ),
                        )
                      }
                      className="rounded-xl border border-border bg-card px-2.5 py-2 text-xs font-semibold"
                    >
                      {coa.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.code} — {acc.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Debit"
                      value={line.debit || ""}
                      onChange={(e) => {
                        const val = Number(e.target.value || 0);
                        setLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, debit: val, credit: val > 0 ? 0 : item.credit } : item,
                          ),
                        );
                      }}
                      className="rounded-xl border border-border bg-card px-3 py-2 text-xs tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Kredit"
                      value={line.credit || ""}
                      onChange={(e) => {
                        const val = Number(e.target.value || 0);
                        setLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, credit: val, debit: val > 0 ? 0 : item.debit } : item,
                          ),
                        );
                      }}
                      className="rounded-xl border border-border bg-card px-3 py-2 text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={lines.length <= 2}
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Hapus baris"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-muted-foreground hover:text-negative disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      { account_id: coa[0]?.id ?? "", debit: 0, credit: 0, description: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris
                </button>
                <button
                  type="submit"
                  disabled={posting || !journalCheck.ok}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50 dark:bg-nusa-gold dark:text-navy-950"
                >
                  {posting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
                  {posting ? "Memposting..." : "Posting Jurnal Permanen"}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Daftar Jurnal ({activeJournals.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Jurnal terposting bersifat immutable (tidak dapat dihapus/diubah). Koreksi dilakukan via Jurnal Pembalik.
            </p>
            <div className="mt-4 space-y-3">
              {activeJournals.slice(0, 30).map((j) => (
                <article
                  key={j.id}
                  className="rounded-2xl border border-border bg-background p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-navy-900 dark:text-nusa-goldlight">
                        {j.entry_number}
                      </span>{" "}
                      · <span className="text-muted-foreground">{j.entry_date}</span>
                      <p className="mt-0.5 font-semibold text-foreground">{j.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          j.status === "reversed"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-emerald-500/15 text-positive"
                        }`}
                      >
                        {j.status}
                      </span>
                      {nativeLedgerReady && !usingOperationalBridge && j.status === "posted" && (
                        <button
                          type="button"
                          disabled={reversingId === j.id}
                          onClick={() => void handleReverseJournal(j.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {reversingId === j.id ? "Membalik..." : "Pembalik"}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 space-y-1 border-t border-border/70 pt-2">
                    {j.lines.map((line) => {
                      const acc = coaMap.get(line.account_id);
                      return (
                        <div key={line.id} className="flex items-center justify-between gap-2">
                          <span className="truncate text-muted-foreground">
                            {acc ? `${acc.code} · ${acc.name}` : line.account_id}
                          </span>
                          <span className="shrink-0 font-mono tabular-nums text-foreground">
                            {line.debit > 0
                              ? `D ${formatIdr(line.debit)}`
                              : `K ${formatIdr(line.credit)}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 4. GENERAL LEDGER */}
      {subTab === "ledger" && (
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-foreground">
                Buku Besar (General Ledger)
              </h2>
              <p className="text-xs text-muted-foreground">
                Mutasi kronologis dan saldo berjalan per akun Chart of Accounts
              </p>
            </div>
            <select
              aria-label="Pilih akun Buku Besar"
              value={selectedLedger?.account.id ?? ""}
              onChange={(e) => setSelectedLedgerAccountId(e.target.value)}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
            >
              {coa.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.code} — {acc.name}
                </option>
              ))}
            </select>
          </div>

          {selectedLedger && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted px-4 py-3 text-xs">
                <span className="font-bold text-foreground">
                  {selectedLedger.account.code} · {selectedLedger.account.name} (Normal:{" "}
                  {selectedLedger.account.normal_balance.toUpperCase()})
                </span>
                <span className="font-display text-sm font-extrabold tabular-nums text-foreground">
                  Saldo Akhir: {formatIdr(selectedLedger.endingBalance)}
                </span>
              </div>

              {selectedLedger.rows.length === 0 ? (
                <p className="rounded-2xl border border-border p-4 text-xs text-muted-foreground">
                  Belum ada mutasi pada akun ini.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="py-2 pr-3">Tanggal</th>
                        <th className="py-2 pr-3">No. Jurnal</th>
                        <th className="py-2 pr-3">Keterangan</th>
                        <th className="py-2 pr-3 text-right">Debit</th>
                        <th className="py-2 pr-3 text-right">Kredit</th>
                        <th className="py-2 text-right">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {selectedLedger.rows.map((r, i) => (
                        <tr key={`${r.entryId}-${i}`}>
                          <td className="py-2 pr-3 tabular-nums">{r.entryDate}</td>
                          <td className="py-2 pr-3 font-mono">{r.entryNumber}</td>
                          <td className="py-2 pr-3">{r.description}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {r.debit > 0 ? formatIdr(r.debit) : "—"}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {r.credit > 0 ? formatIdr(r.credit) : "—"}
                          </td>
                          <td className="py-2 text-right font-bold tabular-nums">
                            {formatIdr(r.runningBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 5. CHART OF ACCOUNTS */}
      {subTab === "coa" && (
        <div className="space-y-6">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Tambah Akun Chart of Accounts
            </h2>
            <form onSubmit={handleAddCoa} className="mt-3 grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Kode (mis. 6109)"
                value={newCoaCode}
                onChange={(e) => setNewCoaCode(e.target.value)}
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono"
              />
              <input
                type="text"
                required
                placeholder="Nama Akun (mis. Beban Pemasaran)"
                value={newCoaName}
                onChange={(e) => setNewCoaName(e.target.value)}
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs sm:col-span-2"
              />
              <div className="flex gap-2">
                <select
                  value={newCoaType}
                  onChange={(e) => setNewCoaType(e.target.value as CoaAccountType)}
                  className="flex-1 rounded-xl border border-border bg-background px-2.5 py-2 text-xs"
                >
                  {(Object.keys(COA_TYPE_LABELS) as CoaAccountType[]).map((t) => (
                    <option key={t} value={t}>
                      {COA_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={addingCoa}
                  className="inline-flex items-center justify-center rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-white dark:bg-nusa-gold dark:text-navy-950"
                >
                  {addingCoa ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-4 w-4" />}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Daftar Akun (Chart of Accounts — {coa.length} akun)
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {coa.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-background px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-foreground">
                      <span className="font-mono text-navy-900 dark:text-nusa-goldlight">
                        {acc.code}
                      </span>{" "}
                      · {acc.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {COA_TYPE_LABELS[acc.account_type]} · Normal {acc.normal_balance.toUpperCase()}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {acc.is_system ? "PSAK" : "Kustom"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 6. ACCOUNTING PERIODS & AUDIT TRAIL */}
      {subTab === "periods" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Accounting Periods &amp; Period Lock
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Periode yang dikunci (`closed`/`locked`) menolak posting maupun pembalik jurnal secara ketat di PostgreSQL.
            </p>
            {periods.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground">
                Semua periode akuntansi saat ini berstatus <strong>Open</strong>. Jalankan migrasi SQL Phase 4 untuk mengelola penguncian periode bulanan/tahunan.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {periods.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl border border-border bg-background px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-foreground">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.start_date} s/d {p.end_date}
                      </p>
                    </div>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold uppercase">
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Audit Trail Akuntansi (Immutable)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Setiap posting &amp; pembalik jurnal terekam permanen di tabel `audit_events` yang dilindungi trigger anti-hapus.
            </p>
            <div className="mt-4 space-y-2">
              {data.auditEvents.slice(0, 10).map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2 text-xs"
                >
                  <span className="font-mono font-semibold text-foreground">{evt.event_type}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(evt.created_at).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
              {data.auditEvents.length === 0 && (
                <p className="rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground">
                  Belum ada catatan audit event terbaru.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
