import test from 'node:test';
import assert from 'node:assert/strict';
import { openEngine, resolveVersion, sealEngine } from './versions';
import { isFreeVoice, prepareFreeText } from './freeTts';

const doc = (id: string, engine: string) => ({ id, displayName: id, openrouterModelId: engine, maxChars: 500, costPerChar: 0 });

test('ชื่อเครื่องเสียงถูกเข้ารหัส ผู้ใช้อ่านไม่ออก แต่เซิร์ฟเวอร์ถอดได้', () => {
  const sealed = sealEngine('vendor/secret-model:free', 'k');
  assert.ok(!sealed.includes('secret-model') && sealed.length <= 200);
  assert.equal(openEngine(sealed, 'k'), 'vendor/secret-model:free');
  assert.equal(openEngine(sealed, 'other'), null);
  assert.ok(sealEngine('v/' + 'x'.repeat(88), 'k').length <= 200); // กฎ Firestore รับไม่เกิน 200
});

test('เลือกรุ่น: ค่าเริ่มต้น, ค่าที่แอดมินตั้ง, และรุ่นที่ปิด', () => {
  assert.equal(resolveVersion('zgen-free', [], 'k')?.engine, 'free-tts');
  // เอกสารรุ่นเก่าที่ยังค้างอยู่ ไม่ทำให้ค่าเริ่มต้นหาย
  assert.equal(resolveVersion('zgen-v1', [doc('old', 'a/b')], 'k')?.displayName, 'zgen v1');
  const docs = [doc('zgen-v1', sealEngine('a/new', 'k'))];
  assert.equal(resolveVersion('zgen-v1', docs, 'k')?.engine, 'a/new');
  assert.equal(resolveVersion('zgen-free', docs, 'k'), null); // แอดมินปิด
  assert.ok(resolveVersion('zgen-v1', docs, 'changed')?.engine); // เปลี่ยนคีย์แล้วยังใช้ค่าเริ่มต้นได้
  assert.equal(resolveVersion('nope', [], 'k'), null);
});

test('zgen free: กันแทรก SSML และตัดแท็กอารมณ์', () => {
  assert.equal(prepareFreeText('[excited] A & B <break/>'), 'A &amp; B &lt;break/&gt;');
  assert.equal(prepareFreeText('[sad]'), '');
  assert.equal(isFreeVoice('th-01'), true);
  assert.equal(isFreeVoice('constructor'), false);
  assert.equal(isFreeVoice('th-TH-NiwatNeural'), false);
});

test('รุ่นสำหรับสมาชิก: ชื่อโมเดลนำหน้าด้วย paid: ใช้ได้และเข้ารหัสได้', async () => {
  const { isValidEngine, sealEngine, openEngine } = await import('./versions.js');
  assert.equal(isValidEngine('paid:fish-audio/s3-pro'), true);
  assert.equal(isValidEngine('paid:'), false);
  assert.equal(isValidEngine('paid:paid:x/y'), false);
  assert.equal(openEngine(sealEngine('paid:fish-audio/s3-pro', 'k'), 'k'), 'paid:fish-audio/s3-pro');
});
