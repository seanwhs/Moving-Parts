/**
 * Sign-in view. Only reachable when Clerk is enabled (a valid publishable
 * key exists at build time); otherwise explains that this deployment is
 * fully public.
 */
import { Suspense, lazy } from 'react';
import { Link, useLocation } from 'react-router';
import { authEnabled } from '../lib/env';
import { withBase } from '../lib/site';
import { Button } from '../components/ui/primitives';

const ClerkSignIn = lazy(() => import('../auth/ClerkSignIn'));

export default function SignInPage() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? withBase('account');

  if (!authEnabled) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-lg font-semibold text-ink">No sign-in on this deployment</h1>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
          This site was built without a Clerk publishable key, so it is 100% public and static —
          which is by design. All lessons are open, and progress already works without an account.
        </p>
        <Link to="/" className="mt-5 inline-block">
          <Button>Back to the courses</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-center text-xl font-semibold text-ink">Sign in to Moving Parts</h1>
      <p className="mt-2 text-center text-[13px] text-muted">
        Optional — every lesson stays public without an account.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-center text-sm text-muted">Loading sign-in…</p>}>
          <ClerkSignIn forceRedirectUrl={from} />
        </Suspense>
      </div>
    </div>
  );
}
