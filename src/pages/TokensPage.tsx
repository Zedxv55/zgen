import React from 'react';
import { Check } from 'lucide-react';
import { useSite } from '../site/SiteContext';
import type { UserProfile } from '../types/studio';
import { isAdminEmail } from '../utils/studioLogic';

/** โทเค็นที่เหลือ กับแพ็กเกจสมาชิก (ยังไม่เปิดขาย แอดมินแก้ราคาและสิทธิ์ได้ที่แอดมิน → หน้าเว็บ) */
export const TokensPage: React.FC<{ user: UserProfile }> = ({ user }) => {
  const { plans } = useSite();
  const show = plans.show || isAdminEmail(user.email);

  return (
    <div className="space-y-14">
      {plans.showBalance && <section className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <h1 className="text-xl text-zinc-300 w-full">{plans.balanceTitle}</h1>
        <p className="text-6xl sm:text-8xl font-bold tabular-nums leading-tight">{user.unlimited ? plans.unlimited : user.tokenBalance.toLocaleString()}</p>
        <p className="text-lg text-zinc-400">{user.unlimited ? plans.unlimitedNote : 'โทเค็น'}</p>
      </section>}

      {show && plans.items.length > 0 && (
        <section>
          <h2 className="text-3xl sm:text-5xl font-bold leading-[1.3] [text-wrap:balance]">{plans.title}</h2>
          <p className="text-lg text-zinc-400 mt-2">
            {plans.sub}
            {!plans.show && ' (ตอนนี้แอดมินเห็นคนเดียว)'}
          </p>
          <div className="mt-8 grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(250px,1fr))] items-stretch">
            {plans.items.map((p) => (
              <article key={p.name} className={`rounded-[28px] p-7 flex flex-col ${p.highlight ? 'bg-white text-black' : 'bg-panel'}`}>
                <h3 className="text-2xl font-bold">{p.name}</h3>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="text-7xl font-bold tabular-nums leading-none">{p.price.toLocaleString()}</span>
                  <span className={p.highlight ? 'text-zinc-600' : 'text-zinc-400'}>บาท / เดือน</span>
                </p>
                <ul className="mt-7 mb-8 space-y-3 text-[17px] flex-1">
                  {p.perks.filter(Boolean).map((perk) => (
                    <li key={perk} className="flex gap-3">
                      <Check className="w-5 h-5 mt-1 shrink-0" aria-hidden="true" />
                      {perk}
                    </li>
                  ))}
                </ul>
                <button type="button" disabled className={`h-14 rounded-2xl text-lg font-bold cursor-not-allowed ${p.highlight ? 'bg-black/10 text-zinc-600' : 'bg-white/10 text-zinc-300'}`}>
                  {plans.button}
                </button>
              </article>
            ))}
          </div>
          {plans.note && <p className="mt-5 text-[15px] text-zinc-400">{plans.note}</p>}
        </section>
      )}
    </div>
  );
};
