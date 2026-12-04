"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "./api-client";
import { isPublicPath } from "./public-paths";
import { useToast } from "./toast-context";

export interface UserSession {
  email: string;
  companyName: string;
  role?: string;
  companyId?: string;
}

interface AuthContextValue {
  token: string | null;
  user: UserSession | null;
  isLoading: boolean;
  login: (token: string, email: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "hireflow_token";
const USER_KEY = "hireflow_user";

function resolveCompanyName(email: string): string {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (domain.includes("northwind")) {
    return "Northwind Talent";
  }
  if (domain.includes("acme")) {
    return "Acme Hiring";
  }
  const cleanDomain = domain.split(".")[0];
  if (cleanDomain) {
    return cleanDomain.charAt(0).toUpperCase() + cleanDomain.slice(1) + " Corp";
  }
  return "HireFlow Partner";
}

// Reads the `exp` claim without verifying the signature (the server does that).
// A token that is malformed or already past its expiry can never work.
function isTokenUnusable(token: string): boolean {
  try {
    const payload = token.split(".")[1];
    if (!payload) return true;
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: unknown };
    return typeof claims.exp === "number" && claims.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const { showToast } = useToast();

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    // A visitor on a public page (/login, /apply/<jobId>) has nothing to be sent away from.
    if (!isPublicPath(window.location.pathname)) {
      router.push("/login");
    }
  }, [router]);

  // Sign out because the session is no longer valid. On a recruiter page, send the user to
  // /login and say why; on a public page, just drop the stale session without any message.
  const expireSession = useCallback(() => {
    const onPublicPage = isPublicPath(window.location.pathname);
    logout();
    if (!onPublicPage) {
      showToast("Your session expired. Please sign in again.", "info");
    }
  }, [logout, showToast]);

  // Restore the saved session on load, then check it is still good. Pages like /jobs
  // make no API call of their own, so without this check a bad token would never be noticed.
  useEffect(() => {
    let restored: string | null = null;
    try {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      const storedUser = localStorage.getItem(USER_KEY);
      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        restored = storedToken;
      }
    } catch {
      // localStorage may fail in restricted environments
    } finally {
      setIsLoading(false);
    }

    if (!restored) return;
    if (isTokenUnusable(restored)) {
      expireSession();
      return;
    }
    // A 401 here fires "hireflow:unauthorized" (see below). A network error is ignored:
    // being offline is not the same as being signed out.
    apiFetch("/api/jobs?limit=1").catch(() => {});
    // Run once, on load.
  }, []);

  // Listen to 401 unauthorized events dispatched by apiFetch
  useEffect(() => {
    window.addEventListener("hireflow:unauthorized", expireSession);
    return () => {
      window.removeEventListener("hireflow:unauthorized", expireSession);
    };
  }, [expireSession]);

  const login = useCallback(
    (newToken: string, email: string) => {
      const companyName = resolveCompanyName(email);
      const userSession: UserSession = {
        email,
        companyName,
      };

      try {
        localStorage.setItem(TOKEN_KEY, newToken);
        localStorage.setItem(USER_KEY, JSON.stringify(userSession));
      } catch {
        // ignore
      }

      setToken(newToken);
      setUser(userSession);
    },
    [],
  );

  return (
    <AuthContext.Provider value={{ token, user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
