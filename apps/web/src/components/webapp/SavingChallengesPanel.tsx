"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Flame, Plus, Sparkles, Trash2, Trophy } from "lucide-react";
import {
  computeChallengeStats,
  createSavingChallenge,
  toggleChallengeStep,
  type SavingChallengeItem,
} from "@/lib/engagement-tools";
import { formatCompactIdr, formatIdr, updateGoalProgress } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function SavingChallengesPanel() {
  const { user, data, hideBalance, refresh } = useWorkspace();
  const [challenges, setChallenges] = useState<SavingChallengeItem[]>([]);
  const [creating, setCreating] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customAmount, setCustomAmount] = useState("25000");
  const [customCount, setCustomCount] = useState("30");
  const [linkedGoalId, setLinkedGoalId] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const storageName = `nusarta.saving_challenges.v1.${user?.id ?? "anon"}`;
  const activeGoals = useMemo(
    () => data.goals.filter((g) => !g.is_archived),
    [data.goals],
  );
  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageName);
      if (raw) {
        const parsed = JSON.parse(raw) as SavingChallengeItem[];
        if (Array.isArray(parsed)) setChallenges(parsed);
      }
    } catch {
      /* ignore */
    }
  }, [storageName]);

  function persist(next: SavingChallengeItem[]) {
    setChallenges(next);
    try {
      window.localStorage.setItem(storageName, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  function addPreset(preset: "30day" | "12week" | "52week") {
    const item =
      preset === "30day"
        ? createSavingChallenge({
            title: "Tantangan 30 Hari (Rp 20rb/Hari)",
            preset: "30day",
            stepCount: 30,
            amountPerStep: 20_000,
            linkedGoalId: linkedGoalId || null,
          })
        : preset === "12week"
          ? createSavingChallenge({
              title: "Dana Liburan / Lebaran (12 Minggu)",
              preset: "12week",
              stepCount: 12,
              amountPerStep: 250_000,
              linkedGoalId: linkedGoalId || null,
            })
          : createSavingChallenge({
              title: "Tantangan 52 Minggu Bertahap",
              preset: "52week",
              stepCount: 52,
              amountPerStep: 10_000,
              progressive: true,
              linkedGoalId: linkedGoalId || null,
            });
    persist([item, ...challenges]);
    setStatusMsg(`Tantangan "${item.title}" siap dimulai! Ketuk kotak setiap kali menyisihkan uang.`);
  }

  function handleCreateCustom(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(customAmount.replace(/\D/g, "")) || 0;
    const cnt = Number(customCount) || 0;
    if (!customTitle.trim() || amt < 1000 || cnt < 4) return;
    const item = createSavingChallenge({
      title: customTitle.trim(),
      preset: "custom",
      stepCount: cnt,
      amountPerStep: amt,
      linkedGoalId: linkedGoalId || null,
    });
    persist([item, ...challenges]);
    setCustomTitle("");
    setCreating(false);
    setStatusMsg(`Tantangan "${item.title}" dibuat.`);
  }

  async function handleToggleBox(challengeId: string, stepIndex: number) {
    const target = challenges.find((c) => c.id === challengeId);
    if (!target) return;
    const { updated, deltaAmount } = toggleChallengeStep(target, stepIndex);
    persist(challenges.map((c) => (c.id === challengeId ? updated : c)));

    // Optionally sync with linked Financial Goal in cloud
    if (updated.linkedGoalId && deltaAmount !== 0 && user) {
      const goal = activeGoals.find((g) => g.id === updated.linkedGoalId);
      const client = getSupabaseClient();
      if (goal && client) {
        try {
          const nextCur = Math.max(0, goal.current + deltaAmount);
          await updateGoalProgress(client, user.id, goal.id, nextCur);
          await refresh();
        } catch {
          /* local challenge already saved */
        }
      }
    }
  }

  return (
    <section className="space-y-4 rounded-3xl border border-nusa-gold/30 bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-brand">
            <Trophy className="h-4 w-4 text-nusa-gold" />
            Tantangan Menabung Interaktif
          </p>
          <h2 className="mt-1 font-display text-base font-bold text-foreground">
            Papan Ceklis Menabung Harian &amp; Mingguan
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ketuk kotak setiap kali menyisihkan tabungan untuk membangun kebiasaan &amp; streak
            disiplin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
        >
          <Plus className="h-3.5 w-3.5" />
          Buat Kustom
        </button>
      </div>

      {/* Quick Start Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold text-muted-foreground">Mulai cepat:</span>
        <button
          type="button"
          onClick={() => addPreset("30day")}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground hover:border-brand"
        >
          <Sparkles className="h-3 w-3 text-nusa-gold" />
          30 Hari · Rp 20rb/hari
        </button>
        <button
          type="button"
          onClick={() => addPreset("12week")}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground hover:border-brand"
        >
          <Sparkles className="h-3 w-3 text-nusa-gold" />
          12 Minggu · Dana Lebaran
        </button>
        <button
          type="button"
          onClick={() => addPreset("52week")}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/60 px-3 py-1.5 text-xs font-semibold text-foreground hover:border-brand"
        >
          <Sparkles className="h-3 w-3 text-nusa-gold" />
          52 Minggu Bertahap
        </button>
      </div>

      {activeGoals.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="chg-goal-link" className="text-muted-foreground">
            Hubungkan ke Tujuan (opsional):
          </label>
          <select
            id="chg-goal-link"
            value={linkedGoalId}
            onChange={(e) => setLinkedGoalId(e.target.value)}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground outline-none focus:border-brand"
          >
            <option value="">Simpan mandiri di papan tantangan</option>
            {activeGoals.map((g) => (
              <option key={g.id} value={g.id}>
                Sinkronkan ke &quot;{g.name}&quot;
              </option>
            ))}
          </select>
        </div>
      )}

      {creating && (
        <form
          onSubmit={handleCreateCustom}
          className="grid gap-3 rounded-2xl border border-border bg-muted/40 p-4 sm:grid-cols-4"
        >
          <input
            type="text"
            required
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Nama tantangan (mis. Beli HP)"
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            type="number"
            min={1000}
            required
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            placeholder="Nominal / kotak"
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={4}
              max={60}
              required
              value={customCount}
              onChange={(e) => setCustomCount(e.target.value)}
              placeholder="Jumlah kotak"
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-nusa-primary px-3.5 py-2 text-xs font-bold text-white"
            >
              Mulai
            </button>
          </div>
        </form>
      )}

      {statusMsg && (
        <p className="rounded-xl border border-positive/30 bg-positive/10 px-3.5 py-2 text-xs font-medium text-positive">
          {statusMsg}
        </p>
      )}

      {challenges.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-xs text-muted-foreground">
          Belum ada tantangan aktif. Pilih salah satu preset di atas (mis.{" "}
          <strong>30 Hari · Rp 20rb/hari</strong>) untuk langsung mulai!
        </div>
      ) : (
        <div className="space-y-4">
          {challenges.map((ch) => {
            const stats = computeChallengeStats(ch);
            const linkedGoal = ch.linkedGoalId
              ? activeGoals.find((g) => g.id === ch.linkedGoalId)
              : null;
            return (
              <div
                key={ch.id}
                className="rounded-2xl border border-border bg-background p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-foreground">{ch.title}</h3>
                      {stats.streak > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          <Flame className="h-3 w-3" />
                          Streak {stats.streak}
                        </span>
                      )}
                      {linkedGoal && (
                        <span className="rounded-full bg-nusa-primary/10 px-2 py-0.5 text-[10px] font-semibold text-brand">
                          Sinkron: {linkedGoal.name}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Terkumpul{" "}
                      <strong className="text-positive">{masked(formatIdr(stats.savedAmount))}</strong>{" "}
                      dari {masked(formatIdr(stats.targetAmount))} ({stats.completedCount}/
                      {stats.totalCount} kotak · {stats.percent}%)
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label={`Hapus tantangan ${ch.title}`}
                    onClick={() => persist(challenges.filter((c) => c.id !== ch.id))}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-negative/10 hover:text-negative"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-nusa-primary to-nusa-gold transition-all"
                    style={{ width: `${stats.percent}%` }}
                  />
                </div>

                <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-6 md:grid-cols-10">
                  {ch.steps.map((s) => {
                    const done = Boolean(s.completedAt);
                    return (
                      <button
                        key={s.index}
                        type="button"
                        onClick={() => void handleToggleBox(ch.id, s.index)}
                        title={`Kotak #${s.index} · ${formatIdr(s.amount)}`}
                        className={`flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-[10px] font-bold transition-all active:scale-95 ${
                          done
                            ? "border-positive bg-positive text-white shadow-xs"
                            : "border-border bg-card text-foreground hover:border-brand"
                        }`}
                      >
                        <span className="flex items-center gap-0.5">
                          {done ? <Check className="h-3 w-3" /> : `#${s.index}`}
                        </span>
                        <span className={`mt-0.5 text-[9px] ${done ? "text-white/90" : "text-muted-foreground"}`}>
                          {formatCompactIdr(s.amount).replace("Rp ", "")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
