import { Navigate, useLocation } from 'react-router';
import { useAuth } from '@clerk/react';
import type { ReactNode } from 'react';

/** Route guard used by ProtectedRoute when Clerk is enabled. */
export default function ClerkGate({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const location = useLocation();

  if (!isLoaded) {
    return <p className="p-10 text-center text-sm text-muted">Checking sign-in…</p>;
  }
  if (!isSignedIn) {
    return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}
