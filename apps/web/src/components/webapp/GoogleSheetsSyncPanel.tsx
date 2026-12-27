"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Table2,
  Unlink,
} from "lucide-react";
import {
  buildGoogleSheetsCsv,
  buildGoogleSheetsPayload,
  buildGoogleSheetsTsv,
  isValidGoogleAppsScriptUrl,
  isValidGoogleSheetUrl,
  NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE,
  type GoogleSheetsConnectionConfig,
} from "@/lib/google-sheets-sync";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

const GSHEETS_STORAGE_SLOT = "nusarta_google_sheets_cfg_v1";

const DEFAULT_CONFIG: GoogleSheetsConnectionConfig = {
  sheetName: "NUSARTA Keuangan",
  sheetUrl: "",
  webhookUrl: "",
  autoSync: false,
  lastSyncedAt: null,
  lastRowCount: 0,
  lastStatus: "not_connected",
  lastError: null,
};

function loadLocalSheetsConfig(workspaceId: string): GoogleSheetsConnectionConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(`${GSHEETS_STORAGE_SLOT}:${workspaceId}`);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<GoogleSheetsConnectionConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveLocalSheetsConfig(workspaceId: string, cfg: GoogleSheetsConnectionConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${GSHEETS_STORAGE_SLOT}:${workspaceId}`, JSON.stringify(cfg));
  } catch {
    /* ignore storage quota */
  }
}

export function GoogleSheetsSyncPanel() {
  const { user, data, activeWorkspace, localePrefs } = useWorkspace();
  const workspaceId = activeWorkspace?.id ?? user?.id ?? "default";
  const workspaceName = activeWorkspace?.name ?? data.profile?.display_name ?? "NUSARTA";

  const [config, setConfig] = useState<GoogleSheetsConnectionConfig>(DEFAULT_CONFIG);
  const [sheetName, setSheetName] = useState("NUSARTA Keuangan");
  const [sheetUrl, setSheetUrl] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [autoSync, setAutoSync] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const payload = useMemo(
    () =>
      buildGoogleSheetsPayload({
        workspaceName,
        currency: localePrefs.currency || "IDR",
        accounts: data.accounts,
        transactions: data.transactions,
        categories: data.categories,
      }),
    [workspaceName, localePrefs.currency, data.accounts, data.transactions, data.categories],
  );

  // Load saved Google Sheets connection (Supabase + local fallback)
  useEffect(() => {
    const local = loadLocalSheetsConfig(workspaceId);
    setConfig(local);
    setSheetName(local.sheetName);
    setSheetUrl(local.sheetUrl);
    setWebhookUrl(local.webhookUrl);
    setAutoSync(local.autoSync);

    const client = getSupabaseClient();
    if (!client || !user || !activeWorkspace?.id) return;
    client
      .from("google_sheets_connections")
      .select("*")
      .eq("workspace_id", activeWorkspace.id)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data: row, error }) => {
        if (error || !row) return;
        const remote: GoogleSheetsConnectionConfig = {
          sheetName: String(row.sheet_name ?? "NUSARTA Keuangan"),
          sheetUrl: String(row.sheet_url ?? ""),
          webhookUrl: String(row.webhook_url ?? ""),
          autoSync: Boolean(row.auto_sync),
          lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : null,
          lastRowCount: Number(row.last_row_count ?? 0),
          lastStatus:
            row.last_status === "synced"
              ? "synced"
              : row.last_status === "error"
                ? "error"
                : row.last_status === "disconnected"
                  ? "not_connected"
                  : "connected",
          lastError: row.last_error ? String(row.last_error) : null,
        };
        setConfig(remote);
        setSheetName(remote.sheetName);
        setSheetUrl(remote.sheetUrl);
        setWebhookUrl(remote.webhookUrl);
        setAutoSync(remote.autoSync);
        saveLocalSheetsConfig(workspaceId, remote);
      });
  }, [workspaceId, activeWorkspace?.id, user]);

  const persistConfig = useCallback(
    async (next: GoogleSheetsConnectionConfig) => {
      setConfig(next);
      saveLocalSheetsConfig(workspaceId, next);
      const client = getSupabaseClient();
      if (!client || !user || !activeWorkspace?.id) return;
      try {
        if (next.lastStatus === "not_connected") {
          await client
            .from("google_sheets_connections")
            .delete()
            .eq("workspace_id", activeWorkspace.id)
            .eq("user_id", user.id);
        } else {
          await client.from("google_sheets_connections").upsert(
            {
              workspace_id: activeWorkspace.id,
              user_id: user.id,
              sheet_name: next.sheetName,
              sheet_url: next.sheetUrl || null,
              webhook_url: next.webhookUrl,
              auto_sync: next.autoSync,
              last_synced_at: next.lastSyncedAt,
              last_row_count: next.lastRowCount,
              last_status: next.lastStatus,
              last_error: next.lastError,
            },
            { onConflict: "workspace_id,user_id" },
          );
        }
      } catch {
        /* local storage already updated */
      }
    },
    [workspaceId, activeWorkspace?.id, user],
  );

  async function handleSaveConnection(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);

    if (!isValidGoogleAppsScriptUrl(webhookUrl)) {
      setErrorMsg(
        "URL Web App tidak valid. Tempel link Google Apps Script yang diawali https://script.google.com/macros/s/... dan diakhiri /exec.",
      );
      return;
    }
    if (!isValidGoogleSheetUrl(sheetUrl)) {
      setErrorMsg("Link Google Sheet opsional harus berupa URL https://docs.google.com/spreadsheets/d/...");
      return;
    }

    const next: GoogleSheetsConnectionConfig = {
      sheetName: sheetName.trim() || "NUSARTA Keuangan",
      sheetUrl: sheetUrl.trim(),
      webhookUrl: webhookUrl.trim(),
      autoSync,
      lastSyncedAt: config.lastSyncedAt,
      lastRowCount: config.lastRowCount,
      lastStatus: "connected",
      lastError: null,
    };
    await persistConfig(next);
    setNotice(
      "Koneksi Google Sheets tersimpan! Klik 'Sinkronkan Sekarang' untuk mengirim Ringkasan, Akun & Transaksi ke Google Sheet Anda.",
    );
  }

  async function handleSyncNow() {
    setErrorMsg(null);
    setNotice(null);
    const activeUrl = (webhookUrl || config.webhookUrl).trim();
    if (!isValidGoogleAppsScriptUrl(activeUrl)) {
      setErrorMsg("Simpan URL Google Apps Script Web App yang valid terlebih dahulu.");
      return;
    }
    const client = getSupabaseClient();
    const sessionRes = client ? await client.auth.getSession() : null;
    const token = sessionRes?.data.session?.access_token;
    if (!token) {
      setErrorMsg("Sesi login diperlukan untuk sinkronisasi langsung ke Google Sheets.");
      return;
    }

    setSyncing(true);
    try {
      const res = await fetch("/api/v1/integrations/google-sheets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          webhook_url: activeUrl,
          payload,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { syncedAt?: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        const msg = json.error?.message || "Sinkronisasi ke Google Sheets gagal.";
        await persistConfig({
          ...config,
          webhookUrl: activeUrl,
          lastStatus: "error",
          lastError: msg,
        });
        setErrorMsg(msg);
        return;
      }

      const nowIso = json.data?.syncedAt ?? new Date().toISOString();
      await persistConfig({
        sheetName: sheetName.trim() || "NUSARTA Keuangan",
        sheetUrl: sheetUrl.trim(),
        webhookUrl: activeUrl,
        autoSync,
        lastSyncedAt: nowIso,
        lastRowCount: payload.transactions.length,
        lastStatus: "synced",
        lastError: null,
      });
      setNotice(
        `Berhasil sinkronisasi ${payload.accounts.length} akun & ${payload.transactions.length} transaksi ke Google Sheets (${sheetName.trim() || "NUSARTA Keuangan"})!`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghubungi layanan Google Sheets.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    setWebhookUrl("");
    setSheetUrl("");
    setAutoSync(false);
    await persistConfig(DEFAULT_CONFIG);
    setNotice("Koneksi Google Sheets diputuskan.");
  }

  function handleDownloadCsv() {
    const csv = buildGoogleSheetsCsv(payload);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NUSARTA-${workspaceName.replace(/[^a-zA-Z0-9_-]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("File CSV siap Google Sheets (UTF-8) berhasil diunduh.");
  }

  async function handleCopyTsv() {
    const tsv = buildGoogleSheetsTsv(payload);
    await navigator.clipboard?.writeText(tsv);
    setNotice(
      `${payload.transactions.length} baris transaksi disalin! Buka sheets.new lalu tekan Ctrl+V di sel A1.`,
    );
  }

  async function handleCopyScript() {
    await navigator.clipboard?.writeText(NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE);
    setNotice("Kode Google Apps Script disalin! Tempel di Google Sheets → Ekstensi → Apps Script.");
  }

  return (
    <div className="space-y-5">
      {/* Status & Quick 1-Click Export Strip */}
      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold text-foreground">
                  Hubungkan ke Google Sheets (Opsional)
                </h3>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    config.lastStatus === "synced" || config.lastStatus === "connected"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : config.lastStatus === "error"
                        ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                        : "border-border bg-muted text-muted-foreground"
                  }`}
                >
                  {config.lastStatus === "synced"
                    ? "Tersinkron"
                    : config.lastStatus === "connected"
                      ? "Terhubung"
                      : config.lastStatus === "error"
                        ? "Perlu Dicek"
                        : "Belum Terhubung"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Bagi yang ingin mencatat atau menganalisis laporan di <strong>Google Sheets</strong>,
                Anda bisa sinkronisasi otomatis 3 tab (<em>Ringkasan</em>, <em>Akun</em>,{" "}
                <em>Transaksi</em>) langsung ke spreadsheet pribadi Anda atau ekspor 1-klik.
              </p>
            </div>
          </div>
        </div>

        {/* 1-Click Instant Export / Copy Actions (No setup needed) */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyTsv}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#042A20] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#075C43]"
          >
            <ClipboardCopy className="h-3.5 w-3.5 text-nusa-goldlight" />
            Salin Tabel untuk Google Sheets ({payload.transactions.length} baris)
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV Google Sheets
          </button>
          <a
            href={config.sheetUrl || "https://sheets.new"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {config.sheetUrl ? "Buka Google Sheet Saya" : "Buat Google Sheet Baru"}
          </a>
        </div>
      </div>

      {notice && (
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Direct Auto-Sync Connection Form + 3-Step Setup Guide */}
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <form
          onSubmit={handleSaveConnection}
          className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm"
        >
          <div>
            <h4 className="font-display text-sm font-bold text-foreground">
              Sinkronisasi Langsung ke Google Sheets Anda
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              Data dikirim terenkripsi langsung ke spreadsheet pribadi Anda tanpa pihak ketiga.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="gs-name" className="text-xs font-semibold text-foreground">
                Nama Spreadsheet
              </label>
              <input
                id="gs-name"
                type="text"
                value={sheetName}
                onChange={(e) => setSheetName(e.target.value)}
                placeholder="Contoh: Pembukuan Bisnis 2026"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"
              />
            </div>

            <div>
              <label htmlFor="gs-webhook" className="text-xs font-semibold text-foreground">
                URL Web App Google Apps Script (Wajib untuk Sync Langsung)
              </label>
              <input
                id="gs-webhook"
                type="url"
                required
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-xs text-foreground"
              />
            </div>

            <div>
              <label htmlFor="gs-sheet-url" className="text-xs font-semibold text-foreground">
                Link Google Sheet (Opsional — untuk tombol buka cepat)
              </label>
              <input
                id="gs-sheet-url"
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-xs text-foreground"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-background px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-bold text-foreground">Ingatkan &amp; Siapkan Auto-Sync</p>
                <p className="text-[11px] text-muted-foreground">
                  Menyimpan preferensi sinkronisasi cepat untuk ruang kerja {workspaceName}.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="h-4 w-4 accent-[#075C43]"
              />
            </label>
          </div>

          {config.lastSyncedAt && (
            <p className="text-[11px] text-muted-foreground">
              Terakhir sinkron: <strong>{new Date(config.lastSyncedAt).toLocaleString("id-ID")}</strong>{" "}
              ({config.lastRowCount} transaksi)
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-[#031D16] hover:bg-nusa-goldlight"
            >
              Simpan Koneksi
            </button>
            <button
              type="button"
              disabled={syncing || !webhookUrl.trim()}
              onClick={() => void handleSyncNow()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#042A20] px-4 py-2 text-xs font-bold text-white hover:bg-[#075C43] disabled:opacity-50"
            >
              {syncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-nusa-goldlight" />
              )}
              {syncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}
            </button>
            {config.lastStatus !== "not_connected" && (
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300"
              >
                <Unlink className="h-3.5 w-3.5" />
                Putuskan
              </button>
            )}
          </div>
        </form>

        {/* 3-Step Setup Guide + Copy-Paste Script */}
        <div className="space-y-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
          <h4 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
            <Table2 className="h-4 w-4 text-brand" />
            Cara Hubungkan dalam 1 Menit (100% Gratis)
          </h4>
          <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-muted-foreground">
            <li>
              Buka Google Sheet Anda (atau klik <strong>Buat Google Sheet Baru</strong> di atas).
            </li>
            <li>
              Pilih menu <strong>Ekstensi → Apps Script</strong>, hapus isi default, lalu tempel
              kode <strong>Script NUSARTA</strong> di bawah ini.
            </li>
            <li>
              Klik <strong>Terapkan (Deploy) → Deployment baru → Aplikasi web (Web app)</strong>,
              pilih akses <strong>Siapa saja (Anyone)</strong>, lalu klik <strong>Terapkan</strong>.
            </li>
            <li>
              Salin URL Web App (<code className="rounded bg-muted px-1">.../exec</code>) dan tempel
              di kolom sebelah kiri, lalu klik <strong>Sinkronkan Sekarang</strong>.
            </li>
          </ol>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyScript()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-nusa-primary/12 px-3 py-1.5 text-xs font-bold text-brand hover:bg-nusa-primary/20"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              Salin Kode Apps Script
            </button>
            <button
              type="button"
              onClick={() => setShowScript((v) => !v)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Code2 className="h-3.5 w-3.5" />
              {showScript ? "Sembunyikan Kode" : "Lihat Kode Script"}
            </button>
          </div>

          {showScript && (
            <pre className="max-h-56 overflow-auto rounded-2xl border border-border bg-[#031D16] p-3 font-mono text-[10px] leading-relaxed text-[#D8EBE1]">
              {NUSARTA_GOOGLE_APPS_SCRIPT_TEMPLATE}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
