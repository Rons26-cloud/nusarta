export type AccountType = "cash" | "bank" | "ewallet" | "custom";
export type TransactionKind = "income" | "expense" | "transfer";
export type BudgetPeriod = "weekly" | "monthly" | "yearly";
export type GoalPeriod = "weekly" | "monthly" | "yearly";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  username?: string | null;
  avatar_path?: string | null;
  avatar_url?: string | null;
  phone?: string | null;
  bio?: string | null;
  currency_code: string;
  country_code?: string | null;
  language_code?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Institution {
  id: string;
  code: string;
  name: string;
  institution_type: "bank" | "ewallet" | "cash" | "other";
  logo_url: string | null;
  country: string;
  is_active: boolean;
  provider_support?: {
    provider?: string | null;
    integration_available?: boolean;
    integration_status?: string;
    link_supported?: boolean;
    sync_supported?: boolean;
    transfer_supported?: boolean;
  };
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  balance: number;
  opening_balance: number;
  currency_code: string;
  is_archived: boolean;
  institution_id: string | null;
  masked_account_number: string | null;
  last_four: string | null;
  display_name: string | null;
  is_primary: boolean;
  connection_type: string;
  connection_status: string;
  last_synced_at?: string | null;
  workspace_id?: string | null;
  branch_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  kind: TransactionKind;
  icon: string | null;
  color: string | null;
  is_default: boolean;
  is_archived: boolean;
  created_at: string;
}

export interface TransactionTransfer {
  id: string;
  transaction_id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
}

export interface Transaction {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  kind: TransactionKind;
  source: string;
  amount: number;
  title: string | null;
  note: string | null;
  status: string;
  occurred_at: string;
  workspace_id?: string | null;
  branch_id?: string | null;
  client_idempotency_key?: string | null;
  created_at: string;
  updated_at: string;
  transfer?: TransactionTransfer | null;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string | null;
  amount: number;
  period: BudgetPeriod;
  alert_threshold: number;
  created_at: string;
  updated_at: string;
}

export interface FinancialGoal {
  id: string;
  user_id: string;
  name: string;
  target: number;
  current: number;
  deadline: string | null;
  period: GoalPeriod | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  is_read: boolean;
  created_at: string;
}

export interface DeviceRecord {
  id: string;
  user_id: string;
  device_identifier: string;
  platform: "android" | "ios" | "web" | "other";
  app_version: string | null;
  device_name: string | null;
  trusted: boolean;
  biometric_enabled: boolean;
  last_seen_at: string;
  revoked_at: string | null;
  created_at: string;
  os_version?: string | null;
  browser_name?: string | null;
  location_city?: string | null;
  location_region?: string | null;
  location_country?: string | null;
  location_label?: string | null;
  timezone?: string | null;
  ip_masked?: string | null;
  first_action?: "register" | "login" | null;
  first_seen_at?: string | null;
  login_count?: number | null;
}

export interface AccountConnection {
  id: string;
  user_id: string;
  institution_id: string;
  financial_account_id: string | null;
  provider: string | null;
  status: string;
  last_synced_at: string | null;
  created_at: string;
}

export interface TransferRecipient {
  id: string;
  user_id: string;
  institution_id: string;
  recipient_type: "bank" | "ewallet" | "internal_future";
  display_name: string;
  account_reference_masked: string | null;
  is_favorite: boolean;
  created_at: string;
}

export interface FutureTransfer {
  id: string;
  user_id: string;
  source_financial_account_id: string;
  destination_type: "bank" | "ewallet" | "internal_future";
  destination_institution_id: string | null;
  destination_account_reference: string | null;
  recipient_name: string | null;
  amount: number;
  fee_amount: number;
  total_amount: number;
  currency: string;
  provider: string | null;
  status: string;
  created_at: string;
}

export interface FeatureFlagRow {
  id: string;
  enabled: boolean;
  description: string | null;
}

export interface SecurityEvent {
  id: number;
  user_id: string | null;
  event_category: string;
  event_type: string;
  severity: number;
  created_at: string;
}

export interface AuditEvent {
  id: number;
  user_id: string | null;
  event_type: string;
  event_category: string | null;
  created_at: string;
}

export interface WorkspaceData {
  profile: Profile | null;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  institutions: Institution[];
  notifications: AppNotification[];
  devices: DeviceRecord[];
  connections: AccountConnection[];
  recipients: TransferRecipient[];
  futureTransfers: FutureTransfer[];
  featureFlags: FeatureFlagRow[];
  securityEvents: SecurityEvent[];
  auditEvents: AuditEvent[];
}

export const DEFAULT_CATEGORIES_SEED: Array<{
  name: string;
  kind: "income" | "expense";
  icon: string;
  color: string;
}> = [
  { name: "Gaji", kind: "income", icon: "salary", color: "#0B6E4F" },
  { name: "Bisnis & Usaha", kind: "income", icon: "briefcase", color: "#10A474" },
  { name: "Bonus & Hadiah", kind: "income", icon: "gift", color: "#C7A24A" },
  { name: "Pemasukan Lainnya", kind: "income", icon: "plus", color: "#5A6B66" },
  { name: "Makanan & Minuman", kind: "expense", icon: "restaurant", color: "#C0392B" },
  { name: "Transportasi", kind: "expense", icon: "car", color: "#2980B9" },
  { name: "Belanja", kind: "expense", icon: "bag", color: "#8E44AD" },
  { name: "Tagihan & Utilitas", kind: "expense", icon: "zap", color: "#F39C12" },
  { name: "Tempat Tinggal", kind: "expense", icon: "home", color: "#0B6E4F" },
  { name: "Kesehatan", kind: "expense", icon: "heart", color: "#E74C3C" },
  { name: "Pendidikan", kind: "expense", icon: "book", color: "#16A085" },
  { name: "Hiburan", kind: "expense", icon: "film", color: "#9B59B6" },
  { name: "Langganan", kind: "expense", icon: "repeat", color: "#7F8C8D" },
  { name: "Pengeluaran Lainnya", kind: "expense", icon: "ellipsis", color: "#5A6B66" },
];
