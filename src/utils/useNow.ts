import { useEffect, useState } from 'react';

/** เวลาปัจจุบันที่อัปเดตเองทุกช่วงเวลา ใช้นับถอยหลัง */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}
