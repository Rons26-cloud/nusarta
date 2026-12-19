"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import { createAccount } from "@/lib/finance-api";
import type { AccountType } from "@/lib/finance-types";
import { getAllWorldCurrencies } from "@/lib/global-locale";
import { getSupabaseClient } from "@/lib/supabase";
import { INSTITUTION_PRESETS, InstitutionBadge } from "./InstitutionBadge";
import { useWorkspace } from "./WorkspaceContext";

const ACCOUNT_TYPES: Array<{ value: AccountType; label: string }> = [
  { value: "cash", label: "Kas / Tunai" },
  { value: "bank", label: "Rekening Bank" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "custom", label: "Akun Lainnya" },
];

export function AddAccountModal() {
  const { accountModalOpen, closeAccountModal, user, data, refresh, localePrefs } = useWorkspace();
  const [type, setType] = useState<AccountType>("bank");
  const [institutionId, setInstitutionId] = useState<string>("");
  const [name, setName] = useState("");
  const [lastFour, setLastFour] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const [currencyCode, setCurrencyCode] = useState(localePrefs.currency || "IDR");
  const [isPrimary, setIsPrimary] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCurrencyCode(localePrefs.currency || "IDR");
  }, [localePrefs.currency, accountModalOpen]);

  const worldCurrencies = useMemo(
    () => getAllWorldCurrencies(localePrefs.language),
    [localePrefs.language],
  );

  if (!accountModalOpen) return null;

  const filteredInstitutions = data.institutions.filter((inst) => {
    if (type === "bank") return inst.institution_type === "bank";
    if (type === "ewallet") return inst.institution_type === "ewallet";
    return false;
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const client = getSupabaseClient();
    if (!client || !user) return;
    if (!name.trim()) {
      setError("Nama akun wajib diisi.");
      return;
    }

    const numericBalance = Number(openingBalance.replace(/[^0-9.-]/g, "")) || 0;
    setSaving(true);
    try {
      await createAccount(client, user.id, {
        name: name.trim(),
        type,
        openingBalance: numericBalance,
        currencyCode,
        institutionId: institutionId || null,
        lastFour: lastFour || null,
        isPrimary: isPrimary || data.accounts.length === 0,
      });
      await refresh();
      setName("");
      setLastFour("");
      setOpeningBalance("");
      setInstitutionId("");
      setIsPrimary(false);
      closeAccountModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah akun.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-brand";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-account-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="add-account-title" className="font-display text-lg font-bold text-foreground">
            Tambah Akun Keuangan
          </h2>
          <button
            type="button"
            onClick={closeAccountModal}
            aria-label="Tutup modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Pilih Cepat Bank &amp; E-Wallet
            </span>
            <div className="flex flex-wrap gap-1.5">
              {INSTITUTION_PRESETS.slice(0, 10).map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => {
                    setType(preset.type);
                    setName(preset.name);
                    const matched = data.institutions.find(
                      (i) =>
                        i.code.toUpperCase() === preset.code ||
                        i.name.toLowerCase().includes(preset.name.toLowerCase()),
                    );
                    setInstitutionId(matched?.id ?? "");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    name.toLowerCase() === preset.name.toLowerCase()
                      ? "border-brand bg-nusa-primary/15 text-brand"
                      : "border-border bg-background text-foreground hover:border-brand/50"
                  }`}
                >
                  <InstitutionBadge
                    name={preset.name}
                    type={preset.type}
                    institutionCode={preset.code}
                    size="sm"
                  />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Jenis Akun
            </span>
            <div className="grid grid-cols-2 gap-2">
              {ACCOUNT_TYPES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setType(item.value);
                    setInstitutionId("");
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    type === item.value
                      ? "border-brand bg-nusa-primary/15 text-brand"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {filteredInstitutions.length > 0 && (
            <div>
              <label
                htmlFor="acc-inst"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Institusi (Opsional)
              </label>
              <select
                id="acc-inst"
                value={institutionId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setInstitutionId(nextId);
                  const found = filteredInstitutions.find((i) => i.id === nextId);
                  if (found && !name.trim()) setName(found.name);
                }}
                className={inputClass}
              >
                <option value="">-- Pilih dari katalog --</option>
                {filteredInstitutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="acc-name"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Nama Akun
            </label>
            <input
              id="acc-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                type === "cash"
                  ? "Contoh: Dompet Harian"
                  : type === "ewallet"
                    ? "Contoh: GoPay Utama"
                    : "Contoh: BCA Tabungan"
              }
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="acc-currency"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Mata Uang Rekening ({worldCurrencies.length}+ Dunia)
            </label>
            <select
              id="acc-currency"
              data-no-translate="true"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className={inputClass}
            >
              {worldCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol}) — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="acc-balance"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Saldo Awal ({currencyCode})
              </label>
              <input
                id="acc-balance"
                type="number"
                min="0"
                step="1000"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="acc-last4"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                4 Digit Terakhir
              </label>
              <input
                id="acc-last4"
                type="text"
                maxLength={4}
                inputMode="numeric"
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="Opsional"
                className={inputClass}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 text-xs text-foreground">
            <input
              type="checkbox"
              checked={isPrimary || data.accounts.length === 0}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="h-4 w-4 accent-nusa-primary"
            />
            Jadikan akun utama
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-negative">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeAccountModal}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Akun
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
