import { maskEmail, type Rank } from '../../services/usage';
import { voiceColor } from '../../utils/voiceColor';

const Z: Array<[number, number]> = [
  [193, 156], [564, 156], [564, 213], [284, 439], [564, 439], [564, 516], [129, 516], [129, 460], [414, 229], [193, 229],
];

/** รูปอันดับ 1080x1350 สำหรับโพสต์ อีเมลถูกปิดเหลือ 2 ตัวหน้าเสมอ */
export async function drawPoster(ranks: Rank[], title: string, period: string): Promise<Blob> {
  const font = (w: number, px: number) => `${w} ${px}px Anuphan, sans-serif`;
  await Promise.all([document.fonts.load(font(700, 60), 'กA'), document.fonts.load(font(500, 30), 'กA')]).catch(() => {});

  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const text = (s: string, x: number, y: number, w: number, px: number, color: string, align: CanvasTextAlign = 'left') => {
    g.font = font(w, px);
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(s, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };

  box(0, 0, 1080, 1350, 0, '#000');
  box(64, 64, 92, 92, 13, '#fff');
  g.fillStyle = '#000';
  g.beginPath();
  Z.forEach(([x, y], i) => (i ? g.lineTo(64 + x * 0.133, 64 + y * 0.133) : g.moveTo(64 + x * 0.133, 64 + y * 0.133)));
  g.fill();
  text('zgen', 178, 130, 700, 58, '#fff');
  text(period, 1016, 124, 500, 32, '#a1a1aa', 'right');

  let size = 84;
  g.font = font(700, size);
  while (g.measureText(title).width > 952 && size > 40) g.font = font(700, (size -= 2));
  text(title, 64, 280, 700, size, '#fff');

  const top = ranks.slice(0, 10);
  const max = top[0]?.chars || 1;
  const rowH = 92;
  top.forEach((r, i) => {
    const y = 340 + i * (rowH + 4);
    const w = Math.max(96, (r.chars / max) * 952);
    const color = voiceColor(`rank-${i}-${r.uid}`);
    box(64, y, 952, rowH, 14, '#131315');
    box(64, y, w, rowH, 14, color);
    // ตัวหนังสือดำเฉพาะส่วนที่อยู่บนแถบสี ส่วนที่เหลือขาว
    const row = (color: string, from: number, to: number) => {
      g.save();
      g.beginPath();
      g.rect(from, y, to - from, rowH);
      g.clip();
      text(String(i + 1), 112, y + 62, 700, 46, color, 'center');
      text(maskEmail(r.email), 184, y + 59, 500, 36, color);
      text(`${r.chars.toLocaleString()} ตัวอักษร`, 992, y + 59, 700, 36, color, 'right');
      g.restore();
    };
    row('#000', 64, 64 + w);
    row('#fff', 64 + w, 1016);
  });
  if (!top.length) text('ยังไม่มีข้อมูลในช่วงนี้', 64, 420, 500, 40, '#a1a1aa');

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('สร้างรูปไม่สำเร็จ'))), 'image/png'));
}
