"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type User = { name: string };

type SessionContextValue = {
  user: User | null;
  login: (u: User | null) => void;
  signOut: () => void;
  ready: boolean;
};

const USER_KEY = "av_user";

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({
    user: null,
    ready: false,
  });
  const { user, ready } = state;

  // Lectura de localStorage solo tras montar (evita hydration mismatch, ver spec).
  useEffect(() => {
    let stored: User | null = null;
    try {
      const raw = localStorage.getItem(USER_KEY);
      const parsed = raw ? (JSON.parse(raw) as User | null) : null;
      if (parsed && typeof parsed.name === "string") stored = parsed;
    } catch {
      // localStorage bloqueado o JSON inválido: se sigue como invitado.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con localStorage tras montar
    setState({ user: stored, ready: true });
  }, []);

  const login = useCallback((u: User | null) => {
    setState((s) => ({ ...s, user: u }));
    try {
      if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
      else localStorage.removeItem(USER_KEY);
    } catch {
      // ignorar
    }
  }, []);

  const signOut = useCallback(() => {
    setState((s) => ({ ...s, user: null }));
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      // ignorar
    }
  }, []);

  const value = useMemo(
    () => ({ user, login, signOut, ready }),
    [user, login, signOut, ready],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession debe usarse dentro de SessionProvider");
  return ctx;
}
