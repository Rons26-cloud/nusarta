import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { siteConfig } from "@/lib/site";
import { ThemeProvider } from "@/components/ThemeProvider";
import { SiteChrome } from "@/components/SiteChrome";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const url = siteConfig.url
  ? siteConfig.url.replace(/\/$/, "")
  : undefined;
const homepageUrl = url ? `${url}/` : undefined;

const baseMetadata = {
  title: {
    default: "NUSARTA — Keuanganmu, Dalam Kendalimu",
    template: "%s — NUSARTA",
  },
  description: siteConfig.description,
  keywords: [
    "NUSARTA",
    "Nusa Arta",
    "NUSARTA finance",
    "NUSARTA keuangan",
    "aplikasi NUSARTA",
  ],
};

export const metadata: Metadata = {
  ...baseMetadata,
  metadataBase: url ? new URL(url) : undefined,
  alternates: homepageUrl ? { canonical: homepageUrl } : undefined,
  openGraph: {
    type: "website",
    siteName: "NUSARTA",
    title: "NUSARTA — Your Money. Your Business. Your Control.",
    description: siteConfig.description,
    url: homepageUrl,
    locale: "id_ID",
    images: [{ url: "/hero.png", alt: "NUSARTA — Enterprise Financial Management & Accounting" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NUSARTA — Your Money. Your Business. Your Control.",
    description: siteConfig.description,
    images: ["/hero.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  applicationName: "NUSARTA",
  manifest: "/site.webmanifest",
  appleWebApp: {
    capable: true,
    title: "NUSARTA",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
    date: false,
    address: false,
    email: false,
  },
  icons: {
    shortcut: "/favicon.ico",
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "NUSARTA",
  alternateName: "Nusarta",
  slogan: "Your Money. Your Business. Your Control.",
  description: siteConfig.description,
  ...(homepageUrl ? { url: homepageUrl } : {}),
};

const softwareJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "NUSARTA",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Android, iOS, Web",
  description: siteConfig.description,
  slogan: "Your Money. Your Business. Your Control.",
  ...(homepageUrl ? { url: homepageUrl } : {}),
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  ...(url ? { "@id": `${url}/#website` } : {}),
  name: "NUSARTA",
  alternateName: ["Nusarta", "Nusa Arta"],
  ...(homepageUrl ? { url: homepageUrl } : {}),
  inLanguage: "id-ID",
  publisher: { "@id": url ? `${url}/#organization` : undefined },
};

const organizationWithIdentity = {
  ...organizationJsonLd,
  "@id": url ? `${url}/#organization` : undefined,
  logo: {
    "@type": "ImageObject",
    url: url ? `${url}/android-chrome-512x512.png` : "/android-chrome-512x512.png",
    width: 512,
    height: 512,
  },
  sameAs: ["https://github.com/Rons26-cloud/nusarta"],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#071426" },
    { media: "(prefers-color-scheme: dark)", color: "#071426" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${plusJakarta.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-[100dvh] w-full overflow-x-clip bg-background font-sans text-foreground">
        <ThemeProvider>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(organizationWithIdentity),
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(softwareJsonLd),
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(websiteJsonLd),
            }}
          />
          <SiteChrome>{children}</SiteChrome>
        </ThemeProvider>
      </body>
    </html>
  );
}
