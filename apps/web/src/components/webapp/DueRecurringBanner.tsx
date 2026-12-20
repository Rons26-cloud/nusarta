"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, Loader2, Repeat } from "lucide-react";
import { getDueRecurringBills } from "@/lib/engagement-tools";
import { createTransaction, formatIdr } from "@/lib/finance-api";
import { advanceScheduleDate, type RecurringBillRecord } from "@/lib/smart-features";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function DueRecurringBanner() {
  const { user, data, refresh, setActiveTab } = useWorkspace();
  const [allBills, setAllBills] = useState<RecurringBillRecord[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const storageName = `nusarta.recurring.${user?.id ?? "anon"}`;

  const reloadBills = useCallback(() => {
    try {
      const raw = window.localStorage.getItem(storageName);
      if (raw) {
        const parsed = JSON.parse(raw) as RecurringBillRecord[];
        if (Array.isArray(parsed)) {
          setAllBills(parsed);
          return;
        }
      }
      setAllBills([]);
    } catch {
      setAllBills([]);
    }
  }, [storageName]);

  useEffect(() => {
    reloadBills();
  }, [reloadBills]);

  const dueBills = getDueRecurringBills(allBills);
  const activeAccounts = data.accounts.filter((a) => !a.is_archived);

  async function recordOne(bill: RecurringBillRecord) {
    const client = getSupabaseClient();
    const targetAcc =
      activeAccounts.find((a) => a.id === bill.accountId)?.id ?? activeAccounts[0]?.id;
    if (!client || !user || !targetAcc) return;

    setBusyId(bill.id);
    setDoneMsg(null);
    try {
      await createTransaction(client, user.id, {
        accountId: targetAcc,
        categoryId: bill.categoryId || null,
        kind: bill.kind,
        amount: bill.amount,
        title: bill.title,
        note: bill.note || "Jadwal Rutin Otomatis",
      });
      const updated = allBills.map((b) =>
        b.id === bill.id
          ? { ...b, nextDueDate: advanceScheduleDate(b.nextDueDate, b.frequency) }
          : b,
      );
      setAllBills(updated);
      try {
        window.localStorage.setItem(storageName, JSON.stringify(updated));
      } catch {
        /* ignore */
      }
      await refresh();
      setDoneMsg(`Jadwal "${bill.title}" (${formatIdr(bill.amount)}) tercatat & dijadwalkan ulang.`);
    } finally {
      setBusyId(null);
    }
  }

  if (dueBills.length === 0 && !doneMsg) return null;

  return (
    <section className="rounded-3xl border border-nusa-gold/35 bg-gradient-to-r from-[#042A21] via-[#063E30] to-[#08523F] p-4 text-white shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-nusa-gold/20 text-nusa-goldlight">
            <Repeat className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-white">
              {dueBills.length > 0
                ? `${dueBills.length} Jadwal Transaksi Rutin Jatuh Tempo`
                : "Jadwal Rutin Tercatat"}
            </p>
            <p className="text-[11px] text-[#CFE0D7]">
              Catat 1-ketuk agar gaji, kos, dan tagihan rutin langsung masuk ke saldo
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab("debts")}
          className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-[#F4E7C0] hover:bg-white/20"
        >
          <CalendarClock className="h-3.5 w-3.5" />
          Kelola Jadwal
        </button>
      </div>

      {doneMsg && (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-medium text-[#86DDB0]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {doneMsg}
        </p>
      )}

      {dueBills.length > 0 && (
        <div className="mt-3 space-y-2">
          {dueBills.slice(0, 4).map((bill) => (
            <div
              key={bill.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-bold text-white">{bill.title}</p>
                <p className="text-[11px] text-[#CFE0D7]">
                  {bill.kind === "income" ? "Pemasukan" : "Pengeluaran"} ·{" "}
                  <strong className="text-nusa-goldlight">{formatIdr(bill.amount)}</strong> · Jatuh
                  tempo {bill.nextDueDate}
                </p>
              </div>
              <button
                type="button"
                disabled={busyId === bill.id}
                onClick={() => void recordOne(bill)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-1.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
              >
                {busyId === bill.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Catat Sekarang
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
