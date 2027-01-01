/**
 * Course: Rate Limiting & Fair Sharing (fully built, systems track).
 * 2 chapters · 8 lessons · checked against nginx.org, Stripe, MDN,
 * RFC 6585 and AWS prescriptive-guidance docs.
 */
import type { CourseFull } from '../../types';
import { ch1 } from './ch1';
import { ch2 } from './ch2';

export const course: CourseFull = {
  id: 'rate-limiting',
  chapters: [ch1, ch2],
};
