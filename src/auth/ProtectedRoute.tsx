import { Suspense, lazy, type ReactNode } from 'react';
import { authEnabled } from '../lib/env';

const ClerkGate = lazy(() => import('./ClerkGate'));

/**
 * With auth disabled the route is simply public (children render).
 * With Clerk enabled, unauthenticated visitors are redirected to /sign-in.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  if (!authEnabled) return <>{children}</>;
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-muted">Checking sign-in…</p>}>
      <ClerkGate>{children}</ClerkGate>
    </Suspense>
  );
}
