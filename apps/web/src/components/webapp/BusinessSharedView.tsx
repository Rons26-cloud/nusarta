"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Plus,
  Printer,
  Store,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { EnterpriseErpView } from "./EnterpriseErpView";
import {
  buildProfitLossReportHtml,
  computeBusinessProfitLoss,
  computeSharedWalletBalance,
  type BusinessEntry,
  type BusinessEntryType,
  type SharedWallet,
  type SharedWalletRole,
} from "@/lib/business-tools";
import { formatDateId, formatIdr, logDataExportAudit } from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { computeUmkmTaxSummary } from "@/lib/tax-summary";
import { useWorkspace } from "./WorkspaceContext";

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const ENTRY_TYPE_LABELS: Record<BusinessEntryType, string> = {
  revenue: "Omzet / Penjualan",
  cogs: "Modal / HPP",
  operating_expense: "Biaya Operasional",
};

export function BusinessSharedView() {
  const { user, data, hideBalance } = useWorkspace();
  const masked = (val: string) => (hideBalance ? "Rp ••••••••" : val);

  const [tab, setTab] = useState<"umkm" | "erp" | "shared">("umkm");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // UMKM state
  const [businessName, setBusinessName] = useState("Usaha Saya");
  const [entries, setEntries] = useState<BusinessEntry[]>([]);
  const [entryType, setEntryType] = useState<BusinessEntryType>("revenue");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryAmount, setEntryAmount] = useState("");
  const [entryCategory, setEntryCategory] = useState("Penjualan");
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Shared Wallets state
  const [wallets, setWallets] = useState<SharedWallet[]>([]);
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [walletName, setWalletName] = useState("");
  const [walletDesc, setWalletDesc] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<SharedWalletRole>("editor");
  const [sharedKind, setSharedKind] = useState<"income" | "expense">("expense");
  const [sharedTitle, setSharedTitle] = useState("");
  const [sharedAmount, setSharedAmount] = useState("");

  const umkmKey = `nusarta.umkm.${user?.id ?? "anon"}`;
  const umkmNameKey = `nusarta.umkm_name.${user?.id ?? "anon"}`;
  const sharedKey = `nusarta.shared_wallets.${user?.id ?? "anon"}`;

  const saveEntries = useCallback(
    (next: BusinessEntry[]) => {
      setEntries(next);
      try {
        window.localStorage.setItem(umkmKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [umkmKey],
  );

  const saveWallets = useCallback(
    (next: SharedWallet[]) => {
      setWallets(next);
      try {
        window.localStorage.setItem(sharedKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [sharedKey],
  );

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const rawName = window.localStorage.getItem(umkmNameKey);
        if (rawName && active) setBusinessName(rawName);
        const rawEntries = window.localStorage.getItem(umkmKey);
        if (rawEntries && active) setEntries(JSON.parse(rawEntries) as BusinessEntry[]);
        const rawWallets = window.localStorage.getItem(sharedKey);
        if (rawWallets && active) {
          const parsed = JSON.parse(rawWallets) as SharedWallet[];
          setWallets(parsed);
          if (parsed[0]) setSelectedWalletId(parsed[0].id);
        }
      } catch {
        /* ignore */
      }

      const client = getSupabaseClient();
      if (!client || !user) return;
      try {
        const { data: bRows, error } = await client
          .from("business_entries")
          .select("*")
          .eq("user_id", user.id)
          .order("occurred_on", { ascending: false });
        if (!error && bRows && active) {
          saveEntries(
            bRows.map((r) => ({
              id: String(r.id),
              entryType: (r.entry_type as BusinessEntryType) || "revenue",
              title: String(r.title ?? ""),
              amount: Number(r.amount ?? 0),
              category: String(r.category ?? "Umum"),
              note: String(r.note ?? ""),
              occurredOn: String(r.occurred_on ?? new Date().toISOString().slice(0, 10)),
            })),
          );
        }
      } catch {
        /* localStorage fallback stays active */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user, umkmKey, umkmNameKey, sharedKey, saveEntries]);

  const profitLoss = useMemo(() => computeBusinessProfitLoss(entries), [entries]);
  const activeWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) ?? wallets[0] ?? null,
    [wallets, selectedWalletId],
  );
  const activeWalletSummary = useMemo(
    () => computeSharedWalletBalance(activeWallet?.entries ?? []),
    [activeWallet],
  );

  async function handleAddBusinessEntry(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const nominal = Number(entryAmount.replace(/\D/g, ""));
    if (!entryTitle.trim() || !Number.isFinite(nominal) || nominal <= 0) {
      setErrorMsg("Isi keterangan dan nominal transaksi usaha yang valid.");
      return;
    }

    const item: BusinessEntry = {
      id: makeId(),
      entryType,
      title: entryTitle.trim(),
      amount: nominal,
      category: entryCategory.trim() || "Umum",
      note: "",
      occurredOn: entryDate || new Date().toISOString().slice(0, 10),
    };

    const client = getSupabaseClient();
    if (client && user) {
      try {
        const { data: inserted, error } = await client
          .from("business_entries")
          .insert({
            user_id: user.id,
            entry_type: item.entryType,
            title: item.title,
            amount: item.amount,
            category: item.category,
            occurred_on: item.occurredOn,
          })
          .select("id")
          .single();
        if (!error && inserted?.id) item.id = String(inserted.id);
      } catch {
        /* localStorage fallback */
      }
    }

    saveEntries([item, ...entries]);
    setEntryTitle("");
    setEntryAmount("");
    setStatusMsg(`${ENTRY_TYPE_LABELS[item.entryType]} berhasil dicatat ke pembukuan usaha.`);
  }

  async function handleDeleteBusinessEntry(id: string) {
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await client.from("business_entries").delete().eq("id", id).eq("user_id", user.id);
      } catch {
        /* ignore */
      }
    }
    saveEntries(entries.filter((e) => e.id !== id));
  }

  function handlePrintProfitLoss() {
    const html = buildProfitLossReportHtml({
      businessName,
      ownerEmail: user?.email ?? "-",
      entries,
      summary: profitLoss,
    });
    const client = getSupabaseClient();
    if (client) void logDataExportAudit(client, "pdf", entries.length);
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
  }

  async function handleCreateSharedWallet(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!walletName.trim()) {
      setErrorMsg("Masukkan nama dompet bersama (mis. Kas Rumah Tangga).");
      return;
    }
    const wallet: SharedWallet = {
      id: makeId(),
      name: walletName.trim(),
      description: walletDesc.trim(),
      members: [{ email: user?.email ?? "pemilik@nusarta", role: "owner" }],
      entries: [],
      createdAt: new Date().toISOString(),
    };
    const client = getSupabaseClient();
    if (client && user) {
      try {
        const { data: inserted, error } = await client
          .from("shared_wallets")
          .insert({
            owner_id: user.id,
            name: wallet.name,
            description: wallet.description,
          })
          .select("id")
          .single();
        if (!error && inserted?.id) wallet.id = String(inserted.id);
      } catch {
        /* local fallback */
      }
    }
    const next = [wallet, ...wallets];
    saveWallets(next);
    setSelectedWalletId(wallet.id);
    setWalletName("");
    setWalletDesc("");
    setStatusMsg(`Dompet bersama "${wallet.name}" berhasil dibuat.`);
  }

  async function handleInviteMember(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWallet) return;
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail.includes("@")) {
      setErrorMsg("Masukkan alamat email anggota yang valid.");
      return;
    }
    if (activeWallet.members.some((m) => m.email.toLowerCase() === cleanEmail)) {
      setErrorMsg("Anggota tersebut sudah terdaftar di dompet ini.");
      return;
    }
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await client.from("shared_wallet_members").insert({
          wallet_id: activeWallet.id,
          member_email: cleanEmail,
          role: inviteRole,
        });
      } catch {
        /* local fallback */
      }
    }
    saveWallets(
      wallets.map((w) =>
        w.id === activeWallet.id
          ? { ...w, members: [...w.members, { email: cleanEmail, role: inviteRole }] }
          : w,
      ),
    );
    setInviteEmail("");
    setStatusMsg(`Undangan anggota (${cleanEmail} · ${inviteRole}) ditambahkan.`);
  }

  async function handleAddSharedEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWallet) return;
    const nominal = Number(sharedAmount.replace(/\D/g, ""));
    if (!sharedTitle.trim() || !Number.isFinite(nominal) || nominal <= 0) {
      setErrorMsg("Isi keterangan dan nominal transaksi bersama.");
      return;
    }
    const actor =
      data.profile?.display_name?.trim() || user?.email?.split("@")[0] || "Anggota";
    const entry = {
      id: makeId(),
      actorName: actor,
      kind: sharedKind,
      amount: nominal,
      title: sharedTitle.trim(),
      note: "",
      occurredAt: new Date().toISOString(),
    };
    const client = getSupabaseClient();
    if (client && user) {
      try {
        await client.from("shared_wallet_entries").insert({
          wallet_id: activeWallet.id,
          created_by: user.id,
          actor_name: entry.actorName,
          kind: entry.kind,
          amount: entry.amount,
          title: entry.title,
        });
      } catch {
        /* local fallback */
      }
    }
    saveWallets(
      wallets.map((w) =>
        w.id === activeWallet.id ? { ...w, entries: [entry, ...w.entries] } : w,
      ),
    );
    setSharedTitle("");
    setSharedAmount("");
    setStatusMsg("Catatan dompet bersama tersimpan.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-muted p-1">
          <button
            type="button"
            onClick={() => setTab("umkm")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "umkm" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            Mode Usaha UMKM (Laba Rugi)
          </button>
          <button
            type="button"
            onClick={() => setTab("erp")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "erp" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Enterprise ERP (Invoice · Stok · Aset · Approval)
          </button>
          <button
            type="button"
            onClick={() => setTab("shared")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "shared" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Dompet Bersama ({wallets.length})
          </button>
        </div>

        {tab === "umkm" && (
          <button
            type="button"
            onClick={handlePrintProfitLoss}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            <Printer className="h-4 w-4" />
            Cetak Laporan Laba Rugi (PDF)
          </button>
        )}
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

      {tab === "erp" ? (
        <EnterpriseErpView />
      ) : tab === "umkm" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <p className="text-xs text-muted-foreground">Total Omzet</p>
              <p className="mt-2 font-display text-2xl font-bold text-positive">
                {masked(formatIdr(profitLoss.totalRevenue))}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <p className="text-xs text-muted-foreground">Laba Kotor (Omzet − HPP)</p>
              <p className="mt-2 font-display text-2xl font-bold text-foreground">
                {masked(formatIdr(profitLoss.grossProfit))}
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
              <p className="text-xs text-muted-foreground">Biaya Operasional</p>
              <p className="mt-2 font-display text-2xl font-bold text-negative">
                {masked(formatIdr(profitLoss.totalOperatingExpense))}
              </p>
            </div>
            <div className="rounded-3xl border border-nusa-gold/40 bg-gradient-to-br from-[#042A21] to-[#085742] p-5 text-white shadow-sm">
              <p className="text-xs text-[#CFE0D7]">
                Laba Bersih (Margin {profitLoss.netMarginPercent}%)
              </p>
              <p className="mt-2 font-display text-2xl font-extrabold text-nusa-goldlight">
                {masked(formatIdr(profitLoss.netProfit))}
              </p>
            </div>
          </div>

          {(() => {
            const tax = computeUmkmTaxSummary(entries);
            return (
              <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-foreground">
                    Estimasi Pajak UMKM {tax.year} (PPh Final 0,5%)
                  </h3>
                  <span className="rounded-full bg-nusa-primary/10 px-3 py-1 text-[11px] font-semibold text-brand">
                    {tax.taxableRevenue === 0
                      ? "Bebas pajak (omzet ≤ Rp 500 jt/tahun)"
                      : `Kena pajak: ${masked(formatIdr(tax.taxableRevenue))}`}
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-2xl bg-muted/40 p-3">
                    <p className="text-muted-foreground">Omzet Tahun {tax.year}</p>
                    <p className="mt-1 font-display text-base font-bold text-foreground">
                      {masked(formatIdr(tax.annualRevenue))}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-muted/40 p-3">
                    <p className="text-muted-foreground">Bagian Bebas Pajak</p>
                    <p className="mt-1 font-display text-base font-bold text-positive">
                      {masked(formatIdr(tax.exemptRevenue))}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-muted/40 p-3">
                    <p className="text-muted-foreground">Estimasi PPh Final (0,5%)</p>
                    <p className="mt-1 font-display text-base font-bold text-brand">
                      {masked(formatIdr(tax.estimatedAnnualTax))}
                    </p>
                  </div>
                </div>
              </section>
            );
          })()}

          <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
            <form
              onSubmit={(e) => void handleAddBusinessEntry(e)}
              className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm"
            >
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nama Usaha / Toko</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => {
                    setBusinessName(e.target.value);
                    try {
                      window.localStorage.setItem(umkmNameKey, e.target.value);
                    } catch {
                      /* ignore */
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-semibold text-foreground"
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-muted p-1">
                {(["revenue", "cogs", "operating_expense"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setEntryType(t)}
                    className={`rounded-xl py-2 text-[11px] font-semibold ${
                      entryType === t
                        ? t === "revenue"
                          ? "bg-positive text-white"
                          : "bg-negative text-white"
                        : "text-muted-foreground"
                    }`}
                  >
                    {t === "revenue" ? "Omzet" : t === "cogs" ? "Modal/HPP" : "Operasional"}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Keterangan</label>
                <input
                  type="text"
                  required
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  placeholder="Contoh: Penjualan harian / Belanja stok bahan"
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
                    value={entryAmount}
                    onChange={(e) => setEntryAmount(e.target.value)}
                    placeholder="750000"
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Tanggal</label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Kategori Pos</label>
                <input
                  type="text"
                  value={entryCategory}
                  onChange={(e) => setEntryCategory(e.target.value)}
                  placeholder="Penjualan / Bahan Baku / Kemasan / Listrik"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                <Plus className="h-4 w-4" />
                Catat ke Kas Usaha
              </button>
            </form>

            <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <h2 className="font-display text-base font-bold text-foreground">
                Buku Kas Usaha — {businessName}
              </h2>
              {entries.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-xs text-muted-foreground">
                  Belum ada catatan usaha. Pisahkan omzet jualan, modal bahan (HPP), dan biaya operasional dari uang pribadimu di sini.
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-border">
                  {entries.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.entryType === "revenue"
                                ? "bg-positive/15 text-positive"
                                : "bg-negative/15 text-negative"
                            }`}
                          >
                            {ENTRY_TYPE_LABELS[item.entryType]}
                          </span>
                          <p className="truncate text-sm font-bold text-foreground">{item.title}</p>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.category} · {formatDateId(`${item.occurredOn}T00:00:00`)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`text-sm font-bold ${
                            item.entryType === "revenue" ? "text-positive" : "text-negative"
                          }`}
                        >
                          {item.entryType === "revenue" ? "+" : "−"} {masked(formatIdr(item.amount))}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBusinessEntry(item.id)}
                          aria-label="Hapus catatan usaha"
                          className="rounded-lg p-1.5 text-muted-foreground hover:text-negative"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleCreateSharedWallet(e)}
              className="space-y-3 rounded-3xl border border-border bg-card p-6 shadow-sm"
            >
              <h2 className="font-display text-base font-bold text-foreground">
                Buat Dompet Bersama (Keluarga / Komunitas)
              </h2>
              <input
                type="text"
                required
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                placeholder="Contoh: Kas Rumah Tangga / Liburan Keluarga"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
              <input
                type="text"
                value={walletDesc}
                onChange={(e) => setWalletDesc(e.target.value)}
                placeholder="Deskripsi singkat (opsional)"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
              />
              <button
                type="submit"
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                <Plus className="h-4 w-4" />
                Buat Dompet Bersama
              </button>
            </form>

            {wallets.length > 0 && (
              <div className="space-y-2 rounded-3xl border border-border bg-card p-5 shadow-sm">
                <p className="text-xs font-bold text-muted-foreground">Daftar Dompet Bersama</p>
                {wallets.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWalletId(w.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-xs ${
                      activeWallet?.id === w.id
                        ? "border-nusa-gold bg-nusa-primary/10 font-bold"
                        : "border-border bg-background"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-foreground">{w.name}</p>
                      <p className="text-[11px] text-muted-foreground">{w.members.length} anggota</p>
                    </div>
                    <span className="font-display text-sm font-bold text-brand">
                      {masked(formatIdr(computeSharedWalletBalance(w.entries).balance))}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <section className="space-y-5 rounded-3xl border border-border bg-card p-6 shadow-sm">
            {!activeWallet ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-xs text-muted-foreground">
                Buat dompet bersama pertamamu di sebelah kiri untuk mengelola anggaran bersama pasangan, keluarga, atau bendahara komunitas.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#042A21] to-[#085742] p-5 text-white">
                  <div>
                    <p className="text-xs text-[#CFE0D7]">{activeWallet.name}</p>
                    <p className="mt-1 font-display text-2xl font-extrabold text-nusa-goldlight">
                      {masked(formatIdr(activeWalletSummary.balance))}
                    </p>
                  </div>
                  <div className="text-right text-xs text-[#CFE0D7]">
                    <p>Masuk: {masked(formatIdr(activeWalletSummary.totalIncome))}</p>
                    <p>Keluar: {masked(formatIdr(activeWalletSummary.totalExpense))}</p>
                  </div>
                </div>

                {/* Invite Member */}
                <form onSubmit={(e) => void handleInviteMember(e)} className="flex flex-wrap gap-2">
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="Undang email pasangan / anggota..."
                    className="min-w-44 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as SharedWalletRole)}
                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  >
                    <option value="editor">Editor</option>
                    <option value="viewer">Lihat Saja</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-nusa-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-nusa-dark"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Undang
                  </button>
                </form>

                <div className="flex flex-wrap gap-1.5">
                  {activeWallet.members.map((m) => (
                    <span
                      key={m.email}
                      className="rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground"
                    >
                      {m.email} · <strong className="uppercase text-brand">{m.role}</strong>
                    </span>
                  ))}
                </div>

                {/* Add shared entry */}
                <form
                  onSubmit={(e) => void handleAddSharedEntry(e)}
                  className="grid gap-2 rounded-2xl border border-border bg-muted/30 p-3.5 sm:grid-cols-[110px_1fr_130px_auto]"
                >
                  <select
                    value={sharedKind}
                    onChange={(e) => setSharedKind(e.target.value as "income" | "expense")}
                    className="rounded-xl border border-border bg-background px-2.5 py-2 text-xs text-foreground"
                  >
                    <option value="expense">Keluar</option>
                    <option value="income">Iuran/Masuk</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={sharedTitle}
                    onChange={(e) => setSharedTitle(e.target.value)}
                    placeholder="Belanja dapur / Iuran bulanan"
                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={sharedAmount}
                    onChange={(e) => setSharedAmount(e.target.value)}
                    placeholder="Nominal Rp"
                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
                  >
                    Catat
                  </button>
                </form>

                <ul className="divide-y divide-border text-xs">
                  {activeWallet.entries.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-bold text-foreground">{entry.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Oleh {entry.actorName} · {formatDateId(entry.occurredAt)}
                        </p>
                      </div>
                      <span
                        className={`font-bold ${
                          entry.kind === "income" ? "text-positive" : "text-negative"
                        }`}
                      >
                        {entry.kind === "income" ? "+" : "−"} {masked(formatIdr(entry.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
