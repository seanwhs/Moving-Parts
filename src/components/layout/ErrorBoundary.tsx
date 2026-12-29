import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}
interface State {
  error?: Error;
}

/** Global React error boundary with a human fallback and a reload action. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  override render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-lg font-semibold text-ink">Something jammed the gears</h1>
          <p className="mt-2 text-sm text-muted">
            An unexpected error stopped the app. Your progress is safe in this browser.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface-2 p-3 text-left font-mono text-[11px] text-muted">
            {this.state.error.message}
          </pre>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex h-9 cursor-pointer items-center rounded-xl bg-accent px-4 text-sm font-medium text-white"
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
