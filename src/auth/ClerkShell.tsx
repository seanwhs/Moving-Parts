import { ClerkProvider, useAuth } from '@clerk/react';
import type { ReactNode } from 'react';
import { AuthContext } from './context';
import { clerkPublishableKey } from '../lib/env';
import { withBase } from '../lib/site';

/** Bridges Clerk's auth state into the neutral AuthContext. */
function Bridge({ children }: { children: ReactNode }) {
  const { isSignedIn, userId, getToken } = useAuth();
  return (
    <AuthContext.Provider
      value={{
        enabled: true,
        isSignedIn: Boolean(isSignedIn),
        userId: userId ?? undefined,
        getToken: () => getToken(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default function ClerkShell({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider publishableKey={clerkPublishableKey} afterSignOutUrl={withBase('')}>
      <Bridge>{children}</Bridge>
    </ClerkProvider>
  );
}
