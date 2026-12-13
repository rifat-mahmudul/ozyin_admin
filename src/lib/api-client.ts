import type { ApiResponse, LoginResponseData } from "@/types/api";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

let inMemoryCsrfToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;
let onAuthFailureHandler: (() => void) | null = null;

export function setOnAuthFailureHandler(handler: (() => void) | null): void {
  onAuthFailureHandler = handler;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly errors?: Array<{ field: string; message: string }>;

  constructor(
    statusCode: number,
    message: string,
    errors?: Array<{ field: string; message: string }>,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function setClientCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
  if (typeof window !== "undefined") {
    try {
      if (token) {
        window.sessionStorage.setItem("OZYIN_csrf_token", token);
      } else {
        window.sessionStorage.removeItem("OZYIN_csrf_token");
      }
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }
}

function readCsrfToken(): string | null {
  if (typeof document !== "undefined") {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith("OZYIN_csrf_token="));
    if (match) {
      const token = decodeURIComponent(match.split("=").slice(1).join("="));
      inMemoryCsrfToken = token;
      return token;
    }
  }
  if (inMemoryCsrfToken) {
    return inMemoryCsrfToken;
  }
  if (typeof window !== "undefined") {
    try {
      return window.sessionStorage.getItem("OZYIN_csrf_token");
    } catch {
      return null;
    }
  }
  return null;
}

export async function refreshAuthSession(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const csrfToken = readCsrfToken();
      const headers: Record<string, string> = {};
      if (csrfToken) {
        headers["X-CSRF-Token"] = csrfToken;
      }

      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers,
      });

      if (!res.ok) {
        setClientCsrfToken(null);
        return false;
      }

      const json = (await res.json()) as ApiResponse<LoginResponseData>;
      if (json.data?.csrfToken) {
        setClientCsrfToken(json.data.csrfToken);
      }

      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const { body, headers: customHeaders, skipAuthRefresh, ...rest } = options;
  const method = (rest.method ?? "GET").toUpperCase();

  const headers = new Headers(customHeaders);
  if (body !== undefined && !(body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (!SAFE_METHODS.has(method)) {
    const csrfToken = readCsrfToken();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  const execute = () =>
    fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      method,
      headers,
      credentials: "include",
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });

  let response = await execute();

  const shouldAttemptRefresh =
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/refresh");

  if (shouldAttemptRefresh) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      if (!SAFE_METHODS.has(method)) {
        const latestCsrf = readCsrfToken();
        if (latestCsrf) {
          headers.set("X-CSRF-Token", latestCsrf);
        }
      }
      response = await execute();
    } else {
      onAuthFailureHandler?.();
    }
  }

  const payload = (await response
    .json()
    .catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok || !payload) {
    throw new ApiClientError(
      response.status,
      payload?.message ?? "Something went wrong while contacting the server.",
      payload?.errors,
    );
  }

  return payload;
}

export async function apiFetchRaw(
  path: string,
  options: RequestOptions = {},
): Promise<Response> {
  const { body, headers: customHeaders, skipAuthRefresh, ...rest } = options;
  const method = (rest.method ?? "GET").toUpperCase();
  const headers = new Headers(customHeaders);

  if (body !== undefined && !(body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (!SAFE_METHODS.has(method)) {
    const csrfToken = readCsrfToken();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  const execute = () =>
    fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      method,
      headers,
      credentials: "include",
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });

  let response = await execute();

  const shouldAttemptRefresh =
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/refresh");

  if (shouldAttemptRefresh) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      if (!SAFE_METHODS.has(method)) {
        const latestCsrf = readCsrfToken();
        if (latestCsrf) {
          headers.set("X-CSRF-Token", latestCsrf);
        }
      }
      response = await execute();
    } else {
      onAuthFailureHandler?.();
    }
  }

  return response;
}
