"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Plus, X, Zap } from "lucide-react";
import { formatMoneyInput, parseMoneyInput } from "@/lib/currency-input";
import { createTransaction, formatIdr } from "@/lib/finance-api";
import { suggestCategory } from "@/lib/smart-categorizer";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

interface QuickTemplate {
  id: string;
  title: string;
  amount: number;
  kind: "expense" | "income";
}

const DEFAULT_TEMPLATES: QuickTemplate[] = [
  { id: "tpl-kopi", title: "Kopi", amount: 25_000, kind: "expense" },
  { id: "tpl-makan", title: "Makan Siang", amount: 35_000, kind: "expense" },
  { id: "tpl-bensin", title: "Bensin", amount: 50_000, kind: "expense" },
  { id: "tpl-parkir", title: "Parkir", amount: 5_000, kind: "expense" },
];

export function QuickTemplatesBar({ compact = false }: { compact?: boolean }) {
  const { user, data, refresh, localePrefs } = useWorkspace();
  const activeCurrency = localePrefs.currency || "IDR";
  const [templates, setTemplates] = useState<QuickTemplate[]>(DEFAULT_TEMPLATES);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);

  const storageName = `nusarta.quick_templates.v1.${user?.id ?? "guest"}`;
  const activeAccounts = data.accounts.filter((a) => !a.is_archived);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageName);
      if (raw) {
        const parsed = JSON.parse(raw) as QuickTemplate[];
        if (Array.isArray(parsed) && parsed.length > 0) setTemplates(parsed);
      }
    } catch {
      /* ignore */
    }
  }, [storageName]);

  function persist(next: QuickTemplate[]) {
    setTemplates(next);
    try {
      window.localStorage.setItem(storageName, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  async function handleQuickTap(tpl: QuickTemplate) {
    const client = getSupabaseClient();
    const targetAcc = activeAccounts.find((a) => a.is_primary) ?? activeAccounts[0];
    if (!client || !user || !targetAcc) return;
    setBusyId(tpl.id);
    try {
      const cat = suggestCategory(tpl.title, tpl.kind, data.categories);
      await createTransaction(client, user.id, {
        accountId: targetAcc.id,
        categoryId: cat?.id ?? null,
        kind: tpl.kind,
        amount: tpl.amount,
        title: tpl.title,
      });
      await refresh();
      setJustLoggedId(tpl.id);
      window.setTimeout(() => setJustLoggedId(null), 1600);
    } finally {
      setBusyId(null);
    }
  }

  function handleAddTemplate(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseMoneyInput(newAmount, activeCurrency);
    if (!newTitle.trim() || amt <= 0) return;
    persist([
      ...templates,
      { id: `tpl-${Date.now()}`, title: newTitle.trim(), amount: amt, kind: "expense" },
    ]);
    setNewTitle("");
    setNewAmount("");
    setAdding(false);
  }

  if (activeAccounts.length === 0) return null;

  return (
    <section
      className={`rounded-3xl border border-border bg-card shadow-sm ${compact ? "p-4" : "p-5"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Zap className="h-3.5 w-3.5 text-nusa-gold" />
          Catat Cepat 1-Ketuk
        </p>
        <button
          type="button"
          onClick={() => setAdding((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-nusa-primary/12 hover:text-brand"
        >
          <Plus className="h-3 w-3" />
          Template
        </button>
      </div>

      {adding && (
        <form onSubmit={handleAddTemplate} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Nama (mis. Sarapan)"
            className="min-w-[130px] flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            inputMode="numeric"
            required
            value={newAmount}
            onChange={(e) => setNewAmount(formatMoneyInput(e.target.value, activeCurrency))}
            placeholder="Nominal (mis. 25.000)"
            className="w-36 rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            className="rounded-xl bg-nusa-gold px-3.5 py-1.5 text-xs font-bold text-nusa-deepest"
          >
            Simpan
          </button>
        </form>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {templates.map((tpl) => {
          const isBusy = busyId === tpl.id;
          const isDone = justLoggedId === tpl.id;
          return (
            <div
              key={tpl.id}
              className="group inline-flex items-center rounded-2xl border border-border bg-background transition-colors hover:border-brand/50"
            >
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleQuickTap(tpl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-foreground disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
                ) : isDone ? (
                  <Check className="h-3.5 w-3.5 text-positive" />
                ) : (
                  <Zap className="h-3 w-3 text-nusa-gold" />
                )}
                <span>{tpl.title}</span>
                <span className="text-[11px] font-bold text-brand">{formatIdr(tpl.amount)}</span>
              </button>
              {templates.length > 1 && (
                <button
                  type="button"
                  aria-label={`Hapus template ${tpl.title}`}
                  onClick={() => persist(templates.filter((t) => t.id !== tpl.id))}
                  className="pr-2 text-muted-foreground/60 hover:text-negative"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
