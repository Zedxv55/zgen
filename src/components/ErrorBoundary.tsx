import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (friendly.includes('Missing or insufficient permissions')) {
        friendly = 'คุณไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้ หรือเซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง';
      }

      return (
        <div className="min-h-screen bg-[#0B0D11] text-[#F4F4F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#13161D] border border-white/10 rounded-xl p-6 space-y-4">
            <h1 className="text-lg font-semibold text-white">ไม่สามารถแสดงผลหน้านี้ได้</h1>
            <p className="text-sm text-zinc-400 leading-relaxed break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-medium bg-amber-500 text-zinc-950 rounded-lg hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
