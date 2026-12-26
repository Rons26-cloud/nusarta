"use client";

import { useState } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  Layers,
  Loader2,
  Plus,
  User,
  Users,
  X,
} from "lucide-react";
import type { WorkspaceType } from "@/lib/enterprise-types";
import { useWorkspace } from "./WorkspaceContext";

const WORKSPACE_TYPE_META: Record<
  WorkspaceType,
  { label: string; badge: string; icon: typeof User }
> = {
  personal: { label: "Personal", badge: "Pribadi", icon: User },
  family: { label: "Family", badge: "Keluarga", icon: Users },
  business: { label: "Business", badge: "Bisnis", icon: Building2 },
};

const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  accountant: "Akuntan",
  finance_staff: "Staf Keuangan",
  family_member: "Anggota",
  viewer: "Viewer",
};

export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const {
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    workspaceSchemaReady,
    selectWorkspace,
    createNewWorkspace,
    localePrefs,
  } = useWorkspace();

  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [workspaceType, setWorkspaceType] = useState<WorkspaceType>("business");
  const [baseCurrency, setBaseCurrency] = useState(localePrefs.currency || "IDR");
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const ActiveIcon = activeWorkspace
    ? WORKSPACE_TYPE_META[activeWorkspace.workspace_type].icon
    : Layers;

  const activeLabel = activeWorkspace ? activeWorkspace.name : "Konsolidasi Semua";
  const activeSubtitle = activeWorkspace
    ? `${WORKSPACE_TYPE_META[activeWorkspace.workspace_type].badge} · ${activeWorkspace.base_currency} · ${ROLE_LABELS[activeWorkspace.my_role ?? "owner"] ?? "Owner"}`
    : `${workspaces.length} Workspace Aktif`;

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError("Nama workspace minimal 2 karakter.");
      return;
    }
    setSubmitting(true);
    try {
      await createNewWorkspace({
        name: name.trim(),
        workspaceType,
        baseCurrency: baseCurrency.trim().toUpperCase() || "IDR",
        legalName: legalName.trim() || undefined,
        taxId: taxId.trim() || undefined,
      });
      setName("");
      setLegalName("");
      setTaxId("");
      setCreateOpen(false);
      setOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Gagal membuat workspace. Pastikan migrasi Phase 2 SQL sudah dijalankan di Supabase.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Pilih Workspace NUSARTA"
        className={
          compact
            ? "inline-flex max-w-[160px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-left text-xs font-semibold text-white transition-colors hover:bg-white/15"
            : "flex w-full items-center gap-2.5 rounded-2xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.11]"
        }
      >
        <span
          className={
            compact
              ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-nusa-gold/20 text-nusa-goldlight"
              : "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-nusa-gold/35 bg-nusa-gold/15 text-nusa-goldlight"
          }
        >
          <ActiveIcon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-bold text-white" data-no-translate="true">
            {activeLabel}
          </span>
          {!compact && (
            <span className="block truncate text-[10px] text-slate-300">{activeSubtitle}</span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-border bg-card p-2 text-foreground shadow-2xl"
          >
            <div className="px-2.5 py-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Workspace Ekosistem NUSARTA
              </p>
            </div>

            <div className="max-h-60 space-y-1 overflow-y-auto">
              {workspaces.length > 1 && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    selectWorkspace("consolidated");
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    activeWorkspaceId === "consolidated"
                      ? "bg-navy-900 text-white dark:bg-navy-700"
                      : "hover:bg-muted"
                  }`}
                >
                  <Layers className="h-4 w-4 shrink-0 text-nusa-gold" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold">
                      Konsolidasi Semua Workspace
                    </span>
                    <span className="block truncate text-[10px] opacity-75">
                      Gabungan {workspaces.length} entitas tanpa mencampur buku besar
                    </span>
                  </span>
                  {activeWorkspaceId === "consolidated" && <Check className="h-4 w-4 shrink-0" />}
                </button>
              )}

              {workspaces.map((ws) => {
                const Meta = WORKSPACE_TYPE_META[ws.workspace_type];
                const Icon = Meta.icon;
                const selected = activeWorkspace?.id === ws.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      selectWorkspace(ws.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      selected
                        ? "bg-navy-900 text-white dark:bg-navy-700"
                        : "hover:bg-muted"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${selected ? "text-nusa-goldlight" : "text-muted-foreground"}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold" data-no-translate="true">
                        {ws.name}
                      </span>
                      <span className="block truncate text-[10px] opacity-75">
                        {Meta.badge} · {ws.base_currency} · {ROLE_LABELS[ws.my_role ?? "owner"] ?? "Owner"}
                      </span>
                    </span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-nusa-goldlight" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 border-t border-border pt-2">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setCreateOpen(true);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-navy-800 dark:bg-nusa-gold dark:text-navy-950"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Workspace Baru (Family / Bisnis)
              </button>
            </div>
          </div>
        </>
      )}

      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Buat Workspace Baru"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 text-foreground shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Buat Workspace Enterprise
                </h2>
                <p className="text-xs text-muted-foreground">
                  Pisahkan pembukuan Pribadi, Keluarga, dan Multi-Bisnis dengan isolasi data penuh.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setCreateOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!workspaceSchemaReady && (
              <p className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                Catatan: Pastikan migrasi SQL <code>20261226000001_enterprise_workspaces_rbac.sql</code> sudah dijalankan di Supabase SQL Editor agar workspace baru tersimpan permanen.
              </p>
            )}

            <form onSubmit={handleCreateWorkspace} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground">
                  Jenis Workspace
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["personal", "family", "business"] as const).map((t) => {
                    const Meta = WORKSPACE_TYPE_META[t];
                    const Icon = Meta.icon;
                    const active = workspaceType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setWorkspaceType(t)}
                        className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-bold transition-colors ${
                          active
                            ? "border-navy-900 bg-navy-900 text-white dark:border-nusa-gold dark:bg-nusa-gold dark:text-navy-950"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {Meta.badge}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="ws-name" className="mb-1 block text-xs font-semibold text-foreground">
                  Nama Workspace
                </label>
                <input
                  id="ws-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    workspaceType === "business"
                      ? "Contoh: PT Nusarta Karya Mandiri"
                      : workspaceType === "family"
                        ? "Contoh: Keuangan Keluarga Saputra"
                        : "Contoh: Tabungan Investasi Pribadi"
                  }
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ws-currency" className="mb-1 block text-xs font-semibold text-foreground">
                    Mata Uang Dasar
                  </label>
                  <select
                    id="ws-currency"
                    value={baseCurrency}
                    onChange={(e) => setBaseCurrency(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                  >
                    <option value="IDR">IDR — Rupiah</option>
                    <option value="USD">USD — US Dollar</option>
                    <option value="SGD">SGD — Singapore Dollar</option>
                    <option value="MYR">MYR — Ringgit</option>
                    <option value="EUR">EUR — Euro</option>
                  </select>
                </div>
                {workspaceType === "business" && (
                  <div>
                    <label htmlFor="ws-tax" className="mb-1 block text-xs font-semibold text-foreground">
                      NPWP / Tax ID (Opsional)
                    </label>
                    <input
                      id="ws-tax"
                      type="text"
                      value={taxId}
                      onChange={(e) => setTaxId(e.target.value)}
                      placeholder="00.000.000.0-000.000"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
                    />
                  </div>
                )}
              </div>

              {workspaceType === "business" && (
                <div>
                  <label htmlFor="ws-legal" className="mb-1 block text-xs font-semibold text-foreground">
                    Nama Badan Usaha / Legal (Opsional)
                  </label>
                  <input
                    id="ws-legal"
                    type="text"
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="Contoh: PT Nusarta Karya Mandiri"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground"
                  />
                </div>
              )}

              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-negative"
                >
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50 dark:bg-nusa-gold dark:text-navy-950"
                >
                  {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  {submitting ? "Menyimpan..." : "Simpan Workspace"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
