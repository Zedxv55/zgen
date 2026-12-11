import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { joinAudio, splitText, stripMp3 } from './longText';
import { pcmToWav } from './studioLogic';

const squash = (s: string) => s.replace(/\s+/g, '');

test('แบ่งบทยาวได้ทุกแบบ ไม่มีตัวอักษรหาย และไม่เกินขนาด', () => {
  const thai = 'วันนี้อากาศดีมากเราจะมาเล่าเรื่องสนุกให้ทุกคนฟังกันนะครับ';
  for (const t of ['สั้น', `${thai} `.repeat(300), thai.repeat(300), `${thai}\n\n`.repeat(200), 'ก'.repeat(5000), `${'😀'.repeat(900)} จบ`, '  ', 'One two. Three four! '.repeat(400)]) {
    const parts = splitText(t, 1500);
    assert.ok(parts.every((p) => p && Array.from(p).length <= 1500));
    assert.equal(squash(parts.join('')), squash(t));
  }
  assert.ok(splitText('One two. Three four! '.repeat(400), 1500).every((p) => /[.!]$/.test(p)));
  assert.deepEqual(splitText('ย่อหน้าแรกยาวหน่อย\nย่อหน้าสอง', 20), ['ย่อหน้าแรกยาวหน่อย', 'ย่อหน้าสอง']);
});

test('ต่อ MP3 และ WAV เป็นไฟล์เดียว', async () => {
  const a = new Uint8Array(fs.readFileSync('public/voices/liam.mp3'));
  const s = stripMp3(a);
  assert.ok(s[0] === 0xff && (s[1] & 0xe0) === 0xe0, 'ต้องขึ้นต้นด้วยเฟรมเสียง');
  assert.ok(s.length > a.length * 0.9);
  const mp3 = await joinAudio([new Blob([a]), new Blob([a])]);
  assert.equal(mp3.size, s.length * 2);
  assert.equal(mp3.type, 'audio/mpeg');

  const w = pcmToWav(new Uint8Array(1000), 24000, 1);
  const wav = new Uint8Array(await (await joinAudio([new Blob([w as BlobPart]), new Blob([w as BlobPart])])).arrayBuffer());
  assert.equal(wav.length, 2044);
  assert.equal(new DataView(wav.buffer).getUint32(40, true), 2000);
  await assert.rejects(joinAudio([new Blob([a]), new Blob([w as BlobPart])]));
});
