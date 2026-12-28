import type { Metadata } from "next";
import { canonicalMetadata } from "@/lib/site";
import {
  Building2,
  Calculator,
  Camera,
  Compass,
  FileSpreadsheet,
  Fingerprint,
  Lock,
  Percent,
  Repeat,
  Scale,
  ShieldCheck,
  Smartphone,
  Store,
} from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { AutoNotifInstallTutorial } from "@/components/AutoNotifInstallTutorial";
import { InteractiveTutorialPlayer } from "@/components/InteractiveTutorialPlayer";
import { SectionHeading } from "@/components/SectionHeading";
import { Reveal } from "@/components/Reveal";
import { CTASection } from "@/components/CTASection";
import { howItWorksSteps } from "@/lib/data";
import { OFFICIAL_TUTORIAL_GALLERY } from "@/lib/chatbot-knowledge";

export const metadata: Metadata = {
  title: "Panduan & Tutorial Resmi NUSARTA",
  description:
    "Panduan resmi cara memakai NUSARTA sesuai fitur terbaru di dalam aplikasi: ruang kerja Pribadi/Keluarga/Bisnis, transaksi, scan struk, pembukuan PSAK, pajak PPN/PPh, NUSARTA Connect, Google Sheets, dan keamanan akun.",
  alternates: canonicalMetadata("/how-it-works"),
};

const SMART_FEATURE_GUIDES = [
  {
    icon: Building2,
    title: "Multi-Ruang Kerja (Pribadi, Keluarga & Bisnis)",
    desc: "Klik pemilih ruang kerja di pojok kiri atas untuk berpindah atau membuat ruang kerja baru. Pembukuan Pribadi, Keluarga, dan beberapa Bisnis terpisah rapi tanpa tercampur.",
  },
  {
    icon: Scale,
    title: "Pembukuan & Laporan Keuangan (PSAK)",
    desc: "Buka menu Pembukuan & Neraca untuk melihat Laba Rugi, Neraca (Aset = Liabilitas + Ekuitas), Neraca Saldo, Buku Besar, Bagan Akun PSAK, Jurnal Umum seimbang, hingga Kunci Periode.",
  },
  {
    icon: Store,
    title: "Bisnis, Faktur, Stok & Persetujuan Dana",
    desc: "Di menu Bisnis & Keluarga kamu dapat menerbitkan Faktur Piutang dan Tagihan Pemasok, memantau stok SKU, mencatat Aset Tetap beserta depresiasi, serta mengelola persetujuan dana keluarga/tim.",
  },
  {
    icon: Percent,
    title: "Manajemen Pajak (PPN & PPh)",
    desc: "Buka menu Pajak untuk mengatur tarif PPN (11%/12%) dan PPh (UMKM, PPh 21, PPh 23), mencatat faktur pajak keluaran atau masukan, serta memantau estimasi kewajiban pajak.",
  },
  {
    icon: FileSpreadsheet,
    title: "NUSARTA Connect & Google Sheets",
    desc: "Di menu NUSARTA Connect, kelola rekening terhubung (tanpa PIN/OTP bank), lakukan rekonsiliasi mutasi CSV, serta hubungkan sinkronisasi data langsung ke Google Sheets opsional.",
  },
  {
    icon: Compass,
    title: "Panduan Singkat & Pusat Bantuan di Aplikasi",
    desc: "Tekan ikon (?) di bar atas aplikasi kapan saja untuk panduan langkah demi langkah ke tiap menu, atau buka tombol Bantuan yang bisa digeser bebas untuk panduan bergambar.",
  },
  {
    icon: Repeat,
    title: "Anggaran 50/30/20, Jadwal Rutin & Tantangan",
    desc: "Bagi anggaran bulanan otomatis di menu Anggaran, atur jadwal gaji dan tagihan rutin di Hutang & Piutang, serta jalankan papan ceklis Tantangan Menabung di menu Tujuan Tabungan.",
  },
  {
    icon: Camera,
    title: "Scan Foto Struk, Impor CSV & Input Suara",
    desc: "Buka menu Impor & Scan Struk untuk memfoto struk belanja dari kamera HP atau mengunggah mutasi CSV, maupun gunakan ikon mikrofon saat mencatat transaksi.",
  },
  {
    icon: Calculator,
    title: "Kalkulator 10 Mode, Kurs 160+ Mata Uang & Rekap",
    desc: "Gunakan kalkulator lengkap, konverter kurs online 160+ mata uang dengan pencarian cepat, serta unduh Kartu Rekap Bulanan (PNG/PDF) di menu Laporan Keuangan.",
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="Panduan & Tutorial Resmi"
        title="Panduan lengkap sesuai seluruh menu di dalam NUSARTA"
        description={
          <>
            <p>
              Pelajari alur pemakaian NUSARTA di Web (nusarta.com/app), Android, maupun iPhone —
              mulai dari pengaturan ruang kerja Pribadi/Keluarga/Bisnis, pencatatan transaksi,
              anggaran, pembukuan PSAK, pajak, hingga sinkronisasi Google Sheets.
            </p>
            <p>
              Di dalam aplikasi juga tersedia <strong>Panduan Singkat Interaktif</strong> (ikon{" "}
              <strong>?</strong> di kanan atas) serta <strong>Pusat Bantuan</strong> yang bisa
              dibuka kapan saja.
            </p>
          </>
        }
      />

      <section className="py-16 lg:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-14">
            <InteractiveTutorialPlayer />
          </div>

          {/* Install as Native App on iPhone & Android Guide */}
          <div className="mb-14 grid gap-6 rounded-3xl border border-border bg-card p-6 shadow-sm lg:grid-cols-2 lg:p-8">
            <div className="rounded-2xl border border-nusa-primary/20 bg-nusa-primary/5 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-brand">
                Pengguna iPhone (iOS Safari)
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-foreground">
                Pasang NUSARTA Seperti Aplikasi Asli di iPhone
              </h2>
              <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">1.</strong> Buka{" "}
                  <strong className="text-foreground">nusarta.com/app</strong>{" "}
                  melalui <strong>Safari</strong>.
                </li>
                <li>
                  <strong className="text-foreground">2.</strong> Ketuk ikon{" "}
                  <strong>Bagikan (↑)</strong> di bagian bawah layar Safari.
                </li>
                <li>
                  <strong className="text-foreground">3.</strong> Pilih{" "}
                  <strong>Tambah ke Layar Utama (Add to Home Screen)</strong> lalu ketuk{" "}
                  <strong>Tambah</strong>.
                </li>
                <li>
                  <strong className="text-foreground">4.</strong> Buka ikon NUSARTA dari layar
                  utama — tampil penuh tanpa bilah browser &amp; bebas auto-zoom.
                </li>
              </ol>
            </div>

            <div className="rounded-2xl border border-nusa-gold/30 bg-nusa-gold/10 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-accent-foreground">
                Pengguna Android (Chrome / APK)
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-foreground">
                Pakai Web-APK Instan atau APK Auto-Notif Android
              </h2>
              <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">1. Web-APK Instan:</strong> Buka NUSARTA di{" "}
                  <strong>Chrome</strong> → ketuk menu <strong>⋮ → Instal aplikasi</strong> untuk
                  langsung muncul di layar utama.
                </li>
                <li>
                  <strong className="text-foreground">2. APK Android Auto-Notif:</strong> Unduh{" "}
                  <strong>NUSARTA.apk</strong> di halaman Download untuk mencatat notifikasi bank
                  &amp; e-wallet otomatis.
                </li>
                <li>
                  <strong className="text-foreground">3. Satu Akun Sinkron:</strong> Login dengan
                  email yang sama agar data otomatis tersinkron di HP &amp; laptop.
                </li>
              </ol>
            </div>
          </div>

          <div className="mb-14 rounded-3xl border border-nusa-primary/35 bg-gradient-to-br from-nusa-deepest via-nusa-dark to-[#063426] p-5 text-white shadow-md sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-nusa-goldlight">
              Panduan Instalasi Android · Edisi Terbaru (v3.0.0)
            </p>
            <h2 className="mt-2 font-display text-xl font-bold text-white sm:text-2xl">
              Cara Pasang Edisi Auto-Notif (Bebas Blokir Play Protect)
            </h2>
            <p className="mt-1.5 text-sm text-[#CFE0D7]">
              Ikuti 6 langkah bergambar berikut agar NUSARTA otomatis mencatat notifikasi uang masuk
              dan keluar dari bank &amp; e-wallet di HP Android kamu.
            </p>
            <AutoNotifInstallTutorial />
          </div>
          <div className="grid gap-10 lg:grid-cols-2">
            {howItWorksSteps.map((step, i) => {
              const Icon = step.icon;
              return (
                <Reveal key={step.title} delay={i * 0.06}>
                  <div className="flex gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-nusa-primary text-on-brand">
                      <Icon aria-hidden="true" className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-accent-foreground">
                        Langkah {i + 1}
                      </p>
                      <h3 className="mt-1 font-semibold text-foreground">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>

          {/* Real System Feature Guides */}
          <div className="mt-16">
            <SectionHeading
              eyebrow="Panduan Menu di Dalam Sistem"
              title="Sesuai seluruh modul aktif di dalam aplikasi NUSARTA"
              description="Setiap panduan di bawah ini selaras langsung dengan menu yang tersedia setelah kamu masuk ke ruang kerja NUSARTA."
            />
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {SMART_FEATURE_GUIDES.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-border bg-card p-5 shadow-sm"
                  >
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 font-display text-base font-bold text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Official Visual Tutorial Cards Gallery */}
          <div className="mt-16">
            <SectionHeading
              eyebrow="Galeri Panduan Bergambar"
              title="10 Kartu Panduan Visual Setiap Fungsi NUSARTA"
              description="Pelajari langkah demi langkah tiap menu dengan ilustrasi resmi. Kamu juga bisa menanyakan fungsi apa saja langsung lewat Pusat Bantuan NUSARTA di pojok layar untuk menampilkan panduan bergambar secara instan."
            />
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {OFFICIAL_TUTORIAL_GALLERY.map((card, idx) => (
                <article
                  key={card.id}
                  className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#031D16]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.src}
                      alt={`Panduan visual ${card.title}`}
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                      Panduan Visual #{idx + 1}
                    </p>
                    <h3 className="mt-1 font-display text-base font-bold text-foreground">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {card.caption}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-muted py-16 lg:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Membuka Aplikasi"
            title="Biometric atau PIN — pilihan tetap di tanganmu"
            description="Pada perangkat yang mendukung, NUSARTA dapat dibuka menggunakan biometric authentication milik perangkatmu, seperti fingerprint atau face authentication."
          />

          <Reveal className="mx-auto mt-8 lg:mt-12 max-w-3xl">
            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="rounded-xl bg-nusa-primary/5 p-5">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Smartphone aria-hidden="true" className="h-4 w-4 text-brand" />
                    Membuka dengan Biometric
                  </div>
                  <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-nusa-primary text-[10px] font-bold text-on-brand">
                        1
                      </span>
                      Buka aplikasi
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-nusa-primary text-[10px] font-bold text-on-brand">
                        2
                      </span>
                      <Fingerprint aria-hidden="true" className="h-4 w-4" /> Biometric
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-nusa-primary text-[10px] font-bold text-on-brand">
                        3
                      </span>
                      Dashboard
                    </li>
                  </ol>
                </div>
                <div className="rounded-xl bg-nusa-accent/5 p-5">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Lock aria-hidden="true" className="h-4 w-4 text-accent-foreground" />
                    Membuka dengan PIN
                  </div>
                  <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-nusa-accent text-[10px] font-bold text-nusa-deepest">
                        1
                      </span>
                      Buka aplikasi
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-nusa-accent text-[10px] font-bold text-nusa-deepest">
                        2
                      </span>
                      PIN 6 digit
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-nusa-accent text-[10px] font-bold text-nusa-deepest">
                        3
                      </span>
                      Dashboard
                    </li>
                  </ol>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-border bg-muted p-4 text-sm leading-relaxed text-muted-foreground">
                <p className="flex items-center gap-2 font-medium">
                  <ShieldCheck aria-hidden="true" className="h-4 w-4 text-brand" />
                  Perlu diketahui
                </p>
                <p className="mt-2">
                  Jika biometrik gagal atau tidak tersedia, kamu tetap bisa
                  membuka NUSARTA menggunakan PIN. Biometric{" "}
                  <strong>tidak diminta</strong> setiap kali kamu mencatat
                  transaksi — cukup saat membuka aplikasi.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <CTASection />
    </>
  );
}
