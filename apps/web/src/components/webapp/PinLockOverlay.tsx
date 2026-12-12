"use client";

import { useCallback, useEffect, useState } from "react";
import { Delete, Fingerprint, Lock, LogOut, ShieldCheck } from "lucide-react";
import {
  clearPinAndSecurity,
  getLockoutRemainingSeconds,
  isBiometricEnabled,
  unlockWithBiometric,
  verifyPin,
} from "@/lib/pin-lock";

export function PinLockOverlay({
  title = "NUSARTA Terkunci",
  subtitle = "Masukkan PIN 6 digit untuk membuka ruang kerja keuanganmu.",
  allowSignOut = true,
  onUnlocked,
  onCancel,
  onSignOut,
}: {
  title?: string;
  subtitle?: string;
  allowSignOut?: boolean;
  onUnlocked: () => void;
  onCancel?: () => void;
  onSignOut?: () => void;
}) {
  const [digits, setDigits] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(() => getLockoutRemainingSeconds());
  const [checking, setChecking] = useState(false);
  const bioEnabled = isBiometricEnabled();

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      const rem = getLockoutRemainingSeconds();
      setLockSeconds(rem);
      if (rem <= 0) setError(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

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

  const pushDigit = useCallback(
    (d: string) => {
      if (checking || lockSeconds > 0) return;
      setDigits((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev + d;
        if (next.length === 6) {
          void submitPin(next);
        }
        return next;
      });
    },
    [checking, lockSeconds, submitPin],
  );

  const popDigit = useCallback(() => {
    if (checking) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [checking]);

  useEffect(() => {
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
  }, [pushDigit, popDigit, onCancel]);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-lock-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-nusa-deepest/95 p-4 text-white backdrop-blur-md"
    >
      <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#07261C] p-6 text-center shadow-2xl sm:p-7">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-nusa-gold/15 text-nusa-goldlight">
          <Lock className="h-6 w-6" />
        </div>
        <h2 id="pin-lock-title" className="mt-4 font-display text-xl font-bold text-white">
          {title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#B7CBBF]">{subtitle}</p>

        {/* 6 PIN dots */}
        <div className="mt-6 flex items-center justify-center gap-3" aria-label="Status input PIN">
          {Array.from({ length: 6 }).map((_, idx) => (
            <span
              key={idx}
              className={`h-3.5 w-3.5 rounded-full border transition-all ${
                idx < digits.length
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
        {lockSeconds > 0 && !error && (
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
              disabled={checking || lockSeconds > 0}
              onClick={() => pushDigit(num)}
              className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 font-display text-xl font-semibold text-white transition-colors hover:bg-white/15 disabled:opacity-40"
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={!bioEnabled || checking}
            onClick={() => void handleBiometric()}
            aria-label="Buka dengan biometrik"
            className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-nusa-goldlight transition-colors hover:bg-white/15 disabled:opacity-25"
          >
            <Fingerprint className="h-5 w-5" />
          </button>

          <button
            type="button"
            disabled={checking || lockSeconds > 0}
            onClick={() => pushDigit("0")}
            className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 font-display text-xl font-semibold text-white transition-colors hover:bg-white/15 disabled:opacity-40"
          >
            0
          </button>

          <button
            type="button"
            disabled={checking || digits.length === 0}
            onClick={popDigit}
            aria-label="Hapus digit"
            className="flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[#CFE0D7] transition-colors hover:bg-white/15 disabled:opacity-30"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {bioEnabled && (
            <button
              type="button"
              onClick={() => void handleBiometric()}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-nusa-gold/40 bg-nusa-gold/10 px-4 py-2 text-xs font-semibold text-nusa-goldlight hover:bg-nusa-gold/20"
            >
              <Fingerprint className="h-4 w-4" />
              Buka dengan Biometrik
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-[#CFE0D7] hover:bg-white/10"
            >
              Batal
            </button>
          )}
          {allowSignOut && onSignOut && (
            <button
              type="button"
              onClick={() => {
                clearPinAndSecurity();
                onSignOut();
              }}
              className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs text-[#9EB8AC] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lupa PIN? Keluar &amp; reset PIN lokal
            </button>
          )}
        </div>

        <p className="mt-4 flex items-center justify-center gap-1 text-[11px] text-[#8AA598]">
          <ShieldCheck className="h-3.5 w-3.5 text-nusa-goldlight" />
          PIN di-hash PBKDF2-SHA256 secara lokal
        </p>
      </div>
    </div>
  );
}
