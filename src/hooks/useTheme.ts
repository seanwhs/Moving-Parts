/**
 * Light/dark theme with three states: explicit choice persisted to
 * localStorage, otherwise follow the system. The initial class is applied
 * by the no-flash script in index.html; this hook keeps it in sync.
 */
import { useCallback, useEffect, useState } from 'react';
import { SITE } from '../lib/site';

export type ThemeChoice = 'light' | 'dark';
export type ResolvedTheme = ThemeChoice;

function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function storedTheme(): ThemeChoice | null {
  try {
    const t = localStorage.getItem(SITE.themeKey);
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return null;
  }
}

function apply(theme: ResolvedTheme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice | null>(() => storedTheme());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => choice ?? systemTheme());

  useEffect(() => {
    const next = choice ?? systemTheme();
    setResolved(next);
    apply(next);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (!storedTheme()) {
        setResolved(systemTheme());
        apply(systemTheme());
      }
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [choice]);

  const toggle = useCallback(() => {
    const next: ThemeChoice = resolved === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(SITE.themeKey, next);
    } catch {
      /* ignore */
    }
    setChoice(next);
  }, [resolved]);

  return { choice, resolved, toggle };
}
