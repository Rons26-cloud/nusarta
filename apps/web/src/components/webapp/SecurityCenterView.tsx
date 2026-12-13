"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  EyeOff,
  Fingerprint,
  Flag,
  Laptop,
  Lock,
  LogOut,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import { formatDateTimeId, registerCurrentWebDevice } from "@/lib/finance-api";
import {
  clearPinAndSecurity,
  disableBiometric,
  enableBiometric,
  getAutoLockMinutes,
  getOrCreateWebDeviceId,
  isBiometricEnabled,
  isBiometricSupported,
  isPinConfigured,
  isValidPinFormat,
  setAutoLockMinutes,
  setupPin,
} from "@/lib/pin-lock";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

export function SecurityCenterView() {
  const {
    user,
    data,
    lockNow,
    refresh,
    refreshPinStatus,
    privacyCurtainEnabled,
    setPrivacyCurtainEnabled,
    signOutAllDevices,
  } = useWorkspace();
  const [pinSet, setPinSet] = useState(() => isPinConfigured());
  const [revokingAll, setRevokingAll] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [autoLockMin, setAutoLockMin] = useState(() => getAutoLockMinutes());
  const [bioSupported, setBioSupported] = useState(false);
  const [bioActive, setBioActive] = useState(() => isBiometricEnabled());
  const [bioMessage, setBioMessage] = useState<string | null>(null);
  const [currentDeviceId] = useState(() => getOrCreateWebDeviceId());

  useEffect(() => {
    void isBiometricSupported().then(setBioSupported);
  }, []);

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    setPinError(null);
    setPinMessage(null);
    if (!isValidPinFormat(newPin)) {
      setPinError("PIN harus tepat 6 digit angka.");
      return;
    }
    if (newPin !== confirmPin) {
      setPinError("Konfirmasi PIN tidak sama.");
      return;
    }
    try {
      await setupPin(newPin);
      setPinSet(true);
      refreshPinStatus();
      setNewPin("");
      setConfirmPin("");
      setPinMessage("PIN 6 digit berhasil disimpan (PBKDF2-SHA256 + salt).");
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "Gagal menyimpan PIN.");
    }
  }

  function handleDisablePin() {
    if (!window.confirm("Nonaktifkan PIN 6 digit dan biometrik pada browser ini?")) return;
    clearPinAndSecurity();
    setPinSet(false);
    setBioActive(false);
    refreshPinStatus();
    setPinMessage("PIN lokal telah dinonaktifkan.");
  }

  function handleAutoLockChange(minutes: number) {
    setAutoLockMin(minutes);
    setAutoLockMinutes(minutes);
  }

  async function handleToggleBiometric() {
    setBioMessage(null);
    if (bioActive) {
      disableBiometric();
      setBioActive(false);
      setBioMessage("Buka dengan biometrik dinonaktifkan.");
      return;
    }
    if (!pinSet) {
      setBioMessage("Aktifkan PIN 6 digit terlebih dahulu sebelum mengaktifkan biometrik.");
      return;
    }
    if (!user) return;
    try {
      await enableBiometric(user.id, user.email ?? "user@nusarta");
      setBioActive(true);
      setBioMessage("Biometrik perangkat berhasil diaktifkan!");
      const client = getSupabaseClient();
      if (client) {
        await registerCurrentWebDevice(client, user.id);
        await refresh();
      }
    } catch (err) {
      setBioMessage(
        err instanceof Error ? err.message : "Gagal mengaktifkan biometrik di perangkat ini.",
      );
    }
  }

  const securityChecks = [
    { label: "TLS 1.3 + Edge WAF + Supabase RLS Aktif", done: true },
    { label: "PIN 6 Digit (PBKDF2-SHA256 100.000 iterasi)", done: pinSet },
    { label: "Kunci Otomatis ≤ 5 Menit", done: pinSet && autoLockMin > 0 && autoLockMin <= 5 },
    { label: "Tirai Privasi Layar (Anti-Intip Pindah Tab)", done: privacyCurtainEnabled },
    { label: "Biometrik Perangkat (WebAuthn)", done: bioActive },
  ];
  const securityScore = Math.round(
    (securityChecks.filter((c) => c.done).length / securityChecks.length) * 100,
  );

  async function handleRevokeAllSessions() {
    if (
      !window.confirm(
        "Cabut SEMUA sesi login di seluruh HP dan browser lain? Kamu harus masuk kembali di semua perangkat.",
      )
    ) {
      return;
    }
    setRevokingAll(true);
    try {
      await signOutAllDevices();
    } finally {
      setRevokingAll(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand";

  return (
    <div className="space-y-6">
      {/* Banking-Grade Security Posture Banner */}
      <section className="rounded-3xl border border-nusa-gold/30 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-6 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-nusa-gold/40 bg-nusa-gold/15 px-3 py-1 text-[11px] font-bold text-nusa-goldlight">
              <ShieldCheck className="h-3.5 w-3.5" />
              Keamanan Tingkat Perbankan · OWASP ASVS &amp; RLS
            </span>
            <h2 className="mt-2.5 font-display text-xl font-extrabold text-white">
              Skor Perlindungan Akun: {securityScore}%
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#CFE0D7]">
              Dilindungi Edge WAF (SQLi/XSS/Scanner/CVE Shield), enkripsi TLS 1.3 + HSTS Preload,
              audit log tidak dapat dihapus, kunci PIN PBKDF2-SHA256, dan sinkronisasi logout
              lintas tab secara instan.
            </p>
          </div>
          <button
            type="button"
            disabled={revokingAll}
            onClick={() => void handleRevokeAllSessions()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-300/40 bg-red-500/20 px-4 py-2.5 text-xs font-bold text-red-100 transition-colors hover:bg-red-500/35 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {revokingAll ? "Mencabut Semua Sesi..." : "Cabut Semua Sesi (Semua Perangkat)"}
          </button>
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-nusa-gold transition-all duration-300"
            style={{ width: `${securityScore}%` }}
          />
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {securityChecks.map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs"
            >
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${item.done ? "text-[#7ADFA8]" : "text-white/30"}`}
              />
              <span className={item.done ? "text-white" : "text-white/60"}>{item.label}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/20 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <EyeOff className="h-4 w-4 shrink-0 text-nusa-goldlight" />
            <div>
              <p className="text-xs font-bold text-white">Tirai Privasi Layar (Anti-Intip)</p>
              <p className="text-[11px] text-[#B7CBBF]">
                Otomatis memburamkan saldo saat kamu berpindah tab atau jendela browser tidak aktif.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={privacyCurtainEnabled}
            onClick={() => setPrivacyCurtainEnabled(!privacyCurtainEnabled)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              privacyCurtainEnabled ? "bg-nusa-gold" : "bg-white/25"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-nusa-deepest shadow transition-transform ${
                privacyCurtainEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </section>

      {/* PIN 6 Digit + Biometric */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Lock className="h-4 w-4 text-brand" />
              PIN 6 Digit &amp; Auto-Lock
            </h2>
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                pinSet ? "bg-positive/15 text-positive" : "bg-muted text-muted-foreground"
              }`}
            >
              {pinSet ? "Aktif" : "Belum Aktif"}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Kunci ruang kerja NUSARTA dengan PIN 6 digit (di-hash PBKDF2-SHA256 + salt, proteksi
            lockout 5 kali gagal).
          </p>

          <form onSubmit={handleSavePin} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={pinSet ? "PIN baru (6 digit)" : "Buat PIN 6 digit"}
                className={inputClass}
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Ulangi PIN"
                className={inputClass}
              />
            </div>

            {pinError && <p className="text-xs text-negative">{pinError}</p>}
            {pinMessage && (
              <p className="flex items-center gap-1 text-xs font-medium text-positive">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {pinMessage}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight"
              >
                {pinSet ? "Ubah PIN" : "Aktifkan PIN 6 Digit"}
              </button>
              {pinSet && (
                <>
                  <button
                    type="button"
                    onClick={lockNow}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:border-brand"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Kunci Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={handleDisablePin}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-negative hover:bg-negative/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Nonaktifkan
                  </button>
                </>
              )}
            </div>
          </form>

          <div className="mt-5 border-t border-border pt-4">
            <label htmlFor="autolock-min" className="mb-1.5 block text-xs text-muted-foreground">
              Kunci Otomatis (Auto-Lock)
            </label>
            <select
              id="autolock-min"
              value={autoLockMin}
              onChange={(e) => handleAutoLockChange(Number(e.target.value))}
              className={inputClass}
            >
              <option value={1}>Setelah 1 menit tidak aktif</option>
              <option value={5}>Setelah 5 menit tidak aktif (Rekomendasi)</option>
              <option value={15}>Setelah 15 menit tidak aktif</option>
              <option value={30}>Setelah 30 menit tidak aktif</option>
              <option value={0}>Nonaktif (kunci manual saja)</option>
            </select>
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Fingerprint className="h-4 w-4 text-brand" />
              Buka dengan Biometrik
            </h2>
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                bioActive ? "bg-positive/15 text-positive" : "bg-muted text-muted-foreground"
              }`}
            >
              {bioActive ? "Aktif" : "Nonaktif"}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Gunakan sidik jari, Face ID, atau Windows Hello (WebAuthn Platform Authenticator) untuk
            membuka kunci aplikasi lebih cepat. Jika biometrik gagal, PIN 6 digit selalu tersedia
            sebagai cadangan.
          </p>

          <div className="mt-5 rounded-2xl border border-border bg-background p-4 text-xs">
            <p className="font-semibold text-foreground">
              Status dukungan perangkat:{" "}
              <span className={bioSupported ? "text-positive" : "text-muted-foreground"}>
                {bioSupported ? "Didukung (WebAuthn tersedia)" : "Tidak terdeteksi di browser ini"}
              </span>
            </p>
            {bioMessage && <p className="mt-2 text-muted-foreground">{bioMessage}</p>}
            <button
              type="button"
              disabled={!bioSupported && !bioActive}
              onClick={() => void handleToggleBiometric()}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand/40 bg-nusa-primary/10 px-4 py-2 text-xs font-semibold text-brand hover:bg-nusa-primary/15 disabled:opacity-40"
            >
              <Fingerprint className="h-4 w-4" />
              {bioActive ? "Nonaktifkan Biometrik" : "Aktifkan Biometrik Perangkat"}
            </button>
          </div>
        </section>
      </div>

      {/* Devices */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
          <Laptop className="h-4 w-4 text-brand" />
          Perangkat Terdaftar ({data.devices.length})
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Perangkat Android &amp; Web yang tercatat di tabel <code className="rounded bg-muted px-1">public.devices</code>.
        </p>

        {data.devices.length === 0 ? (
          <p className="mt-4 text-xs text-muted-foreground">Belum ada perangkat tercatat.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {data.devices.map((dev) => {
              const isCurrent = dev.device_identifier === currentDeviceId;
              return (
                <li key={dev.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-brand">
                      {dev.platform === "web" ? (
                        <Laptop className="h-4 w-4" />
                      ) : (
                        <Smartphone className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                        {dev.device_name || `Perangkat ${dev.platform}`}
                        {isCurrent && (
                          <span className="rounded-full bg-positive/15 px-2 py-0.5 text-[10px] font-bold text-positive">
                            Perangkat ini
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Platform: {dev.platform} · Versi: {dev.app_version ?? "-"} · Terakhir aktif{" "}
                        {formatDateTimeId(dev.last_seen_at)}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Feature Flags + Security/Audit Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Flag className="h-4 w-4 text-brand" />
            Gerbang Fitur (Feature Flags)
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Dikendalikan dari server Supabase (<code className="rounded bg-muted px-1">public.feature_flags</code>).
          </p>
          <ul className="mt-4 divide-y divide-border">
            {data.featureFlags.map((flag) => (
              <li key={flag.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-foreground">{flag.id}</p>
                  {flag.description && (
                    <p className="text-muted-foreground">{flag.description}</p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    flag.enabled
                      ? "bg-positive/15 text-positive"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {flag.enabled ? "ON" : "OFF"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Shield className="h-4 w-4 text-brand" />
            Audit &amp; Aktivitas Keamanan
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Catatan <code className="rounded bg-muted px-1">security_events</code> &amp;{" "}
            <code className="rounded bg-muted px-1">audit_events</code> akunmu.
          </p>
          {data.securityEvents.length === 0 && data.auditEvents.length === 0 ? (
            <div className="mt-5 flex items-center gap-2 rounded-2xl bg-muted/40 p-4 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-positive" />
              Tidak ada peringatan keamanan tercatat. Semua akses dilindungi RLS.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border text-xs">
              {data.securityEvents.map((ev) => (
                <li key={`sec-${ev.id}`} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-foreground">{ev.event_type}</p>
                    <p className="text-muted-foreground">Kategori: {ev.event_category}</p>
                  </div>
                  <span className="text-muted-foreground">{formatDateTimeId(ev.created_at)}</span>
                </li>
              ))}
              {data.auditEvents.map((ev) => (
                <li key={`aud-${ev.id}`} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-foreground">{ev.event_type}</p>
                    <p className="text-muted-foreground">Audit · {ev.event_category ?? "system"}</p>
                  </div>
                  <span className="text-muted-foreground">{formatDateTimeId(ev.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
