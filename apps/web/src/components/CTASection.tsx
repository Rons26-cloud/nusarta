import Link from "next/link";
import dynamic from "next/dynamic";
import { Download, Globe, LogIn, ShieldCheck, Smartphone, UserPlus } from "lucide-react";
import { currentRelease } from "@nusarta/config";
import type { GithubRelease } from "@/lib/github-releases";

const PhoneMockup = dynamic(
  () => import("./PhoneMockup").then((m) => m.PhoneMockup),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="h-[460px] w-[260px] rounded-[2.5rem] border border-white/15 bg-white/5"
      />
    ),
  },
);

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
    <section aria-labelledby="download-heading" className="bg-background py-14 lg:py-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[2rem] border border-nusa-gold/25 bg-gradient-to-br from-[#071426] via-[#0B1F3A] to-[#102A4C] p-6 text-white shadow-xl sm:p-10 lg:p-14">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
            <div className="min-w-0 max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-nusa-gold/35 bg-nusa-gold/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-nusa-goldlight">
                <Smartphone aria-hidden="true" className="h-3.5 w-3.5" />
                Enterprise Web · Android · iOS
              </span>
              <h2
                id="download-heading"
                className="mt-4 font-display text-2xl font-bold leading-tight tracking-tight text-balance text-white sm:text-3xl lg:text-4xl"
              >
                Kendalikan Keuangan Pribadi &amp; Bisnis Anda Hari Ini.
              </h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-slate-300 sm:text-base">
                Satukan pencatatan transaksi, akuntansi double-entry, ERP bisnis, pajak, dan
                integrasi pembayaran resmi dalam satu ekosistem NUSARTA Enterprise.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/register"
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-nusa-gold px-6 py-3 text-sm font-bold text-nusa-deepest shadow-md transition-colors hover:bg-nusa-goldlight sm:w-auto sm:text-base"
                >
                  <UserPlus aria-hidden="true" className="h-4 w-4" />
                  Daftar Gratis
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20 sm:w-auto sm:text-base"
                >
                  <LogIn aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
                  Masuk Akun
                </Link>
                <DownloadLink
                  href={downloadUrl ?? "/download"}
                  download={downloadUrl ? currentRelease.apkFileName : undefined}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-black/20 px-5 py-3 text-sm font-semibold text-[#E3EFE9] transition-colors hover:border-nusa-gold/60 hover:text-white sm:w-auto sm:text-base"
                >
                  <Download aria-hidden="true" className="h-4 w-4 text-nusa-goldlight" />
                  Download NUSARTA
                </DownloadLink>
              </div>

              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/15 pt-5 text-xs text-[#B7CBBF]">
                {release && (
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-nusa-goldlight" />
                    Version {release.version}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone aria-hidden="true" className="h-3.5 w-3.5 text-nusa-goldlight" />
                  Android {currentRelease.minimumAndroidVersion}+ &amp; Web-APK (PWA)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe aria-hidden="true" className="h-3.5 w-3.5 text-nusa-goldlight" />
                  17 Bahasa · 160+ Mata Uang
                </span>
              </div>
            </div>

            <div className="flex min-w-0 justify-center lg:justify-end">
              <PhoneMockup />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
