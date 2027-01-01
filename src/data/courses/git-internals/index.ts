/**
 * Course: Git Under the Hood (systems track).
 * 3 chapters · 7 lessons · checked against the Pro Git internals chapters.
 */
import type { CourseFull } from '../../types';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';

export const course: CourseFull = {
  id: 'git-internals',
  chapters: [ch1, ch2, ch3],
};
