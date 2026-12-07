import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'A apărut o eroare neașteptată.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#ECEAE4] text-[#141413] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#F6F4F0] border border-[#141413]/15 rounded-2xl p-6 space-y-4 shadow-sm">
            <h2 className="font-serif text-2xl font-bold text-[#141413]">
              Eroare de conexiune la baza de date
            </h2>
            <p className="text-sm text-[#575551] break-words font-mono bg-[#E6E3DC] p-3 rounded-xl">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#141413] hover:bg-[#D91C24] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              Reîncarcă Pagina
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
