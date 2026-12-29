import { Suspense, lazy, type ReactNode } from 'react';
import { AuthContext } from './context';
import { authEnabled } from '../lib/env';

// Clerk is loaded from its own chunk only when a publishable key exists.
const ClerkShell = lazy(() => import('./ClerkShell'));

/**
 * With auth disabled (no VITE_CLERK_PUBLISHABLE_KEY) this renders children
 * directly — the deployed site stays 100% static and public, and visitors
 * never download a byte of Clerk code.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  if (!authEnabled) {
    return <AuthContext.Provider value={{ enabled: false, isSignedIn: false }}>{children}</AuthContext.Provider>;
  }
  return (
    <Suspense fallback={null}>
      <ClerkShell>{children}</ClerkShell>
    </Suspense>
  );
}
