import assert from 'node:assert/strict';
import test from 'node:test';
import { publicInfo, voiceFile } from './publicData.js';

const CHUNK = 700_000;
function mock(docs: Record<string, unknown>, status = 404) {
  const real = globalThis.fetch;
  globalThis.fetch = (async (u: any) => {
    const hit = docs[String(u).slice(2)] as any;
    return hit ? Response.json({ fields: hit }) : new Response('{}', { status });
  }) as typeof fetch;
  return () => void (globalThis.fetch = real);
}

test('ไฟล์เสียงในคลัง: ต่อครบทุกชิ้น และไม่ส่งไฟล์ไม่ครบ', async () => {
  const b64 = Buffer.alloc(900_000, 7).toString('base64');
  const url = `data:audio/wav;base64,${b64}`;
  const docs = { 'voiceAudio/a-0': { data: { stringValue: url.slice(0, CHUNK) } }, 'voiceAudio/a-1': { data: { stringValue: url.slice(CHUNK) } } };
  let undo = mock(docs);
  const f = await voiceFile('a', 'x');
  assert.deepEqual([f.status, f.mime, f.data?.length], [200, 'audio/wav', 900_000]);
  assert.equal((await voiceFile('none', 'x')).status, 404);
  undo();
  undo = mock({ 'voiceAudio/a-0': docs['voiceAudio/a-0'] }, 429);
  assert.equal((await voiceFile('a', 'x')).status, 503);
  undo();
  undo = mock({ 'voiceAudio/h-0': { data: { stringValue: 'data:text/html;base64,PGI+' } } });
  assert.equal((await voiceFile('h', 'x')).status, 404);
  undo();
});

test('เนื้อหาเว็บ: โควตาเต็มยังส่งของเดิมได้', async () => {
  let undo = mock({}, 429);
  assert.equal(await publicInfo('x'), null);
  undo();
  undo = mock({ 'system/config': { allowSignups: { booleanValue: true }, updatedBy: { stringValue: '{}' } } });
  assert.deepEqual((await publicInfo('x'))?.fresh, true);
  undo();
  undo = mock({}, 429);
  const r = await publicInfo('x');
  assert.deepEqual([r?.fresh, r?.info.config.updatedBy, r?.info.site], [false, '{}', null]);
  undo();
});
