import Link from "next/link";
import { Download, LogIn, UserPlus } from "lucide-react";
import { currentRelease } from "@nusarta/config";
import type { GithubRelease } from "@/lib/github-releases";
import { PhoneMockup } from "./PhoneMockup";

export function CTASection({
  directDownload = false,
  release,
}: {
  directDownload?: boolean;
  release?: GithubRelease | null;
}) {
  const downloadUrl = directDownload ? release?.apkUrl : null;
  const DownloadLink = downloadUrl ? "a" : Link;
  return (
    <section
      aria-labelledby="download-heading"
      className="border-y border-border bg-muted py-16 lg:py-24"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <div className="min-w-0 max-w-xl">
          <h2
            id="download-heading"
            className="font-display text-2xl font-semibold leading-tight tracking-tight text-balance text-foreground sm:text-3xl lg:text-4xl"
          >
            Siap Mengelola Keuanganmu?
          </h2>
          <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground sm:text-base">
            Catat pemasukan, pantau pengeluaran, dan rencanakan keuanganmu dalam satu akun yang
            tersinkronisasi di Web-APK maupun Android.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/register"
              className="inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-nusa-gold px-6 py-3 text-sm font-semibold text-nusa-deepest shadow-sm transition-colors hover:bg-nusa-goldlight sm:w-auto sm:text-base"
            >
              <UserPlus aria-hidden="true" className="h-4 w-4" />
              Daftar Gratis
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-nusa-primary/10 sm:w-auto sm:text-base"
            >
              <LogIn aria-hidden="true" className="h-4 w-4 text-brand" />
              Masuk Akun
            </Link>
            <DownloadLink
              href={downloadUrl ?? "/download"}
              download={downloadUrl ? currentRelease.apkFileName : undefined}
              className="inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-full border border-border bg-transparent px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-card sm:w-auto sm:text-base"
            >
              <Download aria-hidden="true" className="h-4 w-4 text-brand" />
              Download NUSARTA
            </DownloadLink>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground sm:text-sm">
            {release && <span>Version {release.version}</span>}
            <span>Android {currentRelease.minimumAndroidVersion}+ &amp; Web-APK (PWA)</span>
          </div>
        </div>
        <div className="flex min-w-0 justify-center lg:justify-end lg:pr-6">
          <PhoneMockup />
        </div>
      </div>
    </section>
  );
}
