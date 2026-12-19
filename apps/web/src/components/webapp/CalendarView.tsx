"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { formatCompactIdr, formatDateId, formatIdr } from "@/lib/finance-api";
import { buildCashflowCalendar } from "@/lib/wealth-tools";
import { useWorkspace } from "./WorkspaceContext";

const WEEKDAYS_ID = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function CalendarView() {
  const { data, hideBalance, openAddTransaction } = useWorkspace();
  const masked = (val: string) => (hideBalance ? "Rp ••••••" : val);

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const cells = useMemo(
    () => buildCashflowCalendar(viewYear, viewMonth, data.transactions),
    [viewYear, viewMonth, data.transactions],
  );

  const accountMap = useMemo(
    () => new Map(data.accounts.map((a) => [a.id, a.name])),
    [data.accounts],
  );

  const selectedCell = useMemo(
    () => cells.find((c) => c.dateKey === selectedDateKey) ?? cells.find((c) => c.inCurrentMonth),
    [cells, selectedDateKey],
  );

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const monthTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const cell of cells) {
      if (!cell.inCurrentMonth) continue;
      income += cell.income;
      expense += cell.expense;
    }
    return { income, expense };
  }, [cells]);

  function shiftMonth(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }

  function jumpToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  }

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Bulan sebelumnya"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted text-foreground hover:border-brand"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-40 text-center font-display text-base font-bold capitalize text-foreground sm:text-lg">
            {monthLabel}
          </h2>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Bulan berikutnya"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted text-foreground hover:border-brand"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={jumpToday}
            className="ml-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          >
            Hari Ini
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-positive">
            Masuk: {masked(formatIdr(monthTotals.income))}
          </span>
          <span className="font-semibold text-negative">
            Keluar: {masked(formatIdr(monthTotals.expense))}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Calendar Grid */}
        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {WEEKDAYS_ID.map((day) => (
              <div key={day} className="py-1.5">
                {day}
              </div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {cells.map((cell) => {
              const isSelected = selectedCell?.dateKey === cell.dateKey;
              const isToday = cell.dateKey === todayKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  className={`flex min-h-16 flex-col justify-between rounded-2xl border p-2 text-left transition-colors sm:min-h-20 ${
                    isSelected
                      ? "border-nusa-gold bg-nusa-primary/10 ring-2 ring-nusa-gold/40"
                      : cell.inCurrentMonth
                        ? "border-border/80 bg-background hover:border-brand/50"
                        : "border-transparent bg-muted/30 opacity-45"
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isToday
                        ? "bg-nusa-gold text-nusa-deepest"
                        : "text-foreground"
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  <div className="space-y-0.5 text-[9px] font-bold leading-tight">
                    {cell.income > 0 && (
                      <p className="truncate text-positive">
                        +{hideBalance ? "••" : formatCompactIdr(cell.income).replace("Rp ", "")}
                      </p>
                    )}
                    {cell.expense > 0 && (
                      <p className="truncate text-negative">
                        −{hideBalance ? "••" : formatCompactIdr(cell.expense).replace("Rp ", "")}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Details */}
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                <Calendar className="h-3.5 w-3.5" />
                Detail Harian
              </p>
              <h3 className="mt-1 font-display text-base font-bold text-foreground">
                {selectedCell ? formatDateId(`${selectedCell.dateKey}T00:00:00`) : "-"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => openAddTransaction("expense")}
              className="inline-flex items-center gap-1 rounded-xl bg-nusa-gold px-3 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat
            </button>
          </div>

          {selectedCell && (
            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl bg-muted/50 p-3 text-xs">
              <div>
                <p className="text-muted-foreground">Pemasukan</p>
                <p className="mt-0.5 font-bold text-positive">
                  {masked(formatIdr(selectedCell.income))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Pengeluaran</p>
                <p className="mt-0.5 font-bold text-negative">
                  {masked(formatIdr(selectedCell.expense))}
                </p>
              </div>
            </div>
          )}

          {!selectedCell || selectedCell.transactions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-xs text-muted-foreground">
              Tidak ada transaksi tercatat pada tanggal ini.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {selectedCell.transactions.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        tx.kind === "income"
                          ? "bg-positive/15 text-positive"
                          : tx.kind === "transfer"
                            ? "bg-nusa-primary/15 text-brand"
                            : "bg-negative/15 text-negative"
                      }`}
                    >
                      {tx.kind === "income" ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : tx.kind === "transfer" ? (
                        <ArrowLeftRight className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-foreground">
                        {tx.title || (tx.kind === "income" ? "Pemasukan" : "Pengeluaran")}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {accountMap.get(tx.account_id) ?? "Akun"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-bold ${
                      tx.kind === "income"
                        ? "text-positive"
                        : tx.kind === "transfer"
                          ? "text-brand"
                          : "text-negative"
                    }`}
                  >
                    {tx.kind === "income" ? "+" : tx.kind === "expense" ? "−" : ""}{" "}
                    {masked(formatIdr(tx.amount))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
