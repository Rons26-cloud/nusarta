import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  DEFAULT_CATEGORIES_SEED,
  type Account,
  type AccountType,
  type AppNotification,
  type Budget,
  type BudgetPeriod,
  type Category,
  type FinancialGoal,
  type GoalPeriod,
  type Institution,
  type Profile,
  type Transaction,
  type TransactionKind,
  type TransactionTransfer,
  type WorkspaceData,
} from "./finance-types";

function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatIdr(amount: number, currency = "IDR"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `Rp ${Math.round(safe).toLocaleString("id-ID")}`;
  }
}

export function formatCompactIdr(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 0 })}rb`;
  }
  return formatIdr(amount);
}

export function formatDateId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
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

  await client.from("profiles").upsert(
    {
      id: user.id,
      email: user.email ?? null,
      ...(displayName ? { display_name: displayName } : {}),
    },
    { onConflict: "id", ignoreDuplicates: true },
  );

  await client
    .from("app_settings")
    .upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });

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

  return {
    profile: (profileRes.data as Profile | null) ?? null,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    institutions,
    notifications,
  };
}

export async function createAccount(
  client: SupabaseClient,
  userId: string,
  input: {
    name: string;
    type: AccountType;
    openingBalance: number;
    institutionId?: string | null;
    lastFour?: string | null;
    isPrimary?: boolean;
  },
): Promise<void> {
  if (input.isPrimary) {
    await client.from("accounts").update({ is_primary: false }).eq("user_id", userId);
  }
  const cleanFour = input.lastFour?.replace(/\D/g, "").slice(-4) || null;
  const { error } = await client.from("accounts").insert({
    user_id: userId,
    name: input.name.trim(),
    type: input.type,
    opening_balance: input.openingBalance,
    balance: input.openingBalance,
    currency_code: "IDR",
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
  },
): Promise<void> {
  const { error } = await client.from("transactions").insert({
    user_id: userId,
    account_id: input.accountId,
    category_id: input.categoryId || null,
    kind: input.kind,
    source: "manual",
    amount: input.amount,
    title: input.title?.trim() || null,
    note: input.note?.trim() || null,
    occurred_at: input.occurredAt || new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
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

export async function updateProfile(
  client: SupabaseClient,
  userId: string,
  input: { display_name: string; currency_code: string },
): Promise<void> {
  const { error } = await client
    .from("profiles")
    .update({
      display_name: input.display_name.trim() || null,
      currency_code: input.currency_code,
    })
    .eq("id", userId);
  if (error) throw new Error(error.message);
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
