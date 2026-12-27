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
import {
  ensureUserBootstrap,
  fetchWorkspaceData,
  registerCurrentWebDevice,
} from "@/lib/finance-api";
import {
  buildFallbackPersonalWorkspace,
  createWorkspaceRecord,
  fetchUserWorkspaces,
} from "@/lib/enterprise-api";
import type { Workspace, WorkspaceType } from "@/lib/enterprise-types";
import type { WorkspaceData } from "@/lib/finance-types";
import {
  bindPinOwner,
  clearPinAndSecurity,
  isPinConfigured,
  shouldAutoLock,
  touchActivity,
} from "@/lib/pin-lock";
import {
  getUiStrings,
  loadSavedGlobalLocale,
  setActiveGlobalLocale,
  type AppLanguageCode,
  type GlobalLocalePrefs,
  type UiStrings,
} from "@/lib/global-locale";

export type AppTab =
  | "dashboard"
  | "accounts"
  | "transactions"
  | "wealth"
  | "calendar"
  | "debts"
  | "business"
  | "accounting"
  | "tax"
  | "calculators"
  | "import"
  | "hub"
  | "budgets"
  | "goals"
  | "reports"
  | "security"
  | "settings";

interface WorkspaceContextValue {
  user: User | null;
  data: WorkspaceData;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  configured: boolean;
  locked: boolean;
  pinConfigured: boolean;
  pinSetupModalOpen: boolean;
  openPinSetup: () => void;
  closePinSetup: () => void;
  refreshPinStatus: () => void;
  lockNow: () => void;
  unlock: () => void;
  hideBalance: boolean;
  setHideBalance: (hidden: boolean) => void;
  privacyCurtainEnabled: boolean;
  setPrivacyCurtainEnabled: (enabled: boolean) => void;
  privacyShieldActive: boolean;
  localePrefs: GlobalLocalePrefs;
  updateLocalePrefs: (next: Partial<GlobalLocalePrefs>) => GlobalLocalePrefs;
  uiStrings: UiStrings;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  activeWorkspace: Workspace | null;
  workspaceSchemaReady: boolean;
  selectWorkspace: (workspaceId: string) => void;
  createNewWorkspace: (input: {
    name: string;
    workspaceType: WorkspaceType;
    baseCurrency?: string;
    legalName?: string;
    taxId?: string;
  }) => Promise<Workspace>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  signOutAllDevices: () => Promise<void>;
  openAddTransaction: (defaultKind?: "expense" | "income" | "transfer") => void;
  openAddAccount: () => void;
  txModalOpen: boolean;
  txModalDefaultKind: "expense" | "income" | "transfer";
  closeTxModal: () => void;
  accountModalOpen: boolean;
  closeAccountModal: () => void;
  tourOpen: boolean;
  openTour: () => void;
  closeTour: () => void;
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
  devices: [],
  connections: [],
  recipients: [],
  futureTransfers: [],
  featureFlags: [],
  securityEvents: [],
  auditEvents: [],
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
  const [locked, setLocked] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [pinSetupModalOpen, setPinSetupModalOpen] = useState(false);
  const [hideBalance, setHideBalanceState] = useState(false);
  const [privacyCurtainEnabled, setPrivacyCurtainEnabledState] = useState(true);
  const [privacyShieldActive, setPrivacyShieldActive] = useState(false);
  const [localePrefs, setLocalePrefsState] = useState<GlobalLocalePrefs>({
    language: "id",
    country: "ID",
    currency: "IDR",
  });
  const [activeTab, setActiveTab] = useState<AppTab>("dashboard");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("consolidated");
  const [workspaceSchemaReady, setWorkspaceSchemaReady] = useState<boolean>(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalDefaultKind, setTxModalDefaultKind] = useState<
    "expense" | "income" | "transfer"
  >("expense");
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const tourAutoCheckedRef = useRef(false);
  const bootstrappedUid = useRef<string | null>(null);
  const localeCurrencyRef = useRef<string>(localePrefs.currency);
  localeCurrencyRef.current = localePrefs.currency;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("nusarta.hideBalance");
      if (saved === "1") setHideBalanceState(true);
      const savedCurtain = window.localStorage.getItem("nusarta.privacyCurtain");
      if (savedCurtain === "0") setPrivacyCurtainEnabledState(false);
      const savedLocale = loadSavedGlobalLocale();
      setLocalePrefsState(savedLocale);
      setActiveGlobalLocale(savedLocale);
    } catch {
      /* ignore */
    }
    setPinConfigured(isPinConfigured());
    if (shouldAutoLock()) {
      setLocked(true);
    }
    // Banking-grade Anti-Self-XSS warning in DevTools console
    try {
      // eslint-disable-next-line no-console
      console.log(
        "%cBERHENTI! — KEAMANAN NUSARTA",
        "color:#D9383A;font-size:20px;font-weight:900;",
      );
      // eslint-disable-next-line no-console
      console.log(
        "%cJangan pernah menempelkan kode apa pun di sini. Pelaku penipuan dapat mencuri sesi akun keuangan NUSARTA kamu (Self-XSS).",
        "color:#06523C;font-size:13px;font-weight:600;",
      );
    } catch {
      /* ignore */
    }
  }, []);

  // Banking Privacy Curtain: blur financial screen immediately on tab switch / blur
  useEffect(() => {
    if (!user || !privacyCurtainEnabled) {
      setPrivacyShieldActive(false);
      return;
    }
    const hideCurtain = () => setPrivacyShieldActive(false);
    const showCurtain = () => setPrivacyShieldActive(true);
    const onVisChange = () => {
      if (document.visibilityState === "hidden") showCurtain();
      else hideCurtain();
    };
    window.addEventListener("blur", showCurtain);
    window.addEventListener("focus", hideCurtain);
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      window.removeEventListener("blur", showCurtain);
      window.removeEventListener("focus", hideCurtain);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [user, privacyCurtainEnabled]);

  // Multi-Tab Instant Sign-Out Sync (BroadcastChannel + storage event fallback)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleRemoteSignOut = () => {
      clearPinAndSecurity();
      setData(EMPTY_DATA);
      setUser(null);
      setLocked(false);
      bootstrappedUid.current = null;
      router.replace("/login");
    };
    let channel: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        channel = new BroadcastChannel("nusarta.auth.sync");
        channel.onmessage = (evt) => {
          if (evt.data === "SIGN_OUT") handleRemoteSignOut();
        };
      }
    } catch {
      /* ignore */
    }
    const onStorage = (evt: StorageEvent) => {
      if (evt.key === "nusarta.auth.signout_at" && evt.newValue) {
        handleRemoteSignOut();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      try {
        channel?.close();
      } catch {
        /* ignore */
      }
    };
  }, [router]);

  // Auto-lock inactivity check
  useEffect(() => {
    if (!user) return;
    const onActivity = () => {
      if (!locked) touchActivity();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible" && shouldAutoLock()) {
        setLocked(true);
      }
    };
    const interval = setInterval(() => {
      if (!locked && shouldAutoLock()) {
        setLocked(true);
      }
    }, 30_000);
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [user, locked]);

  const setHideBalance = useCallback((hidden: boolean) => {
    setHideBalanceState(hidden);
    try {
      window.localStorage.setItem("nusarta.hideBalance", hidden ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const setPrivacyCurtainEnabled = useCallback((enabled: boolean) => {
    setPrivacyCurtainEnabledState(enabled);
    if (!enabled) setPrivacyShieldActive(false);
    try {
      window.localStorage.setItem("nusarta.privacyCurtain", enabled ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const updateLocalePrefs = useCallback((next: Partial<GlobalLocalePrefs>) => {
    const updated = setActiveGlobalLocale(next);
    setLocalePrefsState(updated);
    return updated;
  }, []);

  const loadForUser = useCallback(async (currentUser: User, initial = false) => {
    const client = getSupabaseClient();
    if (!client) return;
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      if (bootstrappedUid.current !== currentUser.id) {
        await Promise.allSettled([
          ensureUserBootstrap(client, currentUser),
          registerCurrentWebDevice(client, currentUser.id),
        ]);
        bootstrappedUid.current = currentUser.id;
      }
      const [next, wsResult] = await Promise.all([
        fetchWorkspaceData(client, currentUser.id),
        fetchUserWorkspaces(client, currentUser.id, localeCurrencyRef.current),
      ]);
      setData(next);
      setWorkspaces(wsResult.workspaces);
      setWorkspaceSchemaReady(wsResult.schemaReady);
      setActiveWorkspaceId((prev) => {
        if (prev === "consolidated" && wsResult.workspaces.length === 1) {
          return wsResult.workspaces[0].id;
        }
        if (
          prev !== "consolidated" &&
          !wsResult.workspaces.some((w) => w.id === prev)
        ) {
          return wsResult.workspaces[0]?.id ?? "consolidated";
        }
        return prev;
      });
      if (next.profile) {
        const synced = setActiveGlobalLocale({
          currency: next.profile.currency_code || undefined,
          country: next.profile.country_code || undefined,
          language: (next.profile.language_code as AppLanguageCode | undefined) || undefined,
        });
        setLocalePrefsState(synced);
      }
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
    client.auth
      .getSession()
      .then(async ({ data: sessionData }) => {
        if (!mounted) return;
        const localUser = sessionData.session?.user ?? null;
        if (!localUser) {
          setUser(null);
          setLoading(false);
          window.location.replace("/login");
          return;
        }
        // Verify token is still valid server-side when online; purge revoked/expired sessions cleanly.
        let verifiedUser = localUser;
        if (typeof navigator === "undefined" || navigator.onLine) {
          const { data: userCheck, error: userErr } = await client.auth.getUser();
          if (!mounted) return;
          if (userErr && (userErr.status === 401 || userErr.status === 403)) {
            try {
              await client.auth.signOut({ scope: "local" });
            } catch {
              /* ignore */
            }
            setUser(null);
            setLoading(false);
            window.location.replace("/login");
            return;
          }
          if (userCheck.user) {
            verifiedUser = userCheck.user;
          }
        }
        setUser(verifiedUser);
        bindPinOwner(verifiedUser.id);
        const hasPin = isPinConfigured();
        setPinConfigured(hasPin);
        setLocked(hasPin && shouldAutoLock());
        void loadForUser(verifiedUser, true);
      })
      .catch(() => {
        if (!mounted) return;
        setLoading(false);
        window.location.replace("/login");
      });

    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY") {
        router.replace("/reset-password");
        return;
      }
      const nextUser = session?.user ?? null;
      if (nextUser) {
        setUser(nextUser);
        bindPinOwner(nextUser.id);
        const hasPin = isPinConfigured();
        setPinConfigured(hasPin);
        if (!hasPin) setLocked(false);
        if (event === "SIGNED_IN" || event === "USER_UPDATED") {
          void loadForUser(nextUser, false);
        }
      } else if (event === "SIGNED_OUT") {
        setUser(null);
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

  const broadcastSignOut = useCallback(() => {
    try {
      if ("BroadcastChannel" in window) {
        const ch = new BroadcastChannel("nusarta.auth.sync");
        ch.postMessage("SIGN_OUT");
        ch.close();
      }
      window.localStorage.setItem("nusarta.auth.signout_at", String(Date.now()));
      window.sessionStorage.removeItem("nusarta_workspace_booted_v1");
    } catch {
      /* ignore */
    }
  }, []);

  const signOut = useCallback(async () => {
    clearPinAndSecurity();
    setPinConfigured(false);
    setPinSetupModalOpen(false);
    setLocked(false);
    broadcastSignOut();
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.rpc("log_security_event", {
          p_event_type: "logout",
          p_metadata: { platform: "web" },
        });
      } catch {
        /* best-effort audit */
      }
      await client.auth.signOut();
    }
    router.replace("/login");
  }, [broadcastSignOut, router]);

  const signOutAllDevices = useCallback(async () => {
    clearPinAndSecurity();
    setPinConfigured(false);
    setPinSetupModalOpen(false);
    setLocked(false);
    broadcastSignOut();
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.rpc("log_security_event", {
          p_event_type: "global_session_revoked",
          p_metadata: { platform: "web" },
        });
      } catch {
        /* best-effort audit */
      }
      await client.auth.signOut({ scope: "global" });
    }
    router.replace("/login");
  }, [broadcastSignOut, router]);

  const refreshPinStatus = useCallback(() => {
    setPinConfigured(isPinConfigured());
  }, []);

  const openPinSetup = useCallback(() => {
    setPinSetupModalOpen(true);
  }, []);

  const closePinSetup = useCallback(() => {
    setPinSetupModalOpen(false);
  }, []);

  const lockNow = useCallback(() => {
    if (isPinConfigured()) {
      setLocked(true);
    }
  }, []);

  const unlock = useCallback(() => {
    touchActivity();
    setPinConfigured(isPinConfigured());
    setLocked(false);
  }, []);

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

  const openTour = useCallback(() => {
    setTourOpen(true);
  }, []);

  const closeTour = useCallback(() => {
    setTourOpen(false);
    try {
      window.localStorage.setItem("nusarta.onboarding_tour.v2_seen", "1");
    } catch {
      /* ignore */
    }
  }, []);

  // Auto-open floating welcome/update tour ONCE when user first enters workspace
  useEffect(() => {
    if (loading || !user || locked || tourAutoCheckedRef.current) return;
    tourAutoCheckedRef.current = true;
    try {
      const seen = window.localStorage.getItem("nusarta.onboarding_tour.v2_seen");
      if (!seen) {
        const timer = window.setTimeout(() => setTourOpen(true), 450);
        return () => window.clearTimeout(timer);
      }
    } catch {
      /* ignore */
    }
  }, [loading, user, locked]);

  const selectWorkspace = useCallback((workspaceId: string) => {
    setActiveWorkspaceId(workspaceId);
    try {
      window.localStorage.setItem("nusarta.activeWorkspaceId", workspaceId);
    } catch {
      /* ignore */
    }
  }, []);

  const createNewWorkspace = useCallback(
    async (input: {
      name: string;
      workspaceType: WorkspaceType;
      baseCurrency?: string;
      legalName?: string;
      taxId?: string;
    }): Promise<Workspace> => {
      const client = getSupabaseClient();
      if (!client || !user) {
        throw new Error("Sesi login diperlukan untuk membuat workspace.");
      }
      const created = await createWorkspaceRecord(client, user.id, user.email ?? null, input);
      setWorkspaces((prev) => [...prev.filter((w) => !w.id.startsWith("personal-local-")), created]);
      setActiveWorkspaceId(created.id);
      setWorkspaceSchemaReady(true);
      return created;
    },
    [user],
  );

  const effectiveWorkspaces =
    workspaces.length > 0
      ? workspaces
      : user
        ? [buildFallbackPersonalWorkspace(user.id, localePrefs.currency)]
        : [];
  const activeWorkspace =
    activeWorkspaceId === "consolidated"
      ? null
      : (effectiveWorkspaces.find((w) => w.id === activeWorkspaceId) ??
        effectiveWorkspaces[0] ??
        null);

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        data,
        loading,
        refreshing,
        error,
        configured,
        locked,
        pinConfigured,
        pinSetupModalOpen,
        openPinSetup,
        closePinSetup,
        refreshPinStatus,
        lockNow,
        unlock,
        hideBalance,
        setHideBalance,
        privacyCurtainEnabled,
        setPrivacyCurtainEnabled,
        privacyShieldActive,
        localePrefs,
        updateLocalePrefs,
        uiStrings: getUiStrings(localePrefs.language),
        activeTab,
        setActiveTab,
        workspaces: effectiveWorkspaces,
        activeWorkspaceId,
        activeWorkspace,
        workspaceSchemaReady,
        selectWorkspace,
        createNewWorkspace,
        refresh,
        signOut,
        signOutAllDevices,
        openAddTransaction,
        openAddAccount,
        txModalOpen,
        txModalDefaultKind,
        closeTxModal: () => setTxModalOpen(false),
        accountModalOpen,
        closeAccountModal: () => setAccountModalOpen(false),
        tourOpen,
        openTour,
        closeTour,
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
