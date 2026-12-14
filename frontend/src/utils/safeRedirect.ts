const DUMMY_ORIGIN = 'http://morrow.local';

/**
 * Validates that a redirect target is a safe internal application path
 * (preventing open redirects via external URLs, protocol-relative paths, or auth loops).
 */
export function getSafeRedirectPath(rawRedirect: string | null | undefined, fallback = '/'): string {
  if (!rawRedirect) {
    return fallback;
  }

  const trimmed = rawRedirect.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('://') ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, DUMMY_ORIGIN);
    if (parsed.origin !== DUMMY_ORIGIN || !parsed.pathname.startsWith('/')) {
      return fallback;
    }
    if (parsed.pathname === '/login' || parsed.pathname === '/register') {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
