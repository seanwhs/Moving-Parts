/**
 * Course: Load Balancing a Million Users (fully built, systems track).
 * 4 chapters · 9 lessons · checked against nginx.org, AWS and HAProxy docs.
 */
import type { CourseFull } from '../../types';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';
import { ch4 } from './ch4';

export const course: CourseFull = {
  id: 'load-balancer',
  chapters: [ch1, ch2, ch3, ch4],
};
