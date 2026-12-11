const RATE = 24_000;
const MAX_SEC = 20;
const MIN_SEC = 3;

/** ช่วงที่มีเสียงพูดหนาแน่นที่สุด โดยเริ่มตรงจังหวะเงียบ คืนตำแหน่งเริ่มเป็นวินาที */
export function findBestStart(samples: Float32Array, rate: number, seconds: number): number {
  const frame = Math.floor(rate * 0.05);
  const n = Math.floor(samples.length / frame);
  const width = Math.floor(seconds / 0.05);
  if (n <= width) return 0;
  const rms = Array.from({ length: n }, (_, i) => {
    let sum = 0;
    for (let j = i * frame; j < (i + 1) * frame; j += 4) sum += samples[j] * samples[j];
    return Math.sqrt(sum / (frame / 4));
  });
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(n * 0.8)] * 0.25;
  let score = 0;
  for (let i = 0; i < width; i++) score += rms[i] > loud ? 1 : 0;
  let best = score;
  let start = 0;
  for (let i = 1; i + width < n; i++) {
    score += (rms[i + width - 1] > loud ? 1 : 0) - (rms[i - 1] > loud ? 1 : 0);
    if (score > best) {
      best = score;
      start = i;
    }
  }
  // ถอยไปหาช่วงเงียบใกล้ๆ (ไม่เกิน 1 วินาที) จะได้ไม่เริ่มกลางคำ
  for (let back = 0; back < 20 && start - back >= 0; back++) if (rms[start - back] <= loud) return (start - back) * 0.05;
  return start * 0.05;
}

function toWav(x: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + x.length * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  view.setUint32(4, 36 + x.length * 2, true);
  str(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, 'data');
  view.setUint32(40, x.length * 2, true);
  x.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([view], { type: 'audio/wav' });
}

/** รับไฟล์เสียงหรือวิดีโอแบบไหนก็ได้ ตัดช่วงพูดที่ดีที่สุดให้เอง ได้ WAV โมโน 24kHz ไม่เกิน 20 วินาที */
export async function bestClip(file: Blob): Promise<{ wav: Blob; seconds: number; trimmed: boolean }> {
  const ctx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error('เปิดไฟล์นี้ไม่ได้ ลองไฟล์เสียงหรือวิดีโอแบบอื่น');
  } finally {
    void ctx.close();
  }
  if (decoded.duration < MIN_SEC) throw new Error(`เสียงสั้นไป ต้องยาวอย่างน้อย ${MIN_SEC} วินาที`);
  const seconds = Math.min(MAX_SEC, decoded.duration);
  const start = findBestStart(decoded.getChannelData(0), decoded.sampleRate, seconds);

  const offline = new OfflineAudioContext(1, Math.floor(seconds * RATE), RATE);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0, start, seconds);
  const x = (await offline.startRendering()).getChannelData(0);
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001);
  return { wav: toWav(x.map((v) => (v / peak) * 0.9)), seconds, trimmed: decoded.duration > MAX_SEC };
}
