import React, { StrictMode, Component, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Initialize embedded Firebase client configuration
import './firebase/client';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class RootErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[Root Error Boundary Caught Exception]:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetStorage = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {}
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#13060a] text-[#fff0f3] flex items-center justify-center p-4 font-sans">
          <div className="max-w-md w-full bg-[#1d0b11] border border-[#a4133c]/45 rounded-2xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#a4133c]/20 text-[#ff8fa3] border border-[#c9184a]/40 flex items-center justify-center mx-auto text-xl font-bold">
              !
            </div>
            <h2 className="text-lg font-serif font-bold text-[#fff0f3]">Application Recovery</h2>
            <p className="text-xs text-[#ffb3c1]/75">
              An unexpected issue occurred while rendering the application.
            </p>
            {this.state.error?.message && (
              <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-left font-mono text-[11px] text-red-300 break-words">
                {this.state.error.message}
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 py-2.5 px-4 bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={this.handleResetStorage}
                className="py-2.5 px-3 bg-[#2b1019] hover:bg-[#3a1522] text-[#ffccd5] border border-[#a4133c]/35 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Clear Cache &amp; Reset
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </StrictMode>,
);

