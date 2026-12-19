import React from 'react';
import { Bird, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[BellBird ErrorBoundary]', error, info?.componentStack);
  }

  handleReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cache cleanup error
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#1769FF]/10 text-[#1769FF] flex items-center justify-center mx-auto">
            <Bird size={26} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#0A192F] dark:text-white">
              Something went wrong loading BellBird
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              A temporary error interrupted the page. Reloading will refresh your latest app assets.
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1769FF] hover:bg-blue-600 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw size={15} />
            <span>Reload BellBird</span>
          </button>
        </div>
      </div>
    );
  }
}
