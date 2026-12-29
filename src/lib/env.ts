/**
 * Build-time environment validation. The site is fully public/static unless
 * a Clerk publishable key is provided — there are no server secrets here.
 */
import { z } from 'zod';

const envSchema = z.object({
  VITE_CLERK_PUBLISHABLE_KEY: z
    .string()
    .regex(/^pk_(test|live)_/, 'VITE_CLERK_PUBLISHABLE_KEY must be a Clerk publishable key (pk_…)')
    .optional(),
});

const parsed = envSchema.safeParse(import.meta.env);

if (!parsed.success && import.meta.env.DEV) {
  console.warn(
    '[env] Ignoring invalid VITE_CLERK_PUBLISHABLE_KEY:',
    parsed.error.issues.map((i) => i.message).join('; '),
  );
}

const rawKey: unknown = parsed.success ? parsed.data.VITE_CLERK_PUBLISHABLE_KEY : undefined;
export const clerkPublishableKey: string | undefined =
  typeof rawKey === 'string' && rawKey.length > 0 ? rawKey : undefined;

/** True only when a valid publishable key exists at build time. */
export const authEnabled = Boolean(clerkPublishableKey);
