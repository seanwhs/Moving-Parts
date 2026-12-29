/**
 * Header auth slot (only rendered when Clerk is enabled). Learning content
 * always stays public — this only controls the optional account area.
 */
import { SignInButton, UserButton, useAuth } from '@clerk/react';
import { Link } from 'react-router';
import { withBase } from '../lib/site';

export default function AuthNav() {
  return (
    <div className="flex items-center gap-2">
      <Link
        to="/account"
        className="hidden text-[13px] text-muted transition-colors hover:text-ink sm:inline"
      >
        Account
      </Link>
      <Controls />
    </div>
  );
}

function Controls() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) {
    return <span className="inline-block h-8 w-8 rounded-full bg-surface-2" aria-hidden />;
  }
  if (isSignedIn) {
    return <UserButton />;
  }
  return (
    <SignInButton mode="modal" forceRedirectUrl={withBase('account')}>
      <button className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-2">
        Sign in
      </button>
    </SignInButton>
  );
}
