import type { SupabaseClient } from "@supabase/supabase-js";
import { createTransaction } from "./finance-api";

const OFFLINE_QUEUE_NAME = "nusarta.offline_tx_queue.v1";

export interface QueuedOfflineTransaction {
  id: string;
  clientIdempotencyKey: string;
  userId: string;
  workspaceId?: string | null;
  kind: "income" | "expense";
  accountId: string;
  categoryId?: string | null;
  amount: number;
  title?: string;
  note?: string;
  occurredAt: string;
  queuedAt: string;
}

function getStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadOfflineQueue(): QueuedOfflineTransaction[] {
  const store = getStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(OFFLINE_QUEUE_NAME);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedOfflineTransaction[]) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items: QueuedOfflineTransaction[]): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(OFFLINE_QUEUE_NAME, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

function generateOfflineIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `offline-${crypto.randomUUID()}`;
  }
  return `offline-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function enqueueOfflineTransaction(
  item: Omit<QueuedOfflineTransaction, "id" | "clientIdempotencyKey" | "queuedAt"> & {
    clientIdempotencyKey?: string;
  },
): QueuedOfflineTransaction {
  const clientIdempotencyKey =
    item.clientIdempotencyKey && item.clientIdempotencyKey.length >= 16
      ? item.clientIdempotencyKey
      : generateOfflineIdempotencyKey();
  const entry: QueuedOfflineTransaction = {
    ...item,
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    clientIdempotencyKey,
    queuedAt: new Date().toISOString(),
  };
  const next = [...loadOfflineQueue(), entry];
  saveOfflineQueue(next);
  return entry;
}

export function clearOfflineQueue(): void {
  saveOfflineQueue([]);
}

export async function flushOfflineQueue(
  client: SupabaseClient,
  userId: string,
): Promise<{ synced: number; remaining: number }> {
  const all = loadOfflineQueue();
  const mine = all.filter((item) => item.userId === userId);
  if (mine.length === 0) return { synced: 0, remaining: 0 };

  const failedIds = new Set<string>();
  let synced = 0;

  for (const item of mine) {
    try {
      await createTransaction(client, userId, {
        kind: item.kind,
        accountId: item.accountId,
        categoryId: item.categoryId ?? null,
        amount: item.amount,
        title: item.title,
        note: item.note,
        occurredAt: item.occurredAt,
        workspaceId: item.workspaceId ?? null,
        clientIdempotencyKey: item.clientIdempotencyKey || `offline-legacy-${item.id}`,
      });
      synced += 1;
    } catch {
      failedIds.add(item.id);
    }
  }

  const remainingItems = all.filter(
    (item) => item.userId !== userId || failedIds.has(item.id),
  );
  saveOfflineQueue(remainingItems);
  return { synced, remaining: failedIds.size };
}
