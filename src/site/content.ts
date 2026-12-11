/**
 * เนื้อหาและการจัดหน้าที่แอดมินแก้ได้จากหน้าแอดมิน → หน้าเว็บ
 * เก็บเป็น JSON ก้อนเดียวที่ Firestore site/content (ทุกคนอ่านได้ แอดมินเขียนได้)
 * อ่านไม่ได้หรือยังไม่เคยตั้ง = ใช้ค่าเริ่มต้นข้างล่าง
 */
export interface Plan {
  name: string;
  price: number;
  perks: string[];
  highlight: boolean;
}

export interface Site {
  menu: { history: boolean; plans: boolean; api: boolean };
  maintenance: { on: boolean; message: string };
  cover: {
    headline: string;
    sub: string;
    cta: string;
    showTimeline: boolean;
    showUsage: boolean;
    showChars: boolean;
    showJobs: boolean;
    jobsTitle: string;
    showClosing: boolean;
    closing: string;
  };
  studio: {
    placeholder: string;
    examples: Array<{ label: string; text: string }>;
    defaultVersion: string;
    shelfV1: string[];
    shelfFree: string[];
    hiddenVoices: string[];
    showClips: boolean;
    clipsTitle: string;
  };
  history: { keepMinutes: number; title: string };
  plans: { show: boolean; title: string; sub: string; button: string; note: string; items: Plan[] };
}

export const DEFAULT_SITE: Site = {
  menu: { history: true, plans: true, api: true },
  maintenance: { on: false, message: 'กำลังปรับปรุงเว็บ เดี๋ยวกลับมา' },
  cover: {
    headline: 'พิมพ์มา เดี๋ยวพูดให้',
    sub: 'เปลี่ยนข้อความเป็นเสียงพูดในไม่กี่วินาที เลือกได้ {จำนวนเสียง} เสียง ลองกดฟังข้างล่างได้เลย ไม่ต้องสมัคร',
    cta: 'เริ่มใช้ด้วย Google',
    showTimeline: true,
    showUsage: true,
    showChars: true,
    showJobs: true,
    jobsTitle: 'มีเสียงสำหรับงานแบบไหนบ้าง',
    showClosing: true,
    closing: 'ประโยคแรกของคุณ อยากให้ใครพูด',
  },
  studio: {
    placeholder: 'พิมพ์ให้ {เสียง} พูด',
    examples: [
      { label: 'ลองเปิดคลิปสั้น', text: 'รู้ไหมว่ามีสิ่งหนึ่งที่คุณทำทุกวัน แต่ไม่เคยสังเกตเลย วันนี้จะเล่าให้ฟังภายในหนึ่งนาที' },
      {
        label: 'ลองเล่าเรื่องลึกลับ',
        text: 'คืนนั้นฝนตกหนัก ไฟทั้งหมู่บ้านดับลงพร้อมกัน แล้วเสียงเคาะประตูก็ดังขึ้น ทั้งที่บ้านหลังนั้นไม่มีใครอยู่มาสิบปีแล้ว',
      },
      { label: 'ลองโฆษณาร้านค้า', text: 'กาแฟดีๆ ไม่ต้องรอวันหยุด แวะมาชิมแก้วแรกของวันได้ที่ร้านเรา เปิดตั้งแต่เจ็ดโมงเช้า' },
    ],
    defaultVersion: 'zgen-v1',
    shelfV1: ['builtin-liam', 'builtin-atlas', 'builtin-saga', 'builtin-sabrina', 'builtin-bram'],
    shelfFree: ['th-01', 'th-06', 'th-04', 'th-05', 'th-03'],
    hiddenVoices: [],
    showClips: true,
    clipsTitle: 'เสียงที่คุณสร้าง',
  },
  history: { keepMinutes: 60, title: 'ประวัติ' },
  plans: {
    show: true,
    title: 'ใช้ฟรีก่อน อยากได้มากกว่านี้ค่อยเพิ่ม',
    sub: 'ราคาต่อเดือน ยกเลิกเมื่อไหร่ก็ได้',
    button: 'เปิดเร็วๆ นี้',
    note: 'ยังไม่เปิดให้สมัคร รายละเอียดอาจเปลี่ยนก่อนเปิดจริง',
    // ตัวเลขตั้งให้ไม่ขาดทุน ถ้าต้องใช้โมเดลแบบเสียเงิน (คิดตามไบต์ ภาษาไทย 1 ตัว = 3 ไบต์)
    items: [
      { name: 'เริ่มต้น', price: 39, highlight: false, perks: ['zgen v1 เดือนละ 10,000 ตัวอักษร', 'zgen free ใช้ได้เต็มที่', 'เก็บเสียงไว้ 24 ชั่วโมง'] },
      { name: 'ครีเอเตอร์', price: 59, highlight: true, perks: ['zgen v1 เดือนละ 20,000 ตัวอักษร', 'ข้อความยาวขึ้นครั้งละ 5,000 ตัวอักษร', 'เก็บเสียงไว้ 7 วัน', 'ลองเสียงใหม่ก่อนใคร'] },
      { name: 'โปร', price: 99, highlight: false, perks: ['zgen v1 เดือนละ 40,000 ตัวอักษร', 'ได้คิวก่อนตอนคนเยอะ', 'เก็บเสียงไว้ 30 วัน', 'ต่อ API ใช้กับงานตัวเองได้'] },
    ],
  },
};

/** เติมค่าที่ขาดและทิ้งค่าที่ชนิดไม่ตรง เพื่อให้ข้อมูลเก่าหรือเสียไม่ทำให้เว็บล่ม */
function fit<T>(def: T, raw: unknown, template?: unknown): T {
  if (Array.isArray(def)) {
    if (!Array.isArray(raw)) return def;
    const t = template ?? def[0] ?? '';
    return raw.slice(0, 100).map((x) => fit(t, x)) as T;
  }
  if (def && typeof def === 'object') {
    const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(def)) out[k] = fit(v, src[k]);
    return out as T;
  }
  if (typeof raw !== typeof def) return def;
  if (typeof raw === 'number') return (Number.isFinite(raw) ? raw : def) as T;
  return (typeof raw === 'string' ? raw.slice(0, 3000) : raw) as T;
}

export function mergeSite(raw: unknown): Site {
  const site = fit(DEFAULT_SITE, raw);
  site.history.keepMinutes = Math.min(1440, Math.max(5, Math.round(site.history.keepMinutes)));
  return site;
}
