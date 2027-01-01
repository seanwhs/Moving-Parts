/**
 * Course: DNS — The Internet's Directory (fully built, systems track).
 * 3 chapters · 6 lessons · checked against RFC 1034/1035, Cloudflare and MDN.
 */
import type { CourseFull } from '../../types';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';

export const course: CourseFull = {
  id: 'dns',
  chapters: [ch1, ch2, ch3],
};
