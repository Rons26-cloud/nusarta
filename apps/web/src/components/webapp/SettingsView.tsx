"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  Check,
  Globe,
  Loader2,
  Mail,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import {
  createCategory,
  deleteCategory,
  deleteMyAccountWithPassword,
  formatDateTimeId,
  formatIdr,
  markAllNotificationsRead,
  updateProfile,
} from "@/lib/finance-api";
import {
  WORLD_LANGUAGES,
  getAllWorldCountries,
  getAllWorldCurrencies,
  type AppLanguageCode,
} from "@/lib/global-locale";
import {
  computeUpcomingDueAlerts,
  loadReminderPrefs,
  loadUserLocalBillsAndDebts,
  saveReminderPrefs,
  sendBrowserReminderNotification,
  type ReminderPrefs,
} from "@/lib/reminder-engine";
import { getSupabaseClient } from "@/lib/supabase";
import { DevicesListCard } from "./DevicesListCard";
import { useWorkspace } from "./WorkspaceContext";

export function SettingsView() {
  const { user, data, refresh, localePrefs, updateLocalePrefs, pinConfigured } = useWorkspace();

  // Profile form
  const [displayName, setDisplayName] = useState(data.profile?.display_name ?? "");
  const [currency, setCurrency] = useState(localePrefs.currency || data.profile?.currency_code || "IDR");
  const [country, setCountry] = useState(localePrefs.country || data.profile?.country_code || "ID");
  const [language, setLanguage] = useState<AppLanguageCode>(
    (localePrefs.language || data.profile?.language_code || "id") as AppLanguageCode,
  );
  const [currencyFilter, setCurrencyFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    setCurrency(localePrefs.currency);
    setCountry(localePrefs.country);
    setLanguage(localePrefs.language);
  }, [localePrefs.currency, localePrefs.country, localePrefs.language]);

  const allCurrencies = useMemo(() => getAllWorldCurrencies(language), [language]);
  const allCountries = useMemo(() => getAllWorldCountries(language), [language]);

  const filteredCurrencies = useMemo(() => {
    const q = currencyFilter.trim().toLowerCase();
    if (!q) return allCurrencies;
    return allCurrencies.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q),
    );
  }, [allCurrencies, currencyFilter]);

  const filteredCountries = useMemo(() => {
    const q = countryFilter.trim().toLowerCase();
    if (!q) return allCountries;
    return allCountries.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.defaultCurrency.toLowerCase().includes(q),
    );
  }, [allCountries, countryFilter]);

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

  // Daily & H-1 bill reminders
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPrefs>(() => loadReminderPrefs());
  const [notifPerm, setNotifPerm] = useState<string>("default");
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);

  useEffect(() => {
    setReminderPrefs(loadReminderPrefs());
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPerm(window.Notification.permission);
    } else {
      setNotifPerm("unsupported");
    }
  }, []);

  const upcomingAlerts = useMemo(() => {
    const { recurring, debts } = loadUserLocalBillsAndDebts(user?.id);
    return computeUpcomingDueAlerts(recurring, debts);
  }, [user?.id]);

  async function handleEnableDeviceReminders() {
    setReminderStatus(null);
    if (typeof window === "undefined" || !("Notification" in window)) {
      setReminderStatus("Browser perangkat ini tidak mendukung notifikasi sistem; pengingat tetap tampil di dalam aplikasi.");
      return;
    }
    const perm = await window.Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === "granted") {
      sendBrowserReminderNotification(
        "Pengingat NUSARTA Aktif",
        "Kamu akan mendapat pengingat lembut harian & tagihan H-1 langsung di perangkat ini.",
      );
      setReminderStatus("Notifikasi perangkat aktif & notifikasi tes berhasil dikirim!");
    } else {
      setReminderStatus("Izin notifikasi ditolak browser. Pengingat tetap tampil di banner dalam aplikasi.");
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !user) return;
    setProfileSaving(true);
    setProfileSaved(false);
    try {
      await updateLocalePrefs({
        currency,
        country,
        language,
      });
      await updateProfile(client, user.id, {
        display_name: displayName,
        currency_code: currency,
        country_code: country,
        language_code: language,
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
    "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none transition-colors focus:border-brand";

  const activeAccountCount = data.accounts.filter((a) => !a.is_archived).length;
  const resolvedName =
    displayName.trim() ||
    data.profile?.display_name?.trim() ||
    user?.email?.split("@")[0] ||
    "Pengguna NUSARTA";
  const initials = resolvedName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "NU";

  return (
    <div className="space-y-6">
      {/* Professional Account Profile Banner */}
      <section className="rounded-3xl border border-nusa-gold/25 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-nusa-gold/40 bg-nusa-gold/20 font-display text-lg font-extrabold text-nusa-goldlight shadow-inner">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-nusa-goldlight">
                Akun NUSARTA
              </p>
              <h1 className="truncate font-display text-xl font-bold text-white sm:text-2xl">
                {resolvedName}
              </h1>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#CFE0D7]">
                <Mail className="h-3.5 w-3.5 shrink-0 text-nusa-goldlight" />
                <span className="truncate">{user?.email ?? "-"}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-center sm:text-left">
              <p className="flex items-center justify-center gap-1 text-[10px] font-medium text-[#CFE0D7] sm:justify-start">
                <Wallet className="h-3 w-3 text-nusa-goldlight" />
                Rekening
              </p>
              <p className="mt-0.5 font-display text-sm font-bold text-white tabular-nums">
                {activeAccountCount} Aktif
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-center sm:text-left">
              <p className="flex items-center justify-center gap-1 text-[10px] font-medium text-[#CFE0D7] sm:justify-start">
                <Globe className="h-3 w-3 text-nusa-goldlight" />
                Regional
              </p>
              <p className="mt-0.5 font-display text-sm font-bold uppercase text-white">
                {currency} · {language}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-center sm:text-left">
              <p className="flex items-center justify-center gap-1 text-[10px] font-medium text-[#CFE0D7] sm:justify-start">
                <ShieldCheck className="h-3 w-3 text-nusa-goldlight" />
                Keamanan
              </p>
              <p className="mt-0.5 font-display text-sm font-bold text-white">
                {pinConfigured ? "PIN Aktif" : "Standar"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Profile & Regional Preferences */}
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-border pb-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
            <User className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-foreground">
              Identitas &amp; Preferensi Global
            </h2>
            <p className="text-xs text-muted-foreground">
              Sesuaikan nama tampilan, bahasa aplikasi (17 bahasa), negara, dan mata uang utama.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="prof-name" className="block text-xs font-semibold text-foreground">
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
          <div className="space-y-1.5">
            <label htmlFor="prof-lang" className="block text-xs font-semibold text-foreground">
              Bahasa Aplikasi (17 Bahasa Dunia)
            </label>
            <select
              id="prof-lang"
              data-no-translate="true"
              value={language}
              onChange={(e) => {
                const nextLang = e.target.value as AppLanguageCode;
                setLanguage(nextLang);
                updateLocalePrefs({ language: nextLang });
              }}
              className={inputClass}
            >
              {WORLD_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.code.toUpperCase()} — {lang.nativeName} ({lang.englishName})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2 rounded-2xl border border-border/80 bg-muted/30 p-3.5">
            <label htmlFor="prof-country" className="block text-xs font-semibold text-foreground">
              Negara (195+ Negara)
            </label>
            <input
              type="text"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              placeholder="Cari negara (Indonesia, Japan, USA...)"
              className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-brand"
            />
            <select
              id="prof-country"
              data-no-translate="true"
              value={country}
              onChange={(e) => {
                const nextCode = e.target.value;
                setCountry(nextCode);
                const matched = allCountries.find((c) => c.code === nextCode);
                if (matched) {
                  setCurrency(matched.defaultCurrency);
                  setLanguage(matched.defaultLanguage);
                  updateLocalePrefs({
                    country: nextCode,
                    currency: matched.defaultCurrency,
                    language: matched.defaultLanguage,
                  });
                } else {
                  updateLocalePrefs({ country: nextCode });
                }
              }}
              className={inputClass}
            >
              {filteredCountries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name} ({c.defaultCurrency})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2 rounded-2xl border border-border/80 bg-muted/30 p-3.5">
            <label htmlFor="prof-cur" className="block text-xs font-semibold text-foreground">
              Mata Uang Utama (160+ ISO-4217)
            </label>
            <input
              type="text"
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              placeholder="Cari mata uang (IDR, USD, EUR, JPY...)"
              className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-brand"
            />
            <select
              id="prof-cur"
              data-no-translate="true"
              value={currency}
              onChange={(e) => {
                const nextCur = e.target.value;
                setCurrency(nextCur);
                updateLocalePrefs({ currency: nextCur });
              }}
              className={inputClass}
            >
              {filteredCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol}) — {c.name}
                </option>
              ))}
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
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-border pb-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
            <Tag className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-foreground">Kategori Kustom</h2>
            <p className="text-xs text-muted-foreground">
              Tambahkan kategori pemasukan atau pengeluaran sesuai kebutuhanmu.
            </p>
          </div>
        </div>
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

      {/* Daily Reminder & H-1 Due Bill Alerts */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <BellRing className="h-4 w-4 text-brand" />
              Pengingat Harian &amp; Tagihan H-1
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Pengingat lembut agar tidak lupa mencatat pengeluaran harian dan notifikasi H-1 sebelum
              tagihan rutin atau hutang jatuh tempo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleEnableDeviceReminders()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
          >
            <Bell className="h-3.5 w-3.5" />
            {notifPerm === "granted" ? "Kirim Notifikasi Tes" : "Aktifkan Notifikasi Perangkat"}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5">
            <div>
              <p className="text-xs font-bold text-foreground">Pengingat Catat Harian</p>
              <p className="text-[11px] text-muted-foreground">
                Jika belum ada transaksi hari ini pada jam pilihan
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                aria-label="Jam pengingat harian"
                value={reminderPrefs.dailyTime}
                onChange={(e) => {
                  const updated = saveReminderPrefs({ dailyTime: e.target.value });
                  setReminderPrefs(updated);
                }}
                className="rounded-lg border border-border bg-card px-2 py-1 text-xs text-foreground"
              />
              <button
                type="button"
                role="switch"
                aria-checked={reminderPrefs.dailyEnabled}
                onClick={() => {
                  const updated = saveReminderPrefs({ dailyEnabled: !reminderPrefs.dailyEnabled });
                  setReminderPrefs(updated);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                  reminderPrefs.dailyEnabled
                    ? "bg-nusa-primary text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {reminderPrefs.dailyEnabled ? "Aktif" : "Nonaktif"}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5">
            <div>
              <p className="text-xs font-bold text-foreground">Pengingat Tagihan H-1 &amp; H-0</p>
              <p className="text-[11px] text-muted-foreground">
                Peringatan otomatis 1 hari sebelum tagihan rutin &amp; hutang jatuh tempo
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminderPrefs.billAlertsEnabled}
              onClick={() => {
                const updated = saveReminderPrefs({
                  billAlertsEnabled: !reminderPrefs.billAlertsEnabled,
                });
                setReminderPrefs(updated);
              }}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                reminderPrefs.billAlertsEnabled
                  ? "bg-nusa-primary text-white"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {reminderPrefs.billAlertsEnabled ? "Aktif" : "Nonaktif"}
            </button>
          </div>
        </div>

        {reminderStatus && (
          <p className="mt-3 rounded-xl bg-nusa-primary/10 px-3 py-2 text-xs font-medium text-brand">
            {reminderStatus}
          </p>
        )}

        {upcomingAlerts.length > 0 && (
          <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
              Tagihan &amp; Jadwal Mendekati Jatuh Tempo ({upcomingAlerts.length})
            </p>
            <ul className="mt-2 space-y-1.5 text-xs">
              {upcomingAlerts.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-foreground">
                    {a.title} · <span className="text-amber-700 dark:text-amber-300">{a.urgencyLabel}</span>
                  </span>
                  <span className="shrink-0 font-bold text-foreground">{formatIdr(a.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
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
