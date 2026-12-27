"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  CheckCircle2,
  Delete,
  Eye,
  EyeOff,
  Fingerprint,
  HelpCircle,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { normalizeEmail, translateAuthError } from "@/components/auth/AuthShell";
import {
  clearPinAndSecurity,
  getLockoutRemainingSeconds,
  isBiometricEnabled,
  setupPin,
  unlockWithBiometric,
  verifyPin,
} from "@/lib/pin-lock";
import { isWeakPin } from "@/lib/security-guard";
import { getSupabaseClient } from "@/lib/supabase";

type OverlayMode = "unlock" | "forgot" | "setup";
type VerifyMethod = "password" | "otp";

export function PinLockOverlay({
  initialMode = "unlock",
  title = "NUSARTA Terkunci",
  subtitle = "Masukkan PIN 6 digit untuk membuka ruang kerja keuanganmu.",
  userEmail,
  allowSignOut = true,
  onUnlocked,
  onCancel,
  onSignOut,
}: {
  initialMode?: "unlock" | "setup";
  title?: string;
  subtitle?: string;
  userEmail?: string | null;
  allowSignOut?: boolean;
  onUnlocked: () => void;
  onCancel?: () => void;
  onSignOut?: () => void;
}) {
  const [mode, setMode] = useState<OverlayMode>(initialMode);

  // Unlock state
  const [digits, setDigits] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(() => getLockoutRemainingSeconds());
  const [checking, setChecking] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(() => isBiometricEnabled());

  // Setup new PIN state (2-step)
  const [setupStep, setSetupStep] = useState<"create" | "confirm">("create");
  const [firstPin, setFirstPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [setupSaving, setSetupSaving] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  // Forgot PIN verification state
  const [verifyMethod, setVerifyMethod] = useState<VerifyMethod>("password");
  const [accountPassword, setAccountPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotInfo, setForgotInfo] = useState<string | null>(null);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      const rem = getLockoutRemainingSeconds();
      setLockSeconds(rem);
      if (rem <= 0) setError(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  const submitPin = useCallback(
    async (candidate: string) => {
      setChecking(true);
      setError(null);
      try {
        const res = await verifyPin(candidate);
        if (res.ok) {
          setDigits("");
          onUnlocked();
          return;
        }
        setDigits("");
        if (res.lockoutSeconds > 0) {
          setLockSeconds(res.lockoutSeconds);
          setError(`Terlalu banyak percobaan salah. Coba lagi dalam ${res.lockoutSeconds} detik.`);
        } else {
          setError(`PIN salah. Sisa percobaan: ${res.remainingAttempts}.`);
        }
      } finally {
        setChecking(false);
      }
    },
    [onUnlocked],
  );

  const finalizeNewPin = useCallback(
    async (pinValue: string) => {
      setSetupSaving(true);
      setError(null);
      try {
        await setupPin(pinValue);
        setFirstPin("");
        setConfirmPin("");
        setSetupStep("create");
        onUnlocked();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal menyimpan PIN baru.");
        setConfirmPin("");
      } finally {
        setSetupSaving(false);
      }
    },
    [onUnlocked],
  );

  const pushDigit = useCallback(
    (d: string) => {
      if (mode === "unlock") {
        if (checking || lockSeconds > 0) return;
        setError(null);
        setDigits((prev) => {
          if (prev.length >= 6) return prev;
          const next = prev + d;
          if (next.length === 6) {
            void submitPin(next);
          }
          return next;
        });
        return;
      }

      if (mode === "setup") {
        if (setupSaving) return;
        setError(null);
        if (setupStep === "create") {
          setFirstPin((prev) => {
            if (prev.length >= 6) return prev;
            const next = prev + d;
            if (next.length === 6) {
              if (isWeakPin(next)) {
                setError("PIN terlalu mudah ditebak (contoh: 123456 atau 000000). Gunakan kombinasi angka yang lebih aman.");
                return "";
              }
              setSetupStep("confirm");
            }
            return next;
          });
        } else {
          setConfirmPin((prev) => {
            if (prev.length >= 6) return prev;
            const next = prev + d;
            if (next.length === 6) {
              if (next !== firstPin) {
                setError("Konfirmasi PIN tidak sama. Ulangi 6 digit PIN barumu.");
                return "";
              }
              void finalizeNewPin(next);
            }
            return next;
          });
        }
      }
    },
    [mode, checking, lockSeconds, submitPin, setupSaving, setupStep, firstPin, finalizeNewPin],
  );

  const popDigit = useCallback(() => {
    if (mode === "unlock") {
      if (checking) return;
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    if (mode === "setup") {
      if (setupSaving) return;
      if (setupStep === "create") {
        setFirstPin((prev) => prev.slice(0, -1));
      } else {
        setConfirmPin((prev) => prev.slice(0, -1));
      }
    }
  }, [mode, checking, setupSaving, setupStep]);

  useEffect(() => {
    if (mode === "forgot") return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key >= "0" && e.key <= "9") {
        pushDigit(e.key);
      } else if (e.key === "Backspace") {
        popDigit();
      } else if (e.key === "Escape" && onCancel) {
        onCancel();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, pushDigit, popDigit, onCancel]);

  async function handleBiometric() {
    setError(null);
    try {
      const ok = await unlockWithBiometric();
      if (ok) {
        onUnlocked();
      } else {
        setError("Verifikasi biometrik tidak berhasil. Gunakan PIN 6 digit.");
      }
    } catch {
      setError("Biometrik dibatalkan atau gagal. Silakan masukkan PIN 6 digit.");
    }
  }

  function enterSetupAfterVerified() {
    clearPinAndSecurity();
    setBioEnabled(false);
    setLockSeconds(0);
    setDigits("");
    setFirstPin("");
    setConfirmPin("");
    setSetupStep("create");
    setError(null);
    setAccountPassword("");
    setOtpCode("");
    setResetNotice("Identitas terverifikasi. PIN lama sudah dihapus — buat PIN 6 digit baru sekarang.");
    setMode("setup");
  }

  async function handleVerifyByPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setForgotInfo(null);
    const cleanEmail = normalizeEmail(userEmail ?? "");
    if (!cleanEmail) {
      setError("Email akun tidak ditemukan. Silakan keluar dan masuk ulang.");
      return;
    }
    if (accountPassword.length < 6) {
      setError("Masukkan kata sandi akun (minimal 6 karakter).");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Layanan keamanan sedang tidak tersedia. Muat ulang halaman lalu coba lagi.");
      return;
    }
    setForgotLoading(true);
    try {
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: accountPassword,
      });
      if (signErr) {
        setError("Kata sandi akun salah. Periksa kembali atau gunakan metode Kode OTP Email.");
        return;
      }
      enterSetupAfterVerified();
    } catch {
      setError("Gagal memverifikasi kata sandi. Periksa koneksi internet kamu.");
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleSendResetPinOtp() {
    if (otpCooldown > 0 || forgotLoading) return;
    setError(null);
    setForgotInfo(null);
    const cleanEmail = normalizeEmail(userEmail ?? "");
    if (!cleanEmail) {
      setError("Email akun tidak ditemukan. Silakan keluar dan masuk ulang.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Layanan keamanan sedang tidak tersedia. Muat ulang halaman lalu coba lagi.");
      return;
    }
    setForgotLoading(true);
    try {
      const { error: sendErr } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      if (sendErr) {
        setError(translateAuthError(sendErr));
        return;
      }
      setOtpSent(true);
      setOtpCooldown(60);
      setForgotInfo(`Kode OTP 6 digit telah dikirim ke ${cleanEmail}. Cek kotak masuk atau spam.`);
    } catch {
      setError("Gagal mengirim kode verifikasi. Periksa koneksi internet kamu.");
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleVerifyResetPinOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanEmail = normalizeEmail(userEmail ?? "");
    const token = otpCode.replace(/\D/g, "");
    if (!cleanEmail || token.length < 6 || token.length > 8) {
      setError("Masukkan 6 hingga 8 digit kode OTP dari email kamu.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Layanan keamanan sedang tidak tersedia. Muat ulang halaman lalu coba lagi.");
      return;
    }
    setForgotLoading(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token,
        type: "recovery",
      });
      if (verifyErr) {
        setError(translateAuthError(verifyErr));
        return;
      }
      enterSetupAfterVerified();
    } catch {
      setError("Verifikasi OTP gagal. Periksa koneksi internet kamu.");
    } finally {
      setForgotLoading(false);
    }
  }

  const activeDigits =
    mode === "unlock" ? digits : setupStep === "create" ? firstPin : confirmPin;
  const keypadDisabled =
    mode === "unlock" ? checking || lockSeconds > 0 : setupSaving;

  const heading =
    mode === "forgot"
      ? "Reset PIN Lupa"
      : mode === "setup"
        ? setupStep === "create"
          ? "Buat PIN 6 Digit Baru"
          : "Konfirmasi PIN Baru"
        : title;

  const subheading =
    mode === "forgot"
      ? "Verifikasi kepemilikan akunmu terlebih dahulu sebelum menghapus PIN lama dan membuat PIN baru."
      : mode === "setup"
        ? setupStep === "create"
          ? "Masukkan 6 digit angka yang mudah kamu ingat namun aman."
          : "Masukkan 6 digit PIN baru sekali lagi untuk konfirmasi."
        : subtitle;

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm text-white placeholder:text-[#8AA598] outline-none transition-colors focus:border-nusa-gold";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-lock-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-nusa-deepest/95 p-4 text-white backdrop-blur-md"
    >
      <div className="my-auto w-full max-w-sm rounded-3xl border border-nusa-gold/25 bg-gradient-to-b from-[#063529] via-[#052B21] to-[#042119] p-6 text-center shadow-2xl sm:p-7">
        <div className="mx-auto flex flex-col items-center">
          <div className="relative h-14 w-14">
            <Image
              src="/nusarta02.webp"
              alt="NUSARTA"
              fill
              className="object-contain"
              sizes="56px"
            />
          </div>
          <p className="mt-1 font-display text-sm font-black tracking-[0.2em] text-nusa-goldlight">
            NUSARTA
          </p>
          <p className="text-[11px] text-[#B7CBBF]">Keuanganmu, Dalam Kendalimu.</p>
        </div>
        <h2 id="pin-lock-title" className="mt-4 font-display text-xl font-bold text-white">
          {heading}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#B7CBBF]">{subheading}</p>

        {mode === "forgot" ? (
          <div className="mt-5 space-y-4 text-left">
            {userEmail && (
              <div className="rounded-xl border border-white/10 bg-black/20 px-3.5 py-2 text-center text-xs text-[#CFE0D7]">
                Akun: <strong className="text-white">{userEmail}</strong>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/25 p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setVerifyMethod("password");
                  setError(null);
                  setForgotInfo(null);
                }}
                className={`rounded-lg px-3 py-2 font-semibold transition-colors ${
                  verifyMethod === "password"
                    ? "bg-nusa-gold text-nusa-deepest"
                    : "text-[#CFE0D7] hover:text-white"
                }`}
              >
                Kata Sandi
              </button>
              <button
                type="button"
                onClick={() => {
                  setVerifyMethod("otp");
                  setError(null);
                  setForgotInfo(null);
                }}
                className={`rounded-lg px-3 py-2 font-semibold transition-colors ${
                  verifyMethod === "otp"
                    ? "bg-nusa-gold text-nusa-deepest"
                    : "text-[#CFE0D7] hover:text-white"
                }`}
              >
                Kode OTP Email
              </button>
            </div>

            {verifyMethod === "password" ? (
              <form onSubmit={handleVerifyByPassword} className="space-y-3">
                <div>
                  <label
                    htmlFor="pin-reset-password"
                    className="mb-1 block text-xs font-medium text-[#CFE0D7]"
                  >
                    Kata Sandi Akun NUSARTA
                  </label>
                  <div className="relative">
                    <input
                      id="pin-reset-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={accountPassword}
                      onChange={(e) => setAccountPassword(e.target.value)}
                      placeholder="Masukkan kata sandi akun"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#9EB8AC] hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-xl bg-red-500/20 px-3 py-2 text-xs text-red-100">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={forgotLoading || accountPassword.length < 6}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
                >
                  {forgotLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  {forgotLoading ? "Memverifikasi..." : "Verifikasi & Buat PIN Baru"}
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                {!otpSent ? (
                  <>
                    <p className="text-xs leading-relaxed text-[#B7CBBF]">
                      Kami akan mengirim kode verifikasi 6 digit ke email terdaftar untuk memastikan
                      akun ini milikmu sebelum PIN direset.
                    </p>
                    {error && (
                      <p role="alert" className="rounded-xl bg-red-500/20 px-3 py-2 text-xs text-red-100">
                        {error}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={forgotLoading}
                      onClick={() => void handleSendResetPinOtp()}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
                    >
                      {forgotLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Mail className="h-4 w-4" />
                      )}
                      {forgotLoading ? "Mengirim..." : "Kirim Kode OTP ke Email"}
                    </button>
                  </>
                ) : (
                  <form onSubmit={handleVerifyResetPinOtp} className="space-y-3">
                    {forgotInfo && (
                      <p className="rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100">
                        {forgotInfo}
                      </p>
                    )}
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      placeholder="000000"
                      aria-label="Kode OTP reset PIN 6 hingga 8 digit"
                      className={`${inputClass} text-center font-display text-lg font-bold tracking-[0.3em]`}
                    />
                    {error && (
                      <p role="alert" className="rounded-xl bg-red-500/20 px-3 py-2 text-xs text-red-100">
                        {error}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={forgotLoading || otpCode.length < 6}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-xs font-semibold text-nusa-deepest hover:bg-nusa-goldlight disabled:opacity-50"
                    >
                      {forgotLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      {forgotLoading ? "Memverifikasi..." : "Verifikasi OTP & Buat PIN Baru"}
                    </button>
                    <button
                      type="button"
                      disabled={otpCooldown > 0 || forgotLoading}
                      onClick={() => void handleSendResetPinOtp()}
                      className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-nusa-goldlight hover:underline disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${forgotLoading ? "animate-spin" : ""}`} />
                      {otpCooldown > 0 ? `Kirim ulang kode (${otpCooldown}d)` : "Kirim ulang kode OTP"}
                    </button>
                  </form>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMode("unlock");
                  setError(null);
                  setForgotInfo(null);
                }}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-[#CFE0D7] hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali ke Input PIN
              </button>
              {allowSignOut && onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    clearPinAndSecurity();
                    onSignOut();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-1 text-xs text-[#9EB8AC] hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar akun &amp; hapus PIN lokal
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {mode === "setup" && resetNotice && (
              <p className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7ADFA8]" />
                <span>{resetNotice}</span>
              </p>
            )}

            {/* 6 PIN dots */}
            <div className="mt-6 flex items-center justify-center gap-3" aria-label="Status input PIN">
              {Array.from({ length: 6 }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition-all ${
                    idx < activeDigits.length
                      ? "scale-110 border-nusa-gold bg-nusa-gold"
                      : "border-white/30 bg-transparent"
                  }`}
                />
              ))}
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-100">
                {error}
              </p>
            )}
            {mode === "unlock" && lockSeconds > 0 && !error && (
              <p className="mt-4 text-xs text-amber-200">
                Terkunci sementara: {lockSeconds} detik lagi.
              </p>
            )}

            {/* Keypad */}
            <div className="mt-6 grid grid-cols-3 gap-2.5">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  key={num}
                  type="button"
                  disabled={keypadDisabled}
                  onClick={() => pushDigit(num)}
                  className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 font-display text-xl font-semibold text-white transition-colors hover:bg-white/15 disabled:opacity-40"
                >
                  {num}
                </button>
              ))}

              <button
                type="button"
                disabled={mode !== "unlock" || !bioEnabled || checking}
                onClick={() => void handleBiometric()}
                aria-label="Buka dengan biometrik"
                className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-nusa-goldlight transition-colors hover:bg-white/15 disabled:opacity-25"
              >
                <Fingerprint className="h-5 w-5" />
              </button>

              <button
                type="button"
                disabled={keypadDisabled}
                onClick={() => pushDigit("0")}
                className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 font-display text-xl font-semibold text-white transition-colors hover:bg-white/15 disabled:opacity-40"
              >
                0
              </button>

              <button
                type="button"
                disabled={keypadDisabled || activeDigits.length === 0}
                onClick={popDigit}
                aria-label="Hapus digit"
                className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[#CFE0D7] transition-colors hover:bg-white/15 disabled:opacity-30"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {mode === "unlock" && bioEnabled && (
                <button
                  type="button"
                  onClick={() => void handleBiometric()}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-nusa-gold/40 bg-nusa-gold/10 px-4 py-2 text-xs font-semibold text-nusa-goldlight hover:bg-nusa-gold/20"
                >
                  <Fingerprint className="h-4 w-4" />
                  Buka dengan Biometrik
                </button>
              )}

              {mode === "setup" && setupStep === "confirm" && (
                <button
                  type="button"
                  disabled={setupSaving}
                  onClick={() => {
                    setSetupStep("create");
                    setFirstPin("");
                    setConfirmPin("");
                    setError(null);
                  }}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-[#CFE0D7] hover:bg-white/10"
                >
                  Mulai Ulang Input PIN
                </button>
              )}

              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-[#CFE0D7] hover:bg-white/10"
                >
                  {mode === "setup" ? "Nanti Saja" : "Batal"}
                </button>
              )}

              {mode === "unlock" && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setForgotInfo(null);
                    setMode("forgot");
                  }}
                  className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-nusa-goldlight hover:underline"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Lupa PIN? Reset PIN sekarang
                </button>
              )}

              {mode === "unlock" && allowSignOut && onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    clearPinAndSecurity();
                    onSignOut();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 text-xs text-[#9EB8AC] hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar akun
                </button>
              )}
            </div>
          </>
        )}

        <p className="mt-4 flex items-center justify-center gap-1 text-[11px] text-[#8AA598]">
          <ShieldCheck className="h-3.5 w-3.5 text-nusa-goldlight" />
          PIN tersimpan terenkripsi di perangkat ini
        </p>
      </div>
    </div>
  );
}
