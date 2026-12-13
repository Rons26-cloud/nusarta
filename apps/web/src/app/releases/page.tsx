import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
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
  description: "Riwayat versi resmi dan arsip versi lama NUSARTA.",
  alternates: canonicalMetadata("/releases"),
};

export default async function ReleasesPage() {
  const [{ releases, status }, latestTest] = await Promise.all([
    getGithubReleaseCatalog(),
    getGithubTestRelease(),
  ]);
  const testHistory = releases.length === 0 && latestTest ? await getGithubTestReleaseHistory() : [];

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand">Release NUSARTA</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-foreground">Riwayat versi</h1>
        <p className="mt-3 text-muted-foreground">
          Versi terbaru NUSARTA dan arsip semua versi sebelumnya tersedia di sini.
        </p>
      </div>

      {releases.length > 0 ? (
        <div className="space-y-6">
          {releases.map((release, index) => (
            <ReleaseCard key={release.tag} release={release} latest={index === 0} />
          ))}
        </div>
      ) : testHistory.length > 0 ? (
        <div className="space-y-4">
          {testHistory.map((item, index) => (
            <article
              key={item.tag}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-foreground">
                    {item.title || `NUSARTA ${item.version}`}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      index === 0
                        ? "bg-nusa-primary/15 text-brand"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {index === 0 ? "Versi Terbaru" : "Versi Lama"}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Versi {item.version} &middot; Dirilis {releaseDate(item.publishedAt)} &middot;{" "}
                  {apkSize(item.apkSize)} &middot; {item.apkName}
                </p>
              </div>
              <a
                href={item.apkUrl}
                download={item.apkName}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  index === 0
                    ? "bg-nusa-gold text-nusa-deepest hover:bg-nusa-goldlight"
                    : "border border-border text-foreground hover:bg-muted"
                }`}
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download {item.version}
              </a>
            </article>
          ))}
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
