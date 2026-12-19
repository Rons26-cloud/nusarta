"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Coins,
  Gem,
  Landmark,
  Plus,
  Printer,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { formatIdr } from "@/lib/finance-api";
import type { DebtRecord } from "@/lib/smart-features";
import { getSupabaseClient } from "@/lib/supabase";
import { buildSptAssetReportHtml } from "@/lib/tax-summary";
import {
  ASSET_TYPE_LABELS,
  computeNetWorthSummary,
  type AssetRecord,
  type AssetType,
} from "@/lib/wealth-tools";
import { useWorkspace } from "./WorkspaceContext";

function makeAssetId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function WealthAssetsView() {
  const { user, data, hideBalance } = useWorkspace();
  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [assetType, setAssetType] = useState<AssetType>("gold");
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [units, setUnits] = useState("1");
  const [unitLabel, setUnitLabel] = useState("gram");
  const [purchaseValue, setPurchaseValue] = useState("");
  const [currentValue, setCurrentValue] = useState("");
  const [note, setNote] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const storageKey = `nusarta.assets.${user?.id ?? "anon"}`;
  const debtsStorageKey = `nusarta.debts.${user?.id ?? "anon"}`;

  const persistAssets = useCallback(
    (next: AssetRecord[]) => {
      setAssets(next);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [storageKey],
  );

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const rawA = window.localStorage.getItem(storageKey);
        if (rawA && active) setAssets(JSON.parse(rawA) as AssetRecord[]);
        const rawD = window.localStorage.getItem(debtsStorageKey);
        if (rawD && active) setDebts(JSON.parse(rawD) as DebtRecord[]);
      } catch {
        /* ignore */
      }

      const client = getSupabaseClient();
      if (!client || !user) return;
      try {
        const [aRes, dRes] = await Promise.all([
          client
            .from("investments_assets")
            .select("*")
            .eq("user_id", user.id)
            .order("updated_at", { ascending: false }),
          client
            .from("debts_receivables")
            .select("*")
            .eq("user_id", user.id)
            .eq("status", "open"),
        ]);
        if (!aRes.error && aRes.data && active) {
          const mapped: AssetRecord[] = aRes.data.map((r) => ({
            id: String(r.id),
            assetType: (r.asset_type as AssetType) || "other",
            name: String(r.name ?? ""),
            institution: String(r.institution ?? ""),
            units: Number(r.units ?? 1),
            unitLabel: String(r.unit_label ?? "unit"),
            purchaseValue: Number(r.purchase_value ?? 0),
            currentValue: Number(r.current_value ?? 0),
            note: String(r.note ?? ""),
            updatedAt: String(r.updated_at ?? new Date().toISOString()),
          }));
          persistAssets(mapped);
        }
        if (!dRes.error && dRes.data && active) {
          setDebts(
            dRes.data.map((r) => ({
              id: String(r.id),
              kind: r.kind === "payable" ? "payable" : "receivable",
              personName: String(r.person_name ?? ""),
              amount: Number(r.amount ?? 0),
              paidAmount: Number(r.paid_amount ?? 0),
              dueDate: (r.due_date as string | null) ?? null,
              note: String(r.note ?? ""),
              status: "open",
              createdAt: String(r.created_at ?? new Date().toISOString()),
            })),
          );
        }
      } catch {
        /* fallback silently to localStorage until migration is applied */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user, storageKey, debtsStorageKey, persistAssets]);

  const summary = useMemo(
    () => computeNetWorthSummary(data.accounts, assets, debts),
    [data.accounts, assets, debts],
  );

  function handleTypeChange(nextType: AssetType) {
    setAssetType(nextType);
    const defaultUnits: Record<AssetType, string> = {
      gold: "gram",
      deposit: "bilyet",
      mutual_fund: "unit",
      stock: "lot",
      property: "unit",
      crypto: "koin",
      other: "unit",
    };
    setUnitLabel(defaultUnits[nextType]);
  }

  async function handleAddAsset(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const curVal = Number(currentValue.replace(/\D/g, ""));
    const buyVal = purchaseValue.trim() ? Number(purchaseValue.replace(/\D/g, "")) : curVal;
    const unitNum = Number(units.replace(",", ".")) || 1;

    if (!name.trim() || !Number.isFinite(curVal) || curVal <= 0) {
      setErrorMsg("Isi nama aset dan nilai saat ini yang valid.");
      return;
    }

    const record: AssetRecord = {
      id: makeAssetId(),
      assetType,
      name: name.trim(),
      institution: institution.trim(),
      units: unitNum,
      unitLabel: unitLabel.trim() || "unit",
      purchaseValue: Number.isFinite(buyVal) ? buyVal : curVal,
      currentValue: curVal,
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    };

    const client = getSupabaseClient();
    if (client && user) {
      try {
        const { data: inserted, error } = await client
          .from("investments_assets")
          .insert({
            user_id: user.id,
            asset_type: record.assetType,
            name: record.name,
            institution: record.institution,
            units: record.units,
            unit_label: record.unitLabel,
            purchase_value: record.purchaseValue,
            current_value: record.currentValue,
            note: record.note,
          })
          .select("id")
          .single();
        if (!error && inserted?.id) {
          record.id = String(inserted.id);
        }
      } catch {
        /* localStorage fallback stays active */
      }
    }

    persistAssets([record, ...assets]);
    setName("");
    setInstitution("");
    setPurchaseValue("");
    setCurrentValue("");
    setNote("");
    setStatusMsg(`Aset "${record.name}" berhasil ditambahkan ke portofolio Kekayaan Bersih.`);
  }

  async function handleDeleteAsset(id: string) {
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await client.from("investments_assets").delete().eq("id", id).eq("user_id", user.id);
      } catch {
        /* ignore */
      }
    }
    persistAssets(assets.filter((a) => a.id !== id));
  }

  return (
    <div className="space-y-6">
      {/* Net Worth Executive Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-nusa-gold/30 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-6 text-white shadow-lg sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-nusa-gold/40 bg-nusa-gold/15 px-3 py-1 text-xs font-semibold text-nusa-goldlight">
              <Gem className="h-3.5 w-3.5" />
              Total Kekayaan Bersih
            </span>
            <p className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              {masked(formatIdr(summary.netWorth))}
            </p>
            <p className="mt-1.5 text-xs text-[#CFE0D7]">
              Kas &amp; Bank + Investasi/Aset + Piutang − Hutang Aktif
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => {
                const html = buildSptAssetReportHtml({
                  ownerName: data.profile?.display_name || user?.email || "Pengguna NUSARTA",
                  year: new Date().getFullYear(),
                  accounts: data.accounts,
                  assets,
                  totalDebt: summary.totalPayables,
                });
                const win = window.open("", "_blank", "noopener,noreferrer,width=900,height=720");
                if (!win) return;
                win.document.open();
                win.document.write(html);
                win.document.close();
                win.focus();
                window.setTimeout(() => {
                  try {
                    win.print();
                  } catch {
                    /* ignore */
                  }
                }, 300);
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
            >
              <Printer className="h-3.5 w-3.5" />
              Rekap Harta SPT (PDF)
            </button>
          {summary.totalPurchaseCost > 0 && (
            <div className="rounded-2xl border border-white/15 bg-black/25 px-4 py-3 text-right">
              <p className="text-[11px] text-[#B7CBBF]">Imbal Hasil Portofolio Aset</p>
              <p
                className={`mt-1 inline-flex items-center gap-1 font-display text-base font-extrabold ${
                  summary.assetGainLoss >= 0 ? "text-nusa-goldlight" : "text-[#FF9B94]"
                }`}
              >
                {summary.assetGainLoss >= 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                {summary.assetGainLoss >= 0 ? "+" : ""}
                {masked(formatIdr(summary.assetGainLoss))} ({summary.assetGainPercent}%)
              </p>
            </div>
          )}
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] text-[#CFE0D7]">
              <Landmark className="h-3.5 w-3.5 text-nusa-goldlight" />
              Kas, Bank &amp; E-Wallet
            </p>
            <p className="mt-1 font-display text-lg font-bold">
              {masked(formatIdr(summary.liquidCash))}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] text-[#CFE0D7]">
              <Coins className="h-3.5 w-3.5 text-nusa-goldlight" />
              Total Aset &amp; Investasi
            </p>
            <p className="mt-1 font-display text-lg font-bold">
              {masked(formatIdr(summary.totalAssets))}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="text-[11px] text-[#CFE0D7]">Piutang Belum Lunas</p>
            <p className="mt-1 font-display text-lg font-bold text-[#86DDB0]">
              + {masked(formatIdr(summary.totalReceivables))}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="text-[11px] text-[#CFE0D7]">Hutang Aktif</p>
            <p className="mt-1 font-display text-lg font-bold text-[#FF9B94]">
              − {masked(formatIdr(summary.totalPayables))}
            </p>
          </div>
        </div>
      </section>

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

      <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        {/* Add Asset Form */}
        <form
          onSubmit={(e) => void handleAddAsset(e)}
          className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm"
        >
          <h2 className="font-display text-base font-bold text-foreground">
            Tambah Aset / Investasi
          </h2>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Jenis Aset</label>
            <select
              value={assetType}
              onChange={(e) => handleTypeChange(e.target.value as AssetType)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
            >
              {Object.entries(ASSET_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Nama Aset</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Emas Antam 10g / Reksa Dana Pasar Uang"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Platform / Lembaga</label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Pegadaian / Bibit / Stockbit"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Jumlah</label>
                <input
                  type="text"
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Satuan</label>
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                />
              </div>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Nilai Beli / Modal (Rp)</label>
              <input
                type="text"
                inputMode="numeric"
                value={purchaseValue}
                onChange={(e) => setPurchaseValue(e.target.value)}
                placeholder="12000000"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Nilai Saat Ini (Rp)</label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                placeholder="15000000"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Catatan</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Simpanan jangka panjang"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            <Plus className="h-4 w-4" />
            Simpan ke Portofolio
          </button>
        </form>

        {/* Assets List */}
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                Portofolio Aset &amp; Investasi
              </h2>
              <p className="text-xs text-muted-foreground">
                {assets.length} aset tercatat di luar kas/bank harian
              </p>
            </div>
            <Briefcase className="h-5 w-5 text-brand" />
          </div>

          {assets.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-xs text-muted-foreground">
              Belum ada aset investasi tercatat. Tambahkan Emas, Deposito, Reksa Dana, Saham, atau Properti untuk melihat Total Kekayaan Bersihmu secara menyeluruh.
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {assets.map((item) => {
                const diff = item.currentValue - item.purchaseValue;
                const roi =
                  item.purchaseValue > 0
                    ? Math.round((diff / item.purchaseValue) * 1000) / 10
                    : 0;
                return (
                  <li key={item.id} className="rounded-2xl border border-border bg-background p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-nusa-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-brand">
                            {ASSET_TYPE_LABELS[item.assetType]}
                          </span>
                          <p className="text-sm font-bold text-foreground">{item.name}</p>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.units} {item.unitLabel}
                          {item.institution ? ` · ${item.institution}` : ""}
                          {item.note ? ` · ${item.note}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-base font-extrabold text-foreground">
                          {masked(formatIdr(item.currentValue))}
                        </p>
                        {item.purchaseValue > 0 && (
                          <p
                            className={`text-[11px] font-semibold ${
                              diff >= 0 ? "text-positive" : "text-negative"
                            }`}
                          >
                            {diff >= 0 ? "+" : ""}
                            {masked(formatIdr(diff))} ({roi}%)
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleDeleteAsset(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-negative"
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
    </div>
  );
}
