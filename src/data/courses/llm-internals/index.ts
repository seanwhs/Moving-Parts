/**
 * Course: Inside the Model — Tokens & Attention (fully built, ai track).
 * 4 chapters · 13 lessons · sources: Vaswani 2017, Sennrich 2016 (BPE),
 * The Illustrated Transformer, Anthropic token-counting docs, pgvector.
 */
import type { CourseFull } from '../../types';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';
import { ch4 } from './ch4';

export const course: CourseFull = { id: 'llm-internals', chapters: [ch1, ch2, ch3, ch4] };
