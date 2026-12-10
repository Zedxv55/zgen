import React from 'react';
import { Volume2 } from 'lucide-react';

interface LoginPageProps {
  onLogin: () => void;
  loading: boolean;
  error?: string;
  announcement?: string;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLogin,
  loading,
  error,
  announcement,
}) => {
  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F4F5] flex flex-col">
      {announcement && announcement.trim().length > 0 && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2.5 text-center text-xs sm:text-sm text-amber-200">
          <span className="font-medium text-amber-400 mr-2">ประกาศ:</span>
          <span>{announcement}</span>
        </div>
      )}

      <header className="px-6 sm:px-10 py-5 border-b border-white/[0.06] flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Volume2 className="w-4 h-4" />
          </div>
          <span className="font-semibold text-base tracking-tight text-white whitespace-nowrap">
            สตูดิโอเจนเสียง AI
          </span>
        </div>
        <span className="text-xs text-zinc-400 whitespace-nowrap hidden sm:inline">
          สร้างเสียงพูดและโคลนเสียงภาษาไทย
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-xl w-full space-y-8">
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              เปลี่ยนข้อความเป็นเสียงพูดธรรมชาติ และโคลนเสียงของคุณในสตูดิโอเดียว
            </h1>
            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
              รองรับอารมณ์การพูดภาษาไทยและอังกฤษ บันทึกเสียงต้นแบบจากไมโครโฟน พร้อม API ส่วนตัวสำหรับเชื่อมต่อบอทและระบบอัตโนมัติ
            </p>
          </div>

          <div className="bg-[#13161D] border border-white/[0.08] rounded-xl p-6 space-y-5">
            {error && (
              <div
                role="alert"
                className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-200"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={onLogin}
              disabled={loading}
              className="w-full px-5 py-3.5 text-sm font-semibold bg-white text-zinc-950 hover:bg-zinc-100 disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-3 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{loading ? 'กำลังเชื่อมต่อบัญชี Google...' : 'เข้าสู่ระบบด้วย Google'}</span>
            </button>

            <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-zinc-400">
              <div>
                <p className="font-medium text-zinc-200">สร้างเสียงพูดทันที</p>
                <p className="mt-0.5">เลือกโมเดลฟรีและใส่อารมณ์</p>
              </div>
              <div>
                <p className="font-medium text-zinc-200">โคลนเสียงจากไมค์</p>
                <p className="mt-0.5">อัปโหลดหรืออัด 10–60 วินาที</p>
              </div>
              <div>
                <p className="font-medium text-zinc-200">REST API สำหรับ AI</p>
                <p className="mt-0.5">สร้างคีย์เชื่อมต่อระบบได้ทันที</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
