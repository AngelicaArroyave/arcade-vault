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
import type { Session } from "@supabase/supabase-js";
import { createClient } from "../_lib/supabase/client";

export type User = { name: string; email: string; avatarUrl: string | null };

type SessionContextValue = {
  user: User | null; // null = invitado o sin sesión
  signOut: () => Promise<void>;
  ready: boolean; // false hasta resolver la sesión inicial
};

const SessionContext = createContext<SessionContextValue | null>(null);

function toUser(session: Session | null): User | null {
  if (!session?.user) return null;
  const meta = session.user.user_metadata as
    { username?: unknown; avatar_url?: unknown; picture?: unknown } | undefined;
  const name =
    typeof meta?.username === "string" && meta.username
      ? meta.username
      : "JUGADOR";
  const rawAvatar = meta?.avatar_url ?? meta?.picture;
  const avatarUrl =
    typeof rawAvatar === "string" && rawAvatar.startsWith("https://")
      ? rawAvatar
      : null;
  return { name, email: session.user.email ?? "", avatarUrl };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({
    user: null,
    ready: false,
  });
  const { user, ready } = state;

  // Sesión leída solo tras montar (sin window en render, evita hydration mismatch).
  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setState({ user: toUser(data.session), ready: true });
      })
      .catch(() => {
        if (active) setState({ user: null, ready: true });
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setState({ user: toUser(session), ready: true });
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await createClient().auth.signOut();
    setState((s) => ({ ...s, user: null }));
  }, []);

  const value = useMemo(
    () => ({ user, signOut, ready }),
    [user, signOut, ready],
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
