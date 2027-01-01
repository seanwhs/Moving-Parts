import { Link } from 'react-router';
import { authEnabled } from '../../lib/env';
import { SITE } from '../../lib/site';
import { Brand } from './Brand';

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <Brand />
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-muted">
            {SITE.description}
          </p>
        </div>
        <nav aria-label="Footer">
          <h3 className="text-[13px] font-semibold text-ink">Explore</h3>
          <ul className="mt-2.5 space-y-1.5 text-[13px] text-muted">
            <li><Link className="hover:text-ink" to="/courses">All courses</Link></li>
            <li><Link className="hover:text-ink" to="/paths">Learning paths</Link></li>
            <li><Link className="hover:text-ink" to="/glossary">Glossary</Link></li>
            <li><Link className="hover:text-ink" to="/sources">Checked against the sources</Link></li>
            <li><Link className="hover:text-ink" to="/search">Search</Link></li>
            <li><Link className="hover:text-ink" to="/account">Your progress</Link></li>
          </ul>
        </nav>
        <div>
          <h3 className="text-[13px] font-semibold text-ink">The fine print</h3>
          <ul className="mt-2.5 space-y-1.5 text-[13px] leading-relaxed text-muted">
            <li>No accounts, no tracking — progress lives in your browser.</li>
            <li>MIT-licensed code; diagrams and lesson text are original.</li>
            <li>
              {authEnabled
                ? 'Optional sign-in is powered by Clerk (the one hosted, non-FOSS exception).'
                : 'Optional Clerk sign-in is supported but disabled on this deployment.'}
            </li>
            <li>Sources checked {SITE.sourcesCheckedOn}.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-[12px] text-muted/80">
        {SITE.name} — {SITE.tagline}
      </div>
    </footer>
  );
}
