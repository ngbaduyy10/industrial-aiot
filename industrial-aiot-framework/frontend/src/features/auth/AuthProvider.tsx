import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ApiError, AUTH_EXPIRED_EVENT, resetAuthRequests } from "../../shared/api/http";
import { getCurrentUser, loginUser, logoutUser } from "./authApi";
import type { User } from "./authApi";

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string;
  retry: () => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const Context = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const expired = () => { setUser(null); setError(""); setLoading(false); };
    window.addEventListener(AUTH_EXPIRED_EVENT, expired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expired);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    void getCurrentUser(controller.signal).then((current) => {
      if (!controller.signal.aborted) setUser(current);
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      setUser(null);
      if (!(failure instanceof ApiError && failure.status === 401)) {
        setError(failure instanceof Error ? failure.message : "Không kiểm tra được phiên đăng nhập.");
      }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);
  const login = async (email: string, password: string) => {
    const current = await loginUser(email, password);
    resetAuthRequests(); setUser(current); setError("");
  };
  const logout = async () => {
    await logoutUser();
    resetAuthRequests(); setUser(null); setError("");
  };
  return <Context.Provider value={{ user, loading, error, retry: () => setAttempt((value) => value + 1), login, logout }}>{children}</Context.Provider>;
}

export function useAuth() {
  const context = useContext(Context);
  if (!context) throw new Error("AuthProvider is required");
  return context;
}
