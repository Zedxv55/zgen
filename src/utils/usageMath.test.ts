import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SITE, mergeSite, safeUrl } from '../site/content';
import { usesById } from '../data/voices';
import { findBestStart } from './bestClip';
import { addRecord, addUse, totalChars, maskEmail, rankPeople, type Usage } from './usageMath';

const blank = (): Usage => ({ people: {}, errors: {}, recentErrors: [], cursor: null, apiCursor: null, at: 0 });

test('จัดอันดับตามตัวอักษร รวม API ตามช่วงเวลา และไม่นับแอดมิน', () => {
  const u = blank();
  const now = new Date(2026, 11, 11, 12);
  const at = (d: number) => new Date(2026, 11, d, 10);
  const g = (uid: string, userEmail: string, text: string, status: 'success' | 'error' = 'success') => ({ uid, userEmail, text, status });
  addRecord(u, g('a', 'aa@x.y', 'one two three'), at(1));
  addRecord(u, g('b', 'bb@x.y', 'one two'), at(11));
  addRecord(u, g('b', 'bb@x.y', 'fail', 'error'), at(11));
  addRecord(u, g('z', 'zeetosit@gmail.com', 'a b c d e f g h i j'), at(11));
  assert.deepEqual(rankPeople(u, 0, false, now).map((r) => [r.uid, r.chars]), [['a', 13], ['b', 7]]);
  assert.deepEqual(rankPeople(u, 1, false, now).map((r) => r.uid), ['b']);
  assert.equal(rankPeople(u, 0, true, now)[0].uid, 'z');
  assert.equal(rankPeople(u, 0, false, now)[0].sinceDays, 11);
  assert.equal(u.errors['2026-12-11'], 1);
  assert.equal(totalChars(u), 13 + 7 + 19);
  addUse(u, 'b', 20, at(11));
  const b = rankPeople(u, 0, false, now)[0];
  assert.deepEqual([b.uid, b.chars, b.clips, b.email], ['b', 27, 2, 'bb@x.y']);
});

test('มุมมองโพสต์เห็นอีเมลแค่ 2 ตัวหน้า ความยาวเท่ากันทุกคน', () => {
  assert.equal(maskEmail('zbcd1053@gmail.com'), 'zb..............');
  assert.equal(maskEmail('someone.long@example.co.th').length, maskEmail('a@b.c').length);
  assert.ok(!maskEmail('zbcd1053@gmail.com').includes('@'));
});

test('เนื้อหาเว็บที่เสียหรือไม่ครบ ไม่ทำให้เว็บล่ม', () => {
  assert.deepEqual(mergeSite(null), DEFAULT_SITE);
  const s = mergeSite({ cover: { headline: 'ใหม่', sub: 5 }, plans: { items: [{ name: 'A', price: 'x', perks: ['p', 1] }] }, history: { keepMinutes: 99999 }, junk: 1 });
  assert.equal(s.cover.headline, 'ใหม่');
  assert.equal(s.cover.sub, DEFAULT_SITE.cover.sub);
  assert.equal(s.plans.items[0].price, 0);
  assert.equal(s.history.keepMinutes, 1440);
  assert.ok(!('junk' in s));
  assert.deepEqual(mergeSite({ studio: { hiddenVoices: ['x'] } }).studio.hiddenVoices, ['x']);
});

test('เลือกช่วงเสียงที่มีคนพูด ไม่ใช่ช่วงเงียบ', () => {
  const rate = 1000;
  const x = new Float32Array(60 * rate);
  for (let i = 25 * rate; i < 50 * rate; i++) x[i] = Math.sin(i) * 0.5;
  const start = findBestStart(x, rate, 20);
  assert.ok(start >= 24 && start <= 30, String(start));
  assert.equal(findBestStart(x.slice(0, 10 * rate), rate, 20), 0);
});

test('เมนูแบบเก่ายังใช้ได้ และค่าอันตรายถูกตัดทิ้ง', () => {
  const old = mergeSite({ menu: { history: true, plans: false, api: true } });
  assert.deepEqual(old.nav.filter((n) => n.show).map((n) => n.page), ['studio', 'history', 'api']);
  const s = mergeSite({ brand: { logo: 'javascript:alert(1)' }, limits: { v1Total: 1e9, longChars: -5 }, cover: { order: ['faq', 'zzz', 'faq'] }, pages: [{ slug: 'a', title: 'A', body: 'x' }], nav: [] });
  assert.equal(s.brand.logo, '');
  assert.equal(s.limits.v1Total, 200);
  assert.equal(s.limits.longChars, 500);
  assert.equal(s.cover.order[0], 'faq');
  assert.equal(new Set(s.cover.order).size, 6);
  assert.deepEqual([s.pages.length, s.nav.length], [1, 0]);
  for (const bad of ['javascript:alert(1)', '//evil.com', 'data:text/html,x', '']) assert.equal(safeUrl(bad), '');
  for (const ok of ['/p/terms', 'https://a.b', 'mailto:a@b.c']) assert.equal(safeUrl(ok), ok);
  assert.deepEqual(mergeSite(JSON.parse(JSON.stringify(DEFAULT_SITE))), DEFAULT_SITE);
});

test('ยอดใช้แต่ละเสียง แยกรุ่นที่ชื่อซ้ำ ชื่อที่แก้แล้ว และไม่นับเสียงส่วนตัว', () => {
  const u = blank();
  const g = (voice: string, modelName: string, isCloned = false) => addRecord(u, { uid: 'a', userEmail: 'a@b.c', text: 'x', status: 'success', voice, modelName, isCloned }, new Date());
  g('Liam', 'zgen v1');
  g('Liam', 'fish-audio');
  g('Liam', 'zgen free');
  g('พี่แอต', 'zgen v1');
  g('Luna', 'zgen v1');
  g('เสียงผม', 'zgen v1', true);
  g('ไม่รู้จัก', 'zgen v1');
  const ids = usesById(u.voices || {}, [{ id: 'sv1', name: 'Luna' }], [{ id: 'builtin-atlas', name: 'พี่แอต', desc: '', crown: false }]);
  assert.deepEqual(ids, { 'builtin-liam': 2, 'w-en-ca-liam': 1, 'builtin-atlas': 1, sv1: 1 });
});
