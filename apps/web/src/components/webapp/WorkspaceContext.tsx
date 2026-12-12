"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { ensureUserBootstrap, fetchWorkspaceData } from "@/lib/finance-api";
import type { WorkspaceData } from "@/lib/finance-types";

export type AppTab =
  | "dashboard"
  | "accounts"
  | "transactions"
  | "budgets"
  | "goals"
  | "reports"
  | "settings";

interface WorkspaceContextValue {
  user: User | null;
  data: WorkspaceData;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  configured: boolean;
  hideBalance: boolean;
  setHideBalance: (hidden: boolean) => void;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  openAddTransaction: (defaultKind?: "expense" | "income" | "transfer") => void;
  openAddAccount: () => void;
  txModalOpen: boolean;
  txModalDefaultKind: "expense" | "income" | "transfer";
  closeTxModal: () => void;
  accountModalOpen: boolean;
  closeAccountModal: () => void;
}

const EMPTY_DATA: WorkspaceData = {
  profile: null,
  accounts: [],
  categories: [],
  transactions: [],
  budgets: [],
  goals: [],
  institutions: [],
  notifications: [],
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<WorkspaceData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hideBalance, setHideBalanceState] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>("dashboard");
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalDefaultKind, setTxModalDefaultKind] = useState<
    "expense" | "income" | "transfer"
  >("expense");
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const bootstrappedUid = useRef<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("nusarta.hideBalance");
      if (saved === "1") setHideBalanceState(true);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const setHideBalance = useCallback((hidden: boolean) => {
    setHideBalanceState(hidden);
    try {
      window.localStorage.setItem("nusarta.hideBalance", hidden ? "1" : "0");
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const loadForUser = useCallback(async (currentUser: User, initial = false) => {
    const client = getSupabaseClient();
    if (!client) return;
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      if (bootstrappedUid.current !== currentUser.id) {
        await ensureUserBootstrap(client, currentUser);
        bootstrappedUid.current = currentUser.id;
      }
      const next = await fetchWorkspaceData(client, currentUser.id);
      setData(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data keuangan.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;
    client.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      const currentUser = sessionData.session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        void loadForUser(currentUser, true);
      } else {
        setLoading(false);
        router.replace("/login");
      }
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void loadForUser(nextUser, false);
      } else {
        setData(EMPTY_DATA);
        bootstrappedUid.current = null;
        router.replace("/login");
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadForUser, router]);

  const refresh = useCallback(async () => {
    if (!user) return;
    await loadForUser(user, false);
  }, [loadForUser, user]);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) await client.auth.signOut();
    router.replace("/login");
  }, [router]);

  const openAddTransaction = useCallback(
    (defaultKind: "expense" | "income" | "transfer" = "expense") => {
      setTxModalDefaultKind(defaultKind);
      setTxModalOpen(true);
    },
    [],
  );

  const openAddAccount = useCallback(() => {
    setAccountModalOpen(true);
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        data,
        loading,
        refreshing,
        error,
        configured,
        hideBalance,
        setHideBalance,
        activeTab,
        setActiveTab,
        refresh,
        signOut,
        openAddTransaction,
        openAddAccount,
        txModalOpen,
        txModalDefaultKind,
        closeTxModal: () => setTxModalOpen(false),
        accountModalOpen,
        closeAccountModal: () => setAccountModalOpen(false),
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
