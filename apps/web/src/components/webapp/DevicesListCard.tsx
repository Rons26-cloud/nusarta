"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  Globe,
  Laptop,
  MapPin,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  fetchCurrentDeviceContext,
  formatDateTimeId,
  removeUserDevice,
  type DetectedDeviceContext,
} from "@/lib/finance-api";
import type { DeviceRecord } from "@/lib/finance-types";
import { getOrCreateWebDeviceId } from "@/lib/pin-lock";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

function parseFallbackDeviceDisplay(dev: DeviceRecord): {
  title: string;
  region: string;
} {
  const rawName = dev.device_name || `Perangkat ${dev.platform}`;
  if (dev.location_label) {
    return { title: rawName, region: dev.location_label };
  }
  const parts = rawName.split(" • ");
  if (parts.length >= 2) {
    return { title: parts[0], region: parts.slice(1).join(" • ") };
  }
  return {
    title: rawName,
    region: dev.timezone ? `Zona ${dev.timezone}` : "Wilayah belum tercatat",
  };
}

export function DevicesListCard() {
  const { user, data, refresh } = useWorkspace();
  const [currentDeviceId] = useState(() => getOrCreateWebDeviceId());
  const [liveContext, setLiveContext] = useState<DetectedDeviceContext | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    void fetchCurrentDeviceContext().then(setLiveContext);
  }, []);

  async function handleRemoveDevice(dev: DeviceRecord) {
    if (!user) return;
    const { title } = parseFallbackDeviceDisplay(dev);
    if (!window.confirm(`Hapus riwayat perangkat "${title}" dari daftar akunmu?`)) {
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;
    setRemovingId(dev.id);
    try {
      await removeUserDevice(client, user.id, dev.id);
      await refresh();
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
            <Laptop className="h-4 w-4 text-brand" />
            Perangkat &amp; Wilayah Daftar / Login ({data.devices.length})
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Pantau setiap HP Android &amp; browser tempat akun NUSARTA kamu terdaftar atau pernah
            masuk beserta wilayahnya.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-nusa-primary/10 px-3 py-1 text-[11px] font-semibold text-brand">
          <ShieldCheck className="h-3.5 w-3.5" />
          Deteksi Otomatis Edge
        </span>
      </div>

      {/* Live Current Device & Region Banner */}
      {liveContext && (
        <div className="mt-4 rounded-2xl border border-nusa-primary/25 bg-nusa-primary/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-bold text-brand">
              {liveContext.deviceKind === "desktop" ? (
                <Laptop className="h-4 w-4" />
              ) : (
                <Smartphone className="h-4 w-4" />
              )}
              Perangkat Aktif Saat Ini: {liveContext.deviceLabel}
            </p>
            <span className="rounded-full bg-positive/15 px-2.5 py-0.5 text-[10px] font-bold text-positive">
              Sedang Digunakan
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <MapPin className="h-3.5 w-3.5 text-brand" />
              Wilayah: {liveContext.locationLabel}
            </span>
            {liveContext.timezone && (
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3.5 w-3.5" />
                {liveContext.timezone}
              </span>
            )}
            {liveContext.ipMasked && (
              <span className="font-mono text-[11px]">IP: {liveContext.ipMasked}</span>
            )}
          </div>
        </div>
      )}

      {/* Full Registered & Logged-In Devices List */}
      {data.devices.length === 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">
          Belum ada riwayat perangkat tercatat. Muat ulang halaman untuk mendaftarkan perangkat ini.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {data.devices.map((dev, index) => {
            const isCurrent = dev.device_identifier === currentDeviceId;
            const { title, region } = parseFallbackDeviceDisplay(dev);
            const isRegisteredDevice =
              dev.first_action === "register" ||
              (dev.first_action == null && index === data.devices.length - 1);
            const firstSeen = dev.first_seen_at ?? dev.created_at;

            return (
              <li
                key={dev.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3.5 text-sm"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isCurrent
                        ? "bg-nusa-primary text-white"
                        : "bg-muted text-brand"
                    }`}
                  >
                    {dev.platform === "web" ? (
                      <Laptop className="h-4 w-4" />
                    ) : (
                      <Smartphone className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate font-semibold text-foreground">{title}</p>
                      {isCurrent && (
                        <span className="rounded-full bg-positive/15 px-2 py-0.5 text-[10px] font-bold text-positive">
                          Perangkat Ini
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isRegisteredDevice
                            ? "bg-nusa-gold/20 text-accent-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <UserCheck className="h-2.5 w-2.5" />
                        {isRegisteredDevice ? "Daftar & Login" : "Login"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <MapPin className="h-3.5 w-3.5 text-brand" />
                        {region}
                      </span>
                      <span>
                        Platform: <strong className="uppercase">{dev.platform}</strong>
                        {dev.app_version ? ` · v${dev.app_version}` : ""}
                      </span>
                      {dev.ip_masked && (
                        <span className="font-mono text-[11px]">IP: {dev.ip_masked}</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Terakhir aktif: {formatDateTimeId(dev.last_seen_at)}
                      </span>
                      <span>Pertama tercatat: {formatDateTimeId(firstSeen)}</span>
                    </div>
                  </div>
                </div>

                {!isCurrent && (
                  <button
                    type="button"
                    disabled={removingId === dev.id}
                    onClick={() => void handleRemoveDevice(dev)}
                    aria-label={`Hapus perangkat ${title}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-negative hover:bg-negative/10 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
