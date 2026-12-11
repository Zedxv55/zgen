// สร้างรายการเสียงของ zgen free: node scripts/build-free-voices.mjs <voices.json>
//   src/data/freeVoices.json    -> ให้หน้าเว็บใช้ (ไม่มีชื่อเสียงจริง)
//   server/freeVoices.json      -> ฝั่งเซิร์ฟเวอร์เท่านั้น (id -> เสียงจริง + การปรับเสียง)
import fs from 'fs';

const all = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// th-TH-PremwadeeNeural ล่มที่ฝั่ง Microsoft (ทดสอบ 11 ธ.ค. 2026: ข้อความใหม่พังทุกครั้ง) จึงยังไม่ใช้
const N = 'th-TH-NiwatNeural';
const M = (s) => `${s}MultilingualNeural`;
const intl = 'สำเนียงต่างชาติ พูดได้หลายภาษา';

// [ชื่อ, เพศ, เสียงจริง, ความเร็ว %, ระดับเสียง Hz, หมวดหมู่, คำอธิบาย]
const thai = [
  ['ธีร์', 'm', N, 0, 0, ['general', 'education'], 'สุภาพ ฟังสบาย ใช้ได้ทุกงาน'],
  ['ณิชา', 'f', M('en-US-Emma'), 8, 0, ['news'], 'กระชับ แบบผู้ประกาศข่าว'],
  ['กวิน', 'm', N, 10, -4, ['news'], 'หนักแน่น แบบอ่านข่าว'],
  ['ลลิน', 'f', M('pt-BR-Thalita'), -12, -6, ['story'], 'ช้า ละมุน เล่านิทาน'],
  ['ปกรณ์', 'm', N, -14, -8, ['story'], 'ทุ้ม ช้า เล่าเรื่องลึกลับ'],
  ['ใบเฟิร์น', 'f', M('en-US-Ava'), 14, 10, ['social', 'ads'], 'สดใส เร็ว สำหรับคลิปสั้น'],
  ['เจตน์', 'm', N, 16, 6, ['social', 'ads'], 'คึกคัก สำหรับคลิปสั้น'],
  ['มะลิ', 'f', M('en-US-Ava'), 6, 40, ['character'], 'เสียงเล็ก แบบเด็กในการ์ตูน'],
  ['ก้อง', 'm', N, -8, -25, ['character'], 'เสียงต่ำ แบบยักษ์หรือตัวร้าย'],
  ['ครูแพร', 'f', M('en-US-Emma'), -6, 0, ['education'], 'จังหวะช้าลง เหมาะกับการสอน'],
  ['ครูภูมิ', 'm', N, -6, 0, ['education'], 'จังหวะช้าลง เหมาะกับการสอน'],
  ['เอวา', 'f', M('en-US-Ava'), 0, 0, ['general', 'social'], intl],
  ['เอ็มม่า', 'f', M('en-US-Emma'), 0, 0, ['general', 'education'], intl],
  ['ทาลิตา', 'f', M('pt-BR-Thalita'), 0, 0, ['general', 'social'], intl],
  ['วิลเลียม', 'm', M('en-AU-William'), 0, 0, ['general'], intl],
  ['ไบรอัน', 'm', M('en-US-Brian'), 0, 0, ['general', 'social'], intl],
  ['แอนดรูว์', 'm', M('en-US-Andrew'), 0, 0, ['general', 'education'], intl],
  ['จูเซปเป', 'm', M('it-IT-Giuseppe'), 0, 0, ['general'], intl],
  ['ฮยอนซู', 'm', M('ko-KR-Hyunsu'), 0, 0, ['general'], intl],
  ['เอวา เล่าเรื่อง', 'f', M('en-US-Ava'), -12, -4, ['story'], `เล่าเรื่องช้าๆ ${intl}`],
  ['ไบรอัน เล่าเรื่อง', 'm', M('en-US-Brian'), -12, -4, ['story'], `เล่าเรื่องช้าๆ ${intl}`],
  ['เอ็มม่า โฆษณา', 'f', M('en-US-Emma'), 10, 4, ['ads'], `กระฉับกระเฉง ${intl}`],
  ['แอนดรูว์ โฆษณา', 'm', M('en-US-Andrew'), 10, 0, ['ads'], `กระฉับกระเฉง ${intl}`],
];

const langName = new Intl.DisplayNames(['th'], { type: 'language' });
const regionName = new Intl.DisplayNames(['th'], { type: 'region' });
const catMap = { News: 'news', Novel: 'story', Cartoon: 'character', Conversation: 'social', Copilot: 'general', General: 'general', Dialect: 'general', Sports: 'news' };
const pub = [], srv = {};

thai.forEach(([name, gender, voice, rate, pitch, cats, desc], i) => {
  if (!all.some((v) => v.ShortName === voice)) throw new Error('missing ' + voice);
  const id = `th-${String(i + 1).padStart(2, '0')}`;
  pub.push({ id, name, gender, lang: 'th', langName: 'ไทย', region: '', cats, desc, thai: true });
  srv[id] = { v: voice, r: rate, p: pitch, l: 'th' };
});
for (const v of all) {
  if (v.ShortName.startsWith('th-TH')) continue;
  const parts = v.Locale.split('-');
  const region = parts.find((x) => /^[A-Z]{2}$/.test(x)) || '';
  const base = v.ShortName.split('-').pop().replace(/(Multilingual)?Neural$/, '').replace(/Expressive$/, '');
  let id = `w-${v.Locale.toLowerCase()}-${base.toLowerCase()}`;
  if (srv[id]) id += '2';
  const multi = /Multilingual/.test(v.ShortName);
  const cats = [...new Set((v.VoiceTag?.ContentCategories || []).flatMap((c) => c.split(',')).map((c) => catMap[c.trim()] || 'general'))];
  pub.push({ id, name: base, gender: v.Gender === 'Male' ? 'm' : 'f', lang: parts[0], langName: langName.of(parts[0]), region: region ? regionName.of(region) : '', cats: cats.length ? cats : ['general'], desc: '', thai: multi });
  srv[id] = { v: v.ShortName, r: 0, p: 0, l: parts[0] };
}
fs.writeFileSync('src/data/freeVoices.json', '[\n' + pub.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n');
fs.writeFileSync('server/freeVoices.json', '{\n' + Object.entries(srv).map(([k, x]) => `${JSON.stringify(k)}:${JSON.stringify(x)}`).join(',\n') + '\n}\n');
console.log('voices', pub.length, 'languages', new Set(pub.map((x) => x.lang)).size, [...new Set(pub.flatMap((x) => x.cats))].join());
