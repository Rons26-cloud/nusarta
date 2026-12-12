"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Info,
  Link2,
  Loader2,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import {
  createTransferRecipient,
  deleteTransferRecipient,
  formatDateTimeId,
  formatIdr,
  toggleFavoriteRecipient,
} from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function HubTransferView() {
  const { user, data, openAddTransaction, refresh } = useWorkspace();
  const [subTab, setSubTab] = useState<"recipients" | "connections" | "transfers">("recipients");

  // Add recipient form
  const [recipientType, setRecipientType] = useState<"bank" | "ewallet">("bank");
  const [institutionId, setInstitutionId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [accountDigits, setAccountDigits] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const institutionMap = useMemo(
    () => new Map(data.institutions.map((i) => [i.id, i])),
    [data.institutions],
  );
  const filteredInstitutions = useMemo(
    () => data.institutions.filter((i) => i.institution_type === recipientType),
    [data.institutions, recipientType],
  );
  const flagMap = useMemo(
    () => new Map(data.featureFlags.map((f) => [f.id, f.enabled])),
    [data.featureFlags],
  );
  const liveTransfersEnabled = flagMap.get("transfers") ?? false;
  const liveLinkEnabled = flagMap.get("linked_accounts") ?? false;

  async function handleAddRecipient(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const client = getSupabaseClient();
    if (!client || !user) return;
    const chosenInst = institutionId || filteredInstitutions[0]?.id;
    if (!chosenInst) {
      setError("Pilih bank atau e-wallet penerima dari katalog.");
      return;
    }
    if (!displayName.trim() || accountDigits.replace(/\D/g, "").length < 4) {
      setError("Isi nama penerima dan minimal 4 digit nomor rekening/HP.");
      return;
    }

    setSaving(true);
    try {
      await createTransferRecipient(client, user.id, {
        institutionId: chosenInst,
        recipientType,
        displayName: displayName.trim(),
        accountDigits,
        isFavorite,
      });
      await refresh();
      setDisplayName("");
      setAccountDigits("");
      setIsFavorite(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan penerima.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleFavorite(id: string, current: boolean) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await toggleFavoriteRecipient(client, user.id, id, !current);
    await refresh();
  }

  async function handleDeleteRecipient(id: string) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await deleteTransferRecipient(client, user.id, id);
    await refresh();
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-muted p-1">
          {(
            [
              { id: "recipients", label: "Daftar Penerima", icon: Users },
              { id: "connections", label: "Koneksi & Katalog", icon: Link2 },
              { id: "transfers", label: "Transfer & Riwayat", icon: ArrowLeftRight },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  subTab === item.id
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => openAddTransaction("transfer")}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
        >
          <ArrowLeftRight className="h-4 w-4" />
          Pindah Saldo Internal
        </button>
      </div>

      {/* TAB 1: RECIPIENTS */}
      {subTab === "recipients" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddRecipient}
            className="rounded-3xl border border-border bg-card p-6 shadow-sm"
          >
            <h2 className="font-display text-base font-bold text-foreground">
              Simpan Penerima Transfer (V1.5 / V3 Foundation)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Nomor rekening/HP otomatis disamarkan (hanya 4 digit terakhir yang ditampilkan) demi
              privasi data.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="rec-type" className="mb-1 block text-xs text-muted-foreground">
                  Tujuan
                </label>
                <select
                  id="rec-type"
                  value={recipientType}
                  onChange={(e) => {
                    setRecipientType(e.target.value as "bank" | "ewallet");
                    setInstitutionId("");
                  }}
                  className={inputClass}
                >
                  <option value="bank">Bank</option>
                  <option value="ewallet">E-Wallet</option>
                </select>
              </div>

              <div>
                <label htmlFor="rec-inst" className="mb-1 block text-xs text-muted-foreground">
                  Institusi
                </label>
                <select
                  id="rec-inst"
                  value={institutionId || filteredInstitutions[0]?.id || ""}
                  onChange={(e) => setInstitutionId(e.target.value)}
                  className={inputClass}
                >
                  {filteredInstitutions.length === 0 ? (
                    <option value="">Katalog institusi belum diisi</option>
                  ) : (
                    filteredInstitutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="rec-name" className="mb-1 block text-xs text-muted-foreground">
                  Nama Penerima
                </label>
                <input
                  id="rec-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Ibu / Tabungan Bisnis"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="rec-num" className="mb-1 block text-xs text-muted-foreground">
                  No. Rekening / HP (Disamarkan)
                </label>
                <input
                  id="rec-num"
                  type="text"
                  inputMode="numeric"
                  required
                  value={accountDigits}
                  onChange={(e) => setAccountDigits(e.target.value.replace(/\D/g, ""))}
                  placeholder="Contoh: 1234567890"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                  className="h-4 w-4 accent-nusa-primary"
                />
                Tandai sebagai penerima favorit
              </label>

              <button
                type="submit"
                disabled={saving || filteredInstitutions.length === 0}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-5 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Simpan Penerima
              </button>
            </div>

            {error && <p className="mt-3 text-xs text-negative">{error}</p>}
          </form>

          {data.recipients.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              Belum ada penerima tersimpan. Simpan daftar bank/e-wallet tujuanmu di atas.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.recipients.map((rec) => {
                const inst = institutionMap.get(rec.institution_id);
                return (
                  <div
                    key={rec.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
                  >
                    <div className="min-w-0">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                        {inst?.name ?? rec.recipient_type}
                      </span>
                      <p className="mt-2 truncate font-semibold text-foreground">
                        {rec.display_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {rec.account_reference_masked ?? "Nomor disamarkan"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(rec.id, rec.is_favorite)}
                        aria-label="Toggle favorit"
                        className="rounded-lg p-1.5 hover:bg-muted"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            rec.is_favorite
                              ? "fill-nusa-gold text-nusa-gold"
                              : "text-muted-foreground"
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRecipient(rec.id)}
                        aria-label={`Hapus ${rec.display_name}`}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-negative/10 hover:text-negative"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONNECTIONS & INSTITUTION CATALOG */}
      {subTab === "connections" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              <div>
                <h2 className="font-display text-base font-bold text-foreground">
                  Status Integrasi Bank &amp; E-Wallet Resmi (V2 / V3)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {liveLinkEnabled
                    ? "Koneksi akun terbuka diaktifkan melalui gerbang fitur server."
                    : "Saat ini koneksi otomatis ke rekening bank/e-wallet resmi belum diaktifkan (menunggu integrasi provider berizin BI-SNAP / Open Finance). Seluruh katalog institusi di bawah tetap bisa dipakai untuk akun manual & impor CSV."}
                </p>
              </div>
            </div>
          </div>

          {data.connections.length > 0 && (
            <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <h3 className="font-display text-base font-bold text-foreground">
                Koneksi Akun Tersimpan ({data.connections.length})
              </h3>
              <ul className="mt-4 divide-y divide-border">
                {data.connections.map((conn) => {
                  const inst = institutionMap.get(conn.institution_id);
                  return (
                    <li key={conn.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-foreground">{inst?.name ?? "Institusi"}</p>
                        <p className="text-xs text-muted-foreground">
                          Provider: {conn.provider ?? "Manual"} · Dibuat {formatDateTimeId(conn.created_at)}
                        </p>
                      </div>
                      <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase text-muted-foreground">
                        {conn.status}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Building2 className="h-4 w-4 text-brand" />
              Katalog Institusi Indonesia ({data.institutions.length})
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Data langsung dari tabel <code className="rounded bg-muted px-1">public.institutions</code>.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.institutions.map((inst) => {
                const live = Boolean(inst.provider_support?.integration_available);
                return (
                  <div
                    key={inst.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{inst.name}</p>
                      <p className="text-[11px] uppercase text-muted-foreground">
                        {inst.institution_type} · {inst.code}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                        live
                          ? "bg-positive/15 text-positive"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {live ? "Tersedia" : "Manual / Segera"}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: EXTERNAL TRANSFERS & HISTORY */}
      {subTab === "transfers" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-nusa-gold" />
              <div>
                <h2 className="font-display text-base font-bold text-foreground">
                  Transfer Eksternal &amp; Konfirmasi Aman (V3 Connected Finance)
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {liveTransfersEnabled
                    ? "Flag transfer eksternal aktif di database. Eksekusi payout tetap divalidasi oleh Edge Function server."
                    : "Transfer uang asli antar bank/e-wallet dinonaktifkan hingga integrasi payment rail berizin dan otorisasi server terverifikasi aktif. Untuk memindahkan saldo antar catatan akunmu sendiri, gunakan tombol Pindah Saldo Internal."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-positive/15 px-3 py-1 font-semibold text-positive">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Pindah Saldo Internal (Aktif)
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 font-semibold text-muted-foreground">
                    Transfer Bank/E-Wallet Resmi ({liveTransfersEnabled ? "Aktif" : "Terjaga Flag OFF"})
                  </span>
                </div>
              </div>
            </div>
          </div>

          <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h3 className="font-display text-base font-bold text-foreground">
              Riwayat Transfer Eksternal ({data.futureTransfers.length})
            </h3>
            {data.futureTransfers.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border bg-muted/40 p-6 text-center text-xs text-muted-foreground">
                Belum ada riwayat transfer eksternal.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {data.futureTransfers.map((tr) => (
                  <li key={tr.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-foreground">
                        {tr.recipient_name ?? "Penerima"} ({tr.destination_type})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tr.destination_account_reference ?? "-"} · {formatDateTimeId(tr.created_at)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-foreground">{formatIdr(tr.total_amount)}</p>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                        {tr.status}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
