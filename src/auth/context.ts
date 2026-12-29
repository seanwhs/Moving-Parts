import { createContext, useContext } from 'react';

/**
 * Auth info exposed to the whole app without importing @clerk/react in
 * consuming modules — keeps Clerk out of the initial bundle entirely.
 */
export interface AuthInfo {
  enabled: boolean;
  isSignedIn: boolean;
  userId?: string;
  getToken?: () => Promise<string | null>;
}

export const AuthContext = createContext<AuthInfo>({ enabled: false, isSignedIn: false });

export function useAuthInfo(): AuthInfo {
  return useContext(AuthContext);
}

/**
 * API auth helper: attaches `Authorization: Bearer <token>` when Clerk is
 * enabled and a token is available; passes through untouched otherwise.
 */
export async function authedFetch(
  url: string,
  info: AuthInfo,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (info.enabled && info.getToken) {
    const token = await info.getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, { ...init, headers });
}
