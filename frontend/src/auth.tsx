import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { api } from "./lib/api";

type Session = { access_token: string; role: string; full_name: string };

const AuthContext = createContext<{
  token: string | null;
  role: string | null;
  name: string | null;
  login: (email: string, password: string) => Promise<void>;
  demo: (persona: string) => Promise<void>;
  logout: () => void;
} | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    const raw = sessionStorage.getItem("gigpulse-session");
    return raw ? (JSON.parse(raw) as Session) : null;
  });
  const value = useMemo(
    () => ({
      token: session?.access_token ?? null,
      role: session?.role ?? null,
      name: session?.full_name ?? null,
      async login(email: string, password: string) {
        const next = await api<Session>("/api/v1/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
        sessionStorage.setItem("gigpulse-session", JSON.stringify(next));
        setSession(next);
      },
      async demo(persona: string) {
        const next = await api<Session>("/api/v1/demo/session", { method: "POST", body: JSON.stringify({ persona }) });
        sessionStorage.setItem("gigpulse-session", JSON.stringify(next));
        setSession(next);
      },
      logout() {
        sessionStorage.removeItem("gigpulse-session");
        setSession(null);
      },
    }),
    [session],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
}
