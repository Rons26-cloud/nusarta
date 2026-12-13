"use client";

import { useState } from "react";
import { Bell, Check, Loader2, Plus, ShieldAlert, Trash2 } from "lucide-react";
import {
  createCategory,
  deleteCategory,
  deleteMyAccountWithPassword,
  formatDateTimeId,
  markAllNotificationsRead,
  updateProfile,
} from "@/lib/finance-api";
import { getSupabaseClient } from "@/lib/supabase";
import { DevicesListCard } from "./DevicesListCard";
import { useWorkspace } from "./WorkspaceContext";

export function SettingsView() {
  const { user, data, refresh } = useWorkspace();

  // Profile form
  const [displayName, setDisplayName] = useState(data.profile?.display_name ?? "");
  const [currency, setCurrency] = useState(data.profile?.currency_code ?? "IDR");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // New category form
  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<"expense" | "income">("expense");
  const [catColor, setCatColor] = useState("#075C43");
  const [catSaving, setCatSaving] = useState(false);

  // Danger zone (delete account)
  const [delPassword, setDelPassword] = useState("");
  const [delConfirm, setDelConfirm] = useState("");
  const [delLoading, setDelLoading] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !user) return;
    setProfileSaving(true);
    setProfileSaved(false);
    try {
      await updateProfile(client, user.id, {
        display_name: displayName,
        currency_code: currency,
      });
      await refresh();
      setProfileSaved(true);
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !user || !catName.trim()) return;
    setCatSaving(true);
    try {
      await createCategory(client, user.id, {
        name: catName.trim(),
        kind: catKind,
        color: catColor,
      });
      await refresh();
      setCatName("");
    } finally {
      setCatSaving(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await deleteCategory(client, user.id, id);
    await refresh();
  }

  async function handleMarkAllRead() {
    const client = getSupabaseClient();
    if (!client || !user) return;
    await markAllNotificationsRead(client, user.id);
    await refresh();
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDelError(null);
    if (delConfirm.trim().toUpperCase() !== "HAPUS") {
      setDelError('Ketik "HAPUS" untuk mengonfirmasi penghapusan akun.');
      return;
    }
    const client = getSupabaseClient();
    if (!client || !user?.email) return;
    setDelLoading(true);
    try {
      await deleteMyAccountWithPassword(client, user.email, delPassword);
    } catch (err) {
      setDelError(err instanceof Error ? err.message : "Gagal menghapus akun.");
      setDelLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div className="space-y-6">
      {/* Profile */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <h2 className="font-display text-base font-bold text-foreground">Profil Akun</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Email terdaftar: <strong className="text-foreground">{user?.email}</strong>
        </p>
        <form onSubmit={handleSaveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-name" className="mb-1 block text-xs text-muted-foreground">
              Nama Tampilan
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nama panggilanmu"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="prof-cur" className="mb-1 block text-xs text-muted-foreground">
              Mata Uang Utama
            </label>
            <select
              id="prof-cur"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className={inputClass}
            >
              <option value="IDR">IDR — Rupiah Indonesia</option>
              <option value="USD">USD — US Dollar</option>
              <option value="SGD">SGD — Singapore Dollar</option>
              <option value="MYR">MYR — Malaysian Ringgit</option>
            </select>
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button
              type="submit"
              disabled={profileSaving}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2 text-sm font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
            >
              {profileSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Perubahan
            </button>
            {profileSaved && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-positive">
                <Check className="h-4 w-4" />
                Tersimpan
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Devices & Login / Registration Regions */}
      <DevicesListCard />

      {/* Categories */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <h2 className="font-display text-base font-bold text-foreground">Kategori Kustom</h2>
        <form onSubmit={handleAddCategory} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nama kategori baru..."
            className={`${inputClass} flex-1`}
          />
          <select
            value={catKind}
            onChange={(e) => setCatKind(e.target.value as "expense" | "income")}
            className={`${inputClass} sm:w-40`}
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
          <input
            type="color"
            aria-label="Warna kategori"
            value={catColor}
            onChange={(e) => setCatColor(e.target.value)}
            className="h-11 w-14 cursor-pointer rounded-xl border border-border bg-background p-1"
          />
          <button
            type="submit"
            disabled={catSaving}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-nusa-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-nusa-primarydark disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah
          </button>
        </form>

        <div className="mt-5 flex flex-wrap gap-2">
          {data.categories.map((cat) => (
            <span
              key={cat.id}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: cat.color ?? "#075C43" }}
              />
              {cat.name}
              <span className="text-[10px] text-muted-foreground">
                ({cat.kind === "income" ? "Masuk" : "Keluar"})
              </span>
              {!cat.is_default && (
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  aria-label={`Hapus kategori ${cat.name}`}
                  className="text-muted-foreground hover:text-negative"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>
      </section>

      {/* Notifications */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Bell className="h-4 w-4 text-brand" />
            Notifikasi In-App
          </h2>
          {data.notifications.some((n) => !n.is_read) && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Tandai semua dibaca
            </button>
          )}
        </div>
        {data.notifications.length === 0 ? (
          <p className="mt-4 text-xs text-muted-foreground">Belum ada notifikasi.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {data.notifications.map((n) => (
              <li key={n.id} className="py-3">
                <p className={`text-sm ${n.is_read ? "text-foreground" : "font-bold text-foreground"}`}>
                  {n.title}
                </p>
                {n.body && <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p>}
                <p className="mt-1 text-[11px] text-muted-foreground/80">
                  {formatDateTimeId(n.created_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Danger Zone */}
      <section className="rounded-3xl border border-red-500/30 bg-red-500/5 p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-negative">
          <ShieldAlert className="h-5 w-5" />
          Hapus Akun Permanen
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Tindakan ini menghapus seluruh akun, transaksi, budget, tujuan keuangan, dan profil dari
          server NUSARTA secara permanen. Tidak dapat dibatalkan.
        </p>
        <form onSubmit={handleDeleteAccount} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            type="password"
            required
            value={delPassword}
            onChange={(e) => setDelPassword(e.target.value)}
            placeholder="Masukkan kata sandi saat ini"
            className={inputClass}
          />
          <input
            type="text"
            required
            value={delConfirm}
            onChange={(e) => setDelConfirm(e.target.value)}
            placeholder='Ketik "HAPUS" untuk konfirmasi'
            className={inputClass}
          />
          {delError && <p className="text-xs text-negative sm:col-span-2">{delError}</p>}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={delLoading}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-negative px-5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {delLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Hapus Akun Saya Secara Permanen
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
