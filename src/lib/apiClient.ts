// ═══════════════════════════════════════════
// API Client — JWT-aware fetch wrapper
// ═══════════════════════════════════════════

import { ApiError } from "./matchTypes";
import { markSessionExpired } from "./authSession";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:3001/api"
    : "/api");

function getToken(): string | null {
  return localStorage.getItem("authToken");
}

function getRefreshToken(): string | null {
  return localStorage.getItem("refreshToken");
}

export function setTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem("authToken", accessToken);
  localStorage.setItem("refreshToken", refreshToken);
}

export function setToken(token: string): void {
  localStorage.setItem("authToken", token);
}

export function clearToken(): void {
  localStorage.removeItem("authToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("userRole");
  localStorage.removeItem("username");
}

let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (isRefreshing && refreshPromise) return refreshPromise;

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const refreshToken = getRefreshToken();
      if (!refreshToken) return false;

      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) return false;

      const data = await res.json();
      setTokens(data.token, data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
  timeoutMs = 20000,
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // Add timeout via AbortController (configurable, 20s default)
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    signal: controller.signal,
    cache: "no-store",
  });
  clearTimeout(timeoutId);

  // Handle 401 — try refresh, then retry once
  if (res.status === 401 && retry) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(path, options, false);
    }
    clearToken();
    // A signed-in session ran out (not a wrong password on /auth/login)
    if (token) markSessionExpired();
    window.dispatchEvent(new CustomEvent("auth:logout"));
    throw new ApiError("Unauthorized", 401);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(
      body.error || body.message || "Request failed",
      res.status,
      body,
    );
  }

  return res.json();
}

export { ApiError } from "./matchTypes";

/** Absolute API address, for plain <img src> requests (avatars). */
export const apiUrl = (path: string) => `${API_BASE}${path}`;

// ═══════════════════════════════════════════
// Typed API helpers
// ═══════════════════════════════════════════

export const api = {
  get: <T>(path: string, timeoutMs?: number) =>
    request<T>(path, undefined, true, timeoutMs),

  post: <T>(path: string, body?: unknown, timeoutMs?: number) =>
    request<T>(
      path,
      {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      },
      true,
      timeoutMs,
    ),

  put: <T>(path: string, body?: unknown, timeoutMs?: number) =>
    request<T>(
      path,
      {
        method: "PUT",
        body: body ? JSON.stringify(body) : undefined,
      },
      true,
      timeoutMs,
    ),

  patch: <T>(path: string, body?: unknown, timeoutMs?: number) =>
    request<T>(
      path,
      {
        method: "PATCH",
        body: body ? JSON.stringify(body) : undefined,
      },
      true,
      timeoutMs,
    ),

  delete: <T>(path: string, timeoutMs?: number) =>
    request<T>(path, { method: "DELETE" }, true, timeoutMs),
};
