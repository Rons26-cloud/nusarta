import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, Download, Lock, ShieldCheck } from "lucide-react";
import { canonicalMetadata } from "@/lib/site";
import {
  apkSize,
  getGithubReleaseCatalog,
  getGithubTestRelease,
  getGithubTestReleaseHistory,
  releaseDate,
  RELEASES_URL,
} from "@/lib/github-releases";
import { ReleaseCard } from "@/components/ReleaseCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Release NUSARTA",
  description: "Rilis resmi terbaru NUSARTA (Edisi Input Manual & Edisi Auto-Input Notifikasi).",
  alternates: canonicalMetadata("/releases"),
};

export default async function ReleasesPage() {
  const [{ releases, status }, latestTest] = await Promise.all([
    getGithubReleaseCatalog(),
    getGithubTestRelease(),
  ]);
  const [latestStable, ...lockedStableReleases] = releases;
  const testHistory = latestTest ? await getGithubTestReleaseHistory() : [];
  const autoNotifRelease = testHistory.find((item) => item.tag === "test-v2.2.1") ?? null;
  const activeManualRelease = latestStable ? null : latestTest;
  const lockedLegacyItems = [
    ...lockedStableReleases.map((item) => ({
      tag: item.tag,
      version: `v${item.version}`,
      publishedAt: item.publishedAt,
      apkSize: item.apkSize,
    })),
    ...testHistory
      .filter((item) => item.tag !== latestTest?.tag && item.tag !== autoNotifRelease?.tag)
      .map((item) => ({
        tag: item.tag,
        version: item.version,
        publishedAt: item.publishedAt,
        apkSize: item.apkSize,
      })),
  ];
  const lockedLegacyCount = lockedLegacyItems.length;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand">Release NUSARTA</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-foreground">Rilis Terbaru Aktif</h1>
        <p className="mt-3 text-muted-foreground">
          Hanya menampilkan 2 edisi terbaru NUSARTA: <strong>Input Manual</strong> (Aman Play Protect)
          dan <strong>Auto-Input Notifikasi</strong> Bank &amp; E-Wallet. Seluruh versi lama dikunci demi keamanan.
        </p>
      </div>

      {latestStable || activeManualRelease || autoNotifRelease ? (
        <div className="space-y-5">
          {latestStable ? (
            <ReleaseCard release={latestStable} latest />
          ) : activeManualRelease ? (
            <article className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-foreground">
                    NUSARTA Edisi Input Manual ({activeManualRelease.version})
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-nusa-primary/15 px-2.5 py-0.5 text-[11px] font-bold text-brand">
                    <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                    Input Manual · Terbaru
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Versi {activeManualRelease.version} &middot; Dirilis {releaseDate(activeManualRelease.publishedAt)} &middot;{" "}
                  {apkSize(activeManualRelease.apkSize)} &middot; {activeManualRelease.apkName}
                </p>
              </div>
              <a
                href={activeManualRelease.apkUrl}
                download={activeManualRelease.apkName}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-sm font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download Input Manual ({activeManualRelease.version})
              </a>
            </article>
          ) : null}

          {autoNotifRelease && (
            <article className="flex flex-col justify-between gap-4 rounded-2xl border border-nusa-primary/35 bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#063426] p-6 text-white shadow-sm sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-white">
                    NUSARTA Edisi Auto-Input ({autoNotifRelease.version})
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full border border-nusa-gold/40 bg-nusa-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-nusa-goldlight">
                    <BellRing aria-hidden="true" className="h-3.5 w-3.5" />
                    Auto-Input Notifikasi · Terbaru
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-[#CFE0D7]">
                  Versi {autoNotifRelease.version} &middot; Dirilis {releaseDate(autoNotifRelease.publishedAt)} &middot;{" "}
                  {apkSize(autoNotifRelease.apkSize)} &middot; {autoNotifRelease.apkName}
                </p>
              </div>
              <a
                href={autoNotifRelease.apkUrl}
                download={autoNotifRelease.apkName}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-nusa-gold px-4 py-2.5 text-sm font-semibold text-nusa-deepest transition-colors hover:bg-nusa-goldlight"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download Auto-Input ({autoNotifRelease.version})
              </a>
            </article>
          )}

          <div className="space-y-3 rounded-2xl border border-amber-500/30 bg-muted/40 p-5 text-sm text-muted-foreground">
            <div className="flex items-start gap-3">
              <Lock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-semibold text-foreground">
                  Versi Lama Dikunci{lockedLegacyCount > 0 ? ` (${lockedLegacyCount} rilis)` : ""}
                </p>
                <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-200">
                  Maaf, developer tidak mengizinkan untuk mendownload versi ini. Hanya 2 edisi terbaru (Input Manual &amp; Auto-Input Notifikasi) yang dapat diunduh.
                </p>
              </div>
            </div>

            {lockedLegacyItems.length > 0 && (
              <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                {lockedLegacyItems.map((item) => (
                  <div
                    key={item.tag}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-card/80 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-foreground">
                        NUSARTA {item.version}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        <Lock aria-hidden="true" className="h-3 w-3" />
                        Terkunci
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Dirilis {releaseDate(item.publishedAt)} &middot; {apkSize(item.apkSize)}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                      <span>Maaf, developer tidak mengizinkan untuk mendownload versi ini.</span>
                      <span
                        aria-disabled="true"
                        className="inline-flex cursor-not-allowed items-center gap-1 rounded-md bg-amber-600/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:text-amber-100"
                      >
                        <Lock aria-hidden="true" className="h-2.5 w-2.5" />
                        Dikunci
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <p role="status" className="rounded-2xl border border-border bg-card p-6 text-muted-foreground">
          {status === "unavailable"
            ? "Data rilis belum dapat diperbarui. Silakan coba lagi nanti."
            : "Belum ada rilis stabil dengan APK yang tersedia."}{" "}
          <a href={RELEASES_URL} className="font-semibold text-brand underline">
            Lihat GitHub Releases
          </a>
        </p>
      )}

      <Link href="/download" className="mt-8 inline-flex text-sm font-semibold text-brand hover:underline">
        Kembali ke halaman download
      </Link>
    </main>
  );
}
