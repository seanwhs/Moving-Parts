/**
 * Code panel: tabbed files, copy button, and the line highlights that
 * synchronize with the current diagram step (via the step's codeRef).
 */
import { lazy, Suspense, useState } from 'react';
import { Check, Copy, FileCode2 } from 'lucide-react';
import { toast } from 'sonner';
import type { CodeSample } from '../../data/types';
import { useTheme } from '../../hooks/useTheme';
import { cn } from '../../lib/utils';

const PrismBlock = lazy(() => import('./PrismBlock'));

export function CodePanel({
  files,
  codeRef,
  className,
}: {
  files: CodeSample[];
  codeRef?: { file: string; highlightLines: number[] };
  className?: string;
}) {
  const [active, setActive] = useState(files[0]?.file ?? '');
  const [copied, setCopied] = useState(false);
  const { resolved } = useTheme();
  const file = files.find((f) => f.file === active) ?? files[0];
  if (!file) return null;

  const highlightLines = codeRef?.file === file.file ? codeRef.highlightLines : [];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file.source);
      setCopied(true);
      toast.success('Copied to clipboard');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error('Copy failed — your browser blocked clipboard access');
    }
  };

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-line bg-surface', className)}>
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-2/60 px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-1" role="tablist" aria-label="Code files">
          <FileCode2 size={14} className="ml-1.5 shrink-0 text-muted" aria-hidden />
          {files.map((f) => (
            <button
              key={f.file}
              role="tab"
              aria-selected={f.file === file.file}
              onClick={() => setActive(f.file)}
              className={cn(
                'cursor-pointer rounded-md px-2.5 py-1 font-mono text-[12px] transition-colors',
                f.file === file.file ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink',
              )}
            >
              {f.file}
            </button>
          ))}
        </div>
        <button
          onClick={copy}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] text-muted transition-colors hover:bg-surface hover:text-ink"
          aria-label="Copy code"
        >
          {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <Suspense
        fallback={
          <div className="px-4 py-6 text-center font-mono text-xs text-muted">loading highlighting…</div>
        }
      >
        <PrismBlock
          code={file.source}
          lang={file.lang}
          dark={resolved === 'dark'}
          highlightLines={highlightLines}
        />
      </Suspense>
    </div>
  );
}
