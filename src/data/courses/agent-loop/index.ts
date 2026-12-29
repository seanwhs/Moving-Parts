/**
 * Course: How Agents Call Their Tools (exemplar, fully built).
 * 5 chapters · 17 lessons · checked against the sources in src/data/sources.ts.
 */
import type { CourseFull } from '../../types';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';
import { ch4 } from './ch4';
import { ch5 } from './ch5';

export const course: CourseFull = {
  id: 'agent-loop',
  chapters: [ch1, ch2, ch3, ch4, ch5],
};
