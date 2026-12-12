export type AccountType = "cash" | "bank" | "ewallet" | "custom";
export type TransactionKind = "income" | "expense" | "transfer";
export type BudgetPeriod = "weekly" | "monthly" | "yearly";
export type GoalPeriod = "weekly" | "monthly" | "yearly";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  currency_code: string;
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

export interface WorkspaceData {
  profile: Profile | null;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: FinancialGoal[];
  institutions: Institution[];
  notifications: AppNotification[];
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
