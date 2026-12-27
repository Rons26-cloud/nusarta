import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  DEFAULT_CATEGORIES_SEED,
  type Account,
  type AccountConnection,
  type AccountType,
  type AppNotification,
  type AuditEvent,
  type Budget,
  type BudgetPeriod,
  type Category,
  type DeviceRecord,
  type FeatureFlagRow,
  type FinancialGoal,
  type FutureTransfer,
  type GoalPeriod,
  type Institution,
  type Profile,
  type SecurityEvent,
  type Transaction,
  type TransactionKind,
  type TransactionTransfer,
  type TransferRecipient,
  type WorkspaceData,
} from "./finance-types";
import {
  getBrowserDeviceLabel,
  getOrCreateWebDeviceId,
  isBiometricEnabled,
} from "./pin-lock";
import { isImpossibleTravel, validateReceiptFile } from "./security-guard";
import {
  formatGlobalCompactMoney,
  formatGlobalMoney,
  getActiveGlobalLocale,
  getBcp47Locale,
} from "./global-locale";

function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatIdr(amount: number, currency?: string): string {
  return formatGlobalMoney(amount, currency);
}

export function formatCompactIdr(amount: number, currency?: string): string {
  return formatGlobalCompactMoney(amount, currency);
}

export function formatDateId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const prefs = getActiveGlobalLocale();
  const locale = getBcp47Locale(prefs.language, prefs.country);
  return d.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const prefs = getActiveGlobalLocale();
  const locale = getBcp47Locale(prefs.language, prefs.country);
  return d.toLocaleString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function ensureUserBootstrap(
  client: SupabaseClient,
  user: User,
): Promise<void> {
  const displayName =
    typeof user.user_metadata?.display_name === "string" &&
    user.user_metadata.display_name.trim().length > 0
      ? user.user_metadata.display_name.trim()
      : null;

  try {
    await client.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        ...(displayName ? { display_name: displayName } : {}),
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
  } catch {
    /* best-effort profile seed */
  }

  try {
    await client
      .from("app_settings")
      .upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
  } catch {
    /* best-effort settings seed */
  }

  try {
    const { count } = await client
      .from("categories")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if (count === 0) {
      const rpcRes = await client.rpc("seed_default_categories", {
        p_user_id: user.id,
      });
      if (rpcRes.error) {
        await client.from("categories").upsert(
          DEFAULT_CATEGORIES_SEED.map((cat) => ({
            user_id: user.id,
            name: cat.name,
            kind: cat.kind,
            icon: cat.icon,
            color: cat.color,
            is_default: true,
          })),
          { onConflict: "user_id,name", ignoreDuplicates: true },
        );
      }
    }
  } catch {
    /* best-effort category seed */
  }
}

export interface DetectedDeviceContext {
  deviceLabel: string;
  browserName: string;
  osName: string;
  deviceKind: "mobile" | "tablet" | "desktop";
  city: string | null;
  region: string | null;
  country: string | null;
  locationLabel: string;
  timezone: string | null;
  ipMasked: string | null;
}

export async function fetchCurrentDeviceContext(): Promise<DetectedDeviceContext> {
  const fallbackTz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || null
      : null;
  const fallback: DetectedDeviceContext = {
    deviceLabel: getBrowserDeviceLabel(),
    browserName: "Browser",
    osName: "Web",
    deviceKind: "desktop",
    city: null,
    region: null,
    country: null,
    locationLabel: fallbackTz ? `Zona ${fallbackTz}` : "Wilayah terdeteksi otomatis",
    timezone: fallbackTz,
    ipMasked: null,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const res = await fetch("/api/device-context", { cache: "no-store" });
    if (!res.ok) return fallback;
    const json = (await res.json()) as Partial<DetectedDeviceContext>;
    return {
      deviceLabel: json.deviceLabel || fallback.deviceLabel,
      browserName: json.browserName || fallback.browserName,
      osName: json.osName || fallback.osName,
      deviceKind: json.deviceKind || fallback.deviceKind,
      city: json.city ?? null,
      region: json.region ?? null,
      country: json.country ?? null,
      locationLabel: json.locationLabel || fallback.locationLabel,
      timezone: json.timezone ?? fallbackTz,
      ipMasked: json.ipMasked ?? null,
    };
  } catch {
    return fallback;
  }
}

export async function registerCurrentWebDevice(
  client: SupabaseClient,
  userId: string,
  action: "register" | "login" = "login",
): Promise<void> {
  try {
    const deviceIdentifier = getOrCreateWebDeviceId();
    const ctx = await fetchCurrentDeviceContext();
    const nowIso = new Date().toISOString();

    // Detect whether this is a brand-new device or impossible-travel country jump
    let isNewDeviceAlertNeeded = false;
    let impossibleTravelFrom: string | null = null;
    if (action === "login") {
      try {
        const { data: existingDevices } = await client
          .from("devices")
          .select("device_identifier, location_country, last_seen_at")
          .eq("user_id", userId)
          .order("last_seen_at", { ascending: false });
        if (existingDevices && existingDevices.length > 0) {
          const alreadyKnown = existingDevices.some(
            (row) => row.device_identifier === deviceIdentifier,
          );
          if (!alreadyKnown) isNewDeviceAlertNeeded = true;
          const latest = existingDevices[0] as {
            location_country?: string | null;
            last_seen_at?: string | null;
          };
          if (
            isImpossibleTravel(
              latest.location_country,
              latest.last_seen_at,
              ctx.country,
            )
          ) {
            impossibleTravelFrom = latest.location_country ?? null;
          }
        }
      } catch {
        /* ignore pre-check errors */
      }
    }

    const basePayload = {
      user_id: userId,
      device_identifier: deviceIdentifier,
      platform: "web",
      app_version: "web-2.3",
      device_name: `${ctx.deviceLabel} • ${ctx.locationLabel}`,
      biometric_enabled: isBiometricEnabled(),
      last_seen_at: nowIso,
    };

    const richPayload = {
      ...basePayload,
      device_name: ctx.deviceLabel,
      os_version: ctx.osName,
      browser_name: ctx.browserName,
      location_city: ctx.city,
      location_region: ctx.region,
      location_country: ctx.country,
      location_label: ctx.locationLabel,
      timezone: ctx.timezone,
      ip_masked: ctx.ipMasked,
      first_action: action,
    };

    const { error } = await client
      .from("devices")
      .upsert(richPayload, { onConflict: "user_id,device_identifier" });

    if (error) {
      // Graceful fallback when migration 20261213000002 has not been applied yet.
      await client
        .from("devices")
        .upsert(basePayload, { onConflict: "user_id,device_identifier" });
    }

    if (impossibleTravelFrom) {
      try {
        await client.from("notifications").insert({
          user_id: userId,
          type: "security",
          title: "Peringatan Anomali Lokasi (Impossible Travel)",
          body: `Login terdeteksi di ${ctx.locationLabel} tak lama setelah aktivitas dari ${impossibleTravelFrom}. Jika bukan Anda, segera buka Keamanan → Cabut Semua Sesi.`,
          is_read: false,
        });
        await client.rpc("log_security_event", {
          p_event_type: "impossible_travel_alert",
          p_metadata: {
            previous_country: impossibleTravelFrom,
            current_location: ctx.locationLabel,
            device: ctx.deviceLabel,
          },
        });
      } catch {
        /* best-effort anomaly notification */
      }
    } else if (isNewDeviceAlertNeeded) {
      try {
        await client.from("notifications").insert({
          user_id: userId,
          type: "security",
          title: "Login Perangkat Baru Terdeteksi",
          body: `Akun NUSARTA masuk dari ${ctx.deviceLabel} (${ctx.locationLabel}). Jika ini bukan Anda, buka Keamanan lalu pilih Keluarkan Semua Perangkat.`,
          is_read: false,
        });
        await client.rpc("log_security_event", {
          p_event_type: "new_device_login",
          p_metadata: {
            device: ctx.deviceLabel,
            location: ctx.locationLabel,
            platform: "web",
          },
        });
      } catch {
        /* best-effort security notification */
      }
    }
  } catch {
    /* best-effort device registration */
  }
}

export async function removeUserDevice(
  client: SupabaseClient,
  userId: string,
  deviceId: string,
): Promise<void> {
  const { error } = await client
    .from("devices")
    .delete()
    .eq("id", deviceId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function fetchWorkspaceData(
  client: SupabaseClient,
  userId: string,
): Promise<WorkspaceData> {
  const [
    profileRes,
    accountsRes,
    categoriesRes,
    transactionsRes,
    transfersRes,
    budgetsRes,
    goalsRes,
    institutionsRes,
    notificationsRes,
    devicesRes,
    connectionsRes,
    recipientsRes,
    futureTransfersRes,
    featureFlagsRes,
    securityEventsRes,
    auditEventsRes,
  ] = await Promise.all([
    client.from("profiles").select("*").eq("id", userId).maybeSingle(),
    client
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: true }),
    client
      .from("categories")
      .select("*")
      .eq("user_id", userId)
      .order("kind", { ascending: true })
      .order("name", { ascending: true }),
    client
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .limit(500),
    client.from("transaction_transfers").select("*"),
    client
      .from("budgets")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    client
      .from("financial_goals")
      .select("*")
      .eq("user_id", userId)
      .order("is_archived", { ascending: true })
      .order("created_at", { ascending: false }),
    client
      .from("institutions")
      .select("*")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    client
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    client
      .from("devices")
      .select("*")
      .eq("user_id", userId)
      .order("last_seen_at", { ascending: false }),
    client
      .from("account_connections")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    client
      .from("transfer_recipients")
      .select("*")
      .eq("user_id", userId)
      .order("is_favorite", { ascending: false })
      .order("created_at", { ascending: false }),
    client
      .from("future_transfers")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    client.from("feature_flags").select("*").order("id", { ascending: true }),
    client
      .from("security_events")
      .select("id, user_id, event_category, event_type, severity, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
    client
      .from("audit_events")
      .select("id, user_id, event_type, event_category, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const firstFatal =
    accountsRes.error ??
    categoriesRes.error ??
    transactionsRes.error ??
    budgetsRes.error ??
    goalsRes.error;
  if (firstFatal) {
    throw new Error(firstFatal.message);
  }

  const transferByTxn = new Map<string, TransactionTransfer>();
  for (const row of transfersRes.data ?? []) {
    transferByTxn.set(row.transaction_id as string, {
      id: row.id as string,
      transaction_id: row.transaction_id as string,
      from_account_id: row.from_account_id as string,
      to_account_id: row.to_account_id as string,
      amount: toNumber(row.amount),
    });
  }

  const accounts: Account[] = (accountsRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    name: row.name as string,
    type: row.type as AccountType,
    balance: toNumber(row.balance),
    opening_balance: toNumber(row.opening_balance ?? row.balance),
    currency_code: (row.currency_code as string) || "IDR",
    is_archived: Boolean(row.is_archived),
    institution_id: (row.institution_id as string | null) ?? null,
    masked_account_number: (row.masked_account_number as string | null) ?? null,
    last_four: (row.last_four as string | null) ?? null,
    display_name: (row.display_name as string | null) ?? null,
    is_primary: Boolean(row.is_primary),
    connection_type: (row.connection_type as string) || "manual",
    connection_status: (row.connection_status as string) || "manual",
    last_synced_at: (row.last_synced_at as string | null) ?? null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  }));

  const categories: Category[] = (categoriesRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    name: row.name as string,
    kind: row.kind as TransactionKind,
    icon: (row.icon as string | null) ?? null,
    color: (row.color as string | null) ?? null,
    is_default: Boolean(row.is_default),
    is_archived: Boolean(row.is_archived),
    created_at: row.created_at as string,
  }));

  const transactions: Transaction[] = (transactionsRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    account_id: row.account_id as string,
    category_id: (row.category_id as string | null) ?? null,
    kind: row.kind as TransactionKind,
    source: (row.source as string) || "manual",
    amount: toNumber(row.amount),
    title: (row.title as string | null) ?? null,
    note: (row.note as string | null) ?? null,
    status: (row.status as string) || "completed",
    occurred_at: row.occurred_at as string,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    transfer: transferByTxn.get(row.id as string) ?? null,
  }));

  const budgets: Budget[] = (budgetsRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    category_id: (row.category_id as string | null) ?? null,
    amount: toNumber(row.amount),
    period: (row.period as BudgetPeriod) || "monthly",
    alert_threshold: toNumber(row.alert_threshold ?? 80),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  }));

  const goals: FinancialGoal[] = (goalsRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    name: row.name as string,
    target: toNumber(row.target),
    current: toNumber(row.current),
    deadline: (row.deadline as string | null) ?? null,
    period: (row.period as GoalPeriod | null) ?? null,
    is_archived: Boolean(row.is_archived),
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  }));

  const institutions: Institution[] = (institutionsRes.data ?? []).map((row) => ({
    id: row.id as string,
    code: row.code as string,
    name: row.name as string,
    institution_type: row.institution_type as Institution["institution_type"],
    logo_url: (row.logo_url as string | null) ?? null,
    country: (row.country as string) || "ID",
    is_active: Boolean(row.is_active),
    provider_support:
      row.provider_support && typeof row.provider_support === "object"
        ? (row.provider_support as Institution["provider_support"])
        : undefined,
  }));

  const notifications: AppNotification[] = (notificationsRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    type: row.type as string,
    title: row.title as string,
    body: (row.body as string | null) ?? null,
    is_read: Boolean(row.is_read),
    created_at: row.created_at as string,
  }));

  const devices: DeviceRecord[] = (devicesRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    device_identifier: row.device_identifier as string,
    platform: (row.platform as DeviceRecord["platform"]) || "web",
    app_version: (row.app_version as string | null) ?? null,
    device_name: (row.device_name as string | null) ?? null,
    trusted: Boolean(row.trusted),
    biometric_enabled: Boolean(row.biometric_enabled),
    last_seen_at: row.last_seen_at as string,
    revoked_at: (row.revoked_at as string | null) ?? null,
    created_at: row.created_at as string,
    os_version: (row.os_version as string | null) ?? null,
    browser_name: (row.browser_name as string | null) ?? null,
    location_city: (row.location_city as string | null) ?? null,
    location_region: (row.location_region as string | null) ?? null,
    location_country: (row.location_country as string | null) ?? null,
    location_label: (row.location_label as string | null) ?? null,
    timezone: (row.timezone as string | null) ?? null,
    ip_masked: (row.ip_masked as string | null) ?? null,
    first_action: (row.first_action as "register" | "login" | null) ?? null,
    first_seen_at: (row.first_seen_at as string | null) ?? null,
    login_count: typeof row.login_count === "number" ? row.login_count : null,
  }));

  const connections: AccountConnection[] = (connectionsRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    institution_id: row.institution_id as string,
    financial_account_id: (row.financial_account_id as string | null) ?? null,
    provider: (row.provider as string | null) ?? null,
    status: (row.status as string) || "manual",
    last_synced_at: (row.last_synced_at as string | null) ?? null,
    created_at: row.created_at as string,
  }));

  const recipients: TransferRecipient[] = (recipientsRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    institution_id: row.institution_id as string,
    recipient_type: (row.recipient_type as TransferRecipient["recipient_type"]) || "bank",
    display_name: row.display_name as string,
    account_reference_masked: (row.account_reference_masked as string | null) ?? null,
    is_favorite: Boolean(row.is_favorite),
    created_at: row.created_at as string,
  }));

  const futureTransfers: FutureTransfer[] = (futureTransfersRes.data ?? []).map((row) => ({
    id: row.id as string,
    user_id: row.user_id as string,
    source_financial_account_id: row.source_financial_account_id as string,
    destination_type: (row.destination_type as FutureTransfer["destination_type"]) || "bank",
    destination_institution_id: (row.destination_institution_id as string | null) ?? null,
    destination_account_reference: (row.destination_account_reference as string | null) ?? null,
    recipient_name: (row.recipient_name as string | null) ?? null,
    amount: toNumber(row.amount),
    fee_amount: toNumber(row.fee_amount),
    total_amount: toNumber(row.total_amount),
    currency: (row.currency as string) || "IDR",
    provider: (row.provider as string | null) ?? null,
    status: (row.status as string) || "draft",
    created_at: row.created_at as string,
  }));

  const featureFlags: FeatureFlagRow[] = (featureFlagsRes.data ?? []).map((row) => ({
    id: row.id as string,
    enabled: Boolean(row.enabled),
    description: (row.description as string | null) ?? null,
  }));

  const securityEvents: SecurityEvent[] = (securityEventsRes.data ?? []).map((row) => ({
    id: Number(row.id),
    user_id: (row.user_id as string | null) ?? null,
    event_category: row.event_category as string,
    event_type: row.event_type as string,
    severity: Number(row.severity ?? 0),
    created_at: row.created_at as string,
  }));

  const auditEvents: AuditEvent[] = (auditEventsRes.data ?? []).map((row) => ({
    id: Number(row.id),
    user_id: (row.user_id as string | null) ?? null,
    event_type: row.event_type as string,
    event_category: (row.event_category as string | null) ?? null,
    created_at: row.created_at as string,
  }));

  return {
    profile: (profileRes.data as Profile | null) ?? null,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    institutions,
    notifications,
    devices,
    connections,
    recipients,
    futureTransfers,
    featureFlags,
    securityEvents,
    auditEvents,
  };
}

export async function createAccount(
  client: SupabaseClient,
  userId: string,
  input: {
    name: string;
    type: AccountType;
    openingBalance: number;
    currencyCode?: string;
    institutionId?: string | null;
    lastFour?: string | null;
    isPrimary?: boolean;
  },
): Promise<void> {
  if (input.isPrimary) {
    await client.from("accounts").update({ is_primary: false }).eq("user_id", userId);
  }
  const cleanFour = input.lastFour?.replace(/\D/g, "").slice(-4) || null;
  const currency = (
    input.currencyCode ||
    getActiveGlobalLocale().currency ||
    "IDR"
  ).toUpperCase();
  const { error } = await client.from("accounts").insert({
    user_id: userId,
    name: input.name.trim(),
    type: input.type,
    opening_balance: input.openingBalance,
    balance: input.openingBalance,
    currency_code: currency,
    institution_id: input.institutionId || null,
    last_four: cleanFour,
    masked_account_number: cleanFour ? `•••• ${cleanFour}` : null,
    is_primary: Boolean(input.isPrimary),
    connection_type: "manual",
    connection_status: "manual",
  });
  if (error) throw new Error(error.message);
}

export async function updateAccount(
  client: SupabaseClient,
  userId: string,
  accountId: string,
  input: { name?: string; is_archived?: boolean; is_primary?: boolean },
): Promise<void> {
  if (input.is_primary) {
    await client.from("accounts").update({ is_primary: false }).eq("user_id", userId);
  }
  const { error } = await client
    .from("accounts")
    .update(input)
    .eq("id", accountId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/**
 * Reconciles an account's stored balance with a real-time balance reported
 * by a bank or e-wallet notification ("Saldo akhir Rp X"), adjusting
 * opening_balance by the delta so the Supabase ledger stays consistent.
 */
export async function calibrateAccountBalance(
  client: SupabaseClient,
  userId: string,
  accountId: string,
  targetBalance: number,
): Promise<void> {
  if (!Number.isFinite(targetBalance) || targetBalance < 0) return;
  const { data: row, error: fetchError } = await client
    .from("accounts")
    .select("balance, opening_balance")
    .eq("id", accountId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchError || !row) return;
  const currentBal = toNumber(row.balance);
  const openingBal = toNumber(row.opening_balance ?? row.balance);
  const delta = targetBalance - currentBal;
  const payload: Record<string, unknown> = {
    last_synced_at: new Date().toISOString(),
  };
  if (Math.abs(delta) >= 1) {
    payload.opening_balance = openingBal + delta;
    payload.balance = targetBalance;
  }
  await client
    .from("accounts")
    .update(payload)
    .eq("id", accountId)
    .eq("user_id", userId);
}

export async function deleteAccount(
  client: SupabaseClient,
  userId: string,
  accountId: string,
): Promise<void> {
  const { error } = await client
    .from("accounts")
    .delete()
    .eq("id", accountId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function createTransaction(
  client: SupabaseClient,
  userId: string,
  input: {
    accountId: string;
    categoryId: string | null;
    kind: "income" | "expense";
    amount: number;
    title?: string;
    note?: string;
    occurredAt?: string;
    workspaceId?: string | null;
    branchId?: string | null;
    clientIdempotencyKey?: string | null;
  },
): Promise<string | null> {
  const basePayload = {
    user_id: userId,
    account_id: input.accountId,
    category_id: input.categoryId || null,
    kind: input.kind,
    source: "manual",
    amount: input.amount,
    title: input.title?.trim() || null,
    note: input.note?.trim() || null,
    occurred_at: input.occurredAt || new Date().toISOString(),
  };

  const extendedPayload = {
    ...basePayload,
    ...(input.workspaceId ? { workspace_id: input.workspaceId } : {}),
    ...(input.branchId ? { branch_id: input.branchId } : {}),
    ...(input.clientIdempotencyKey
      ? { client_idempotency_key: input.clientIdempotencyKey }
      : {}),
  };

  let res = await client
    .from("transactions")
    .insert(extendedPayload)
    .select("id")
    .maybeSingle();

  if (
    res.error &&
    (input.workspaceId || input.branchId || input.clientIdempotencyKey)
  ) {
    // Idempotent duplicate replay: return existing transaction ID instead of failing
    if (res.error.code === "23505" && input.clientIdempotencyKey) {
      const existing = await client
        .from("transactions")
        .select("id")
        .eq("user_id", userId)
        .eq("client_idempotency_key", input.clientIdempotencyKey)
        .maybeSingle();
      if (!existing.error && existing.data?.id) {
        return String(existing.data.id);
      }
    }
    // Progressive fallback if Phase 2 columns are not yet applied to the DB
    if (res.error.code !== "23505") {
      res = await client
        .from("transactions")
        .insert(basePayload)
        .select("id")
        .maybeSingle();
    }
  }

  if (res.error) throw new Error(res.error.message);
  return res.data?.id ? String(res.data.id) : null;
}

export async function uploadTransactionReceipt(
  client: SupabaseClient,
  userId: string,
  transactionId: string,
  file: File,
): Promise<void> {
  const verified = await validateReceiptFile(file);
  if (!verified.ok) {
    throw new Error(verified.reason || "File struk tidak valid.");
  }
  const baseSafe =
    file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 60) || "struk";
  const safeName = `${baseSafe}.${verified.extension}`;
  const storagePath = `${userId}/${transactionId}/${Date.now()}-${safeName}`;
  const { error: uploadErr } = await client.storage
    .from("receipts")
    .upload(storagePath, file, {
      contentType: verified.mimeType,
      upsert: false,
    });
  if (uploadErr) {
    throw new Error(uploadErr.message);
  }
  const { error: dbErr } = await client.from("transaction_attachments").insert({
    user_id: userId,
    transaction_id: transactionId,
    storage_path: storagePath,
    file_name: safeName,
    mime_type: verified.mimeType,
    file_size_bytes: file.size,
  });
  if (dbErr) throw new Error(dbErr.message);
}

export async function fetchTransactionReceiptMap(
  client: SupabaseClient,
  userId: string,
): Promise<Record<string, { storagePath: string; fileName: string }>> {
  try {
    const { data, error } = await client
      .from("transaction_attachments")
      .select("transaction_id, storage_path, file_name")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error || !data) return {};
    const map: Record<string, { storagePath: string; fileName: string }> = {};
    for (const row of data) {
      const txId = String(row.transaction_id);
      if (!map[txId]) {
        map[txId] = {
          storagePath: String(row.storage_path),
          fileName: String(row.file_name ?? "struk"),
        };
      }
    }
    return map;
  } catch {
    return {};
  }
}

export async function createReceiptSignedUrl(
  client: SupabaseClient,
  storagePath: string,
): Promise<string | null> {
  try {
    const { data, error } = await client.storage
      .from("receipts")
      .createSignedUrl(storagePath, 120);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

export async function createInternalTransfer(
  client: SupabaseClient,
  input: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    note?: string;
  },
): Promise<void> {
  const { error } = await client.rpc("create_internal_transfer", {
    from_account_id: input.fromAccountId,
    to_account_id: input.toAccountId,
    amount: input.amount,
    note: input.note?.trim() || null,
  });
  if (error) throw new Error(error.message);
}

export async function updateTransaction(
  client: SupabaseClient,
  userId: string,
  transactionId: string,
  input: {
    accountId: string;
    categoryId: string | null;
    kind: "income" | "expense";
    amount: number;
    title?: string;
    note?: string;
    occurredAt?: string;
  },
): Promise<void> {
  const { error } = await client
    .from("transactions")
    .update({
      account_id: input.accountId,
      category_id: input.categoryId || null,
      kind: input.kind,
      amount: input.amount,
      title: input.title?.trim() || null,
      note: input.note?.trim() || null,
      occurred_at: input.occurredAt || new Date().toISOString(),
    })
    .eq("id", transactionId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function deleteTransaction(
  client: SupabaseClient,
  userId: string,
  transactionId: string,
): Promise<void> {
  const { error } = await client
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function createBudget(
  client: SupabaseClient,
  userId: string,
  input: {
    categoryId: string | null;
    amount: number;
    period: BudgetPeriod;
    alertThreshold?: number;
  },
): Promise<void> {
  const { error } = await client.from("budgets").insert({
    user_id: userId,
    category_id: input.categoryId || null,
    amount: input.amount,
    period: input.period,
    alert_threshold: input.alertThreshold ?? 80,
  });
  if (error) throw new Error(error.message);
}

export async function deleteBudget(
  client: SupabaseClient,
  userId: string,
  budgetId: string,
): Promise<void> {
  const { error } = await client
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function createGoal(
  client: SupabaseClient,
  userId: string,
  input: {
    name: string;
    target: number;
    current: number;
    deadline?: string | null;
    period?: GoalPeriod | null;
  },
): Promise<void> {
  const { error } = await client.from("financial_goals").insert({
    user_id: userId,
    name: input.name.trim(),
    target: input.target,
    current: input.current,
    deadline: input.deadline || null,
    period: input.period || null,
  });
  if (error) throw new Error(error.message);
}

export async function updateGoalProgress(
  client: SupabaseClient,
  userId: string,
  goalId: string,
  current: number,
): Promise<void> {
  const { error } = await client
    .from("financial_goals")
    .update({ current: Math.max(0, current) })
    .eq("id", goalId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function deleteGoal(
  client: SupabaseClient,
  userId: string,
  goalId: string,
): Promise<void> {
  const { error } = await client
    .from("financial_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function createCategory(
  client: SupabaseClient,
  userId: string,
  input: { name: string; kind: "income" | "expense"; color: string },
): Promise<void> {
  const { error } = await client.from("categories").insert({
    user_id: userId,
    name: input.name.trim(),
    kind: input.kind,
    color: input.color,
    is_default: false,
  });
  if (error) throw new Error(error.message);
}

export async function deleteCategory(
  client: SupabaseClient,
  userId: string,
  categoryId: string,
): Promise<void> {
  const { error } = await client
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9._]/g, "")
    .slice(0, 30);
}

export function resolveProfileAvatarUrl(
  client: SupabaseClient | null,
  profile: Profile | null,
  user: User | null,
): string | null {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const direct = profile?.avatar_url?.trim();
  if (direct && (direct.startsWith("https://") || direct.startsWith("data:image/"))) {
    return direct;
  }
  if (profile?.avatar_path && client) {
    const pub = client.storage.from("avatars").getPublicUrl(profile.avatar_path).data.publicUrl;
    if (pub) return pub;
  }
  const metaAvatar = typeof meta.avatar_url === "string" ? meta.avatar_url.trim() : "";
  if (metaAvatar && (metaAvatar.startsWith("https://") || metaAvatar.startsWith("data:image/"))) {
    return metaAvatar;
  }
  const googlePic = typeof meta.picture === "string" ? meta.picture.trim() : "";
  if (googlePic && googlePic.startsWith("https://")) {
    return googlePic;
  }
  return null;
}

export function resolveProfileUsername(profile: Profile | null, user: User | null): string {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const fromProfile = profile?.username ? sanitizeUsername(profile.username) : "";
  if (fromProfile) return fromProfile;
  const fromMeta = typeof meta.username === "string" ? sanitizeUsername(meta.username) : "";
  if (fromMeta) return fromMeta;
  const emailLocal = user?.email?.split("@")[0] ?? "";
  return sanitizeUsername(emailLocal) || "pengguna";
}

async function compressAvatarSquare(
  file: File,
  size = 256,
): Promise<{ blob: Blob; dataUrl: string; contentType: string; ext: string }> {
  const dataUrlRaw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Gagal membaca berkas foto."));
    reader.readAsDataURL(file);
  });

  if (typeof document === "undefined") {
    return { blob: file, dataUrl: dataUrlRaw, contentType: file.type || "image/jpeg", ext: "jpg" };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Format gambar tidak didukung."));
    el.src = dataUrlRaw;
  });

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { blob: file, dataUrl: dataUrlRaw, contentType: file.type || "image/jpeg", ext: "jpg" };
  }

  // Center-crop square
  const minSide = Math.min(img.width, img.height);
  const sx = Math.round((img.width - minSide) / 2);
  const sy = Math.round((img.height - minSide) / 2);
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  const webpDataUrl = canvas.toDataURL("image/webp", 0.82);
  const isWebp = webpDataUrl.startsWith("data:image/webp");
  const contentType = isWebp ? "image/webp" : "image/jpeg";
  const ext = isWebp ? "webp" : "jpg";
  const finalDataUrl = isWebp ? webpDataUrl : canvas.toDataURL("image/jpeg", 0.82);

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (b) => resolve(b ?? file),
      contentType,
      0.82,
    );
  });

  return { blob, dataUrl: finalDataUrl, contentType, ext };
}

export async function uploadProfileAvatar(
  client: SupabaseClient,
  userId: string,
  file: File,
): Promise<{ avatarUrl: string; avatarPath: string | null }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Pilih berkas gambar (JPG, PNG, atau WebP).");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Ukuran foto profil maksimal 5 MB.");
  }

  const compressed = await compressAvatarSquare(file, 256);
  const storagePath = `${userId}/avatar-${Date.now()}.${compressed.ext}`;
  let finalUrl = compressed.dataUrl;
  let uploadedPath: string | null = null;

  // 1. Try uploading to dedicated Supabase Storage `avatars` bucket
  try {
    const { error: uploadErr } = await client.storage
      .from("avatars")
      .upload(storagePath, compressed.blob, {
        contentType: compressed.contentType,
        cacheControl: "3600",
        upsert: true,
      });
    if (!uploadErr) {
      uploadedPath = storagePath;
      const pub = client.storage.from("avatars").getPublicUrl(storagePath).data.publicUrl;
      if (pub) finalUrl = pub;
    }
  } catch {
    /* fallback to compressed data URL in user_metadata */
  }

  // 2. Persist to `public.profiles` (progressive fallback if avatar_url column not yet migrated)
  const fullUpdate = await client
    .from("profiles")
    .update({
      ...(uploadedPath ? { avatar_path: uploadedPath } : {}),
      avatar_url: finalUrl,
    })
    .eq("id", userId);

  if (fullUpdate.error && uploadedPath) {
    await client.from("profiles").update({ avatar_path: uploadedPath }).eq("id", userId);
  }

  // 3. Always sync into Supabase Auth user_metadata so avatar renders immediately across devices
  await client.auth.updateUser({
    data: { avatar_url: finalUrl },
  });

  return { avatarUrl: finalUrl, avatarPath: uploadedPath };
}

export async function removeProfileAvatar(
  client: SupabaseClient,
  userId: string,
  existingAvatarPath?: string | null,
): Promise<void> {
  if (existingAvatarPath) {
    try {
      await client.storage.from("avatars").remove([existingAvatarPath]);
    } catch {
      /* ignore storage cleanup errors */
    }
  }
  const res = await client
    .from("profiles")
    .update({ avatar_path: null, avatar_url: null })
    .eq("id", userId);
  if (res.error) {
    await client.from("profiles").update({ avatar_path: null }).eq("id", userId);
  }
  await client.auth.updateUser({
    data: { avatar_url: null },
  });
}

export async function updateProfile(
  client: SupabaseClient,
  userId: string,
  input: {
    display_name: string;
    username?: string;
    phone?: string;
    bio?: string;
    currency_code: string;
    country_code?: string;
    language_code?: string;
  },
): Promise<void> {
  const cleanName = input.display_name.trim() || null;
  const cleanUsername = input.username !== undefined ? sanitizeUsername(input.username) || null : undefined;
  const cleanPhone = input.phone !== undefined ? input.phone.trim().slice(0, 24) || null : undefined;
  const cleanBio = input.bio !== undefined ? input.bio.trim().slice(0, 140) || null : undefined;

  const basePayload = {
    display_name: cleanName,
    currency_code: input.currency_code.toUpperCase(),
  };
  const localePayload = {
    ...basePayload,
    ...(input.country_code ? { country_code: input.country_code.toUpperCase() } : {}),
    ...(input.language_code ? { language_code: input.language_code.toLowerCase() } : {}),
  };
  const fullPayload = {
    ...localePayload,
    ...(cleanUsername !== undefined ? { username: cleanUsername } : {}),
    ...(cleanPhone !== undefined ? { phone: cleanPhone } : {}),
    ...(cleanBio !== undefined ? { bio: cleanBio } : {}),
  };

  const { error } = await client.from("profiles").update(fullPayload).eq("id", userId);
  if (error) {
    // Graceful fallback if new profile columns have not been migrated on the DB yet
    const retryLocale = await client.from("profiles").update(localePayload).eq("id", userId);
    if (retryLocale.error) {
      const retryBase = await client.from("profiles").update(basePayload).eq("id", userId);
      if (retryBase.error) throw new Error(retryBase.error.message);
    }
  }

  // Sync display_name, username, phone, and bio to Auth metadata for cross-device instant access
  await client.auth.updateUser({
    data: {
      ...(cleanName ? { display_name: cleanName } : {}),
      ...(cleanUsername !== undefined ? { username: cleanUsername } : {}),
      ...(cleanPhone !== undefined ? { phone: cleanPhone } : {}),
      ...(cleanBio !== undefined ? { bio: cleanBio } : {}),
    },
  });
}

export async function markAllNotificationsRead(
  client: SupabaseClient,
  userId: string,
): Promise<void> {
  const { error } = await client
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) throw new Error(error.message);
}

export async function markNotificationRead(
  client: SupabaseClient,
  userId: string,
  notificationId: string,
): Promise<void> {
  const { error } = await client
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function importTransactionsBatch(
  client: SupabaseClient,
  userId: string,
  accountId: string,
  rows: Array<{
    kind: "income" | "expense";
    amount: number;
    title: string;
    note?: string;
    categoryId: string | null;
    occurredAt: string;
  }>,
): Promise<number> {
  if (rows.length === 0) return 0;
  const payload = rows.map((row) => ({
    user_id: userId,
    account_id: accountId,
    category_id: row.categoryId || null,
    kind: row.kind,
    source: "imported" as const,
    amount: row.amount,
    title: row.title.trim() || null,
    note: row.note?.trim() || null,
    occurred_at: row.occurredAt,
  }));
  const { error } = await client.from("transactions").insert(payload);
  if (error) throw new Error(error.message);
  return payload.length;
}

export async function createTransferRecipient(
  client: SupabaseClient,
  userId: string,
  input: {
    institutionId: string;
    recipientType: "bank" | "ewallet";
    displayName: string;
    accountDigits: string;
    isFavorite?: boolean;
  },
): Promise<void> {
  const digits = input.accountDigits.replace(/\D/g, "");
  const masked =
    digits.length >= 4
      ? `${"•".repeat(Math.max(4, digits.length - 4))} ${digits.slice(-4)}`
      : digits || null;
  const { error } = await client.from("transfer_recipients").insert({
    user_id: userId,
    institution_id: input.institutionId,
    recipient_type: input.recipientType,
    display_name: input.displayName.trim(),
    account_reference_masked: masked,
    is_favorite: Boolean(input.isFavorite),
  });
  if (error) throw new Error(error.message);
}

export async function toggleFavoriteRecipient(
  client: SupabaseClient,
  userId: string,
  recipientId: string,
  isFavorite: boolean,
): Promise<void> {
  const { error } = await client
    .from("transfer_recipients")
    .update({ is_favorite: isFavorite })
    .eq("id", recipientId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function deleteTransferRecipient(
  client: SupabaseClient,
  userId: string,
  recipientId: string,
): Promise<void> {
  const { error } = await client
    .from("transfer_recipients")
    .delete()
    .eq("id", recipientId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function deleteMyAccountWithPassword(
  client: SupabaseClient,
  email: string,
  password: string,
): Promise<void> {
  const reauth = await client.auth.signInWithPassword({ email, password });
  if (reauth.error) {
    throw new Error("Kata sandi tidak cocok. Silakan coba lagi.");
  }
  const { error } = await client.rpc("delete_my_account", { p_confirm: "HAPUS" });
  if (error) throw new Error(error.message);
  await client.auth.signOut();
}

export async function logDataExportAudit(
  client: SupabaseClient,
  format: "csv" | "pdf" | "json_pdp",
  rowCount: number,
): Promise<void> {
  try {
    await client.rpc("log_security_event", {
      p_event_type: `data_export_${format}`,
      p_metadata: { format, rows: rowCount, platform: "web" },
    });
  } catch {
    /* best-effort export audit trail */
  }
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const header = ["Tanggal", "Jenis", "Judul", "Kategori", "Akun", "Jumlah (IDR)", "Catatan"];
  const rows = transactions.map((t) => [
    escape(new Date(t.occurred_at).toISOString()),
    escape(t.kind),
    escape(t.title ?? ""),
    escape(t.category_id ? (categoryMap.get(t.category_id) ?? "-") : "-"),
    escape(accountMap.get(t.account_id) ?? "-"),
    String(t.amount),
    escape(t.note ?? ""),
  ]);

  return [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
}
