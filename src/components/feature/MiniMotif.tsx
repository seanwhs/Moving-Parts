/**
 * Tiny original line-art motifs for course cards. 24×24, stroke uses
 * currentColor so they inherit the theme.
 */
import type { ReactElement } from 'react';
import type { MotifId } from '../../data/types';

const PATHS: Record<MotifId, ReactElement> = {
  loop: (
    <>
      <path d="M20 12a8 8 0 1 1-3-6.2" />
      <path d="M17.5 2.5v3.6H21" />
    </>
  ),
  tokens: (
    <>
      <rect x="3" y="9" width="5" height="6" rx="1.2" />
      <rect x="9.5" y="9" width="5" height="6" rx="1.2" />
      <rect x="16" y="9" width="5" height="6" rx="1.2" strokeDasharray="2 2" />
    </>
  ),
  vectors: (
    <>
      <circle cx="6" cy="18" r="1.6" />
      <circle cx="12" cy="6" r="1.6" />
      <circle cx="18" cy="15" r="1.6" />
      <path d="M7.5 17 11 7.6M13.5 6.8l3.3 6.8" strokeDasharray="2.5 2.5" />
    </>
  ),
  docs: (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4M10 12h5M10 16h5" />
    </>
  ),
  tree: (
    <>
      <rect x="9" y="3" width="6" height="5" rx="1" />
      <rect x="3" y="16" width="6" height="5" rx="1" />
      <rect x="15" y="16" width="6" height="5" rx="1" />
      <path d="M12 8v3M12 11H6v5M12 11h6v5" />
    </>
  ),
  scale: (
    <>
      <path d="M12 3v18M5 6h14M5 6l-2.5 5h5zM19 6l-2.5 5h5z" />
    </>
  ),
  packet: (
    <>
      <path d="M3 7h6a3 3 0 0 1 3 3v1a3 3 0 0 0 3 3h6" />
      <path d="M18 11l3 3-3 3" />
      <circle cx="12" cy="10.5" r="1.4" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c-3 2.5-3 15.5 0 18M12 3c3 2.5 3 15.5 0 18" />
    </>
  ),
  branch: (
    <>
      <circle cx="6" cy="5" r="2" />
      <circle cx="6" cy="19" r="2" />
      <circle cx="18" cy="12" r="2" />
      <path d="M6 7v10M6 12c5 0 7-2 10-2" strokeDasharray="0" />
    </>
  ),
  bolt: (
    <>
      <path d="M13 3 5 13.5h5L11 21l8-10.5h-5z" />
    </>
  ),
  queue: (
    <>
      <rect x="3" y="9" width="5" height="6" rx="1" />
      <rect x="10" y="9" width="5" height="6" rx="1" />
      <rect x="17" y="9" width="4" height="6" rx="1" strokeDasharray="2 2" />
      <path d="M3 5.5h18M3 18.5h11" strokeDasharray="2.5 2.5" />
    </>
  ),
  copies: (
    <>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M16 5H5a2 2 0 0 0-2 2v11" />
    </>
  ),
  box: (
    <>
      <path d="M12 3 21 8v8l-9 5-9-5V8z" />
      <path d="M12 12.5 21 8M12 12.5 3 8M12 12.5V21" />
    </>
  ),
};

export function MiniMotif({ motif, size = 22 }: { motif: MotifId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {PATHS[motif]}
    </svg>
  );
}
