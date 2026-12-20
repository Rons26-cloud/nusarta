import type { DebtRecord, RecurringBillRecord } from "./smart-features";

const REMINDER_PREFS_NAME = "nusarta.reminder_prefs.v1";

export interface ReminderPrefs {
  dailyEnabled: boolean;
  dailyTime: string; // HH:MM (24h), e.g. "20:00"
  billAlertsEnabled: boolean;
  lastDailyNotifiedDate: string | null;
}

export interface UpcomingBillAlert {
  id: string;
  source: "recurring" | "debt";
  title: string;
  amount: number;
  dueDate: string;
  daysUntil: number; // <0 overdue, 0 today, 1 tomorrow
  urgencyLabel: string;
}

const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  dailyEnabled: false,
  dailyTime: "20:00",
  billAlertsEnabled: true,
  lastDailyNotifiedDate: null,
};

export function loadReminderPrefs(): ReminderPrefs {
  if (typeof window === "undefined") return { ...DEFAULT_REMINDER_PREFS };
  try {
    const raw = window.localStorage.getItem(REMINDER_PREFS_NAME);
    if (!raw) return { ...DEFAULT_REMINDER_PREFS };
    const parsed = JSON.parse(raw) as Partial<ReminderPrefs>;
    return {
      dailyEnabled: Boolean(parsed.dailyEnabled),
      dailyTime:
        typeof parsed.dailyTime === "string" && /^\d{2}:\d{2}$/.test(parsed.dailyTime)
          ? parsed.dailyTime
          : "20:00",
      billAlertsEnabled: parsed.billAlertsEnabled !== false,
      lastDailyNotifiedDate:
        typeof parsed.lastDailyNotifiedDate === "string" ? parsed.lastDailyNotifiedDate : null,
    };
  } catch {
    return { ...DEFAULT_REMINDER_PREFS };
  }
}

export function saveReminderPrefs(next: Partial<ReminderPrefs>): ReminderPrefs {
  const merged: ReminderPrefs = {
    ...loadReminderPrefs(),
    ...next,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REMINDER_PREFS_NAME, JSON.stringify(merged));
    } catch {
      /* ignore */
    }
  }
  return merged;
}

export function loadUserLocalBillsAndDebts(userId?: string | null): {
  recurring: RecurringBillRecord[];
  debts: DebtRecord[];
} {
  if (typeof window === "undefined") return { recurring: [], debts: [] };
  const suffix = userId ?? "anon";
  let recurring: RecurringBillRecord[] = [];
  let debts: DebtRecord[] = [];
  try {
    const rawBills = window.localStorage.getItem(`nusarta.recurring.${suffix}`);
    if (rawBills) {
      const parsed = JSON.parse(rawBills);
      if (Array.isArray(parsed)) recurring = parsed as RecurringBillRecord[];
    }
  } catch {
    /* ignore */
  }
  try {
    const rawDebts = window.localStorage.getItem(`nusarta.debts.${suffix}`);
    if (rawDebts) {
      const parsed = JSON.parse(rawDebts);
      if (Array.isArray(parsed)) debts = parsed as DebtRecord[];
    }
  } catch {
    /* ignore */
  }
  return { recurring, debts };
}

function startOfDayMs(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Computes all recurring schedules and unpaid debts due overdue, today (H-0), or tomorrow (H-1).
 */
export function computeUpcomingDueAlerts(
  recurring: RecurringBillRecord[],
  debts: DebtRecord[],
  now = new Date(),
): UpcomingBillAlert[] {
  const todayMs = startOfDayMs(now);
  const DAY_MS = 86_400_000;
  const alerts: UpcomingBillAlert[] = [];

  for (const r of recurring) {
    if (!r.isActive || !r.nextDueDate) continue;
    const dueMs = startOfDayMs(new Date(r.nextDueDate));
    if (!Number.isFinite(dueMs)) continue;
    const diff = Math.round((dueMs - todayMs) / DAY_MS);
    if (diff <= 1) {
      alerts.push({
        id: `rec-${r.id}`,
        source: "recurring",
        title: r.title,
        amount: r.amount,
        dueDate: r.nextDueDate,
        daysUntil: diff,
        urgencyLabel:
          diff < 0
            ? `Terlewat ${Math.abs(diff)} hari`
            : diff === 0
              ? "Jatuh tempo HARI INI"
              : "Besok (H-1)",
      });
    }
  }

  for (const d of debts) {
    if (d.status === "settled" || !d.dueDate) continue;
    const remaining = Math.max(0, d.amount - d.paidAmount);
    if (remaining <= 0) continue;
    const dueMs = startOfDayMs(new Date(d.dueDate));
    if (!Number.isFinite(dueMs)) continue;
    const diff = Math.round((dueMs - todayMs) / DAY_MS);
    if (diff <= 1) {
      alerts.push({
        id: `debt-${d.id}`,
        source: "debt",
        title: `${d.kind === "payable" ? "Hutang" : "Piutang"}: ${d.personName}`,
        amount: remaining,
        dueDate: d.dueDate,
        daysUntil: diff,
        urgencyLabel:
          diff < 0
            ? `Terlewat ${Math.abs(diff)} hari`
            : diff === 0
              ? "Jatuh tempo HARI INI"
              : "Besok (H-1)",
      });
    }
  }

  return alerts.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function shouldTriggerDailyReminder(
  prefs: ReminderPrefs,
  todayTxCount: number,
  now = new Date(),
): boolean {
  if (!prefs.dailyEnabled || todayTxCount > 0) return false;
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
  if (prefs.lastDailyNotifiedDate === todayIso) return false;
  const [hStr, mStr] = prefs.dailyTime.split(":");
  const targetMinutes = Number(hStr) * 60 + Number(mStr);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return currentMinutes >= targetMinutes;
}

export function sendBrowserReminderNotification(title: string, body: string): boolean {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (window.Notification.permission !== "granted") return false;
  try {
    new window.Notification(title, {
      body,
      icon: "/android-chrome-192x192.png?v=official-n",
      badge: "/favicon-48x48.png?v=official-n",
    });
    return true;
  } catch {
    return false;
  }
}
