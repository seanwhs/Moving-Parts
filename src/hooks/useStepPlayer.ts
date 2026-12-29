/**
 * The step player state machine: play/pause with a steady pace, step
 * forward/back, reset. Auto-advance stops at the final step and fires
 * onEnd exactly once.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export interface StepPlayerOptions {
  paceMs?: number;
  initialStep?: number;
  onEnd?: () => void;
  onChange?: (index: number) => void;
}

export function useStepPlayer(length: number, opts: StepPlayerOptions = {}) {
  const { paceMs = 3000, initialStep = 0 } = opts;
  const [index, setIndex] = useState(() => Math.min(Math.max(initialStep, 0), Math.max(length - 1, 0)));
  const [playing, setPlaying] = useState(false);
  const endRef = useRef(opts.onEnd);
  const changeRef = useRef(opts.onChange);
  endRef.current = opts.onEnd;
  changeRef.current = opts.onChange;
  const endedRef = useRef(false);

  const clamp = useCallback(
    (i: number) => Math.min(Math.max(i, 0), Math.max(length - 1, 0)),
    [length],
  );

  const goTo = useCallback(
    (i: number) => {
      setIndex((cur) => {
        const next = clamp(i);
        if (next !== cur) changeRef.current?.(next);
        return next;
      });
    },
    [clamp],
  );

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);
  const reset = useCallback(() => {
    endedRef.current = false;
    setPlaying(false);
    goTo(0);
  }, [goTo]);
  const play = useCallback(() => setPlaying(true), []);
  const pause = useCallback(() => setPlaying(false), []);
  const toggle = useCallback(() => setPlaying((p) => !p), []);

  // Auto-advance while playing. Pauses at the last step.
  useEffect(() => {
    if (!playing || length <= 1) return;
    if (index >= length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => {
      goTo(index + 1);
    }, paceMs);
    return () => window.clearTimeout(t);
  }, [playing, index, length, paceMs, goTo]);

  // Fire onEnd when the final step is shown (by play or manual step).
  useEffect(() => {
    if (index === length - 1 && length > 0 && !endedRef.current) {
      endedRef.current = true;
      endRef.current?.();
    }
  }, [index, length]);

  return { index, playing, goTo, next, prev, reset, play, pause, toggle };
}
