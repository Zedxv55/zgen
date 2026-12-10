import React from 'react';
import type { TTSModel, UserProfile } from '../types/studio';

interface TokensPageProps {
  user: UserProfile;
  models: TTSModel[];
}

export const TokensPage: React.FC<TokensPageProps> = ({ user, models }) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">โทเค็นการใช้งาน</h1>
        <p className="text-sm text-zinc-400 mt-1">
          ตรวจสอบสิทธิ์และอัตราการใช้โทเค็นของแต่ละโมเดลในระบบ
        </p>
      </div>

      {/* Main Balance Focal Panel */}
      <div className="bg-[#13161D] border border-white/[0.08] rounded-xl p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-zinc-400">ยอดโทเค็นคงเหลือของคุณ</p>
          {user.unlimited ? (
            <div className="flex items-baseline gap-4">
              <span className="text-6xl sm:text-7xl font-bold text-amber-400 leading-none select-none">
                ∞
              </span>
              <span className="text-xl sm:text-2xl font-semibold text-white">
                ใช้งานได้ไม่จำกัด
              </span>
            </div>
          ) : (
            <div className="flex items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-bold font-mono tabular-nums text-amber-400">
                {user.tokenBalance.toLocaleString()}
              </span>
              <span className="text-base text-zinc-300">โทเค็น</span>
            </div>
          )}
          <p className="text-xs text-zinc-400 pt-1">
            {user.unlimited
              ? 'บัญชีของคุณเปิดโหมดใช้งานไม่จำกัด ระบบจะไม่หักโทเค็นเมื่อสร้างเสียงทั้งผ่านหน้าเว็บและ API'
              : 'ระบบจะคำนวณและหักโทเค็นอัตโนมัติตามจำนวนตัวอักษร × อัตราต่อตัวอักษรของโมเดล'}
          </p>
        </div>

        <div className="bg-[#0B0D11] border border-white/[0.06] rounded-lg px-5 py-4 space-y-1 shrink-0">
          <p className="text-xs text-zinc-400">ยอดโทเค็นสะสมในบัญชี</p>
          <p className="text-lg font-mono tabular-nums font-semibold text-zinc-100">
            {user.tokenBalance.toLocaleString()} โทเค็น
          </p>
          <p className="text-[11px] text-zinc-500">
            สถานะ: {user.unlimited ? 'ไม่จำกัด (Unlimited)' : 'จำกัดตามยอดคงเหลือ'}
          </p>
        </div>
      </div>

      {/* Model Pricing Table */}
      <div className="bg-[#13161D] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08]">
          <h2 className="text-sm font-semibold text-white">อัตราโทเค็นแยกตามโมเดล</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.06] text-xs text-zinc-400">
                <th className="py-3 px-5 font-medium">โมเดล</th>
                <th className="py-3 px-4 font-medium">โคลนเสียง</th>
                <th className="py-3 px-4 font-medium text-right">จำกัดต่อครั้ง</th>
                <th className="py-3 px-5 font-medium text-right">โทเค็น / ตัวอักษร</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {models.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-5">
                    <p className="font-medium text-zinc-100">{m.displayName}</p>
                    <p className="text-xs font-mono text-zinc-500">{m.openrouterModelId}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-zinc-300">
                    {m.supportsCloning ? 'รองรับ' : 'ไม่รองรับ'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-zinc-300">
                    {m.maxChars.toLocaleString()} ตัวอักษร
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-xs text-amber-300">
                    {m.costPerChar === 0 ? 'ฟรี (0)' : m.costPerChar}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
