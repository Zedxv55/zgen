import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOpenRouterSpeechBody,
  calculateGenerationCost,
  canAffordGeneration,
  checkSlidingWindowRateLimit,
  GLOBAL_RATE_LIMIT_PER_MIN,
  rateLimitMessageThai,
  modelNeedsReference,
  toSpeakableText,
  resolveApiBaseUrl,
  cleanApiKey,
  extractOpenRouterMessage,
  needsPcmFallback,
  parsePcmContentType,
  pcmToWav,
  isAdminEmail,
  maskApiKey,
  shouldRetryOpenRouterResponse,
  translateOpenRouterErrorToThai,
  validateCloneAudioDuration,
} from './studioLogic';

test('isAdminEmail strictly matches the two allowed admin emails', () => {
  assert.equal(isAdminEmail('zbcd1053@gmail.com'), true);
  assert.equal(isAdminEmail('ZEETOSIT@GMAIL.COM'), true);
  assert.equal(isAdminEmail('other@gmail.com'), false);
  assert.equal(isAdminEmail(null), false);
});

test('token cost & affordability respects unlimited flag', () => {
  assert.equal(calculateGenerationCost(500, 2, true), 0);
  assert.equal(calculateGenerationCost(500, 2, false), 1000);

  const unlimitedCheck = canAffordGeneration({
    unlimited: true,
    tokenBalance: 0,
    chars: 1500,
    costPerChar: 3,
  });
  assert.equal(unlimitedCheck.allowed, true);
  assert.equal(unlimitedCheck.requiredCost, 0);

  const limitedInsufficient = canAffordGeneration({
    unlimited: false,
    tokenBalance: 100,
    chars: 50,
    costPerChar: 3,
  });
  assert.equal(limitedInsufficient.allowed, false);
  assert.equal(limitedInsufficient.requiredCost, 150);
});

test('buildOpenRouterSpeechBody omits voice when cloning with input_references', () => {
  const standard = buildOpenRouterSpeechBody({
    openrouterModelId: 'fish-audio/s3-pro:free',
    text: 'สวัสดีครับ',
    voice: 'alloy',
  });
  assert.equal(standard.voice, 'alloy');
  assert.equal(standard.input_references, undefined);

  const cloned = buildOpenRouterSpeechBody({
    openrouterModelId: 'fish-audio/s3-pro:free',
    text: 'สวัสดีครับ',
    voice: 'alloy',
    referenceAudioDataUrl: 'data:audio/wav;base64,AAAA',
    referenceText: 'ตัวอย่างเสียง',
  });
  assert.equal(cloned.voice, undefined);
  assert.equal(cloned.input_references?.length, 2);
  assert.deepEqual(cloned.input_references?.[0], {
    type: 'input_audio',
    input_audio: { data: 'data:audio/wav;base64,AAAA' },
  });
});

test('shouldRetryOpenRouterResponse retries 5xx and responses smaller than 5KB', () => {
  assert.equal(shouldRetryOpenRouterResponse(502, 0), true);
  assert.equal(shouldRetryOpenRouterResponse(504, 10000), true);
  assert.equal(shouldRetryOpenRouterResponse(200, 4096), true);
  assert.equal(shouldRetryOpenRouterResponse(200, 8192), false);
  assert.equal(shouldRetryOpenRouterResponse(400, 100), false);
});

test('validateCloneAudioDuration enforces 10-60s window', () => {
  assert.equal(validateCloneAudioDuration(9.5).valid, false);
  assert.equal(validateCloneAudioDuration(61).valid, false);
  assert.equal(validateCloneAudioDuration(25).valid, true);
});

test('checkSlidingWindowRateLimit enforces 10 requests per minute', () => {
  const now = 1_000_000;
  let timestamps: number[] = [];
  for (let i = 0; i < 10; i++) {
    const res = checkSlidingWindowRateLimit(timestamps, now + i * 100, 10, 60_000);
    assert.equal(res.allowed, true);
    timestamps = res.updatedTimestamps;
  }
  const blocked = checkSlidingWindowRateLimit(timestamps, now + 5000, 10, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 50);
});

test('maskApiKey and Thai error translator return readable strings', () => {
  assert.equal(maskApiKey('sk_studio_abcdef1234567890'), 'sk_studio_...7890');
  assert.ok(translateOpenRouterErrorToThai(502).includes('5xx'));
});

test('ลิมิตรวมทั้งเว็บ: 10 คนเจนพร้อมกัน คนที่ 11 ต้องรอจนครบนาที', () => {
  let bucket: number[] = [];
  const start = 1_000_000;
  for (let i = 0; i < GLOBAL_RATE_LIMIT_PER_MIN; i++) {
    const r = checkSlidingWindowRateLimit(bucket, start + i * 100, GLOBAL_RATE_LIMIT_PER_MIN);
    assert.equal(r.allowed, true);
    bucket = r.updatedTimestamps;
  }
  const blocked = checkSlidingWindowRateLimit(bucket, start + 5_000, GLOBAL_RATE_LIMIT_PER_MIN);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSec, 55);
  assert.match(rateLimitMessageThai('global', blocked.retryAfterSec), /ติดลิมิต.*รออีก 55 วินาที/);

  // ครบนาทีแล้ว เจนต่อได้
  const later = checkSlidingWindowRateLimit(bucket, start + 60_001, GLOBAL_RATE_LIMIT_PER_MIN);
  assert.equal(later.allowed, true);
});

test('HeyGen ส่งได้แค่ PCM: ตรวจจับ error แล้วห่อเป็น WAV ได้ถูกต้อง', () => {
  assert.equal(
    needsPcmFallback(400, '{"error":{"message":"response_format \\"mp3\\" is not supported by this provider. Supported: pcm."}}'),
    true
  );
  assert.equal(needsPcmFallback(400, 'bad text'), false);
  assert.deepEqual(parsePcmContentType('audio/pcm;rate=44100;channels=1'), { rate: 44100, channels: 1 });
  const wav = pcmToWav(new Uint8Array(1000), 44100, 1);
  assert.equal(wav.byteLength, 1044);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(new DataView(wav.buffer).getUint32(24, true), 44100);
});

test('S2.1 Pro ฟรีต้องมีเสียงต้นแบบ', () => {
  assert.equal(modelNeedsReference('fish-audio/s2.1-pro-free:free'), true);
  assert.equal(modelNeedsReference('fish-audio/s3-pro:free'), false);
});

test('ชื่อเว็บ zgen อ่านว่า ซีเจน', () => {
  assert.equal(toSpeakableText('ยินดีต้อนรับสู่ zgen'), 'ยินดีต้อนรับสู่ ซีเจน');
  assert.equal(toSpeakableText('ยินดีต้อนรับสู่zgen!'), 'ยินดีต้อนรับสู่ซีเจน!');
  assert.equal(toSpeakableText('Z-Gen และ Z Gen'), 'ซีเจน และ ซีเจน');
  assert.equal(toSpeakableText('zgenerator'), 'zgenerator');
});

test('VITE_FUNCTIONS_BASE_URL ใช้ได้เฉพาะ URL เต็ม', () => {
  assert.equal(resolveApiBaseUrl('ai.studio'), '');
  assert.equal(resolveApiBaseUrl(''), '');
  assert.equal(resolveApiBaseUrl(undefined), '');
  assert.equal(resolveApiBaseUrl('https://api.example.com/'), 'https://api.example.com');
});

test('คีย์ OpenRouter: ตัดเครื่องหมายคำพูด และบอกเหตุผลจาก OpenRouter', () => {
  assert.equal(cleanApiKey(' "sk-or-v1-abc" '), 'sk-or-v1-abc');
  assert.equal(cleanApiKey('Bearer sk-or-v1-abc'), 'sk-or-v1-abc');
  assert.equal(cleanApiKey('Sk-or-v1-abc'), 'sk-or-v1-abc');
  assert.equal(extractOpenRouterMessage('{"error":{"message":"User not found.","code":401}}'), 'User not found.');
  assert.match(translateOpenRouterErrorToThai(401, '{"error":{"message":"User not found."}}'), /User not found\./);
});
