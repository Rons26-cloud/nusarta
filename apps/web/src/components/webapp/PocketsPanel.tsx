"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, FolderHeart, Plus, Trash2 } from "lucide-react";
import { formatIdr } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export interface SavingPocket {
  id: string;
  name: string;
  balance: number;
  targetAmount: number;
  color: string;
  accountId: string | null;
}

const STORAGE_PREFIX = "nusarta.pockets.v1.";
const POCKET_COLORS = ["#0B6E4F", "#D9A93B", "#2563EB", "#7C3AED", "#DB2777", "#EA580C"];

export function PocketsPanel() {
  const { user, data, hideBalance, localePrefs } = useWorkspace();
  const [pockets, setPockets] = useState<SavingPocket[]>([]);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [accountId, setAccountId] = useState("");
  const [color, setColor] = useState(POCKET_COLORS[0]);
  const [adjustId, setAdjustId] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustMode, setAdjustMode] = useState<"in" | "out">("in");

  const activeAccounts = data.accounts.filter((a) => !a.is_archived);
  const storageKey = `${STORAGE_PREFIX}${user?.id ?? "guest"}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) setPockets(JSON.parse(raw) as SavingPocket[]);
    } catch {
      /* ignore */
    }
    const client = getSupabaseClient();
    if (!client || !user) return;
    void client
      .from("user_pockets")
      .select("id, name, balance, target_amount, color, account_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data: rows }) => {
        if (rows && rows.length > 0) {
          const mapped: SavingPocket[] = rows.map((r) => ({
            id: String(r.id),
            name: String(r.name),
            balance: Number(r.balance ?? 0),
            targetAmount: Number(r.target_amount ?? 0),
            color: String(r.color ?? POCKET_COLORS[0]),
            accountId: r.account_id ? String(r.account_id) : null,
          }));
          setPockets(mapped);
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(mapped));
          } catch {
            /* ignore */
          }
        }
      });
  }, [storageKey, user]);

  function saveLocal(next: SavingPocket[]) {
    setPockets(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const item: SavingPocket = {
      id: `pkt-${Date.now()}`,
      name: name.trim(),
      balance: 0,
      targetAmount: Math.max(0, Number(target.replace(/[^0-9.]/g, "")) || 0),
      color,
      accountId: accountId || activeAccounts[0]?.id || null,
    };
    const client = getSupabaseClient();
    if (client && user) {
      try {
        const { data: ins } = await client
          .from("user_pockets")
          .insert({
            user_id: user.id,
            name: item.name,
            balance: 0,
            target_amount: item.targetAmount,
            color: item.color,
            account_id: item.accountId,
          })
          .select("id")
          .single();
        if (ins?.id) item.id = String(ins.id);
      } catch {
        /* local fallback */
      }
    }
    saveLocal([item, ...pockets]);
    setName("");
    setTarget("");
  }

  async function handleAdjustSubmit(pocket: SavingPocket) {
    const val = Math.max(0, Number(adjustAmount.replace(/[^0-9.]/g, "")) || 0);
    if (val <= 0) return;
    const nextBalance =
      adjustMode === "in" ? pocket.balance + val : Math.max(0, pocket.balance - val);
    const updated = pockets.map((p) => (p.id === pocket.id ? { ...p, balance: nextBalance } : p));
    saveLocal(updated);
    setAdjustId(null);
    setAdjustAmount("");
    const client = getSupabaseClient();
    if (client && user && !pocket.id.startsWith("pkt-")) {
      try {
        await client
          .from("user_pockets")
          .update({ balance: nextBalance })
          .eq("id", pocket.id)
          .eq("user_id", user.id);
      } catch {
        /* ignore */
      }
    }
  }

  async function handleDelete(id: string) {
    saveLocal(pockets.filter((p) => p.id !== id));
    const client = getSupabaseClient();
    if (client && user && !id.startsWith("pkt-")) {
      try {
        await client.from("user_pockets").delete().eq("id", id).eq("user_id", user.id);
      } catch {
        /* ignore */
      }
    }
  }

  const totalPockets = pockets.reduce((s, p) => s + p.balance, 0);
  const masked = (val: string) =>
    hideBalance ? `${localePrefs.currency === "IDR" ? "Rp" : localePrefs.currency} ••••••••` : val;

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="rounded-3xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <FolderHeart className="h-4 w-4 text-brand" />
            Buat Kantong Tabungan
          </h3>
          <span className="text-xs font-semibold text-brand">
            Total di Kantong: {masked(formatIdr(totalPockets))}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Dana Darurat, THR, Servis"
            className={inputClass}
          />
          <input
            type="number"
            min="0"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={`Target (${localePrefs.currency})`}
            className={inputClass}
          />
          <select
            value={accountId || activeAccounts[0]?.id || ""}
            onChange={(e) => setAccountId(e.target.value)}
            className={inputClass}
          >
            <option value="">Sumber rekening (opsional)</option>
            {activeAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.display_name || acc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {POCKET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Warna ${c}`}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${
                  color === c ? "scale-110 border-foreground" : "border-transparent"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            <Plus className="h-4 w-4" />
            Tambah Kantong
          </button>
        </div>
      </form>

      {pockets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
          Belum ada kantong tabungan. Pisahkan dana untuk kebutuhan khusus agar tidak terpakai.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pockets.map((p) => {
            const pct =
              p.targetAmount > 0
                ? Math.min(100, Math.round((p.balance / p.targetAmount) * 100))
                : 0;
            const linkedAcc = activeAccounts.find((a) => a.id === p.accountId);
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-3xl border border-border bg-card p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: p.color }}
                      >
                        <FolderHeart className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-foreground">
                          {p.name}
                        </p>
                        {linkedAcc && (
                          <p className="truncate text-[11px] text-muted-foreground">
                            {linkedAcc.display_name || linkedAcc.name}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(p.id)}
                      aria-label={`Hapus ${p.name}`}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-negative/10 hover:text-negative"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-4 font-display text-xl font-extrabold text-foreground">
                    {masked(formatIdr(p.balance))}
                  </p>
                  {p.targetAmount > 0 && (
                    <div className="mt-2">
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>Target: {masked(formatIdr(p.targetAmount))}</span>
                        <span className="font-semibold text-foreground">{pct}%</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: p.color }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {adjustId === p.id ? (
                  <div className="mt-4 flex gap-1.5">
                    <input
                      type="number"
                      min="1"
                      value={adjustAmount}
                      onChange={(e) => setAdjustAmount(e.target.value)}
                      placeholder="Nominal"
                      className="min-w-0 flex-1 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAdjustSubmit(p)}
                      className="rounded-xl bg-nusa-gold px-3 py-1.5 text-xs font-bold text-nusa-deepest"
                    >
                      OK
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustId(null)}
                      className="rounded-xl border border-border px-2.5 py-1.5 text-xs text-muted-foreground"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustId(p.id);
                        setAdjustMode("in");
                        setAdjustAmount("");
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-nusa-primary/12 py-2 text-xs font-bold text-brand hover:bg-nusa-primary/20"
                    >
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                      Isi
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustId(p.id);
                        setAdjustMode("out");
                        setAdjustAmount("");
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-border py-2 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Tarik
                    </button>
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
