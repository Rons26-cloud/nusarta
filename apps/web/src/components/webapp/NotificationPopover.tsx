"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  CheckCheck,
  PieChart,
  ReceiptText,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/finance-api";
import type { AppNotification } from "@/lib/finance-types";
import { getSupabaseClient } from "@/lib/supabase";
import { useWorkspace } from "./WorkspaceContext";

function formatRelativeId(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return "Baru saja";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

function NotifIcon({ type }: { type: AppNotification["type"] }) {
  if (type === "security") return <ShieldAlert className="h-4 w-4 text-amber-500" />;
  if (type === "budget") return <PieChart className="h-4 w-4 text-negative" />;
  if (type === "transfer") return <ArrowLeftRight className="h-4 w-4 text-brand" />;
  if (type === "transaction") return <ReceiptText className="h-4 w-4 text-positive" />;
  return <Sparkles className="h-4 w-4 text-nusa-gold" />;
}

export function NotificationPopover() {
  const { user, data, refresh, setActiveTab } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const notifications = data.notifications;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (evt: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(evt.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleMarkAll() {
    const client = getSupabaseClient();
    if (!client || !user || unreadCount === 0) return;
    setBusy(true);
    try {
      await markAllNotificationsRead(client, user.id);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleClickItem(item: AppNotification) {
    const client = getSupabaseClient();
    if (client && user && !item.is_read) {
      try {
        await markNotificationRead(client, user.id, item.id);
        await refresh();
      } catch {
        /* ignore */
      }
    }
    if (item.type === "security") {
      setActiveTab("security");
      setOpen(false);
    } else if (item.type === "budget") {
      setActiveTab("budgets");
      setOpen(false);
    } else if (item.type === "transaction" || item.type === "transfer") {
      setActiveTab("transactions");
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifikasi"
        aria-expanded={open}
        title="Pusat Notifikasi"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#E5F2EB] transition-colors hover:bg-white/20 hover:text-white"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-nusa-gold px-1 text-[10px] font-bold text-nusa-deepest">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Daftar Notifikasi NUSARTA"
          className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-border bg-muted/50 px-4 py-3">
            <div>
              <p className="font-display text-sm font-bold text-foreground">Notifikasi</p>
              <p className="text-[11px] text-muted-foreground">
                {unreadCount > 0
                  ? `${unreadCount} belum dibaca`
                  : "Semua notifikasi sudah dibaca"}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMarkAll()}
                className="inline-flex items-center gap-1 rounded-lg bg-nusa-primary/10 px-2.5 py-1.5 text-[11px] font-semibold text-brand hover:bg-nusa-primary/20 disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Tandai dibaca
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-7 w-7 text-muted-foreground/60" />
              <p className="mt-2 text-xs font-semibold text-foreground">Belum ada notifikasi</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Peringatan login perangkat baru, budget, dan aktivitas akun akan tampil di sini.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-border overflow-y-auto">
              {notifications.slice(0, 15).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void handleClickItem(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 ${
                      !item.is_read ? "bg-nusa-primary/5" : ""
                    }`}
                  >
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <NotifIcon type={item.type} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-foreground">{item.title}</p>
                        {!item.is_read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-nusa-gold" />
                        )}
                      </div>
                      {item.body && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                          {item.body}
                        </p>
                      )}
                      <p className="mt-1 text-[10px] font-medium text-muted-foreground">
                        {formatRelativeId(item.created_at)}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2.5 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setActiveTab("security");
                setOpen(false);
              }}
              className="font-semibold text-brand hover:underline"
            >
              Kelola Keamanan &amp; Perangkat
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
