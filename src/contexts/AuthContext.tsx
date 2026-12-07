import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import type { Account, User } from "../lib/types";

interface AuthContextValue {
  user: User | null;
  account: Account | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    company?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: User) => void;
  patchAccount: (patch: Partial<Account>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUserState] = useState<User | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const session = await api.auth.me();
      setUserState(session.user);
      setAccount(session.account);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUserState(null);
        setAccount(null);
        return;
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => {
        setUserState(null);
        setAccount(null);
      })
      .finally(() => setLoading(false));
  }, [refresh]);

  const applySession = useCallback(
    (session: { user: User; account: Account }) => {
      setUserState(session.user);
      setAccount(session.account);
      queryClient.clear();
    },
    [queryClient],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      applySession(await api.auth.login({ email, password }));
    },
    [applySession],
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      company?: string;
    }) => {
      applySession(await api.auth.register(payload));
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    await api.auth.logout();
    setUserState(null);
    setAccount(null);
    queryClient.clear();
  }, [queryClient]);

  const setUser = useCallback((next: User) => setUserState(next), []);
  const patchAccount = useCallback(
    (patch: Partial<Account>) =>
      setAccount((current) => (current ? { ...current, ...patch } : current)),
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      account,
      loading,
      login,
      register,
      logout,
      refresh,
      setUser,
      patchAccount,
    }),
    [
      user,
      account,
      loading,
      login,
      register,
      logout,
      refresh,
      setUser,
      patchAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  return context;
}
