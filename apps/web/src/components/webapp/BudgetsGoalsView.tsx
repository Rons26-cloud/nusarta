"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  SlidersHorizontal,
  Target,
  Trash2,
} from "lucide-react";
import { getShortCurrencyPrefix, parseMoneyInput } from "@/lib/currency-input";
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
import { CurrencyAmountInput } from "./CurrencyAmountInput";
import { SavingChallengesPanel } from "./SavingChallengesPanel";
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
  const { user, data, hideBalance, refresh, localePrefs } = useWorkspace();
  const activeCurrency = localePrefs.currency || "IDR";
  const curPrefix = getShortCurrencyPrefix(activeCurrency);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState<BudgetPeriod>("monthly");
  const [threshold, setThreshold] = useState("80");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [salaryInput, setSalaryInput] = useState("");
  const [applyingTemplate, setApplyingTemplate] = useState(false);
  const [templateMsg, setTemplateMsg] = useState<string | null>(null);
  const [sweepTargetByBudget, setSweepTargetByBudget] = useState<Record<string, string>>({});
  const [sweepingId, setSweepingId] = useState<string | null>(null);
  const [sweepMsg, setSweepMsg] = useState<string | null>(null);

  const expenseCategories = data.categories.filter(
    (c) => !c.is_archived && c.kind === "expense",
  );
  const activeGoals = useMemo(
    () => data.goals.filter((g) => !g.is_archived),
    [data.goals],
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
    const num = parseMoneyInput(amount, activeCurrency);
    if (!Number.isFinite(num) || num <= 0) {
      setError(`Masukkan nominal budget lebih dari ${curPrefix} 0.`);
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

  async function handleApply503020() {
    const income = parseMoneyInput(salaryInput, activeCurrency);
    if (income <= 0) {
      setError("Masukkan pemasukan bulanan untuk membuat template 50/30/20.");
      return;
    }
    const client = getSupabaseClient();
    if (!client || !user) return;
    setApplyingTemplate(true);
    setError(null);
    setTemplateMsg(null);
    try {
      const needsBudget = Math.round(income * 0.5);
      const wantsBudget = Math.round(income * 0.3);
      const findCat = (re: RegExp) =>
        expenseCategories.find((c) => re.test(c.name))?.id ?? null;

      await createBudget(client, user.id, {
        categoryId: findCat(/makan|kebutuhan|belanja|tagihan|grocer|food/i),
        amount: needsBudget,
        period: "monthly",
        alertThreshold: 80,
      });
      await createBudget(client, user.id, {
        categoryId: findCat(/hiburan|gaya hidup|jajan|transport|entertain|shop/i),
        amount: wantsBudget,
        period: "monthly",
        alertThreshold: 80,
      });
      await refresh();
      setSalaryInput("");
      setTemplateMsg(
        `Budget bulanan 50/30/20 dibuat (Kebutuhan ${formatIdr(needsBudget)}, Keinginan ${formatIdr(wantsBudget)}, sisihkan ${formatIdr(Math.round(income * 0.2))} untuk tabungan).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menerapkan template budget.");
    } finally {
      setApplyingTemplate(false);
    }
  }

  async function handleDelete(id: string) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await deleteBudget(client, user.id, id);
    await refresh();
  }

  async function handleSweepToGoal(budgetId: string, catName: string, remainingAmount: number) {
    if (remainingAmount <= 0 || activeGoals.length === 0) return;
    const client = getSupabaseClient();
    if (!client || !user) return;
    const chosenGoalId = sweepTargetByBudget[budgetId] || activeGoals[0]?.id;
    const targetGoal = activeGoals.find((g) => g.id === chosenGoalId) ?? activeGoals[0];
    if (!targetGoal) return;

    setSweepingId(budgetId);
    setSweepMsg(null);
    setError(null);
    try {
      await updateGoalProgress(client, user.id, targetGoal.id, targetGoal.current + remainingAmount);
      await refresh();
      setSweepMsg(
        `Sisa anggaran ${catName} (${formatIdr(remainingAmount)}) berhasil dipindahkan ke tujuan "${targetGoal.name}".`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memindahkan sisa anggaran.");
    } finally {
      setSweepingId(null);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  const parsedSalary = parseMoneyInput(salaryInput, activeCurrency);

  return (
    <div className="space-y-6">
      {/* 1-Click 50/30/20 Smart Budget Template */}
      <section
        data-tour="budget-template"
        className="rounded-3xl border border-nusa-gold/30 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#08523F] p-5 text-white shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-nusa-goldlight">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Template Budget Otomatis 50 / 30 / 20
            </p>
            <p className="mt-1 text-xs text-[#CFE0D7]">
              Masukkan gaji bulanan untuk membagi otomatis Kebutuhan (50%), Keinginan (30%), dan
              Tabungan (20%).
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="min-w-[200px] flex-1">
              <CurrencyAmountInput
                dark
                value={salaryInput}
                onChange={setSalaryInput}
                currencyCode={activeCurrency}
                placeholder="Gaji bulanan (mis. 6.000.000)"
              />
            </div>
            <button
              type="button"
              disabled={applyingTemplate || parsedSalary <= 0}
              onClick={() => void handleApply503020()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-45"
            >
              {applyingTemplate && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Terapkan 50/30/20
            </button>
          </div>
        </div>
        {parsedSalary > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-[#CFE0D7]">Kebutuhan (50%)</p>
              <p className="mt-1 font-display text-sm font-bold text-white">
                {formatIdr(Math.round(parsedSalary * 0.5))}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-[#CFE0D7]">Keinginan (30%)</p>
              <p className="mt-1 font-display text-sm font-bold text-white">
                {formatIdr(Math.round(parsedSalary * 0.3))}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <p className="text-[#CFE0D7]">Tabungan (20%)</p>
              <p className="mt-1 font-display text-sm font-bold text-nusa-goldlight">
                {formatIdr(Math.round(parsedSalary * 0.2))}
              </p>
            </div>
          </div>
        )}
        {templateMsg && (
          <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-medium text-[#86DDB0]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {templateMsg}
          </p>
        )}
      </section>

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
              Batas Anggaran ({curPrefix})
            </label>
            <CurrencyAmountInput
              id="b-amount"
              required
              value={amount}
              onChange={setAmount}
              currencyCode={activeCurrency}
              placeholder="Contoh: 1.500.000"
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

      {sweepMsg && (
        <p className="flex items-center gap-2 rounded-2xl border border-positive/30 bg-positive/10 px-4 py-3 text-xs font-medium text-positive">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {sweepMsg}
        </p>
      )}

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
            const remaining = Math.max(0, budget.amount - spent);
            const exceeded = pct >= 100;
            const warning = !exceeded && pct >= budget.alert_threshold;
            const catName = budget.category_id
              ? (categoryMap.get(budget.category_id)?.name ?? "Kategori")
              : "Total Pengeluaran";
            const selectedGoalId = sweepTargetByBudget[budget.id] || activeGoals[0]?.id || "";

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

                {remaining > 0 && activeGoals.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <p className="text-xs text-muted-foreground">
                      Sisa:{" "}
                      <strong className="text-positive">{masked(formatIdr(remaining))}</strong>
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeGoals.length > 1 && (
                        <select
                          aria-label={`Pilih tujuan untuk sisa ${catName}`}
                          value={selectedGoalId}
                          onChange={(e) =>
                            setSweepTargetByBudget((prev) => ({
                              ...prev,
                              [budget.id]: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground outline-none focus:border-brand"
                        >
                          {activeGoals.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        disabled={sweepingId === budget.id}
                        onClick={() => void handleSweepToGoal(budget.id, catName, remaining)}
                        className="inline-flex items-center gap-1 rounded-lg bg-nusa-primary/12 px-2.5 py-1.5 text-[11px] font-semibold text-brand hover:bg-nusa-primary/20 disabled:opacity-50"
                      >
                        {sweepingId === budget.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ArrowRight className="h-3 w-3" />
                        )}
                        Pindahkan Sisa ke Tujuan
                      </button>
                    </div>
                  </div>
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
  const { user, data, hideBalance, refresh, localePrefs } = useWorkspace();
  const activeCurrency = localePrefs.currency || "IDR";
  const curPrefix = getShortCurrencyPrefix(activeCurrency);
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
    const t = parseMoneyInput(target, activeCurrency);
    const c = parseMoneyInput(current, activeCurrency);
    if (!name.trim() || !Number.isFinite(t) || t <= 0) {
      setError(`Isi nama tujuan dan target nominal lebih dari ${curPrefix} 0.`);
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
              Target ({curPrefix})
            </label>
            <CurrencyAmountInput
              id="g-target"
              required
              value={target}
              onChange={setTarget}
              currencyCode={activeCurrency}
              placeholder="Contoh: 10.000.000"
            />
          </div>
          <div>
            <label htmlFor="g-cur" className="mb-1 block text-xs text-muted-foreground">
              Terkumpul Saat Ini ({curPrefix})
            </label>
            <CurrencyAmountInput
              id="g-cur"
              value={current}
              onChange={setCurrent}
              currencyCode={activeCurrency}
              placeholder="0"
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

      <SavingChallengesPanel />
    </div>
  );
}
