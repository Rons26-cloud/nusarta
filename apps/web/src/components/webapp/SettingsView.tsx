"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  AtSign,
  Bell,
  BellRing,
  Camera,
  Check,
  ChevronRight,
  Globe,
  Loader2,
  LogOut,
  Mail,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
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
  removeProfileAvatar,
  resolveProfileAvatarUrl,
  resolveProfileUsername,
  sanitizeUsername,
  updateProfile,
  uploadProfileAvatar,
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

type AccountPanelId =
  | "profile"
  | "regional"
  | "categories"
  | "reminders"
  | "notifications"
  | "devices"
  | "danger";

export function SettingsView() {
  const {
    user,
    data,
    refresh,
    localePrefs,
    updateLocalePrefs,
    pinConfigured,
    setActiveTab,
    signOut,
  } = useWorkspace();

  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Account Hub navigation (desktop shows list + active detail; mobile shows list -> detail)
  const [activePanel, setActivePanel] = useState<AccountPanelId>("profile");
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // Profile & Avatar state
  const [displayName, setDisplayName] = useState(
    data.profile?.display_name ??
      (typeof meta.display_name === "string" ? meta.display_name : "") ??
      "",
  );
  const [username, setUsername] = useState(() => resolveProfileUsername(data.profile, user));
  const [phone, setPhone] = useState(
    data.profile?.phone ?? (typeof meta.phone === "string" ? meta.phone : "") ?? "",
  );
  const [bio, setBio] = useState(
    data.profile?.bio ?? (typeof meta.bio === "string" ? meta.bio : "") ?? "",
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() =>
    resolveProfileAvatarUrl(getSupabaseClient(), data.profile, user),
  );
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);
  const [avatarErr, setAvatarErr] = useState<string | null>(null);

  // Global locale state
  const [currency, setCurrency] = useState(
    localePrefs.currency || data.profile?.currency_code || "IDR",
  );
  const [country, setCountry] = useState(localePrefs.country || data.profile?.country_code || "ID");
  const [language, setLanguage] = useState<AppLanguageCode>(
    (localePrefs.language || data.profile?.language_code || "id") as AppLanguageCode,
  );
  const [currencyFilter, setCurrencyFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    setCurrency(localePrefs.currency);
    setCountry(localePrefs.country);
    setLanguage(localePrefs.language);
  }, [localePrefs.currency, localePrefs.country, localePrefs.language]);

  useEffect(() => {
    setAvatarUrl(resolveProfileAvatarUrl(getSupabaseClient(), data.profile, user));
    if (data.profile?.display_name) setDisplayName(data.profile.display_name);
    if (data.profile?.username) setUsername(sanitizeUsername(data.profile.username));
    if (data.profile?.phone) setPhone(data.profile.phone);
    if (data.profile?.bio) setBio(data.profile.bio);
  }, [data.profile, user]);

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

  // Categories
  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<"expense" | "income">("expense");
  const [catColor, setCatColor] = useState("#075C43");
  const [catSaving, setCatSaving] = useState(false);

  // Daily & H-1 reminders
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

  // Danger zone (delete account)
  const [delPassword, setDelPassword] = useState("");
  const [delConfirm, setDelConfirm] = useState("");
  const [delLoading, setDelLoading] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);

  async function handleAvatarFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    const client = getSupabaseClient();
    if (!client) return;

    setAvatarBusy(true);
    setAvatarErr(null);
    setAvatarMsg(null);
    try {
      const res = await uploadProfileAvatar(client, user.id, file);
      setAvatarUrl(res.avatarUrl);
      await refresh();
      setAvatarMsg("Foto profil berhasil diperbarui!");
    } catch (err) {
      setAvatarErr(err instanceof Error ? err.message : "Gagal mengunggah foto profil.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!user) return;
    const client = getSupabaseClient();
    if (!client) return;
    setAvatarBusy(true);
    setAvatarErr(null);
    setAvatarMsg(null);
    try {
      await removeProfileAvatar(client, user.id, data.profile?.avatar_path);
      setAvatarUrl(null);
      await refresh();
      setAvatarMsg("Foto profil dihapus.");
    } catch (err) {
      setAvatarErr(err instanceof Error ? err.message : "Gagal menghapus foto profil.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client || !user) return;
    setProfileSaving(true);
    setProfileSaved(false);
    setProfileError(null);
    try {
      const cleanUser = sanitizeUsername(username);
      setUsername(cleanUser);
      updateLocalePrefs({ currency, country, language });
      await updateProfile(client, user.id, {
        display_name: displayName,
        username: cleanUser,
        phone,
        bio,
        currency_code: currency,
        country_code: country,
        language_code: language,
      });
      await refresh();
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Gagal menyimpan profil.");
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

  async function handleEnableDeviceReminders() {
    setReminderStatus(null);
    if (typeof window === "undefined" || !("Notification" in window)) {
      setReminderStatus(
        "Browser perangkat ini tidak mendukung notifikasi sistem; pengingat tetap tampil di dalam aplikasi.",
      );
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
      setReminderStatus(
        "Izin notifikasi ditolak browser. Pengingat tetap tampil di banner dalam aplikasi.",
      );
    }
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

  function openPanel(id: AccountPanelId) {
    setActivePanel(id);
    setMobileDetailOpen(true);
  }

  const inputClass =
    "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none transition-colors focus:border-brand";

  const activeAccountCount = data.accounts.filter((a) => !a.is_archived).length;
  const unreadNotifCount = data.notifications.filter((n) => !n.is_read).length;
  const resolvedName =
    displayName.trim() ||
    data.profile?.display_name?.trim() ||
    user?.email?.split("@")[0] ||
    "Pengguna NUSARTA";
  const resolvedHandle = sanitizeUsername(username) || resolveProfileUsername(data.profile, user);
  const initials =
    resolvedName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "NU";

  return (
    <div className="space-y-6">
      {/* Hidden photo file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={(e) => void handleAvatarFileChange(e)}
        className="hidden"
        aria-label="Pilih foto profil"
      />

      {/* Modern Consumer-App Account Header with Interactive Avatar Upload */}
      <section className="rounded-3xl border border-nusa-gold/25 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative shrink-0">
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Ubah foto profil"
                title="Ketuk untuk mengubah foto profil"
                className="group relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-2 border-nusa-gold/60 bg-nusa-gold/20 font-display text-xl font-extrabold text-nusa-goldlight shadow-inner transition-transform hover:scale-105 disabled:opacity-60 sm:h-20 sm:w-20"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`Foto profil ${resolvedName}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                  {avatarBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin text-white" />
                  ) : (
                    <Camera className="h-5 w-5 text-white" />
                  )}
                </span>
              </button>
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Ganti foto profil"
                className="absolute -bottom-1.5 -right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#042A21] bg-nusa-gold text-nusa-deepest shadow-md transition-transform hover:scale-105"
              >
                {avatarBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-display text-xl font-bold text-white sm:text-2xl">
                  {resolvedName}
                </h1>
                <span
                  data-no-translate="true"
                  className="inline-flex items-center gap-0.5 rounded-full border border-nusa-gold/35 bg-nusa-gold/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-nusa-goldlight"
                >
                  @{resolvedHandle}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-[#CFE0D7]">
                <Mail className="h-3.5 w-3.5 shrink-0 text-nusa-goldlight" />
                <span className="truncate">{user?.email ?? "-"}</span>
              </p>
              {bio.trim() && (
                <p className="mt-1 line-clamp-1 text-xs text-[#B7CBBF]">{bio.trim()}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  <Camera className="h-3 w-3 text-nusa-goldlight" />
                  {avatarUrl ? "Ganti Foto" : "Unggah Foto"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    disabled={avatarBusy}
                    onClick={() => void handleRemoveAvatar()}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/20 px-2.5 py-1 text-[11px] font-medium text-[#FFACA6] hover:bg-black/35"
                  >
                    <Trash2 className="h-3 w-3" />
                    Hapus Foto
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-center sm:text-left">
              <p className="flex items-center justify-center gap-1 text-[10px] font-medium text-[#CFE0D7] sm:justify-start">
                <Wallet className="h-3 w-3 text-nusa-goldlight" />
                Rekening
              </p>
              <p className="mt-0.5 font-display text-sm font-bold tabular-nums text-white">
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

        {(avatarMsg || avatarErr) && (
          <p
            className={`mt-4 rounded-xl px-3.5 py-2 text-xs font-medium ${
              avatarErr
                ? "border border-red-400/40 bg-red-500/20 text-red-100"
                : "border border-nusa-gold/35 bg-nusa-gold/15 text-nusa-goldlight"
            }`}
          >
            {avatarErr ?? avatarMsg}
          </p>
        )}
      </section>

      {/* Account List Hub (Mobile: list -> detail; Desktop: 2-column Account List + Detail Panel) */}
      <div className="grid items-start gap-6 lg:grid-cols-[310px_1fr]">
        {/* Left: Structured Account Menu List (Daftar Akun seperti aplikasi modern) */}
        <nav
          aria-label="Daftar Menu Akun"
          className={`space-y-4 ${mobileDetailOpen ? "hidden lg:block" : "block"}`}
        >
          {/* Group 1: Akun & Profil */}
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
            <p className="border-b border-border/70 bg-muted/40 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Akun &amp; Profil
            </p>
            <div className="divide-y divide-border/70">
              {(
                [
                  {
                    id: "profile" as const,
                    icon: User,
                    title: "Edit Profil & Foto",
                    desc: `Nama, @${resolvedHandle}, HP & Bio`,
                  },
                  {
                    id: "regional" as const,
                    icon: Globe,
                    title: "Bahasa, Negara & Mata Uang",
                    desc: `${currency} · ${language.toUpperCase()} (17 Bahasa)`,
                  },
                  {
                    id: "categories" as const,
                    icon: Tag,
                    title: "Kategori Transaksi",
                    desc: `${data.categories.length} kategori tersedia`,
                  },
                ]
              ).map((row) => {
                const Icon = row.icon;
                const active = activePanel === row.id;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => openPanel(row.id)}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                      active
                        ? "bg-nusa-primary/10 text-brand"
                        : "text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          active
                            ? "bg-nusa-primary text-white"
                            : "bg-nusa-primary/10 text-brand"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{row.title}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {row.desc}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Group 2: Notifikasi & Pengingat */}
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
            <p className="border-b border-border/70 bg-muted/40 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Notifikasi &amp; Pengingat
            </p>
            <div className="divide-y divide-border/70">
              <button
                type="button"
                onClick={() => openPanel("reminders")}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                  activePanel === "reminders"
                    ? "bg-nusa-primary/10 text-brand"
                    : "text-foreground hover:bg-muted/60"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      activePanel === "reminders"
                        ? "bg-nusa-primary text-white"
                        : "bg-nusa-primary/10 text-brand"
                    }`}
                  >
                    <BellRing className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      Pengingat Harian &amp; H-1
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {reminderPrefs.dailyEnabled
                        ? `Aktif jam ${reminderPrefs.dailyTime}`
                        : "Atur jadwal pengingat"}
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>

              <button
                type="button"
                onClick={() => openPanel("notifications")}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                  activePanel === "notifications"
                    ? "bg-nusa-primary/10 text-brand"
                    : "text-foreground hover:bg-muted/60"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      activePanel === "notifications"
                        ? "bg-nusa-primary text-white"
                        : "bg-nusa-primary/10 text-brand"
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">Notifikasi In-App</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {unreadNotifCount > 0
                        ? `${unreadNotifCount} belum dibaca`
                        : "Semua sudah dibaca"}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {unreadNotifCount > 0 && (
                    <span className="rounded-full bg-nusa-gold px-2 py-0.5 text-[10px] font-extrabold text-nusa-deepest">
                      {unreadNotifCount}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </span>
              </button>
            </div>
          </div>

          {/* Group 3: Keamanan & Perangkat */}
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
            <p className="border-b border-border/70 bg-muted/40 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Keamanan &amp; Perangkat
            </p>
            <div className="divide-y divide-border/70">
              <button
                type="button"
                onClick={() => setActiveTab("security")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-foreground transition-colors hover:bg-muted/60"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/10 text-brand">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      Pusat Keamanan &amp; PIN
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {pinConfigured ? "PIN 6 digit & biometrik aktif" : "Pasang PIN 6 digit"}
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>

              <button
                type="button"
                onClick={() => openPanel("devices")}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                  activePanel === "devices"
                    ? "bg-nusa-primary/10 text-brand"
                    : "text-foreground hover:bg-muted/60"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      activePanel === "devices"
                        ? "bg-nusa-primary text-white"
                        : "bg-nusa-primary/10 text-brand"
                    }`}
                  >
                    <Smartphone className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      Perangkat &amp; Wilayah Login
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      Pantau semua perangkat aktif
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            </div>
          </div>

          {/* Group 4: Sesi & Zona Bahaya */}
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
            <div className="divide-y divide-border/70">
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-foreground transition-colors hover:bg-muted/60"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <LogOut className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold">Keluar dari Akun</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>

              <button
                type="button"
                onClick={() => openPanel("danger")}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                  activePanel === "danger"
                    ? "bg-red-500/10 text-negative"
                    : "text-negative hover:bg-red-500/5"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-negative">
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold">Hapus Akun Permanen</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-negative/70" />
              </button>
            </div>
          </div>
        </nav>

        {/* Right: Active Detail Panel */}
        <div className={`min-w-0 space-y-4 ${mobileDetailOpen ? "block" : "hidden lg:block"}`}>
          <button
            type="button"
            onClick={() => setMobileDetailOpen(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted lg:hidden"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Menu Akun
          </button>

          {/* Panel 1: Edit Profil & Foto */}
          {activePanel === "profile" && (
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-border pb-4">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                  <User className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Edit Profil &amp; Foto Akun
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Perbarui foto profil, nama tampilan, username (@), nomor HP, dan bio singkatmu.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="prof-name" className="block text-xs font-semibold text-foreground">
                    Nama Tampilan
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Rony Saputra"
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prof-username"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Nama Pengguna (Username)
                  </label>
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="prof-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                      placeholder="ronysaputra"
                      className={`${inputClass} pl-9 font-mono text-xs sm:text-sm`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="prof-phone"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Nomor HP / WhatsApp (Opsional)
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="prof-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0812xxxx"
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    Email Terdaftar
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user?.email ?? ""}
                    className={`${inputClass} cursor-not-allowed bg-muted/60 text-muted-foreground`}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="prof-bio" className="block text-xs font-semibold text-foreground">
                    Bio / Catatan Profil (Opsional)
                  </label>
                  <input
                    id="prof-bio"
                    type="text"
                    maxLength={140}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Contoh: Fokus nabung Dana Darurat & DP Rumah 2027"
                    className={inputClass}
                  />
                </div>

                {profileError && (
                  <p className="text-xs text-negative sm:col-span-2">{profileError}</p>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1 sm:col-span-2">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2 text-sm font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
                  >
                    {profileSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Simpan Perubahan Profil
                  </button>
                  {profileSaved && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-positive">
                      <Check className="h-4 w-4" />
                      Profil tersimpan &amp; tersinkronisasi
                    </span>
                  )}
                </div>
              </form>
            </section>
          )}

          {/* Panel 2: Bahasa, Negara & Mata Uang */}
          {activePanel === "regional" && (
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-border pb-4">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                  <Globe className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Bahasa, Negara &amp; Mata Uang Global
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Mendukung 17 bahasa dunia (termasuk Arab RTL), 195+ negara, dan 160+ mata uang.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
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

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 rounded-2xl border border-border/80 bg-muted/30 p-3.5">
                    <label
                      htmlFor="prof-country"
                      className="block text-xs font-semibold text-foreground"
                    >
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
                    <label
                      htmlFor="prof-cur"
                      className="block text-xs font-semibold text-foreground"
                    >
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
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2 text-sm font-bold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
                  >
                    {profileSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Simpan Preferensi Global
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
          )}

          {/* Panel 3: Kategori Transaksi */}
          {activePanel === "categories" && (
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-border pb-4">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                  <Tag className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Kategori Kustom
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Tambahkan kategori pemasukan atau pengeluaran sesuai gaya hidupmu.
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
          )}

          {/* Panel 4: Pengingat Harian & Tagihan H-1 */}
          {activePanel === "reminders" && (
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                    <BellRing className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Pengingat Harian &amp; Tagihan H-1
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Pengingat lembut agar tidak lupa mencatat pengeluaran &amp; tagihan jatuh tempo.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleEnableDeviceReminders()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-3.5 py-2 text-xs font-bold text-nusa-deepest hover:bg-nusa-goldlight"
                >
                  <Bell className="h-3.5 w-3.5" />
                  {notifPerm === "granted" ? "Kirim Notifikasi Tes" : "Aktifkan Notifikasi"}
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
                        const updated = saveReminderPrefs({
                          dailyEnabled: !reminderPrefs.dailyEnabled,
                        });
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
                    <p className="text-xs font-bold text-foreground">
                      Pengingat Tagihan H-1 &amp; H-0
                    </p>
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
                          {a.title} ·{" "}
                          <span className="text-amber-700 dark:text-amber-300">
                            {a.urgencyLabel}
                          </span>
                        </span>
                        <span className="shrink-0 font-bold tabular-nums text-foreground">
                          {formatIdr(a.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Panel 5: Notifikasi In-App */}
          {activePanel === "notifications" && (
            <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                    <Bell className="h-4 w-4" />
                  </span>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Notifikasi In-App
                  </h2>
                </div>
                {unreadNotifCount > 0 && (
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
                <ul className="mt-3 divide-y divide-border">
                  {data.notifications.map((n) => (
                    <li key={n.id} className="py-3">
                      <p
                        className={`text-sm ${
                          n.is_read ? "text-foreground" : "font-bold text-foreground"
                        }`}
                      >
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
          )}

          {/* Panel 6: Perangkat & Wilayah Login */}
          {activePanel === "devices" && <DevicesListCard />}

          {/* Panel 7: Danger Zone */}
          {activePanel === "danger" && (
            <section className="rounded-3xl border border-red-500/30 bg-red-500/5 p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-negative">
                <ShieldAlert className="h-5 w-5" />
                Hapus Akun Permanen
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Tindakan ini menghapus seluruh akun, transaksi, budget, tujuan keuangan, dan profil
                dari server NUSARTA secara permanen. Tidak dapat dibatalkan.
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
          )}
        </div>
      </div>
    </div>
  );
}
