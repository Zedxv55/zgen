/** แบ่งบทยาวเป็นท่อน ตัดตรงย่อหน้า จบประโยค หรือช่องว่างก่อนเสมอ */
export function splitText(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = Array.from(text.trim());
  while (rest.length > max) {
    const head = rest.slice(0, max).join('');
    const at =
      lastMatch(head, /\n+/g, max * 0.4) ||
      lastMatch(head, /[.!?…。！？ฯ]["'”’)\]]*\s+/g, max * 0.4) ||
      lastMatch(head, /\s+/g, max * 0.3) ||
      lastWord(head) ||
      head.length;
    const part = head.slice(0, at);
    if (part.trim()) out.push(part.trim());
    rest = Array.from((head.slice(at) + rest.slice(max).join('')).trim());
  }
  if (rest.length) out.push(rest.join(''));
  return out;
}

function lastMatch(s: string, re: RegExp, min: number): number {
  let at = 0;
  for (const m of s.matchAll(re)) {
    const end = m.index + m[0].length;
    if (end >= min) at = end;
  }
  return at;
}

function lastWord(s: string): number {
  if (!('Segmenter' in Intl)) return 0;
  let at = 0;
  for (const w of new Intl.Segmenter('th', { granularity: 'word' }).segment(s)) if (w.index > 0) at = w.index;
  return at;
}

/** ตัดป้ายชื่อเพลง (ID3) และเฟรมบอกความยาว (Xing/Info) เพื่อเอา MP3 หลายไฟล์มาต่อกันได้ */
export function stripMp3(b: Uint8Array): Uint8Array {
  let s = 0;
  let e = b.length;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) s = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  if (e - s > 128 && b[e - 128] === 0x54 && b[e - 127] === 0x41 && b[e - 126] === 0x47) e -= 128;
  const size = mp3FrameSize(b, s);
  if (size && s + size <= e) {
    const frame = String.fromCharCode(...b.subarray(s, Math.min(s + 64, e)));
    if (frame.includes('Xing') || frame.includes('Info')) s += size;
  }
  return b.slice(Math.min(s, e), e);
}

function mp3FrameSize(b: Uint8Array, i: number): number {
  if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return 0;
  const v1 = ((b[i + 1] >> 3) & 3) === 3;
  if (((b[i + 1] >> 1) & 3) !== 1) return 0; // เฉพาะ Layer III
  const rates = v1
    ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
    : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  const kbps = rates[b[i + 2] >> 4] || 0;
  const hz = [44100, 48000, 32000][(b[i + 2] >> 2) & 3];
  if (!kbps || !hz) return 0;
  const div = { 3: 1, 2: 2, 0: 4 }[(b[i + 1] >> 3) & 3] ?? 1;
  return Math.floor(((v1 ? 144 : 72) * kbps * 1000) / (hz / div)) + ((b[i + 2] >> 1) & 1);
}

/** รวมเสียงทุกท่อนเป็นไฟล์เดียว (ทุกท่อนมาจากเครื่องเสียงเดียวกัน จึงเป็นชนิดเดียวกัน) */
export async function joinAudio(parts: Blob[]): Promise<Blob> {
  if (parts.length === 1) return parts[0];
  const bytes = await Promise.all(parts.map(async (p) => new Uint8Array(await p.arrayBuffer())));
  const wav = bytes.map((b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46);
  if (wav.some((w) => w !== wav[0])) throw new Error('รวมเสียงไม่ได้ เพราะแต่ละท่อนเป็นไฟล์คนละชนิด');
  if (!wav[0]) return new Blob(bytes.map((b) => stripMp3(b) as BlobPart), { type: 'audio/mpeg' });
  // WAV ที่เซิร์ฟเวอร์ห่อให้ หัวไฟล์ยาว 44 ไบต์เสมอ (pcmToWav)
  const pcm = bytes.map((b) => b.subarray(44));
  const total = pcm.reduce((a, p) => a + p.length, 0);
  const head = bytes[0].slice(0, 44);
  const v = new DataView(head.buffer);
  v.setUint32(4, 36 + total, true);
  v.setUint32(40, total, true);
  return new Blob([head, ...pcm] as BlobPart[], { type: 'audio/wav' });
}
