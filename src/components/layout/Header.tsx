import { Suspense, lazy, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { Menu, Search, X } from 'lucide-react';
import { authEnabled } from '../../lib/env';
import { SITE } from '../../lib/site';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '../../lib/utils';
import { Brand } from './Brand';
import { ThemeToggle } from './ThemeToggle';

// Clerk-dependent header controls live in their own chunk.
const AuthNav = lazy(() => import('../../auth/AuthNav'));

export function Header() {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const submitSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q');
    if (typeof q === 'string' && q.trim()) {
      navigate(`/search?q=${encodeURIComponent(q.trim())}`);
      setDrawerOpen(false);
    }
  };

  const navLinks = (
    <>
      <NavLink
        to="/courses"
        className={({ isActive }) =>
          cn(
            'rounded-lg px-3 py-1.5 text-sm transition-colors',
            isActive ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
          )
        }
      >
        Courses
      </NavLink>
      <NavLink
        to="/paths"
        className={({ isActive }) =>
          cn(
            'rounded-lg px-3 py-1.5 text-sm transition-colors',
            isActive ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
          )
        }
      >
        Paths
      </NavLink>
      <NavLink
        to="/glossary"
        className={({ isActive }) =>
          cn(
            'rounded-lg px-3 py-1.5 text-sm transition-colors',
            isActive ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
          )
        }
      >
        Glossary
      </NavLink>
      <NavLink
        to="/sources"
        className={({ isActive }) =>
          cn(
            'rounded-lg px-3 py-1.5 text-sm transition-colors',
            isActive ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
          )
        }
      >
        Sources
      </NavLink>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Brand />
        {isDesktop && (
          <nav className="ml-2 flex items-center gap-1" aria-label="Main">
            {navLinks}
          </nav>
        )}

        <div className="flex-1" />

        {isDesktop ? (
          <form onSubmit={submitSearch} role="search" className="w-52">
            <div className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-accent">
              <Search size={14} className="shrink-0 text-muted" aria-hidden />
              <input
                name="q"
                placeholder="Search lessons…"
                className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/70"
                aria-label="Search lessons"
              />
            </div>
          </form>
        ) : (
          <Link
            to="/search"
            aria-label="Search lessons"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
          >
            <Search size={17} />
          </Link>
        )}

        <ThemeToggle />

        {authEnabled && (
          <Suspense fallback={null}>
            <AuthNav />
          </Suspense>
        )}

        {!isDesktop && (
          <button
            onClick={() => setDrawerOpen((v) => !v)}
            aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={drawerOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
          >
            {drawerOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        )}
      </div>

      {/* mobile drawer */}
      {!isDesktop && drawerOpen && (
        <nav className="border-t border-line bg-paper px-4 py-3" aria-label="Mobile">
          <form onSubmit={submitSearch} role="search" className="mb-3">
            <div className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3">
              <Search size={14} className="text-muted" aria-hidden />
              <input
                name="q"
                placeholder="Search lessons…"
                className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted/70"
                aria-label="Search lessons"
              />
            </div>
          </form>
          <div className="flex flex-col gap-1">{navLinks}</div>
          <p className="mt-3 text-[11px] text-muted">{SITE.tagline}</p>
        </nav>
      )}
    </header>
  );
}
