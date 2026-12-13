import { NextResponse, type NextRequest } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";

const COUNTRY_NAMES_ID: Record<string, string> = {
  ID: "Indonesia",
  SG: "Singapura",
  MY: "Malaysia",
  AE: "Uni Emirat Arab",
  US: "Amerika Serikat",
  GB: "Inggris",
  AU: "Australia",
  JP: "Jepang",
  KR: "Korea Selatan",
  NL: "Belanda",
  DE: "Jerman",
  TH: "Thailand",
  PH: "Filipina",
  VN: "Vietnam",
  SA: "Arab Saudi",
};

function maskIpAddress(raw: string | null): string | null {
  if (!raw) return null;
  const first = raw.split(",")[0]?.trim() ?? "";
  if (!first) return null;
  if (first.includes(".")) {
    const parts = first.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.xxx.xxx`;
  }
  if (first.includes(":")) {
    const parts = first.split(":");
    return `${parts.slice(0, 2).join(":")}:xxxx::`;
  }
  return null;
}

function parseDeviceFromUserAgent(ua: string): {
  browserName: string;
  osName: string;
  deviceKind: "mobile" | "tablet" | "desktop";
  deviceLabel: string;
} {
  const lower = ua.toLowerCase();

  let browserName = "Browser";
  if (lower.includes("nusarta")) browserName = "NUSARTA App";
  else if (lower.includes("edg/")) browserName = "Microsoft Edge";
  else if (lower.includes("opr/") || lower.includes("opera")) browserName = "Opera";
  else if (lower.includes("samsungbrowser")) browserName = "Samsung Internet";
  else if (lower.includes("chrome/") && !lower.includes("edg/")) browserName = "Google Chrome";
  else if (lower.includes("firefox/")) browserName = "Mozilla Firefox";
  else if (lower.includes("safari/") && !lower.includes("chrome/")) browserName = "Safari";

  let osName = "Perangkat";
  let deviceKind: "mobile" | "tablet" | "desktop" = "desktop";

  if (lower.includes("android")) {
    deviceKind = lower.includes("tablet") ? "tablet" : "mobile";
    const verMatch = ua.match(/Android\s+([\d.]+)/i);
    const modelMatch = ua.match(/Android\s+[\d.]+;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
    const model = modelMatch?.[1]?.trim();
    const cleanModel = model && model !== "K" && model.length >= 2 ? `${model} · ` : "";
    osName = `${cleanModel}Android${verMatch?.[1] ? ` ${verMatch[1]}` : ""}`;
  } else if (lower.includes("iphone")) {
    deviceKind = "mobile";
    osName = "iPhone (iOS)";
  } else if (lower.includes("ipad")) {
    deviceKind = "tablet";
    osName = "iPad (iPadOS)";
  } else if (lower.includes("windows nt 10")) {
    osName = "Windows 10/11";
  } else if (lower.includes("windows")) {
    osName = "Windows";
  } else if (lower.includes("mac os x")) {
    osName = "macOS";
  } else if (lower.includes("linux")) {
    osName = "Linux";
  }

  const deviceLabel = `${browserName} · ${osName}`;
  return { browserName, osName, deviceKind, deviceLabel };
}

function cleanHeader(val: string | null): string | null {
  if (!val) return null;
  try {
    const decoded = decodeURIComponent(val).trim();
    return decoded.length > 0 ? decoded : null;
  } catch {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}

export function GET(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  const parsed = parseDeviceFromUserAgent(ua);

  // Prefer Cloudflare Workers native `cf` geo object (city, region, country, timezone)
  // with fallback to `cf-*` headers. Zero GPS permission needed.
  type CfGeo = {
    city?: string;
    region?: string;
    country?: string;
    timezone?: string;
  };
  let cfGeo: CfGeo | undefined;
  try {
    const ctx = getCloudflareContext() as { cf?: CfGeo } | undefined;
    cfGeo = ctx?.cf;
  } catch {
    cfGeo = undefined;
  }

  const city = cleanHeader(cfGeo?.city ?? request.headers.get("cf-ipcity"));
  const region = cleanHeader(cfGeo?.region ?? request.headers.get("cf-region"));
  const countryCode =
    cleanHeader(cfGeo?.country ?? request.headers.get("cf-ipcountry"))?.toUpperCase() ?? null;
  const country = countryCode ? (COUNTRY_NAMES_ID[countryCode] ?? countryCode) : null;
  const timezone = cleanHeader(cfGeo?.timezone ?? request.headers.get("cf-timezone"));
  const rawIp =
    request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for") ?? null;
  const ipMasked = maskIpAddress(rawIp);

  const locationParts = [city, region && region !== city ? region : null, country].filter(Boolean);
  const locationLabel =
    locationParts.length > 0
      ? locationParts.join(", ")
      : timezone
        ? `Zona ${timezone}`
        : "Wilayah terdeteksi otomatis";

  return NextResponse.json(
    {
      deviceLabel: parsed.deviceLabel,
      browserName: parsed.browserName,
      osName: parsed.osName,
      deviceKind: parsed.deviceKind,
      city,
      region,
      country,
      countryCode,
      locationLabel,
      timezone,
      ipMasked,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
        Pragma: "no-cache",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}
