import { footerNav, socialLinks } from "@nusarta/config";
import { LogIn, ShieldCheck, UserPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CookieSettingsTrigger } from "./CookieConsentBanner";

function FooterColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div className="min-w-0">
      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-foreground">
        {title}
      </h3>
      <ul className="mt-3 space-y-0.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="inline-flex min-h-10 items-center text-sm text-muted-foreground transition-colors hover:text-brand"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted">
      <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))] lg:gap-8">
          <div className="col-span-2 min-w-0 lg:col-span-1">
            <Link href="/" aria-label="NUSARTA beranda" className="inline-flex min-h-11 items-center gap-2.5">
              <Image
                src="/android-chrome-192x192.png"
                width={40}
                height={40}
                alt=""
                className="rounded-xl"
                unoptimized
              />
              <span
                aria-hidden="true"
                data-no-translate="true"
                className="text-xl font-black tracking-tight text-foreground"
              >
                NUS<span className="text-accent-foreground">A</span>RT
                <span className="text-accent-foreground">A</span>
              </span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Your Money. Your Business. Your Control.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/register"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-nusa-gold px-4 py-2 text-xs font-bold text-nusa-deepest shadow-xs transition-colors hover:bg-nusa-goldlight"
              >
                <UserPlus aria-hidden="true" className="h-3.5 w-3.5" />
                Daftar Gratis
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-nusa-primary/10"
              >
                <LogIn aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
                Masuk
              </Link>
            </div>
            {socialLinks.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {socialLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm text-brand"
                    aria-label={link.label}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <FooterColumn title="Produk" links={footerNav.product} />
          <FooterColumn title="Perusahaan" links={footerNav.company} />
          <FooterColumn title="Bantuan" links={footerNav.support} />
          <FooterColumn
            title="Legal"
            links={[
              ...footerNav.legal,
              { label: "Kebijakan Cookie", href: "/cookies" },
              { label: "Hapus Akun & Data", href: "/delete-account" },
            ]}
          />
        </div>
        <div className="mt-10 grid gap-3 border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground lg:grid-cols-2 lg:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p>© {new Date().getFullYear()} NUSARTA. Dari Nusantara, Untuk Masa Depan yang Lebih Baik.</p>
            <CookieSettingsTrigger />
          </div>
          <p className="inline-flex items-center gap-1.5 lg:justify-end">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand" />
            <span>NUSARTA bukan bank dan tidak menyimpan uang pengguna.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
