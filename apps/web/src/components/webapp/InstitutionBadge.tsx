"use client";
/* eslint-disable @next/next/no-img-element */

import { Landmark, Smartphone, Tag, Wallet } from "lucide-react";
import type { AccountType } from "@/lib/finance-types";

export interface InstitutionPreset {
  code: string;
  name: string;
  subtitle: string;
  type: AccountType;
}

export const INSTITUTION_PRESETS: InstitutionPreset[] = [
  { code: "CASH", name: "Cash", subtitle: "Uang Tunai", type: "cash" },
  { code: "BCA", name: "BCA", subtitle: "Tabungan Utama", type: "bank" },
  { code: "SEABANK", name: "SeaBank", subtitle: "Tabungan", type: "bank" },
  { code: "GOPAY", name: "GoPay", subtitle: "Dompet Harian", type: "ewallet" },
  { code: "DANA", name: "DANA", subtitle: "Dompet DANA", type: "ewallet" },
  { code: "OVO", name: "OVO", subtitle: "Dompet OVO", type: "ewallet" },
  { code: "MANDIRI", name: "Mandiri", subtitle: "Livin' Mandiri", type: "bank" },
  { code: "BRI", name: "BRI", subtitle: "BRImo", type: "bank" },
  { code: "BNI", name: "BNI", subtitle: "wondr by BNI", type: "bank" },
  { code: "BSI", name: "BSI", subtitle: "BYOND by BSI", type: "bank" },
  { code: "SHOPEEPAY", name: "ShopeePay", subtitle: "Dompet ShopeePay", type: "ewallet" },
  { code: "JAGO", name: "Bank Jago", subtitle: "Kantong Jago", type: "bank" },
  { code: "LINKAJA", name: "LinkAja", subtitle: "Dompet LinkAja", type: "ewallet" },
];

const OFFICIAL_IMAGE_MAP: Record<string, string> = {
  BCA: "/institutions/bca_mark.png",
  MANDIRI: "/institutions/mandiri.png",
  SEABANK: "/institutions/seabank.png",
  GOPAY: "/institutions/gopay_mark.png",
  OVO: "/institutions/ovo.png",
  LINKAJA: "/institutions/linkaja.png",
  DOKU: "/institutions/doku.png",
  ASTRAPAY: "/institutions/astrapay.png",
  HSBC: "/institutions/hsbc.png",
  MAYBANK: "/institutions/maybank.png",
};

interface BrandColorSpec {
  bg: string;
  fg: string;
  label: string;
}

const BRAND_SPEC_MAP: Record<string, BrandColorSpec> = {
  DANA: { bg: "#118EEA", fg: "#FFFFFF", label: "DANA" },
  BRI: { bg: "#00529C", fg: "#FFFFFF", label: "BRI" },
  BNI: { bg: "#F15A22", fg: "#FFFFFF", label: "BNI" },
  BSI: { bg: "#00A39D", fg: "#FFFFFF", label: "BSI" },
  JAGO: { bg: "#F5A623", fg: "#1B1B1B", label: "JAGO" },
  SHOPEEPAY: { bg: "#EE4D2D", fg: "#FFFFFF", label: "SPay" },
  CIMB: { bg: "#790008", fg: "#FFFFFF", label: "CIMB" },
  JENIUS: { bg: "#00AEEF", fg: "#FFFFFF", label: "J" },
  BLU: { bg: "#00B8D9", fg: "#FFFFFF", label: "blu" },
  FLIP: { bg: "#FD6542", fg: "#FFFFFF", label: "Flip" },
  PERMATA: { bg: "#007A53", fg: "#FFFFFF", label: "PRM" },
  DANAMON: { bg: "#F26522", fg: "#FFFFFF", label: "DNM" },
  OCBC: { bg: "#ED1C24", fg: "#FFFFFF", label: "OCBC" },
  BTN: { bg: "#004B8D", fg: "#FFFFFF", label: "BTN" },
  ALLOBANK: { bg: "#00A651", fg: "#FFFFFF", label: "Allo" },
};

export function detectInstitutionCode(name: string, institutionCode?: string | null): string | null {
  if (institutionCode && institutionCode.trim()) {
    return institutionCode.trim().toUpperCase();
  }
  const raw = name.toLowerCase();
  if (raw.includes("blu")) return "BLU";
  if (raw.includes("bca")) return "BCA";
  if (raw.includes("seabank") || raw.includes("sea bank")) return "SEABANK";
  if (raw.includes("mandiri") || raw.includes("livin")) return "MANDIRI";
  if (raw.includes("bri")) return "BRI";
  if (raw.includes("bni") || raw.includes("wondr")) return "BNI";
  if (raw.includes("bsi") || raw.includes("byond")) return "BSI";
  if (raw.includes("jago")) return "JAGO";
  if (raw.includes("cimb") || raw.includes("octo")) return "CIMB";
  if (raw.includes("jenius") || raw.includes("btpn")) return "JENIUS";
  if (raw.includes("hsbc")) return "HSBC";
  if (raw.includes("maybank")) return "MAYBANK";
  if (raw.includes("permata")) return "PERMATA";
  if (raw.includes("danamon")) return "DANAMON";
  if (raw.includes("ocbc")) return "OCBC";
  if (raw.includes("btn")) return "BTN";
  if (raw.includes("allo")) return "ALLOBANK";
  if (raw.includes("gopay") || raw.includes("gojek")) return "GOPAY";
  if (raw.includes("dana")) return "DANA";
  if (raw.includes("ovo")) return "OVO";
  if (raw.includes("shopee")) return "SHOPEEPAY";
  if (raw.includes("linkaja") || raw.includes("link aja")) return "LINKAJA";
  if (raw.includes("doku")) return "DOKU";
  if (raw.includes("astrapay")) return "ASTRAPAY";
  if (raw.includes("flip")) return "FLIP";
  return null;
}

interface InstitutionBadgeProps {
  name: string;
  type?: AccountType;
  institutionCode?: string | null;
  size?: "sm" | "md" | "lg";
}

export function InstitutionBadge({
  name,
  type = "bank",
  institutionCode,
  size = "md",
}: InstitutionBadgeProps) {
  const code = detectInstitutionCode(name, institutionCode);
  const boxClass =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
        ? "h-12 w-12 rounded-2xl"
        : "h-11 w-11 rounded-xl";

  if (code && OFFICIAL_IMAGE_MAP[code]) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/70 bg-white p-1.5 shadow-sm ${boxClass}`}
      >
        <img
          src={OFFICIAL_IMAGE_MAP[code]}
          alt={`Logo ${name}`}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      </span>
    );
  }

  if (code === "DANA") {
    return (
      <span
        aria-label={`Logo ${name}`}
        className={`inline-flex shrink-0 flex-col items-center justify-center shadow-sm ${boxClass}`}
        style={{ backgroundColor: "#118EEA", color: "#FFFFFF" }}
      >
        <svg
          viewBox="0 0 24 24"
          className={size === "sm" ? "h-4 w-4" : "h-5 w-5"}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.5 8.5C6.5 6.2 10.5 6.2 13.5 8.5C15.8 10.2 18.2 10.2 20.5 8.5V15.5C18.2 17.2 15.8 17.2 13.5 15.5C10.5 13.2 6.5 13.2 3.5 15.5V8.5Z"
            fill="currentColor"
          />
        </svg>
        {size !== "sm" && (
          <span className="-mt-0.5 text-[7px] font-black tracking-wider">DANA</span>
        )}
      </span>
    );
  }

  if (code && BRAND_SPEC_MAP[code]) {
    const spec = BRAND_SPEC_MAP[code];
    const fontSize =
      size === "sm"
        ? "text-[9px]"
        : spec.label.length >= 4
          ? "text-[10px]"
          : "text-xs";
    return (
      <span
        aria-label={`Logo ${name}`}
        className={`inline-flex shrink-0 items-center justify-center font-black tracking-tight shadow-sm ${boxClass} ${fontSize}`}
        style={{ backgroundColor: spec.bg, color: spec.fg }}
      >
        {spec.label}
      </span>
    );
  }

  if (type === "cash") {
    return (
      <span
        aria-label={`Ikon ${name}`}
        className={`inline-flex shrink-0 items-center justify-center bg-[#0B6E4F] text-white shadow-sm ${boxClass}`}
      >
        <Wallet className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
      </span>
    );
  }

  if (type === "ewallet") {
    return (
      <span
        aria-label={`Ikon ${name}`}
        className={`inline-flex shrink-0 items-center justify-center bg-[#0E6B58] text-white shadow-sm ${boxClass}`}
      >
        <Smartphone className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
      </span>
    );
  }

  if (type === "custom") {
    return (
      <span
        aria-label={`Ikon ${name}`}
        className={`inline-flex shrink-0 items-center justify-center bg-[#6B4A8A] text-white shadow-sm ${boxClass}`}
      >
        <Tag className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
      </span>
    );
  }

  return (
    <span
      aria-label={`Ikon ${name}`}
      className={`inline-flex shrink-0 items-center justify-center bg-[#1E5F8A] text-white shadow-sm ${boxClass}`}
    >
      <Landmark className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
    </span>
  );
}
