import { clsx, type ClassValue } from 'clsx';

/** Merge conditional class names (the shadcn/ui convention, minus tailwind-merge). */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

/** Format minutes as a human "about X" duration for course cards. */
export function formatHours(minutes: number): string {
  const h = minutes / 60;
  if (h < 1) return `${minutes} min`;
  const rounded = Math.round(h * 10) / 10;
  return `${rounded} hour${rounded === 1 ? '' : 's'}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}
