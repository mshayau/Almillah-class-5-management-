/**
 * Shared Frontend API Client for Al-Millah Academy Class Management System.
 *
 * Supports:
 * - Configurable API base URL (`VITE_API_BASE_URL`) for Vercel web and Android Capacitor WebView
 * - Standardized authentication token storage (`al_millah_auth_token_v2`)
 * - Automatic Bearer token injection and centralized error handling
 */

export const AUTH_SESSION_STORAGE_KEY = 'al_millah_auth_session_v2';
export const AUTH_TOKEN_STORAGE_KEY = 'al_millah_auth_token_v2';
const LEGACY_TOKEN_STORAGE_KEY = 'almillah_auth_token';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function readViteEnv(key: string): string {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return meta?.env?.[key]?.trim() || '';
  } catch {
    return '';
  }
}

export function getApiBaseUrl(): string {
  const configured = readViteEnv('VITE_API_BASE_URL');
  if (!configured) return '';
  return configured.replace(/\/+$/, '');
}

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const baseUrl = getApiBaseUrl();
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
}

export function getStoredAuthToken(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      window.localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode failures gracefully
  }
}

export function clearAuthStorage(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export interface ApiFetchOptions extends RequestInit {
  token?: string | null;
  skipAuth?: boolean;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { token, skipAuth = false, headers: customHeaders, body, ...restOptions } = options;

  const headers = new Headers(customHeaders || {});
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  const hasJsonBody = typeof body === 'string' && !headers.has('Content-Type');
  if (hasJsonBody) {
    headers.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const authToken = token ?? getStoredAuthToken();
    if (authToken) {
      headers.set('Authorization', `Bearer ${authToken}`);
    }
  }

  const url = buildApiUrl(path);
  let response: Response;

  try {
    response = await fetch(url, {
      ...restOptions,
      headers,
      body
    });
  } catch (networkErr) {
    throw new ApiError(
      'Unable to connect to the academy server. Please check your network connection and try again.',
      0,
      'NETWORK_ERROR',
      networkErr
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  let parsedBody: unknown = null;
  if (isJson) {
    parsedBody = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    parsedBody = text ? { message: text } : null;
  }

  if (!response.ok) {
    const errorRecord = (parsedBody && typeof parsedBody === 'object' ? parsedBody : {}) as {
      error?: string;
      message?: string;
      code?: string;
    };
    const errorMessage =
      errorRecord.error ||
      errorRecord.message ||
      `Request failed with status ${response.status}.`;
    throw new ApiError(errorMessage, response.status, errorRecord.code, parsedBody);
  }

  return parsedBody as T;
}
