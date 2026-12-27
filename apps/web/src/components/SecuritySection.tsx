import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  Fingerprint,
  Key,
  Lock,
  Shield,
} from "lucide-react";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const securityFeatures = [
  {
    icon: Fingerprint,
    title: "Autentikasi Biometrik & PIN",
    description: "PIN 6 digit dengan dukungan fingerprint/wajah untuk akses cepat dan aman",
  },
  {
    icon: Lock,
    title: "Data Terenkripsi",
    description: "Data dienkripsi dalam transit dan disimpan dengan aman di server",
  },
  {
    icon: Database,
    title: "Akses data pribadi",
    description: "Setiap user hanya dapat mengakses data miliknya sendiri",
  },
  {
    icon: Eye,
    title: "PIN terlindungi",
    description: "PIN tidak disimpan dalam bentuk angka yang dapat dibaca",
  },
  {
    icon: Key,
    title: "Data Hanya Milik Pengguna",
    description: "Kamu memiliki kontrol penuh atas data keuangan pribadimu",
  },
];

const PRIVACY_PROMISES = [
  "Tidak pernah meminta PIN atau kata sandi rekening bank.",
  "Pemantauan daftar perangkat aktif & keluar semua sesi 1-klik.",
  "Mode Privasi untuk menyembunyikan seluruh angka saldo di tempat umum.",
];

export function SecuritySection() {
  return (
    <section className="bg-muted py-16 lg:py-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-stretch gap-8 lg:grid-cols-[1.25fr_0.95fr] lg:gap-12">
          <div>
            <SectionHeading
              align="left"
              eyebrow="Keamanan Data"
              title="Privasi dan keamanan selalu menjadi prioritas"
              description="NUSARTA menggunakan beberapa lapis perlindungan untuk menjaga catatan keuangan pribadimu tetap aman."
            />

            <div className="mt-8 grid gap-3.5 sm:grid-cols-2">
              {securityFeatures.map((feature, i) => {
                const Icon = feature.icon;
                return (
                  <Reveal
                    key={feature.title}
                    delay={i * 0.05}
                    className={i === securityFeatures.length - 1 ? "sm:col-span-2" : ""}
                  >
                    <div className="flex h-full items-start gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-xs">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-nusa-primary/12 text-brand">
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-bold text-foreground">
                          {feature.title}
                        </h3>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {feature.description}
                        </p>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>

          <aside className="flex flex-col justify-between rounded-3xl border border-nusa-gold/30 bg-gradient-to-br from-[#042A21] via-[#063E30] to-[#085742] p-6 text-white shadow-lg sm:p-8">
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-nusa-gold/40 bg-nusa-gold/15 text-nusa-goldlight">
                <Shield aria-hidden="true" className="h-6 w-6" />
              </span>
              <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-nusa-goldlight">
                Pusat Keamanan &amp; Kepatuhan Enterprise
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold text-white">
                Zero PIN/OTP Storage. Isolasi Multi-Tenant RLS.
              </h3>
              <p className="mt-3 text-sm leading-7 text-[#CFE0D7]">
                Dari membuka aplikasi hingga mengakses transaksi, perlindungan data menjadi bagian
                dari penggunaan NUSARTA sehari-hari.
              </p>

              <ul className="mt-6 space-y-3 border-t border-white/15 pt-5 text-xs leading-relaxed text-[#E3EFE9] sm:text-sm">
                {PRIVACY_PROMISES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-nusa-goldlight"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <Link
                href="/security"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nusa-gold px-5 py-2.5 text-sm font-bold text-nusa-deepest shadow-sm transition-colors hover:bg-nusa-goldlight"
              >
                Pelajari keamanan NUSARTA
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
