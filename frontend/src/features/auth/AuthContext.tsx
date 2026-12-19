"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { authApi } from "@/lib/api/client";
import type { LoginRequest, RegisterRequest, UserResponse } from "@/types/api";

interface AuthContextValue {
  user: UserResponse | null;
  loading: boolean;
  login: (payload: LoginRequest) => Promise<UserResponse>;
  register: (
    payload: RegisterRequest,
  ) => Promise<{ user: UserResponse; authenticated: boolean }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserResponse | null>;
  setUser: (user: UserResponse | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({
  initialUser,
  children,
}: {
  initialUser: UserResponse | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<UserResponse | null>(initialUser);
  const [loading, setLoading] = useState<boolean>(false);

  const refreshUser = useCallback(async (): Promise<UserResponse | null> => {
    try {
      const current = await authApi.me();
      setUser(current);
      return current;
    } catch {
      return user;
    }
  }, [user]);

  useEffect(() => {
    // Keep client state aligned if cookie changed or expired across tabs
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && user) {
        void authApi.me().then((current) => setUser(current)).catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [user]);

  const login = useCallback(async (payload: LoginRequest): Promise<UserResponse> => {
    setLoading(true);
    try {
      const data = await authApi.login(payload);
      setUser(data.user);
      return data.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (payload: RegisterRequest) => {
    setLoading(true);
    try {
      const data = await authApi.register(payload);
      if (data.authenticated) {
        setUser(data.user);
      }
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      await authApi.logout();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, loading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return context;
}
