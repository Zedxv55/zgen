import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { checkApiKey } from './apiKeys.js';
import { createApiApp } from './api.js';
import { API_VOICES, builtinReference, findApiVoice } from './apiVoices.js';

const KEY = `sk_studio_${'ab'.repeat(24)}`;
const HASH = crypto.createHash('sha256').update(KEY).digest('hex');
const reply = (status: number, body: unknown = {}) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

test('คีย์: ใช้ได้ / ใช้ไม่ได้ / ระบบล่ม แยกกันชัด และจำผลแค่ 30 วินาที', async () => {
  const good = { fields: { uid: { stringValue: 'u1' } } };
  assert.deepEqual(await checkApiKey('a', 'x', reply(403)), { ok: false, status: 401, error: (await checkApiKey('a', 'x', reply(403)) as { error: string }).error });
  assert.equal(((await checkApiKey('a', 'x', reply(500))) as { status: number }).status, 503);
  assert.deepEqual(await checkApiKey('a', 'x', reply(200, good), 0), { ok: true, uid: 'u1' });
  assert.equal((await checkApiKey('a', 'x', reply(403), 29_000)).ok, true);
  assert.equal((await checkApiKey('a', 'x', reply(403), 31_000)).ok, false);
});

test('เสียง: หาได้ทั้ง id และชื่อ และเสียงหลักมีไฟล์ต้นแบบครบ', async () => {
  assert.equal(findApiVoice(undefined)?.id, 'builtin-liam');
  assert.equal(findApiVoice('ATLAS')?.id, 'builtin-atlas');
  assert.equal(findApiVoice('', 'zgen-free')?.id, 'th-01');
  assert.equal(findApiVoice('Saga', 'zgen-free'), null);
  assert.equal(findApiVoice('ไม่มีจริง'), null);
  for (const v of API_VOICES.filter((x) => x.model === 'zgen-v1')) assert.ok((await builtinReference(v.id))!.audio.length > 1000);
});

test('API: เรียกด้วยคีย์แล้วได้เสียง คีย์มั่วโดนปฏิเสธ', async () => {
  const real = globalThis.fetch;
  process.env.OPENROUTER_API_KEY = 'sk-or-v1-test';
  let sent: any;
  const logs: any[] = [];
  globalThis.fetch = (async (url: any, init?: any) => {
    const u = String(url);
    if (u.startsWith('http://127.0.0.1')) return real(url, init);
    if (u.includes('openrouter.ai')) {
      sent = JSON.parse(init.body);
      return new Response(Buffer.alloc(9000, 1), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    if (u.endsWith(':commit')) {
      logs.push(JSON.parse(init.body).writes[0]);
      return Response.json({});
    }
    if (u.endsWith('/site/content')) return Response.json({ fields: { json: { stringValue: JSON.stringify({ limits: { v1PerUser: 2 } }) } } });
    if (u.endsWith(`/keyLookup/${HASH}`)) return Response.json({ fields: { uid: { stringValue: 'u1' } } });
    return new Response('{}', { status: 403 });
  }) as typeof fetch;
  const server = createApiApp().listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const call = (p: string, key: string, body?: unknown) =>
    fetch(base + p, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  try {
    const json = await call('/generate', KEY, { text: 'สวัสดี', voice: 'Atlas' });
    assert.equal(json.status, 200);
    assert.ok(((await json.json()) as any).audioBase64);
    assert.ok(sent.input_references[0].input_audio.data.startsWith('data:audio/mpeg;base64,'));
    assert.equal(sent.model, 'fish-audio/s3-pro:free');

    const raw = await call('/generate', KEY, { text: 'สวัสดี', format: 'audio' });
    assert.equal(raw.headers.get('content-type'), 'audio/mpeg');
    assert.equal((await raw.arrayBuffer()).byteLength, 9000);

    assert.equal((await call('/generate', KEY, { text: 'x', voice: 'ไม่มีจริง' })).status, 400);
    assert.equal(logs.length, 2); // นับเฉพาะที่สำเร็จ
    assert.match(logs[0].update.name, /^projects\/.+\/documents\/apiUsage\/gen_/);
    assert.equal(logs[0].update.fields.chars.integerValue, '6');
    assert.equal(logs[0].update.fields.uid.stringValue, 'u1');
    assert.ok(!JSON.stringify(logs).includes('สวัสดี'));
    const limited = await call('/generate', KEY, { text: 'เกินที่แอดมินตั้ง' });
    assert.equal(limited.status, 429);
    assert.match(((await limited.json()) as any).error, /ครบ 2 ครั้ง/);
    assert.equal((await call('/me', KEY)).status, 200);
    assert.ok(((await (await call('/voices', KEY)).json()) as any).voices.length > 300);
    assert.equal((await call('/generate', `sk_studio_${'00'.repeat(24)}`, { text: 'x' })).status, 401);
    assert.equal((await call('/generate', 'sk_studio_short', { text: 'x' })).status, 401);
  } finally {
    server.close();
    globalThis.fetch = real;
  }
});
