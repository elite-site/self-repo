import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
  /** Automatically clears the error state whenever any key changes (e.g. route pathname/search). */
  resetKeys?: unknown[];
}

interface State {
  hasError: boolean;
  error: Error | null;
}

function areResetKeysEqual(a?: unknown[], b?: unknown[]): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((item, idx) => Object.is(item, b[idx]));
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidUpdate(prevProps: Props): void {
    if (this.state.hasError && !areResetKeysEqual(prevProps.resetKeys, this.props.resetKeys)) {
      this.setState({ hasError: false, error: null });
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Admin ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="p-4 sm:p-6 max-w-xl mx-auto my-8">
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 text-danger p-5"
          >
            <AlertCircle size={20} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-base mb-1">
                {this.props.fallbackTitle || 'Something went wrong'}
              </p>
              <p className="text-sm text-ink-secondary">
                {this.props.fallbackMessage ||
                  'An unexpected error occurred in this admin panel. Try again or navigate to another section.'}
              </p>
              {this.state.error?.message && (
                <p className="text-xs font-mono text-danger/80 mt-2 break-words">
                  {this.state.error.message}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={this.handleReset}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-surface hover:bg-surface-raised border border-edge text-ink inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
                <span>Try again</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-surface hover:bg-surface-raised border border-edge text-ink-secondary hover:text-ink inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>Reload</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
