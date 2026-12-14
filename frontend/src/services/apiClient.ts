import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'codealpha_access_token';
export const UNAUTHORIZED_EVENT = 'mm:unauthorized';

function getStorage(): Storage | undefined {
  if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
    return window.localStorage;
  }
  return undefined;
}

export function getStoredToken(): string | null {
  return getStorage()?.getItem(TOKEN_STORAGE_KEY) ?? null;
}

export function setStoredToken(token: string): void {
  getStorage()?.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  getStorage()?.removeItem(TOKEN_STORAGE_KEY);
}

const DEV_DEFAULT_API_BASE_URL = import.meta.env.PROD ? '' : 'http://localhost:8080/api/v1';

/**
 * Resolves the API base URL, failing fast in production builds if VITE_API_BASE_URL is missing or targets localhost.
 */
export function resolveApiBaseUrl(
  configuredUrl: string | undefined,
  isProd: boolean,
  devFallback: string = DEV_DEFAULT_API_BASE_URL,
): string {
  const trimmed = configuredUrl?.trim();

  if (isProd) {
    if (!trimmed) {
      throw new Error(
        'VITE_API_BASE_URL must be configured for production builds; refusing localhost fallback.',
      );
    }
    if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(trimmed)) {
      throw new Error(
        'VITE_API_BASE_URL cannot point to localhost or loopback in production builds.',
      );
    }
    return trimmed;
  }

  return trimmed || devFallback;
}

const apiBaseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL, import.meta.env.PROD);

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearStoredToken();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
    }
    return Promise.reject(error);
  },
);
