import type { Metadata } from "next";
import { canonicalMetadata } from "@/lib/site";
import Link from "next/link";
import Image from "next/image";
import {
  BellRing,
  Download,
  Lock,
  ShieldCheck,
  FileCheck,
  Smartphone,
  Calendar,
} from "lucide-react";
import { currentRelease } from "@nusarta/config";
import { PageHero } from "@/components/PageHero";
import { AutoNotifInstallTutorial } from "@/components/AutoNotifInstallTutorial";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import { Reveal } from "@/components/Reveal";
import { CTASection } from "@/components/CTASection";
import { releaseChannels } from "@/lib/data";

import { playStoreUrl } from "@/lib/site";
import { getGithubReleaseCatalog, getGithubTestRelease, getGithubTestReleaseHistory, apkSize, releaseDate, RELEASES_URL } from "@/lib/github-releases";
import { ReleaseChecksum, ReleaseNotes } from "@/components/ReleaseCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Download",
  description:
    "Download aplikasi NUSARTA untuk Android. NUSARTA (Nusa Arta) membantu mengelola keuangan pribadi dengan lebih mudah, aman, dan terorganisir.",
  alternates: canonicalMetadata("/download"),
};

export default async function DownloadPage() {
  const [{ releases, status }, testRelease] = await Promise.all([
    getGithubReleaseCatalog(),
    getGithubTestRelease(),
  ]);
  const [latestRelease, ...previousReleases] = releases;
  const testHistory = testRelease ? await getGithubTestReleaseHistory() : [];
  const autoNotifRelease = testHistory.find((item) => item.tag === "test-v2.2.1") ?? null;
  const lockedLegacyItems = [
    ...previousReleases.map((item) => ({
      tag: item.tag,
      version: `v${item.version}`,
      publishedAt: item.publishedAt,
      apkSize: item.apkSize,
    })),
    ...testHistory
      .filter((item) => item.tag !== testRelease?.tag && item.tag !== autoNotifRelease?.tag)
      .map((item) => ({
        tag: item.tag,
        version: item.version,
        publishedAt: item.publishedAt,
        apkSize: item.apkSize,
      })),
  ];
  const lockedLegacyCount = lockedLegacyItems.length;
  const androidRelease = latestRelease ?? testRelease;
  const downloadUrl = androidRelease?.apkUrl;
  const androidFileName = "NUSARTA.apk";
  const playsstore = playStoreUrl();
  const downloadAvailable = Boolean(downloadUrl);
  const displayedVersion = androidRelease ? `Versi ${androidRelease.version}` : "Download belum tersedia";

  return (
    <>
      <PageHero
        eyebrow="Download"
        title="Download NUSARTA untuk Android"
        brand={
          <div className="mb-6 flex items-center gap-3">
            <Image src="/nusarta02.png" alt="Logo resmi NUSARTA" width={56} height={56} className="h-14 w-14 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight text-foreground">NUSARTA</p>
              <p className="text-sm text-muted-foreground">Keuanganmu, Dalam Kendalimu.</p>
            </div>
          </div>
        }
        description={
          <p>
            Kelola keuangan pribadi dengan lebih mudah, aman, dan terorganisir bersama NUSARTA.
          </p>
        }
      />

      <section className="py-16 lg:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div className="min-w-0 space-y-6">
              <Reveal>
                <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8 lg:p-10">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-brand">
                        Edisi Input Manual &middot; NUSARTA for Android
                      </p>
                      <p className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                        {displayedVersion}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-nusa-primary/10 px-3 py-1.5 text-xs font-semibold text-brand">
                      <span className="h-1.5 w-1.5 rounded-full bg-nusa-primary" />
                      {androidRelease ? "Input Manual · Terbaru" : "Belum tersedia"}
                    </span>
                  </div>

                  <p className="mt-4 text-sm text-muted-foreground">Nama file: <span className="font-medium text-foreground">{androidFileName}</span></p>
                  <p className="mt-1 text-sm text-muted-foreground">Platform: Android <span aria-hidden="true">&middot;</span> Mode: Input Manual &amp; Tempel Clipboard 1-Ketuk <span aria-hidden="true">&middot;</span> Aman Google Play Protect</p>
                  <dl className="mt-8 grid grid-cols-1 gap-x-6 gap-y-5 text-sm sm:grid-cols-2">
                    <div className="flex items-center gap-2.5">
                      <Calendar aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-foreground" />
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Rilis
                        </dt>
                        <dd className="font-medium text-foreground">
                          {androidRelease ? releaseDate(androidRelease.publishedAt) : "-"}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Smartphone aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-foreground" />
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Android
                        </dt>
                        <dd className="font-medium text-foreground">
                          {currentRelease.minimumAndroidVersion}+
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <FileCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-foreground" />
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Ukuran berkas
                        </dt>
                        <dd className="font-medium text-foreground">
                          {androidRelease ? apkSize(androidRelease.apkSize) : "-"}
                        </dd>
                      </div>
                    </div>
                  </dl>

                  <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    {downloadAvailable ? (
                      <a
                        href={downloadUrl ?? undefined}
                        download={androidFileName}
                        target={latestRelease ? undefined : "_blank"}
                        rel={latestRelease ? undefined : "noopener noreferrer"}
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-nusa-gold px-5 py-3 text-sm font-semibold text-nusa-deepest shadow-lg shadow-nusa-primary/20 transition-colors hover:bg-nusa-goldlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:text-base"
                      >
                        <Download aria-hidden="true" className="h-5 w-5" />
                        Download APK Input Manual
                      </a>
                    ) : (
                      <span className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-nusa-primary/15 px-8 py-4 font-semibold text-brand">
                        <Calendar aria-hidden="true" className="h-5 w-5" />
                        Segera tersedia
                      </span>
                    )}
                    <Link
                      href="/app"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-muted px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-nusa-primary/10 sm:text-base"
                    >
                      Buka Versi Web (Semua Perangkat)
                    </Link>
                    {playsstore && (
                      <a
                        href={playsstore}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-8 py-4 font-semibold text-foreground transition-colors hover:bg-muted"
                      >
                        <Smartphone aria-hidden="true" className="h-5 w-5" />
                        Get it on Google Play
                      </a>
                    )}
                  </div>
                  <Link href="/releases" className="mt-4 inline-flex text-sm font-semibold text-brand hover:underline">
                    Lihat riwayat versi
                  </Link>

                  {latestRelease ? <ReleaseChecksum release={latestRelease} /> : !testRelease ? (
                    <p role="status" className="mt-5 text-sm text-muted-foreground">
                      {status === "unavailable" ? "Data rilis belum dapat diperbarui. Silakan coba lagi nanti." : "Belum ada rilis stabil dengan APK yang tersedia."}{" "}
                      <a href={RELEASES_URL} className="font-semibold text-brand underline">Lihat GitHub Releases</a>
                    </p>
                  ) : null}
                </div>
              </Reveal>

              {autoNotifRelease && (
                <section
                  aria-labelledby="auto-notif-edition-heading"
                  className="rounded-3xl border border-nusa-primary/35 bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#063426] p-5 text-white shadow-md sm:p-8"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-nusa-gold/40 bg-nusa-gold/15 px-3 py-1 text-xs font-semibold text-nusa-goldlight">
                      <BellRing aria-hidden="true" className="h-3.5 w-3.5" />
                      Auto-Input Notifikasi Bank &amp; E-Wallet &middot; Terbaru
                    </span>
                    <span className="text-xs font-medium text-[#B7CBBF]">
                      {autoNotifRelease.version} &middot; {apkSize(autoNotifRelease.apkSize)}
                    </span>
                  </div>
                  <h2
                    id="auto-notif-edition-heading"
                    className="mt-3 font-display text-xl font-bold text-white sm:text-2xl"
                  >
                    NUSARTA Edisi Auto-Input ({autoNotifRelease.version})
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#CFE0D7]">
                    Otomatis mencatat setiap transfer masuk, pengeluaran, QRIS, dan menyamakan saldo
                    akhir dari BCA, SeaBank, Mandiri, BRI, BNI, BSI, Bank Jago, GoPay, DANA, OVO,
                    dan ShopeePay di latar belakang (100% Read-Only, tanpa PIN bank, kode OTP
                    otomatis diabaikan).
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <a
                      href={autoNotifRelease.apkUrl}
                      download={autoNotifRelease.apkName}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-nusa-gold px-5 py-3 text-sm font-bold text-nusa-deepest shadow-md transition-colors hover:bg-nusa-goldlight"
                    >
                      <Download aria-hidden="true" className="h-5 w-5" />
                      Download APK Auto-Input ({autoNotifRelease.version})
                    </a>
                  </div>
                  <div className="mt-5 rounded-2xl border border-white/15 bg-black/25 p-4 text-xs leading-relaxed text-[#CFE0D7]">
                    <p className="font-semibold text-nusa-goldlight">
                      Cara Pasang Edisi Auto-Notif di Android (Bebas Blokir Play Protect):
                    </p>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                      <li>
                        Buka <strong>Google Play Store → Foto Profil → Play Protect → Pengaturan (⚙️)</strong>,
                        matikan sementara <em>&ldquo;Pindai aplikasi dengan Play Protect&rdquo;</em> saat instalasi.
                      </li>
                      <li>
                        Instal <strong>NUSARTA.apk ({autoNotifRelease.version})</strong>, lalu buka
                        aplikasi dan aktifkan izin <strong>NUSARTA Auto-Catat Notifikasi Bank</strong>.
                      </li>
                      <li>
                        Khusus Android 13–16 jika tombol izin abu-abu: buka{" "}
                        <strong>Pengaturan HP → Aplikasi → NUSARTA → titik tiga (⋮) → Izinkan setelan yang dibatasi</strong>,
                        lalu aktifkan kembali izin notifikasi. Setelah terpasang, Play Protect boleh dinyalakan lagi.
                      </li>
                    </ol>
                  </div>
                  <AutoNotifInstallTutorial />
                </section>
              )}

              <section
                aria-labelledby="web-apk-heading"
                className="rounded-2xl border border-brand/30 bg-card p-5 shadow-sm sm:p-8"
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-brand">
                  Alternatif Ringan · 1 Akun &amp; 1 Backend
                </p>
                <h2 id="web-apk-heading" className="mt-2 font-display text-2xl font-bold text-foreground">
                  NUSARTA Web-APK (PWA)
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Pasang NUSARTA langsung dari browser ke layar utama Android, iPhone, atau
                  laptop tanpa unduh file APK. Akun dan data keuanganmu tetap tersinkronisasi di
                  semua perangkat.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <PwaInstallButton />
                  <Link
                    href="/app"
                    className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    Buka Web App Sekarang
                  </Link>
                </div>
              </section>

              <section aria-labelledby="install-heading" className="rounded-2xl border border-border bg-card p-5 sm:p-8">
                <h2 id="install-heading" className="text-lg font-semibold text-foreground">Cara Instal</h2>
                <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-7 text-muted-foreground">
                  <li>Download {androidFileName}.</li>
                  <li>Buka file {androidFileName} yang sudah diunduh.</li>
                  <li>Jika Android meminta izin, aktifkan &quot;Install unknown apps&quot; untuk browser/file manager yang digunakan.</li>
                  <li>Lanjutkan instalasi.</li>
                  <li>Setelah selesai, buka NUSARTA.</li>
                </ol>
                <p className="mt-5 rounded-xl bg-muted p-4 text-sm leading-6 text-muted-foreground">
                  Android mungkin menampilkan peringatan karena aplikasi diinstal langsung dari website dan bukan melalui Google Play Store.
                </p>
              </section>
            </div>

            <div className="min-w-0 space-y-6">
              <section className="rounded-2xl border border-border bg-card p-6">
                <h2 className="font-semibold text-foreground">Persyaratan Sistem</h2>
                <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                  <li>Android {currentRelease.minimumAndroidVersion} atau lebih baru (API 26).</li>
                  <li>Koneksi internet untuk fitur online.</li>
                </ul>
              </section>
              <Reveal delay={0.1}>
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h2 className="font-semibold text-foreground">
                    Aman saat mengunduh
                  </h2>
                  <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                    <li className="flex gap-2">
                      <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-brand" />
                      Unduh NUSARTA hanya dari situs resmi ini atau store
                      resmi.
                    </li>
                    <li className="flex gap-2">
                      <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-brand" />
                      Periksa SHA-256 checksum berkas yang kamu unduh bila
                      tersedia.
                    </li>
                    <li className="flex gap-2">
                      <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-brand" />
                      Kami tidak pernah meminta kata sandi, PIN, atau data
                      rekening di luar aplikasi.
                    </li>
                  </ul>
                </div>
              </Reveal>

              <Reveal delay={0.15}>
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h2 className="font-semibold text-foreground">
                    Catatan rilis
                  </h2>
                  {latestRelease ? (
                    <ReleaseNotes release={latestRelease} />
                  ) : testRelease ? (
                    <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                      <li>Build Android terbaru ({testRelease.version}) — mendukung Buka Kunci Wajah (Face Unlock) &amp; Sidik Jari, Login Google, Pusat Keamanan, serta pilihan edisi <strong>Input Manual</strong> (Aman Play Protect) dan <strong>Auto-Input Notifikasi</strong> Bank &amp; E-Wallet.</li>
                      <li>1 akun tersinkronisasi penuh antara Android dan Web.</li>
                      <li>Nama file unduhan bersih <strong>NUSARTA.apk</strong> — versi lama dikunci demi keamanan agar seluruh pengguna memakai rilis terbaru.</li>
                    </ul>
                  ) : (
                    <p className="mt-4 text-sm text-muted-foreground">Catatan rilis belum tersedia.</p>
                  )}
                  <Link
                    href="/releases"
                    className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
                  >
                    Lihat changelog lengkap
                  </Link>
                </div>
              </Reveal>

              <Reveal delay={0.2}>
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h2 className="font-semibold text-foreground">
                    Saluran rilis
                  </h2>
                  <div className="mt-4 space-y-4">
                    {releaseChannels.map((channel) => {
                      const isChannelActive =
                        channel.name === "Stable"
                          ? Boolean(latestRelease)
                          : channel.name === "Beta"
                            ? Boolean(testRelease)
                            : channel.active;
                      return (
                        <div
                          key={channel.name}
                          className="flex items-start justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {channel.name}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {channel.description}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                              isChannelActive
                                ? "bg-nusa-primary/10 text-brand"
                                : "bg-nusa-neutral/10 text-muted-foreground"
                            }`}
                          >
                            {isChannelActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="previous-releases" className="pb-16 lg:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-amber-500/30 bg-card p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Lock aria-hidden="true" className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="previous-releases" className="font-display text-2xl font-bold text-foreground">
                    Versi Lama Dikunci
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-foreground">
                    Maaf, developer tidak mengizinkan untuk mendownload versi ini.
                  </p>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    Seluruh versi lama dinonaktifkan demi keamanan dan sinkronisasi data. Hanya <strong>2 edisi terbaru</strong>{" "}
                    yang diizinkan untuk diunduh: <strong>Input Manual ({androidRelease?.version ?? "Terbaru"})</strong> dan{" "}
                    <strong>Auto-Input Notifikasi ({autoNotifRelease?.version ?? "v2.2.1"})</strong>.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                {lockedLegacyCount > 0 ? `${lockedLegacyCount} versi lama terkunci` : "Semua versi lama terkunci"}
              </span>
            </div>

            {lockedLegacyItems.length > 0 && (
              <div className="mt-6 grid gap-3.5 md:grid-cols-2">
                {lockedLegacyItems.map((item) => (
                  <article
                    key={item.tag}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-muted/40 p-4 opacity-85"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-foreground">
                          NUSARTA {item.version}
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          <Lock aria-hidden="true" className="h-3 w-3" />
                          Terkunci
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Dirilis {releaseDate(item.publishedAt)} &middot; {apkSize(item.apkSize)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
                      <span className="flex items-center gap-2">
                        <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span>Maaf, developer tidak mengizinkan untuk mendownload versi ini.</span>
                      </span>
                      <span
                        aria-disabled="true"
                        className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg bg-amber-600/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-900 dark:text-amber-100"
                      >
                        <Lock aria-hidden="true" className="h-3 w-3" />
                        Unduhan Dikunci
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      <CTASection directDownload release={latestRelease ?? null} />
    </>
  );
}
