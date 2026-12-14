import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from '../services/apiClient';

describe('Phase 9A — apiClient production API URL guard', () => {
  it('preserves http://localhost:8080/api/v1 fallback in local development', () => {
    expect(resolveApiBaseUrl(undefined, false)).toBe('http://localhost:8080/api/v1');
    expect(resolveApiBaseUrl('   ', false)).toBe('http://localhost:8080/api/v1');
    expect(resolveApiBaseUrl('http://localhost:8081/api/v1', false)).toBe(
      'http://localhost:8081/api/v1',
    );
  });

  it('throws immediately in production if VITE_API_BASE_URL is missing or blank', () => {
    expect(() => resolveApiBaseUrl(undefined, true)).toThrow(
      /VITE_API_BASE_URL must be configured for production builds/i,
    );
    expect(() => resolveApiBaseUrl('', true)).toThrow(
      /VITE_API_BASE_URL must be configured for production builds/i,
    );
    expect(() => resolveApiBaseUrl('   ', true)).toThrow(
      /VITE_API_BASE_URL must be configured for production builds/i,
    );
  });

  it('rejects localhost and loopback URLs in production builds', () => {
    expect(() => resolveApiBaseUrl('http://localhost:8080/api/v1', true)).toThrow(
      /cannot point to localhost/i,
    );
    expect(() => resolveApiBaseUrl('http://127.0.0.1:8080/api/v1', true)).toThrow(
      /cannot point to localhost/i,
    );
  });

  it('accepts an explicit HTTPS API base URL in production builds', () => {
    expect(resolveApiBaseUrl('https://api.morrowmarket.com/api/v1 ', true)).toBe(
      'https://api.morrowmarket.com/api/v1',
    );
  });
});
