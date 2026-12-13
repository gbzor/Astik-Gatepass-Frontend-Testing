import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as api from "../api";

const AuthContext = createContext(null);

// Old mock builds kept a fake session here. The real login is an HttpOnly cookie, so remove it.
const LEGACY_KEYS = ["astik_admin_session", "astik_mock_decisions"];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "loading" until GET /auth/me answers, so protected pages don't flash the login page.
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    for (const key of LEGACY_KEYS) {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    }

    let cancelled = false;
    api
      .getMe()
      .then((me) => !cancelled && setUser(me))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setStatus("ready"));

    const onExpired = () => setUser(null);
    window.addEventListener(api.SESSION_EXPIRED_EVENT, onExpired);
    return () => {
      cancelled = true;
      window.removeEventListener(api.SESSION_EXPIRED_EVENT, onExpired);
    };
  }, []);

  // portal: "member" (students, faculty) or "admin" (admins and gate guards)
  const login = useCallback(async (email, password, portal = "member") => {
    const signIn = portal === "admin" ? api.loginAdmin : api.loginMember;
    const me = await signIn(email.trim(), password);
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = {
    user,
    status,
    isAuthenticated: Boolean(user),
    login,
    logout,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
