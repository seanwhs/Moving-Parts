/**
 * Lazily-loaded syntax highlighting (prism-react-renderer). Lives in its own
 * chunk so course list pages never pay for it.
 */
import { Highlight, themes } from 'prism-react-renderer';
import { cn } from '../../lib/utils';

export interface PrismBlockProps {
  code: string;
  lang: string;
  dark: boolean;
  highlightLines?: number[];
}

export default function PrismBlock({ code, lang, dark, highlightLines = [] }: PrismBlockProps) {
  const base = dark ? themes.nightOwl : themes.oneLight;
  const theme = { ...base, plain: { ...base.plain, backgroundColor: 'transparent' } };
  const hlSet = new Set(highlightLines);

  return (
    <Highlight theme={theme} code={code.replace(/\n$/, '')} language={lang}>
      {({ tokens, getLineProps, getTokenProps }) => (
        <pre className="thin-scroll overflow-x-auto py-3 font-mono text-[12.5px] leading-[1.6]" aria-hidden={false}>
          {tokens.map((line, i) => {
            const lineNo = i + 1;
            const hl = hlSet.has(lineNo);
            const lineProps = getLineProps({ line });
            return (
              <div
                key={i}
                {...lineProps}
                className={cn(
                  'flex min-w-max items-stretch px-3',
                  lineProps.className,
                  hl && 'bg-accent-soft border-l-2 border-accent -ml-0.5',
                )}
              >
                <span
                  className={cn(
                    'mr-3 w-7 shrink-0 text-right text-[10.5px] leading-[1.6] select-none',
                    hl ? 'text-accent-ink font-semibold' : 'opacity-35',
                  )}
                >
                  {lineNo}
                </span>
                <span className="flex-1">
                  {line.map((token, key) => (
                    <span key={key} {...getTokenProps({ token })} />
                  ))}
                </span>
              </div>
            );
          })}
        </pre>
      )}
    </Highlight>
  );
}
