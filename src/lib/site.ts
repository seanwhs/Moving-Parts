/**
 * Central site identity — rename the whole site from this one file.
 */
export const SITE = {
  name: 'Moving Parts',
  tagline: 'Understand it by watching it run.',
  description:
    'Interactive lessons where animated diagrams show how agents, software and systems actually run — step through the mechanism, with the code that makes it happen.',
  storageKey: 'moving-parts.progress.v1',
  themeKey: 'moving-parts.theme',
  // Content was researched and checked against primary documentation on this date.
  sourcesCheckedOn: '2027-01-01',
} as const;

/** Join a path with the configured Vite base (e.g. "/moving-parts/"). */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  return `${base}/${path.replace(/^\/+/, '')}`;
}
