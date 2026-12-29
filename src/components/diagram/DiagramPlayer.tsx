/**
 * DiagramPlayer — the signature component. Combines the SVG scene with
 * Play / Pause / Step / Reset controls, the beat badge, a live telemetry
 * strip, and an accessible live-region description of the current step.
 *
 * Keyboard: ← → step · Space play/pause · R restart · Home/End jump.
 * Auto-advance respects prefers-reduced-motion (stays paused unless the
 * learner explicitly presses play).
 */
import { useEffect } from 'react';
import { ChevronsRight, Pause, Play, RotateCcw } from 'lucide-react';
import type { DiagramStep } from '../../data/types';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '../../lib/utils';
import { IconButton } from '../ui/primitives';
import { SceneRenderer } from './SceneRenderer';
import { BeatBadge } from './BeatBadge';
import { TelemetryStrip } from './TelemetryStrip';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface DiagramPlayerProps {
  steps: DiagramStep[];
  initialStep?: number;
  autoPlay?: boolean;
  compact?: boolean;
  paceMs?: number;
  onStepChange?: (index: number) => void;
  onComplete?: () => void;
  metricLabels?: Partial<Record<import('../../data/types').MetricKey, string | null>>;
  className?: string;
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-muted">
      {children}
    </kbd>
  );
}

export function DiagramPlayer({
  steps,
  initialStep,
  autoPlay,
  compact,
  paceMs = 3000,
  onStepChange,
  onComplete,
  metricLabels,
  className,
}: DiagramPlayerProps) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { index, playing, goTo, next, prev, reset, play, toggle } = useStepPlayer(steps.length, {
    paceMs,
    initialStep,
    onEnd: onComplete,
    onChange: onStepChange,
  });

  // Hero players may start on their own — never for reduced-motion users.
  useEffect(() => {
    if (autoPlay && !reducedMotion) {
      const t = window.setTimeout(play, 500);
      return () => window.clearTimeout(t);
    }
  }, [autoPlay, reducedMotion, play]);

  // Keep the player in sync when the step is driven externally (the step
  // rail, or a shared ?step= URL).
  useEffect(() => {
    if (initialStep !== undefined) goTo(initialStep);
  }, [initialStep, goTo]);

  const step = steps[index];
  const prevStep = steps[index - 1];

  if (!step) return null;

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return; // let buttons be buttons
    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        next();
        break;
      case 'ArrowLeft':
        e.preventDefault();
        prev();
        break;
      case ' ':
        e.preventDefault();
        toggle();
        break;
      case 'r':
      case 'R':
        reset();
        break;
      case 'Home':
        e.preventDefault();
        goTo(0);
        break;
      case 'End':
        e.preventDefault();
        goTo(steps.length - 1);
        break;
    }
  };

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_3px_rgba(20,20,15,0.06)]',
        className,
      )}
      role="group"
      aria-roledescription="animated diagram"
      aria-label={step.label}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      {/* header */}
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <BeatBadge beat={step.beat} size={compact ? 'sm' : 'md'} />
        <span className="font-mono text-[11px] tracking-wide text-muted" aria-hidden>
          STEP {index + 1}/{steps.length}
        </span>
      </div>

      {/* scene */}
      <div className={cn('bg-surface', compact ? 'px-2 py-1' : 'px-3 py-2')}>
        <SceneRenderer spec={step.scene} label={`Step ${index + 1} of ${steps.length}: ${step.label}. ${step.description}`} />
      </div>

      {/* description (doubles as the a11y live region) */}
      <div className={cn('border-t border-line bg-surface-2/60 px-4', compact ? 'py-2' : 'py-3')}>
        <p aria-live="polite" className={cn('text-ink', compact ? 'text-[13px]' : 'text-sm')}>
          <span className="font-semibold">{step.label}</span>
          <span className="text-muted"> — {step.description}</span>
        </p>
        {!compact && (
          <div className="mt-2.5">
            <TelemetryStrip metrics={step.metrics} prev={prevStep?.metrics} labels={metricLabels} />
          </div>
        )}
        {compact && (
          <div className="mt-2">
            <TelemetryStrip metrics={step.metrics} prev={prevStep?.metrics} labels={metricLabels} />
          </div>
        )}
      </div>

      {/* controls */}
      <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
        <div className="flex items-center gap-1">
          <IconButton label="Restart diagram" onClick={reset}>
            <RotateCcw size={16} />
          </IconButton>
          <IconButton label="Step back" onClick={prev} disabled={index === 0}>
            <ChevronLeft size={18} />
          </IconButton>
          <button
            onClick={toggle}
            aria-label={playing ? 'Pause' : 'Play'}
            className="mx-0.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-accent text-white transition-transform hover:scale-105"
          >
            {playing ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
          </button>
          <IconButton label="Step forward" onClick={next} disabled={index === steps.length - 1}>
            <ChevronRight size={18} />
          </IconButton>
          <IconButton label="Jump to last step" onClick={() => goTo(steps.length - 1)} disabled={index === steps.length - 1}>
            <ChevronsRight size={16} />
          </IconButton>
        </div>
        {!compact && (
          <div className="hidden items-center gap-1.5 text-[11px] text-muted/80 sm:flex" aria-hidden>
            <Kbd>←</Kbd>
            <Kbd>→</Kbd>
            <span>step</span>
            <Kbd>space</Kbd>
            <span>play</span>
            <Kbd>R</Kbd>
            <span>reset</span>
          </div>
        )}
      </div>

      {/* progress */}
      <div className="h-1 bg-line" aria-hidden>
        <div
          className="h-full bg-accent transition-all duration-500"
          style={{ width: `${steps.length > 1 ? (index / (steps.length - 1)) * 100 : 100}%` }}
        />
      </div>
      <span className="sr-only" aria-live="polite">
        Step {index + 1} of {steps.length}. {step.label}: {step.description}
      </span>
    </div>
  );
}
