/**
 * เนื้อหาและการจัดหน้าที่แอดมินแก้ได้จากหน้าแอดมิน → หน้าเว็บ
 * เก็บเป็น JSON ก้อนเดียวที่ Firestore site/content (ทุกคนอ่านได้ แอดมินเขียนได้)
 * อ่านไม่ได้หรือยังไม่เคยตั้ง = ใช้ค่าเริ่มต้นข้างล่าง
 *
 * เพิ่มช่องใหม่: ใส่ใน DEFAULT_SITE แล้วตั้งชื่อช่องใน src/pages/admin/siteLabels.ts ฟอร์มในแอดมินขึ้นให้เอง
 * ไฟล์นี้เซิร์ฟเวอร์ใช้ด้วย (อ่านลิมิต) ห้าม import อะไรที่เป็นของเบราว์เซอร์
 */
import { PRIVACY, TERMS } from './legal.js';

export interface Plan {
  name: string;
  price: number;
  perks: string[];
  highlight: boolean;
}
export type NavPage = 'studio' | 'history' | 'tokens' | 'api' | 'link';
export interface NavItem {
  page: NavPage;
  label: string;
  show: boolean;
  /** ใช้เมื่อ page = link */
  url: string;
}
export interface InfoPage {
  slug: string;
  title: string;
  body: string;
}
/** เสียง 1 แถวในไทม์ไลน์หน้าปก sec/peaks ว่าง = ใช้คลื่นที่มากับเว็บ name/url ใช้กับเสียงในคลัง */
export interface CoverTrack {
  voice: string;
  at: number;
  sec: number;
  peaks: string;
  name: string;
  url: string;
}
const track = (voice: string, at: number): CoverTrack => ({ voice, at, sec: 0, peaks: '', name: '', url: '' });
export interface VoiceEdit {
  id: string;
  name: string;
  desc: string;
  crown: boolean;
}
export const COVER_SECTIONS = ['timeline', 'usage', 'jobs', 'blocks', 'faq', 'closing'];

export const DEFAULT_SITE = {
  brand: { tabTitle: 'zgen', name: 'zgen', logo: '', theme: 'dark' },
  nav: [
    { page: 'studio', label: 'สตูดิโอ', show: true, url: '' },
    { page: 'history', label: 'ประวัติ', show: true, url: '' },
    { page: 'tokens', label: 'แพ็กเกจ', show: true, url: '' },
    { page: 'api', label: 'API', show: true, url: '' },
  ] as NavItem[],
  footer: {
    text: 'zgen อ่านว่า ซีเจน',
    links: [
      { label: 'ข้อตกลงการใช้งาน', url: '/p/terms' },
      { label: 'ความเป็นส่วนตัว', url: '/p/privacy' },
    ],
  },
  maintenance: { on: false, message: 'กำลังปรับปรุงเว็บ เดี๋ยวกลับมา' },
  limits: {
    stop: false,
    stopMessage: 'ปิดรับสร้างเสียงชั่วคราว เดี๋ยวกลับมา',
    apiOn: true,
    v1PerUser: 10,
    v1Total: 10,
    freePerUser: 10,
    freeTotal: 60,
    longChars: 20000,
  },
  cover: {
    headline: 'พิมพ์มา เดี๋ยวพูดให้',
    sub: 'เปลี่ยนข้อความเป็นเสียงพูดในไม่กี่วินาที เลือกได้ {จำนวนเสียง} เสียง ลองกดฟังข้างล่างได้เลย ไม่ต้องสมัคร',
    cta: 'เริ่มใช้ด้วย Google',
    login: 'เข้าสู่ระบบ',
    consent: 'เริ่มใช้แสดงว่ายอมรับข้อตกลงการใช้งานและนโยบายความเป็นส่วนตัว',
    order: COVER_SECTIONS,
    showTimeline: true,
    tracks: [track('builtin-liam', 0), track('builtin-saga', 2.6), track('builtin-bram', 1.1), track('builtin-atlas', 3.9), track('builtin-sabrina', 0.5), track('builtin-lucian', 3.1)],
    showUsage: true,
    usageTitle: 'มีคนใช้จริงแล้วมากกว่า',
    usageUnit: 'คน',
    exactUsers: true,
    showChars: true,
    charsLabel: 'ตัวอักษรที่สร้างทั้งหมด',
    showViews: true,
    viewsLabel: 'คนเข้าชมเว็บ',
    clipsLabel: 'สร้างเสียงสำเร็จไปแล้ว {จำนวน} ครั้ง',
    showGraph: true,
    showJobs: true,
    jobsTitle: 'มีเสียงสำหรับงานแบบไหนบ้าง',
    jobs: [
      { job: 'เล่าเรื่อง', voice: 'builtin-atlas' },
      { job: 'คลิปสั้น', voice: 'th-06' },
      { job: 'อ่านข่าว', voice: 'th-03' },
      { job: 'โฆษณา', voice: 'th-07' },
      { job: 'สอนหนังสือ', voice: 'th-11' },
      { job: 'พากย์การ์ตูน', voice: 'th-08' },
    ],
    blocks: [] as Array<{ title: string; text: string; button: string; url: string }>,
    faqTitle: 'คำถามที่พบบ่อย',
    faq: [] as Array<{ q: string; a: string }>,
    showClosing: true,
    closing: 'ประโยคแรกของคุณ อยากให้ใครพูด',
  },
  studio: {
    placeholder: 'พิมพ์ให้ {เสียง} พูด',
    button: 'สร้างเสียง',
    buttonQueue: 'ต่อคิว',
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
    emotions: [
      { label: 'ตื่นเต้น', tag: '[excited]' },
      { label: 'เศร้า', tag: '[sad]' },
      { label: 'กระซิบ', tag: '[whisper]' },
      { label: 'มีความสุข', tag: '[happy]' },
      { label: 'โกรธ', tag: '[angry]' },
      { label: 'หัวเราะ', tag: '[laughing]' },
      { label: 'ถอนหายใจ', tag: '[sigh]' },
    ],
    hiddenVoices: [] as string[],
    voiceEdits: [] as VoiceEdit[],
    showUses: true,
    showMine: true,
    showClips: true,
    clipsTitle: 'เสียงที่คุณสร้าง',
  },
  history: {
    keepMinutes: 60,
    title: 'ประวัติ',
    sub: 'เสียงเก็บไว้ในเครื่องนี้ {เวลา} แล้วหายเอง โหลดเก็บไว้ก่อนนะ ส่วนข้อความยังอยู่',
    reuse: 'ใช้ข้อความนี้อีกครั้ง',
    expired: 'เสียงหมดอายุแล้ว',
    empty: 'ยังไม่มีเสียงที่สร้าง',
  },
  plans: {
    show: true,
    title: 'ใช้ฟรีก่อน อยากได้มากกว่านี้ค่อยเพิ่ม',
    sub: 'ราคาต่อเดือน ยกเลิกเมื่อไหร่ก็ได้',
    button: 'เปิดเร็วๆ นี้',
    note: 'ยังไม่เปิดให้สมัคร รายละเอียดอาจเปลี่ยนก่อนเปิดจริง',
    showBalance: true,
    balanceTitle: 'โทเค็นของคุณ',
    unlimited: 'ไม่จำกัด',
    unlimitedNote: 'ตอนนี้ใช้ได้ฟรีทุกอย่าง',
    // ตัวเลขตั้งให้ไม่ขาดทุน ถ้าต้องใช้โมเดลแบบเสียเงิน (คิดตามไบต์ ภาษาไทย 1 ตัว = 3 ไบต์)
    items: [
      { name: 'เริ่มต้น', price: 39, highlight: false, perks: ['zgen v1 เดือนละ 10,000 ตัวอักษร', 'zgen free ใช้ได้เต็มที่', 'เก็บเสียงไว้ 24 ชั่วโมง'] },
      { name: 'ครีเอเตอร์', price: 59, highlight: true, perks: ['zgen v1 เดือนละ 20,000 ตัวอักษร', 'ข้อความยาวขึ้นครั้งละ 5,000 ตัวอักษร', 'เก็บเสียงไว้ 7 วัน', 'ลองเสียงใหม่ก่อนใคร'] },
      { name: 'โปร', price: 99, highlight: false, perks: ['zgen v1 เดือนละ 40,000 ตัวอักษร', 'ได้คิวก่อนตอนคนเยอะ', 'เก็บเสียงไว้ 30 วัน', 'ต่อ API ใช้กับงานตัวเองได้'] },
    ] as Plan[],
  },
  api: {
    title: 'API สำหรับ AI และระบบอัตโนมัติ',
    sub: 'สร้าง API Key ส่วนตัวเพื่อให้ AI Agent หรือสคริปต์เรียกเจนเสียงผ่าน REST API',
    aiTitle: 'ให้ AI ใช้เสียงของเว็บ',
    aiSub: 'คัดลอกข้อความนี้ไปวางในแชตกับ AI ได้เลย อย่าส่งคีย์ให้คนอื่น',
  },
  feedback: {
    on: true,
    button: 'แจ้งปัญหา',
    title: 'บอกเราได้เลย',
    sub: 'เจอปัญหา อยากได้เสียงไหนเพิ่ม หรืออยากให้มีอะไร',
    kinds: ['แจ้งปัญหา', 'ขอเสียงเพิ่ม', 'แนะนำฟีเจอร์'],
    placeholder: 'เล่าให้ฟังหน่อย',
    thanks: 'ได้รับแล้ว ขอบคุณมาก',
  },
  pages: [
    { slug: 'terms', title: 'ข้อตกลงการใช้งาน', body: TERMS },
    { slug: 'privacy', title: 'นโยบายความเป็นส่วนตัว', body: PRIVACY },
  ] as InfoPage[],
};

export type Site = typeof DEFAULT_SITE;

/** ของใหม่ตอนกด "เพิ่ม" ในรายการที่ค่าเริ่มต้นว่าง หรือไม่ควรลอกตัวแรก */
export const NEW_ITEM: Record<string, unknown> = {
  nav: { page: 'link', label: 'เมนูใหม่', show: true, url: 'https://' },
  'footer.links': { label: 'ลิงก์ใหม่', url: '/' },
  'cover.tracks': track('builtin-liam', 0),
  'cover.jobs': { job: 'งานใหม่', voice: 'builtin-liam' },
  'cover.blocks': { title: 'หัวข้อใหม่', text: '', button: '', url: '' },
  'cover.faq': { q: 'คำถามใหม่', a: '' },
  'studio.examples': { label: 'ตัวอย่างใหม่', text: '' },
  'studio.emotions': { label: 'อารมณ์ใหม่', tag: '[calm]' },
  'studio.voiceEdits': { id: '', name: '', desc: '', crown: false },
  'plans.items': { name: 'แพ็กเกจใหม่', price: 0, highlight: false, perks: [] },
  pages: { slug: 'new-page', title: 'หน้าใหม่', body: '' },
};

const MAX_TEXT: Record<string, number> = { 'brand.logo': 45_000, 'pages.body': 20_000 };

/** เติมค่าที่ขาดและทิ้งค่าที่ชนิดไม่ตรง เพื่อให้ข้อมูลเก่าหรือเสียไม่ทำให้เว็บล่ม */
function fit<T>(def: T, raw: unknown, path: string): T {
  if (Array.isArray(def)) {
    if (!Array.isArray(raw)) return def;
    const t = NEW_ITEM[path] ?? '';
    return raw.slice(0, 400).map((x) => fit(t, x, path)) as T;
  }
  if (def && typeof def === 'object') {
    const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(def)) out[k] = fit(v, src[k], path ? `${path}.${k}` : k);
    return out as T;
  }
  if (typeof raw !== typeof def) return def;
  if (typeof raw === 'number') return (Number.isFinite(raw) ? raw : def) as T;
  return (typeof raw === 'string' ? raw.slice(0, MAX_TEXT[path] ?? 3000) : raw) as T;
}

const between = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

/** ลิงก์ที่แอดมินใส่ ยอมเฉพาะหน้าในเว็บ เว็บอื่น และอีเมล */
export const safeUrl = (u: string): string => (/^(https?:\/\/|\/(?!\/)|mailto:)/i.test(u.trim()) ? u.trim() : '');

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export function mergeSite(raw: unknown): Site {
  const site = fit(DEFAULT_SITE, raw, '');
  const src = (raw && typeof raw === 'object' ? raw : {}) as { menu?: Record<string, unknown>; nav?: unknown };
  // เวอร์ชันเก่าเก็บเมนูเป็นสวิตช์
  if (src.menu && !src.nav) {
    const old: Record<string, unknown> = { history: src.menu.history, tokens: src.menu.plans, api: src.menu.api };
    site.nav = site.nav.map((n) => (old[n.page] === false ? { ...n, show: false } : n));
  }
  site.nav = site.nav.filter((n) => ['studio', 'history', 'tokens', 'api', 'link'].includes(n.page));
  site.history.keepMinutes = between(site.history.keepMinutes, 5, 1440);
  const L = site.limits;
  L.v1PerUser = between(L.v1PerUser, 1, 60);
  L.v1Total = between(L.v1Total, 1, 200);
  L.freePerUser = between(L.freePerUser, 1, 60);
  L.freeTotal = between(L.freeTotal, 1, 300);
  L.longChars = between(L.longChars, 500, 50_000);
  if (site.brand.logo && !/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(site.brand.logo)) site.brand.logo = '';
  if (site.brand.theme !== 'light') site.brand.theme = 'dark';
  site.cover.tracks = site.cover.tracks
    .slice(0, 10)
    .map((t) => ({ ...t, at: Math.min(10, Math.max(0, t.at)), sec: Math.min(30, Math.max(0, t.sec)) }));
  const order = [...new Set(site.cover.order.filter((s) => COVER_SECTIONS.includes(s)))];
  site.cover.order = [...order, ...COVER_SECTIONS.filter((s) => !order.includes(s))];
  return site;
}
