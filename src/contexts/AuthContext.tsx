import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { authService, type LoginResult } from "@/lib/authService";
import { clearToken } from "@/lib/apiClient";
import {
  clearSessionOnly,
  isSessionOnlyLeftover,
  markSessionExpired,
} from "@/lib/authSession";

interface AuthUser {
  username: string;
  role: "admin" | "user";
  telegram?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isAdmin: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  isVerifying: boolean;
  login: (username: string, password: string) => Promise<LoginResult>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getStoredUser(): AuthUser | null {
  // «Запам'ятати мене» was off and the browser session has ended
  if (isSessionOnlyLeftover()) {
    clearToken();
    clearSessionOnly();
    return null;
  }
  const username = localStorage.getItem("username");
  const role = localStorage.getItem("userRole");
  const token = localStorage.getItem("authToken");
  const telegram = localStorage.getItem("telegram") || "";
  if (username && role && token) {
    return { username, role: role as "admin" | "user", telegram };
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(!!getStoredUser());

  // Validate token on mount — call /auth/me to confirm it's still valid
  useEffect(() => {
    const token = localStorage.getItem("authToken");
    if (!token) {
      setIsVerifying(false);
      return;
    }

    const base = import.meta.env.VITE_API_URL || "http://localhost:3001/api";
    (async () => {
      try {
        const res = await fetch(`${base}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Token invalid");
        const data = await res.json();
        setUser({
          username: data.username,
          role: data.role,
          telegram: data.telegram || "",
        });
        // Keep localStorage in sync with DB (handles role changes between sessions)
        localStorage.setItem("userRole", data.role);
        localStorage.setItem("username", data.username);
        localStorage.setItem("telegram", data.telegram || "");
        // Підписка для картки в Профілі (план, пробний період, дата кінця)
        localStorage.setItem(
          "subscription",
          JSON.stringify({
            username: data.username,
            plan: data.plan ?? null,
            trialEndDate: data.trialEndDate ?? null,
            startDate: data.startDate ?? null,
            endDate: data.endDate ?? null,
          }),
        );
      } catch {
        // Token expired/invalid — clear and set to null
        markSessionExpired();
        clearToken();
        setUser(null);
      } finally {
        setIsVerifying(false);
      }
    })();
  }, []);

  // Listen for storage changes from other tabs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "authToken" && !e.newValue) {
        setUser(null);
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // Listen for auth:logout custom event (fired by apiClient on refresh failure)
  useEffect(() => {
    const handleAuthLogout = () => {
      setUser(null);
    };

    window.addEventListener("auth:logout", handleAuthLogout);
    return () => {
      window.removeEventListener("auth:logout", handleAuthLogout);
    };
  }, []);

  const login = useCallback(
    async (username: string, password: string): Promise<LoginResult> => {
      setIsLoading(true);
      try {
        const result = await authService.login(username, password);
        if (result.success) {
          const role = result.isAdmin ? "admin" : "user";
          setUser({ username, role });
        }
        return result;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    window.dispatchEvent(new CustomEvent("auth:logout"));
  }, []);

  const value: AuthContextType = {
    user,
    isAdmin: user?.role === "admin",
    isAuthenticated: !!user,
    isLoading,
    isVerifying,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
