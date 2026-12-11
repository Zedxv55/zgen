/** แต่ละเสียงมีสีประจำตัว ใช้กับแผ่นเสียง เวที และคลื่นเสียง */
const FIXED: Record<string, number> = {
  'builtin-liam': 88, // เหลืองทอง เสียงหลัก
  'builtin-atlas': 258,
  'builtin-saga': 18,
  'builtin-sabrina': 340,
  'builtin-cecily': 160,
  'builtin-nadine': 300,
  'builtin-bram': 45,
  'builtin-hugh': 225,
  'builtin-lucian': 128,
};

export function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // กระจายค่า ให้รหัสที่ใกล้กัน (th-01, th-02) ได้สีต่างกัน
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

export function voiceColor(id: string): string {
  const hue = FIXED[id] ?? hashOf(id) % 360;
  // สว่างพอให้ตัวหนังสือดำอ่านได้ทุกสี (คอนทราสต์มากกว่า 7:1)
  return `oklch(0.8 0.155 ${hue})`;
}
