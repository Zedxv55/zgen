/** ถอดคลื่นเสียงเป็นแท่ง 0-100 ไว้วาดในไทม์ไลน์หน้าปก */
const BARS = 110;

export async function readWave(url: string): Promise<{ sec: number; peaks: string }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('โหลดเสียงนี้ไม่สำเร็จ');
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    const data = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / BARS));
    const raw = Array.from({ length: BARS }, (_, i) => {
      let max = 0;
      for (let j = i * step; j < (i + 1) * step && j < data.length; j += 4) max = Math.max(max, Math.abs(data[j]));
      return max;
    });
    const top = Math.max(...raw, 0.01);
    return { sec: Math.round(buf.duration * 100) / 100, peaks: raw.map((p) => Math.max(3, Math.round((p / top) * 100))).join(',') };
  } finally {
    void ctx.close();
  }
}
