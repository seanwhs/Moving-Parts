import { SignIn } from '@clerk/react';

/** Thin wrapper so @clerk/react stays in its own lazy chunk. */
export default function ClerkSignIn({ forceRedirectUrl }: { forceRedirectUrl: string }) {
  // hash routing keeps Clerk's sub-routes working inside React Router,
  // on any host or base path.
  return <SignIn routing="hash" forceRedirectUrl={forceRedirectUrl} signUpForceRedirectUrl={forceRedirectUrl} />;
}
