"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  HandCoins,
  MessageCircle,
  Plus,
  Repeat,
  Trash2,
  Users,
} from "lucide-react";
import { createTransaction, formatDateId, formatIdr } from "@/lib/finance-api";
import {
  advanceScheduleDate,
  getBillUrgency,
  type DebtKind,
  type DebtRecord,
  type RecurringBillRecord,
  type RecurringFrequency,
} from "@/lib/smart-features";
import {
  buildDebtReminderWhatsappMessage,
  buildWhatsappUrl,
  type SplitBillShare,
} from "@/lib/split-bill";
import { getSupabaseClient } from "@/lib/supabase";
import { SplitBillPanel } from "./SplitBillPanel";
import { useWorkspace } from "./WorkspaceContext";

const FREQ_LABELS: Record<RecurringFrequency, string> = {
  daily: "Harian",
  weekly: "Mingguan",
  monthly: "Bulanan",
  yearly: "Tahunan",
};

function makeLocalId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `loc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function DebtsBillsView() {
  const { user, data, hideBalance, refresh } = useWorkspace();
  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  const [section, setSection] = useState<"debts" | "recurring" | "split">("debts");
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unsupported",
  );
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [bills, setBills] = useState<RecurringBillRecord[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Debt form state
  const [debtKind, setDebtKind] = useState<DebtKind>("receivable");
  const [personName, setPersonName] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtDueDate, setDebtDueDate] = useState("");
  const [debtNote, setDebtNote] = useState("");

  // Recurring bill form state
  const activeAccounts = useMemo(
    () => data.accounts.filter((a) => !a.is_archived),
    [data.accounts],
  );
  const [billTitle, setBillTitle] = useState("");
  const [billKind, setBillKind] = useState<"expense" | "income">("expense");
  const [billAmount, setBillAmount] = useState("");
  const [billFreq, setBillFreq] = useState<RecurringFrequency>("monthly");
  const [billNextDate, setBillNextDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [billAccountId, setBillAccountId] = useState(activeAccounts[0]?.id ?? "");
  const [billCategoryId, setBillCategoryId] = useState("");
  const [billNote, setBillNote] = useState("");

  const storageKeys = useMemo(
    () => ({
      debts: `nusarta.debts.${user?.id ?? "anon"}`,
      bills: `nusarta.recurring.${user?.id ?? "anon"}`,
    }),
    [user?.id],
  );

  const saveLocalDebts = useCallback(
    (next: DebtRecord[]) => {
      setDebts(next);
      try {
        window.localStorage.setItem(storageKeys.debts, JSON.stringify(next));
      } catch {
        /* ignore storage quota errors */
      }
    },
    [storageKeys.debts],
  );

  const saveLocalBills = useCallback(
    (next: RecurringBillRecord[]) => {
      setBills(next);
      try {
        window.localStorage.setItem(storageKeys.bills, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [storageKeys.bills],
  );

  useEffect(() => {
    if (!billAccountId && activeAccounts[0]?.id) {
      setBillAccountId(activeAccounts[0].id);
    }
  }, [activeAccounts, billAccountId]);

  useEffect(() => {
    let active = true;
    async function load() {
      // Load local cache first for instant rendering
      try {
        const rawDebts = window.localStorage.getItem(storageKeys.debts);
        if (rawDebts && active) setDebts(JSON.parse(rawDebts) as DebtRecord[]);
        const rawBills = window.localStorage.getItem(storageKeys.bills);
        if (rawBills && active) setBills(JSON.parse(rawBills) as RecurringBillRecord[]);
      } catch {
        /* ignore */
      }

      const client = getSupabaseClient();
      if (!client || !user) return;
      try {
        const [dRes, bRes] = await Promise.all([
          client
            .from("debts_receivables")
            .select("*")
            .eq("user_id", user.id)
            .order("status", { ascending: true })
            .order("created_at", { ascending: false }),
          client
            .from("recurring_schedules")
            .select("*")
            .eq("user_id", user.id)
            .order("next_due_date", { ascending: true }),
        ]);
        if (!dRes.error && dRes.data && active) {
          const mapped: DebtRecord[] = dRes.data.map((r) => ({
            id: String(r.id),
            kind: (r.kind === "payable" ? "payable" : "receivable") as DebtKind,
            personName: String(r.person_name ?? ""),
            amount: Number(r.amount ?? 0),
            paidAmount: Number(r.paid_amount ?? 0),
            dueDate: (r.due_date as string | null) ?? null,
            note: String(r.note ?? ""),
            status: (r.status === "settled" ? "settled" : "open") as "open" | "settled",
            createdAt: String(r.created_at ?? new Date().toISOString()),
            settledAt: (r.settled_at as string | null) ?? null,
          }));
          saveLocalDebts(mapped);
        }
        if (!bRes.error && bRes.data && active) {
          const mapped: RecurringBillRecord[] = bRes.data.map((r) => ({
            id: String(r.id),
            title: String(r.title ?? ""),
            kind: (r.kind === "income" ? "income" : "expense") as "income" | "expense",
            amount: Number(r.amount ?? 0),
            frequency: (r.frequency as RecurringFrequency) || "monthly",
            nextDueDate: String(r.next_due_date ?? new Date().toISOString().slice(0, 10)),
            accountId: String(r.account_id ?? activeAccounts[0]?.id ?? ""),
            categoryId: (r.category_id as string | null) ?? null,
            note: String(r.note ?? ""),
            isActive: Boolean(r.is_active ?? true),
            lastRecordedAt: (r.last_recorded_at as string | null) ?? null,
          }));
          saveLocalBills(mapped);
        }
      } catch {
        /* fallback silently to local storage when migration is not applied yet */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user, storageKeys, saveLocalDebts, saveLocalBills, activeAccounts]);

  const totalReceivable = useMemo(
    () =>
      debts
        .filter((d) => d.status === "open" && d.kind === "receivable")
        .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0),
    [debts],
  );
  const totalPayable = useMemo(
    () =>
      debts
        .filter((d) => d.status === "open" && d.kind === "payable")
        .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0),
    [debts],
  );

  async function handleAddDebt(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const nominal = Number(debtAmount.replace(/\D/g, ""));
    if (!personName.trim() || !Number.isFinite(nominal) || nominal <= 0) {
      setErrorMsg("Isi nama pihak dan nominal yang valid.");
      return;
    }

    const record: DebtRecord = {
      id: makeLocalId(),
      kind: debtKind,
      personName: personName.trim(),
      amount: nominal,
      paidAmount: 0,
      dueDate: debtDueDate || null,
      note: debtNote.trim(),
      status: "open",
      createdAt: new Date().toISOString(),
    };

    const client = getSupabaseClient();
    if (client && user) {
      try {
        const { data: inserted, error } = await client
          .from("debts_receivables")
          .insert({
            user_id: user.id,
            kind: record.kind,
            person_name: record.personName,
            amount: record.amount,
            paid_amount: 0,
            due_date: record.dueDate,
            note: record.note,
            status: "open",
          })
          .select("id")
          .single();
        if (!error && inserted?.id) {
          record.id = String(inserted.id);
        }
      } catch {
        /* local fallback stays active */
      }
    }

    saveLocalDebts([record, ...debts]);
    setPersonName("");
    setDebtAmount("");
    setDebtDueDate("");
    setDebtNote("");
    setStatusMsg(
      record.kind === "receivable"
        ? `Piutang atas nama ${record.personName} berhasil dicatat.`
        : `Hutang ke ${record.personName} berhasil dicatat.`,
    );
  }

  async function handleSettleDebt(item: DebtRecord, recordToLedger: boolean) {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyId(item.id);
    const remaining = Math.max(0, item.amount - item.paidAmount);
    const client = getSupabaseClient();
    const targetAccId = activeAccounts[0]?.id;

    try {
      let handledAtomically = false;
      if (recordToLedger && client && user && targetAccId && remaining > 0) {
        try {
          const rpcRes = await client.rpc("settle_debt_atomic", {
            p_debt_id: item.id,
            p_account_id: targetAccId,
          });
          if (!rpcRes.error) {
            handledAtomically = true;
            await refresh();
          }
        } catch {
          /* fallback to direct insert when migration 20261219000002 is not yet applied */
        }
      }
      if (!handledAtomically && recordToLedger && client && user && targetAccId && remaining > 0) {
        await createTransaction(client, user.id, {
          accountId: targetAccId,
          categoryId: null,
          kind: item.kind === "receivable" ? "income" : "expense",
          amount: remaining,
          title:
            item.kind === "receivable"
              ? `Pelunasan Piutang · ${item.personName}`
              : `Pelunasan Hutang · ${item.personName}`,
          note: item.note || "Dicatat otomatis dari menu Hutang & Piutang NUSARTA",
        });
        await refresh();
      }
      if (!handledAtomically && client && user) {
        try {
          await client
            .from("debts_receivables")
            .update({
              status: "settled",
              paid_amount: item.amount,
              settled_at: new Date().toISOString(),
            })
            .eq("id", item.id)
            .eq("user_id", user.id);
        } catch {
          /* ignore if table not migrated */
        }
      }
      const next = debts.map((d) =>
        d.id === item.id
          ? {
              ...d,
              status: "settled" as const,
              paidAmount: d.amount,
              settledAt: new Date().toISOString(),
            }
          : d,
      );
      saveLocalDebts(next);
      setStatusMsg(
        recordToLedger && targetAccId
          ? `Ditandai lunas & otomatis dicatat ke akun ${activeAccounts[0]?.name}.`
          : "Catatan ditandai lunas.",
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal melunasi catatan.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleEnableBrowserReminder() {
    if (typeof Notification === "undefined") {
      setErrorMsg("Browser ini tidak mendukung notifikasi pengingat.");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm !== "granted") {
      setErrorMsg("Izin notifikasi ditolak.");
      return;
    }
    const urgentBills = bills.filter((b) => {
      const u = getBillUrgency(b.nextDueDate);
      return u === "overdue" || u === "due_soon";
    });
    const urgentDebts = debts.filter((d) => {
      if (d.status === "settled" || !d.dueDate) return false;
      const u = getBillUrgency(d.dueDate);
      return u === "overdue" || u === "due_soon";
    });
    const totalUrgent = urgentBills.length + urgentDebts.length;
    new Notification("Pengingat Tagihan NUSARTA Aktif", {
      body:
        totalUrgent > 0
          ? `Ada ${totalUrgent} tagihan/jatuh tempo dalam 3 hari ke depan.`
          : "Tidak ada tagihan jatuh tempo dalam 3 hari ke depan.",
    });
    setStatusMsg("Pengingat notifikasi browser diaktifkan.");
  }

  async function handleSplitBillToReceivables(title: string, shares: SplitBillShare[]) {
    const client = getSupabaseClient();
    const created: DebtRecord[] = [];
    for (const s of shares) {
      const record: DebtRecord = {
        id: makeLocalId(),
        kind: "receivable",
        personName: s.name,
        amount: s.amount,
        paidAmount: 0,
        dueDate: null,
        note: `Patungan: ${title}`,
        status: "open",
        createdAt: new Date().toISOString(),
      };
      if (client && user) {
        try {
          const { data: inserted, error } = await client
            .from("debts_receivables")
            .insert({
              user_id: user.id,
              kind: "receivable",
              person_name: record.personName,
              amount: record.amount,
              paid_amount: 0,
              note: record.note,
              status: "open",
            })
            .select("id")
            .single();
          if (!error && inserted?.id) record.id = String(inserted.id);
        } catch {
          /* local fallback */
        }
      }
      created.push(record);
    }
    saveLocalDebts([...created, ...debts]);
  }

  async function handleDeleteDebt(id: string) {
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await client.from("debts_receivables").delete().eq("id", id).eq("user_id", user.id);
      } catch {
        /* ignore */
      }
    }
    saveLocalDebts(debts.filter((d) => d.id !== id));
  }

  async function handleAddBill(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const nominal = Number(billAmount.replace(/\D/g, ""));
    if (!billTitle.trim() || !Number.isFinite(nominal) || nominal <= 0) {
      setErrorMsg("Isi nama jadwal rutin dan nominal yang valid.");
      return;
    }

    const record: RecurringBillRecord = {
      id: makeLocalId(),
      title: billTitle.trim(),
      kind: billKind,
      amount: nominal,
      frequency: billFreq,
      nextDueDate: billNextDate || new Date().toISOString().slice(0, 10),
      accountId: billAccountId || activeAccounts[0]?.id || "",
      categoryId: billCategoryId || null,
      note: billNote.trim(),
      isActive: true,
    };

    const client = getSupabaseClient();
    if (client && user) {
      try {
        const { data: inserted, error } = await client
          .from("recurring_schedules")
          .insert({
            user_id: user.id,
            account_id: record.accountId || null,
            category_id: record.categoryId,
            title: record.title,
            kind: record.kind,
            amount: record.amount,
            frequency: record.frequency,
            next_due_date: record.nextDueDate,
            note: record.note,
            is_active: true,
          })
          .select("id")
          .single();
        if (!error && inserted?.id) {
          record.id = String(inserted.id);
        }
      } catch {
        /* local fallback stays active */
      }
    }

    saveLocalBills([...bills, record].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)));
    setBillTitle("");
    setBillAmount("");
    setBillNote("");
    setStatusMsg(`Jadwal berulang "${record.title}" berhasil ditambahkan.`);
  }

  async function handleRecordBillNow(bill: RecurringBillRecord) {
    setErrorMsg(null);
    setStatusMsg(null);
    const client = getSupabaseClient();
    const targetAccId = bill.accountId || activeAccounts[0]?.id;
    if (!client || !user || !targetAccId) {
      setErrorMsg("Buat minimal 1 akun keuangan terlebih dahulu untuk mencatat transaksi.");
      return;
    }

    setBusyId(bill.id);
    try {
      let nextDue = advanceScheduleDate(bill.nextDueDate, bill.frequency);
      const nowIso = new Date().toISOString();
      let handledAtomically = false;
      try {
        const rpcRes = await client.rpc("execute_recurring_schedule_atomic", {
          p_schedule_id: bill.id,
        });
        if (!rpcRes.error) {
          handledAtomically = true;
          const rpcData = rpcRes.data as { next_due_date?: string } | null;
          if (rpcData?.next_due_date) {
            nextDue = String(rpcData.next_due_date).slice(0, 10);
          }
        }
      } catch {
        /* fallback when migration 20261219000002 is not yet applied */
      }

      if (!handledAtomically) {
        await createTransaction(client, user.id, {
          accountId: targetAccId,
          categoryId: bill.categoryId,
          kind: bill.kind,
          amount: bill.amount,
          title: bill.title,
          note: bill.note || `Transaksi berulang (${FREQ_LABELS[bill.frequency]})`,
        });
        try {
          await client
            .from("recurring_schedules")
            .update({ next_due_date: nextDue, last_recorded_at: nowIso })
            .eq("id", bill.id)
            .eq("user_id", user.id);
        } catch {
          /* ignore if table not migrated */
        }
      }
      saveLocalBills(
        bills.map((b) =>
          b.id === bill.id ? { ...b, nextDueDate: nextDue, lastRecordedAt: nowIso } : b,
        ),
      );
      await refresh();
      setStatusMsg(
        `"${bill.title}" berhasil dicatat! Jadwal berikutnya otomatis dimajukan ke ${formatDateId(nextDue)}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mencatat jadwal.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteBill(id: string) {
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await client.from("recurring_schedules").delete().eq("id", id).eq("user_id", user.id);
      } catch {
        /* ignore */
      }
    }
    saveLocalBills(bills.filter((b) => b.id !== id));
  }

  return (
    <div className="space-y-6">
      {/* Mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex gap-1.5 rounded-2xl bg-muted p-1">
          <button
            type="button"
            onClick={() => setSection("debts")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              section === "debts"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <HandCoins className="h-3.5 w-3.5" />
            Hutang &amp; Piutang ({debts.filter((d) => d.status === "open").length})
          </button>
          <button
            type="button"
            onClick={() => setSection("recurring")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              section === "recurring"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            Tagihan &amp; Rutin ({bills.length})
          </button>
          <button
            type="button"
            onClick={() => setSection("split")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              section === "split"
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Patungan / Split Bill
          </button>
        </div>
        <button
          type="button"
          onClick={() => void handleEnableBrowserReminder()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-brand/35 bg-nusa-primary/10 px-3.5 py-1.5 text-xs font-semibold text-brand hover:bg-nusa-primary/15"
        >
          <BellRing className="h-3.5 w-3.5" />
          {notifPerm === "granted" ? "Pengingat Aktif" : "Aktifkan Pengingat"}
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-negative">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="rounded-2xl border border-positive/30 bg-positive/10 px-4 py-3 text-xs font-medium text-positive">
          {statusMsg}
        </div>
      )}

      {section === "debts" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <p className="text-xs text-muted-foreground">Piutang Belum Lunas (Uang di Orang)</p>
              <p className="mt-2 font-display text-2xl font-bold text-positive">
                {masked(formatIdr(totalReceivable))}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <p className="text-xs text-muted-foreground">Hutang Belum Lunas (Kewajiban)</p>
              <p className="mt-2 font-display text-2xl font-bold text-negative">
                {masked(formatIdr(totalPayable))}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <p className="text-xs text-muted-foreground">Posisi Bersih</p>
              <p
                className={`mt-2 font-display text-2xl font-bold ${
                  totalReceivable - totalPayable >= 0 ? "text-brand" : "text-negative"
                }`}
              >
                {masked(formatIdr(totalReceivable - totalPayable))}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
            <form
              onSubmit={(e) => void handleAddDebt(e)}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm"
            >
              <h2 className="font-display text-base font-bold text-foreground">
                Tambah Catatan Hutang / Piutang
              </h2>
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setDebtKind("receivable")}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    debtKind === "receivable"
                      ? "bg-positive text-white shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  Piutang (Orang Pinjam)
                </button>
                <button
                  type="button"
                  onClick={() => setDebtKind("payable")}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    debtKind === "payable"
                      ? "bg-negative text-white shadow-xs"
                      : "text-muted-foreground"
                  }`}
                >
                  Hutang (Saya Pinjam)
                </button>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nama Pihak / Teman</label>
                <input
                  type="text"
                  required
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Nominal (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={debtAmount}
                    onChange={(e) => setDebtAmount(e.target.value)}
                    placeholder="250000"
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Jatuh Tempo (Opsional)</label>
                  <input
                    type="date"
                    value={debtDueDate}
                    onChange={(e) => setDebtDueDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Catatan</label>
                <input
                  type="text"
                  value={debtNote}
                  onChange={(e) => setDebtNote(e.target.value)}
                  placeholder="Patungan makan / pinjaman darurat"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                <Plus className="h-4 w-4" />
                Simpan Catatan
              </button>
            </form>

            <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <h2 className="font-display text-base font-bold text-foreground">Daftar Hutang &amp; Piutang</h2>
              {debts.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-xs text-muted-foreground">
                  Belum ada catatan hutang atau piutang.
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {debts.map((item) => {
                    const isSettled = item.status === "settled";
                    return (
                      <li
                        key={item.id}
                        className={`rounded-2xl border p-4 ${
                          isSettled ? "border-border/60 bg-muted/40 opacity-75" : "border-border bg-background"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  item.kind === "receivable"
                                    ? "bg-positive/15 text-positive"
                                    : "bg-negative/15 text-negative"
                                }`}
                              >
                                {item.kind === "receivable" ? "Piutang" : "Hutang"}
                              </span>
                              <p className="text-sm font-bold text-foreground">{item.personName}</p>
                              {isSettled && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-nusa-primary/15 px-2 py-0.5 text-[10px] font-semibold text-brand">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Lunas
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.note || "Tanpa catatan"}
                              {item.dueDate ? ` · Tempo: ${formatDateId(item.dueDate)}` : ""}
                            </p>
                          </div>
                          <p
                            className={`font-display text-base font-extrabold ${
                              item.kind === "receivable" ? "text-positive" : "text-negative"
                            }`}
                          >
                            {masked(formatIdr(item.amount))}
                          </p>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                          {!isSettled && (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void handleSettleDebt(item, true)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-nusa-dark disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Tandai Lunas &amp; Catat ke Akun
                            </button>
                          )}
                          {item.status !== "settled" && item.kind === "receivable" && (
                            <button
                              type="button"
                              onClick={() => {
                                const msg = buildDebtReminderWhatsappMessage({
                                  personName: item.personName,
                                  amountFormatted: formatIdr(Math.max(0, item.amount - item.paidAmount)),
                                  note: item.note,
                                  dueDate: item.dueDate ? formatDateId(item.dueDate) : null,
                                });
                                window.open(buildWhatsappUrl(msg), "_blank", "noopener,noreferrer");
                              }}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-600/25 dark:text-emerald-300"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Ingatkan WA
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteDebt(item.id)}
                            aria-label={`Hapus catatan ${item.personName}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-negative"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : section === "split" ? (
        <SplitBillPanel onSaveToReceivables={handleSplitBillToReceivables} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
          <form
            onSubmit={(e) => void handleAddBill(e)}
            className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm"
          >
            <h2 className="font-display text-base font-bold text-foreground">
              Tambah Tagihan / Transaksi Berulang
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Gaji Bulanan", kind: "income" as const, freq: "monthly" as const },
                { label: "Bayar Kos / Kontrakan", kind: "expense" as const, freq: "monthly" as const },
                { label: "Internet Wi-Fi", kind: "expense" as const, freq: "monthly" as const },
                { label: "Listrik PLN", kind: "expense" as const, freq: "monthly" as const },
                { label: "Cicilan Bulanan", kind: "expense" as const, freq: "monthly" as const },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setBillTitle(preset.label);
                    setBillKind(preset.kind);
                    setBillFreq(preset.freq);
                  }}
                  className="rounded-lg border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:border-brand hover:text-foreground"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
              <button
                type="button"
                onClick={() => setBillKind("expense")}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  billKind === "expense" ? "bg-negative text-white shadow-xs" : "text-muted-foreground"
                }`}
              >
                Tagihan / Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setBillKind("income")}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  billKind === "income" ? "bg-positive text-white shadow-xs" : "text-muted-foreground"
                }`}
              >
                Pemasukan Rutin (Gaji)
              </button>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Nama Tagihan / Jadwal</label>
              <input
                type="text"
                required
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                placeholder="Contoh: Wi-Fi Rumah / Token Listrik / Gaji"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nominal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  placeholder="350000"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Frekuensi</label>
                <select
                  value={billFreq}
                  onChange={(e) => setBillFreq(e.target.value as RecurringFrequency)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                >
                  <option value="daily">Harian</option>
                  <option value="weekly">Mingguan</option>
                  <option value="monthly">Bulanan</option>
                  <option value="yearly">Tahunan</option>
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Jatuh Tempo Berikutnya</label>
                <input
                  type="date"
                  required
                  value={billNextDate}
                  onChange={(e) => setBillNextDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Akun Keuangan</label>
                <select
                  value={billAccountId}
                  onChange={(e) => setBillAccountId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                >
                  {activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.display_name || acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Kategori (Opsional)</label>
              <select
                value={billCategoryId}
                onChange={(e) => setBillCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
              >
                <option value="">Tanpa kategori</option>
                {data.categories
                  .filter((c) => c.kind === billKind)
                  .map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Catatan</label>
              <input
                type="text"
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
                placeholder="Nomor pelanggan / keterangan tambahan"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              <CalendarClock className="h-4 w-4" />
              Simpan Jadwal Rutin
            </button>
          </form>

          <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-base font-bold text-foreground">
              Daftar Jadwal Tagihan &amp; Pemasukan Rutin
            </h2>
            {bills.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-xs text-muted-foreground">
                Belum ada tagihan atau pemasukan berulang. Tambahkan kos, listrik, internet, cicilan, atau gaji bulananmu.
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {bills.map((bill) => {
                  const urgency = getBillUrgency(bill.nextDueDate);
                  return (
                    <li key={bill.id} className="rounded-2xl border border-border bg-background p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-foreground">{bill.title}</p>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              {FREQ_LABELS[bill.frequency]}
                            </span>
                            {urgency === "overdue" ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-negative/15 px-2 py-0.5 text-[10px] font-bold text-negative">
                                <Clock className="h-3 w-3" />
                                Terlambat
                              </span>
                            ) : urgency === "due_soon" ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                <Clock className="h-3 w-3" />
                                Jatuh Tempo H-3
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Jatuh tempo: <strong>{formatDateId(bill.nextDueDate)}</strong>
                            {bill.note ? ` · ${bill.note}` : ""}
                          </p>
                        </div>
                        <p
                          className={`font-display text-base font-extrabold ${
                            bill.kind === "income" ? "text-positive" : "text-negative"
                          }`}
                        >
                          {bill.kind === "income" ? "+" : "−"} {masked(formatIdr(bill.amount))}
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === bill.id}
                          onClick={() => void handleRecordBillNow(bill)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-nusa-dark disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Catat Sekarang &amp; Majukan Jadwal
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBill(bill.id)}
                          aria-label={`Hapus jadwal ${bill.title}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-negative"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
