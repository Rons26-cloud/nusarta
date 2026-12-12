"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Loader2, Plus, Target, Trash2 } from "lucide-react";
import {
  createBudget,
  createGoal,
  deleteBudget,
  deleteGoal,
  formatIdr,
  updateGoalProgress,
} from "@/lib/finance-api";
import type { BudgetPeriod } from "@/lib/finance-types";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

function periodStartDate(period: BudgetPeriod): Date {
  const now = new Date();
  if (period === "weekly") {
    const day = now.getDay();
    const diff = (day + 6) % 7;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
  }
  if (period === "yearly") {
    return new Date(now.getFullYear(), 0, 1);
  }
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export function BudgetsView() {
  const { user, data, hideBalance, refresh } = useWorkspace();
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState<BudgetPeriod>("monthly");
  const [threshold, setThreshold] = useState("80");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expenseCategories = data.categories.filter(
    (c) => !c.is_archived && c.kind === "expense",
  );
  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );
  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  async function handleAddBudget(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const client = getSupabaseClient();
    if (!client || !user) return;
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Masukkan nominal budget lebih dari Rp 0.");
      return;
    }
    setSaving(true);
    try {
      await createBudget(client, user.id, {
        categoryId: categoryId || null,
        amount: num,
        period,
        alertThreshold: Math.min(100, Math.max(10, Number(threshold) || 80)),
      });
      await refresh();
      setAmount("");
      setCategoryId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat budget.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await deleteBudget(client, user.id, id);
    await refresh();
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddBudget}
        className="rounded-3xl border border-border bg-card p-6 shadow-sm"
      >
        <h2 className="font-display text-base font-bold text-foreground">Buat Budget Baru</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="b-cat" className="mb-1 block text-xs text-muted-foreground">
              Kategori Pengeluaran
            </label>
            <select
              id="b-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={inputClass}
            >
              <option value="">Semua Pengeluaran</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="b-amount" className="mb-1 block text-xs text-muted-foreground">
              Batas Anggaran (Rp)
            </label>
            <input
              id="b-amount"
              type="number"
              min="1000"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 1500000"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="b-period" className="mb-1 block text-xs text-muted-foreground">
              Periode
            </label>
            <select
              id="b-period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as BudgetPeriod)}
              className={inputClass}
            >
              <option value="weekly">Mingguan</option>
              <option value="monthly">Bulanan</option>
              <option value="yearly">Tahunan</option>
            </select>
          </div>
          <div>
            <label htmlFor="b-thresh" className="mb-1 block text-xs text-muted-foreground">
              Peringatan (%)
            </label>
            <input
              id="b-thresh"
              type="number"
              min="10"
              max="100"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        {error && <p className="mt-3 text-xs text-negative">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Simpan Budget
        </button>
      </form>

      {data.budgets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Belum ada budget aktif. Buat batas pengeluaran untuk memantau disiplin keuanganmu.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.budgets.map((budget) => {
            const start = periodStartDate(budget.period).getTime();
            const spent = data.transactions
              .filter(
                (t) =>
                  t.kind === "expense" &&
                  new Date(t.occurred_at).getTime() >= start &&
                  (!budget.category_id || t.category_id === budget.category_id),
              )
              .reduce((sum, t) => sum + t.amount, 0);
            const pct = budget.amount > 0 ? Math.round((spent / budget.amount) * 100) : 0;
            const exceeded = pct >= 100;
            const warning = !exceeded && pct >= budget.alert_threshold;
            const catName = budget.category_id
              ? (categoryMap.get(budget.category_id)?.name ?? "Kategori")
              : "Total Pengeluaran";

            return (
              <div
                key={budget.id}
                className="rounded-3xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {budget.period === "weekly"
                        ? "Mingguan"
                        : budget.period === "yearly"
                          ? "Tahunan"
                          : "Bulanan"}
                    </span>
                    <h3 className="mt-2 font-display text-lg font-bold text-foreground">
                      {catName}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(budget.id)}
                    aria-label={`Hapus budget ${catName}`}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-negative/10 hover:text-negative"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 flex items-baseline justify-between text-sm">
                  <span className="font-semibold text-foreground">
                    {masked(formatIdr(spent))}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    dari {masked(formatIdr(budget.amount))} ({pct}%)
                  </span>
                </div>

                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all ${
                      exceeded
                        ? "bg-negative"
                        : warning
                          ? "bg-nusa-gold"
                          : "bg-positive"
                    }`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>

                {(exceeded || warning) && (
                  <p
                    className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${
                      exceeded ? "text-negative" : "text-accent-foreground"
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {exceeded
                      ? "Melebihi batas anggaran periode ini."
                      : `Sudah mencapai ${pct}% (batas peringatan ${budget.alert_threshold}%).`}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function GoalsView() {
  const { user, data, hideBalance, refresh } = useWorkspace();
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [current, setCurrent] = useState("");
  const [deadline, setDeadline] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const client = getSupabaseClient();
    if (!client || !user) return;
    const t = Number(target);
    const c = Number(current) || 0;
    if (!name.trim() || !Number.isFinite(t) || t <= 0) {
      setError("Isi nama tujuan dan target nominal lebih dari Rp 0.");
      return;
    }
    setSaving(true);
    try {
      await createGoal(client, user.id, {
        name: name.trim(),
        target: t,
        current: c,
        deadline: deadline || null,
      });
      await refresh();
      setName("");
      setTarget("");
      setCurrent("");
      setDeadline("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat tujuan keuangan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBump(goalId: string, newAmount: number) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await updateGoalProgress(client, user.id, goalId, newAmount);
    await refresh();
  }

  async function handleDelete(goalId: string) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await deleteGoal(client, user.id, goalId);
    await refresh();
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddGoal}
        className="rounded-3xl border border-border bg-card p-6 shadow-sm"
      >
        <h2 className="font-display text-base font-bold text-foreground">
          Tambah Tujuan Keuangan
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="g-name" className="mb-1 block text-xs text-muted-foreground">
              Nama Tujuan
            </label>
            <input
              id="g-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Dana Darurat"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="g-target" className="mb-1 block text-xs text-muted-foreground">
              Target (Rp)
            </label>
            <input
              id="g-target"
              type="number"
              min="1000"
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Contoh: 10000000"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="g-cur" className="mb-1 block text-xs text-muted-foreground">
              Terkumpul Saat Ini (Rp)
            </label>
            <input
              id="g-cur"
              type="number"
              min="0"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="g-date" className="mb-1 block text-xs text-muted-foreground">
              Target Tanggal (Opsional)
            </label>
            <input
              id="g-date"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        {error && <p className="mt-3 text-xs text-negative">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
          Simpan Tujuan
        </button>
      </form>

      {data.goals.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Belum ada tujuan keuangan. Mulai rencanakan tabungan masa depanmu sekarang.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.current / Math.max(1, goal.target)) * 100));
            const remaining = Math.max(0, goal.target - goal.current);
            return (
              <div
                key={goal.id}
                className="rounded-3xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-foreground">{goal.name}</h3>
                    {goal.deadline && (
                      <p className="text-xs text-muted-foreground">Target: {goal.deadline}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(goal.id)}
                    aria-label={`Hapus tujuan ${goal.name}`}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-negative/10 hover:text-negative"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 flex items-baseline justify-between text-sm">
                  <span className="font-bold text-foreground">
                    {masked(formatIdr(goal.current))}
                  </span>
                  <span className="font-semibold text-brand">{pct}%</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-nusa-primary to-nusa-gold"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Target {masked(formatIdr(goal.target))} · Kurang {masked(formatIdr(remaining))}
                </p>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                  {[100_000, 250_000, 500_000].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => handleBump(goal.id, goal.current + inc)}
                      className="rounded-lg border border-border bg-muted px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-brand"
                    >
                      +{(inc / 1000).toLocaleString("id-ID")}rb
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
