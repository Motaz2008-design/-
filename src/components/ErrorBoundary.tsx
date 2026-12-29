import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060504] text-white flex items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-3xl border border-white/10 bg-[#120E09] p-6 space-y-3">
            <h1 className="text-lg font-bold text-gold-gradient">حدث خطأ غير متوقع</h1>
            <p className="text-xs text-slate-300 break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="min-h-[42px] rounded-xl bg-[#9A6B16] px-6 text-xs font-bold text-white"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
