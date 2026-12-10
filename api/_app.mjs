// server/api.ts
import express from "express";
import dotenv from "dotenv";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "extreme-victor-q3n78",
  appId: "1:911213983962:web:d374001b5d49f224a2cde3",
  apiKey: "AIzaSyDQ7Z_H2Z5E1fUPXhNDL3_WcXoSl0WuTOc",
  authDomain: "extreme-victor-q3n78.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-7991f0e0-a52b-456d-a470-749265e56f1e",
  storageBucket: "extreme-victor-q3n78.firebasestorage.app",
  messagingSenderId: "911213983962",
  measurementId: "",
  oAuthClientId: "911213983962-ogpk5pvl9dq46n1fvcf6516819cc1qnh.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// server/api.ts
import crypto2 from "crypto";

// server/firebaseToken.ts
import crypto from "crypto";
var JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
var keyCache = null;
async function getPublicKeys(forceRefresh = false) {
  if (!forceRefresh && keyCache && keyCache.expiresAt > Date.now()) return keyCache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error(`\u0E42\u0E2B\u0E25\u0E14\u0E01\u0E38\u0E0D\u0E41\u0E08\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E30\u0E02\u0E2D\u0E07 Google \u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 (HTTP ${res.status})`);
  const body = await res.json();
  const keys = /* @__PURE__ */ new Map();
  for (const jwk of body.keys || []) {
    keys.set(jwk.kid, crypto.createPublicKey({ key: jwk, format: "jwk" }));
  }
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") || "")?.[1]) || 3600;
  keyCache = { keys, expiresAt: Date.now() + maxAge * 1e3 };
  return keys;
}
function decodePart(part) {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
}
async function verifyFirebaseIdToken(token, projectId) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A token \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07");
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodePart(headerB64);
  if (header.alg !== "RS256" || !header.kid) throw new Error("token \u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E40\u0E0B\u0E47\u0E19\u0E14\u0E49\u0E27\u0E22 RS256");
  let keys = await getPublicKeys();
  let key = keys.get(header.kid);
  if (!key) {
    keys = await getPublicKeys(true);
    key = keys.get(header.kid);
  }
  if (!key) throw new Error("\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E01\u0E38\u0E0D\u0E41\u0E08\u0E17\u0E35\u0E48\u0E43\u0E0A\u0E49\u0E40\u0E0B\u0E47\u0E19 token");
  const valid = crypto.verify(
    "RSA-SHA256",
    Buffer.from(`${headerB64}.${payloadB64}`),
    key,
    Buffer.from(signatureB64, "base64url")
  );
  if (!valid) throw new Error("\u0E25\u0E32\u0E22\u0E40\u0E0B\u0E47\u0E19 token \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07");
  const p = decodePart(payloadB64);
  const now = Math.floor(Date.now() / 1e3);
  const skew = 60;
  if (p.aud !== projectId) throw new Error("token \u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E2D\u0E2D\u0E01\u0E43\u0E2B\u0E49\u0E42\u0E1B\u0E23\u0E40\u0E08\u0E01\u0E15\u0E4C\u0E19\u0E35\u0E49");
  if (p.iss !== `https://securetoken.google.com/${projectId}`) throw new Error("\u0E1C\u0E39\u0E49\u0E2D\u0E2D\u0E01 token \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07");
  if (!p.sub || p.sub.length > 128) throw new Error("token \u0E44\u0E21\u0E48\u0E21\u0E35\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49");
  if (!p.exp || p.exp + skew < now) throw new Error("token \u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38\u0E41\u0E25\u0E49\u0E27");
  if (!p.iat || p.iat - skew > now) throw new Error("\u0E40\u0E27\u0E25\u0E32\u0E2D\u0E2D\u0E01 token \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07");
  if (p.auth_time && p.auth_time - skew > now) throw new Error("\u0E40\u0E27\u0E25\u0E32\u0E25\u0E47\u0E2D\u0E01\u0E2D\u0E34\u0E19\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07");
  return { uid: p.sub, email: p.email || "", email_verified: Boolean(p.email_verified) };
}

// src/utils/studioLogic.ts
var ADMIN_EMAILS = ["zbcd1053@gmail.com", "zeetosit@gmail.com"];
var MIN_AUDIO_BYTES = 5 * 1024;
var MAX_RETRIES = 4;
var RETRY_DELAY_MS = 3e3;
var RATE_LIMIT_PER_MIN = 10;
var GLOBAL_RATE_LIMIT_PER_MIN = 10;
function rateLimitMessageThai(scope, retryAfterSec) {
  return scope === "global" ? `\u0E15\u0E34\u0E14\u0E25\u0E34\u0E21\u0E34\u0E15: \u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49\u0E21\u0E35\u0E01\u0E32\u0E23\u0E40\u0E08\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19\u0E04\u0E23\u0E1A ${GLOBAL_RATE_LIMIT_PER_MIN} \u0E04\u0E23\u0E31\u0E49\u0E07\u0E43\u0E19\u0E19\u0E32\u0E17\u0E35\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2D\u0E35\u0E01 ${retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E41\u0E25\u0E49\u0E27\u0E04\u0E48\u0E2D\u0E22\u0E40\u0E08\u0E19\u0E15\u0E48\u0E2D` : `\u0E15\u0E34\u0E14\u0E25\u0E34\u0E21\u0E34\u0E15: \u0E04\u0E38\u0E13\u0E40\u0E08\u0E19\u0E04\u0E23\u0E1A ${RATE_LIMIT_PER_MIN} \u0E04\u0E23\u0E31\u0E49\u0E07\u0E43\u0E19\u0E19\u0E32\u0E17\u0E35\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2D\u0E35\u0E01 ${retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E41\u0E25\u0E49\u0E27\u0E04\u0E48\u0E2D\u0E22\u0E40\u0E08\u0E19\u0E15\u0E48\u0E2D`;
}
var HEYGEN_VOICES = [
  { voiceId: "nadine", label: "Nadine" },
  { voiceId: "tabitha", label: "Tabitha" },
  { voiceId: "bram", label: "Bram" },
  { voiceId: "gareth", label: "Gareth" },
  { voiceId: "noelle", label: "Noelle" },
  { voiceId: "meredith", label: "Meredith" },
  { voiceId: "sabrina", label: "Sabrina" },
  { voiceId: "lucian", label: "Lucian" },
  { voiceId: "weston", label: "Weston" },
  { voiceId: "vincent", label: "Vincent" },
  { voiceId: "soren", label: "Soren" },
  { voiceId: "elowen", label: "Elowen" },
  { voiceId: "jocelyn", label: "Jocelyn" },
  { voiceId: "marielle", label: "Marielle" },
  { voiceId: "corinne", label: "Corinne" },
  { voiceId: "kieran", label: "Kieran" },
  { voiceId: "hugh", label: "Hugh" },
  { voiceId: "ewan", label: "Ewan" },
  { voiceId: "jonah", label: "Jonah" },
  { voiceId: "iona", label: "Iona" },
  { voiceId: "cecily", label: "Cecily" },
  { voiceId: "simon", label: "Simon" },
  { voiceId: "felicity", label: "Felicity" },
  { voiceId: "rory", label: "Rory" }
];
var VOICE_FILES_VERSION = 2;
var BRAND_SPOKEN = "\u0E0B\u0E35\u0E40\u0E08\u0E19";
function toSpeakableText(text) {
  return text.replace(/\bz[\s-]?gen\b/gi, BRAND_SPOKEN);
}
var BUILTIN_VOICE_SCRIPT = "\u0E22\u0E34\u0E19\u0E14\u0E35\u0E15\u0E49\u0E2D\u0E19\u0E23\u0E31\u0E1A\u0E2A\u0E39\u0E48 \u0E0B\u0E35\u0E40\u0E08\u0E19 \u0E40\u0E27\u0E47\u0E1A\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1E\u0E39\u0E14\u0E14\u0E49\u0E27\u0E22 AI \u0E41\u0E04\u0E48\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21 \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E0A\u0E2D\u0E1A \u0E41\u0E25\u0E49\u0E27\u0E01\u0E14\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07 \u0E01\u0E47\u0E1F\u0E31\u0E07\u0E44\u0E14\u0E49\u0E17\u0E31\u0E19\u0E17\u0E35 \u0E07\u0E48\u0E32\u0E22\u0E41\u0E25\u0E30\u0E23\u0E27\u0E14\u0E40\u0E23\u0E47\u0E27";
var BUILTIN_VOICES = [
  // เสียงหลัก: เสียงของเจ้าของเว็บ
  // liam-ref.mp3 = เสียงต้นแบบสำหรับโคลน (ไม่แสดงในหน้าเว็บ), liam.mp3 = เสียงตัวอย่างที่โคลนแล้ว
  {
    id: "builtin-liam",
    name: "Liam",
    description: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2B\u0E25\u0E31\u0E01\u0E02\u0E2D\u0E07 zgen",
    nativeVoiceId: "",
    featured: true,
    badge: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2B\u0E25\u0E31\u0E01",
    audioUrl: `/voices/liam-ref.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/liam.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: ""
  },
  // เสียงเล่าเรื่อง: เสียงของเจ้าของเว็บอีกชุด (atlas-ref.mp3 = ต้นแบบ, atlas.mp3 = เสียงตัวอย่าง)
  {
    id: "builtin-atlas",
    name: "Atlas",
    description: "\u0E40\u0E2B\u0E21\u0E32\u0E30\u0E01\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07",
    nativeVoiceId: "",
    featured: true,
    badge: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07",
    audioUrl: `/voices/atlas-ref.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/atlas.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: ""
  },
  // เสียงเล่าเรื่องชุดที่สอง: เสียงของเจ้าของเว็บ (saga-ref.mp3 = ต้นแบบ, saga.mp3 = เสียงตัวอย่าง)
  {
    id: "builtin-saga",
    name: "Saga",
    description: "\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07 \u0E42\u0E17\u0E19\u0E2A\u0E39\u0E07\u0E01\u0E27\u0E48\u0E32 Atlas",
    nativeVoiceId: "",
    featured: true,
    badge: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07",
    audioUrl: `/voices/saga-ref.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/saga.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: ""
  },
  ...[
    { id: "builtin-sabrina", name: "Sabrina", description: "\u0E42\u0E17\u0E19\u0E2A\u0E39\u0E07", nativeVoiceId: "sabrina" },
    { id: "builtin-cecily", name: "Cecily", description: "\u0E42\u0E17\u0E19\u0E01\u0E25\u0E32\u0E07", nativeVoiceId: "cecily" },
    { id: "builtin-nadine", name: "Nadine", description: "\u0E42\u0E17\u0E19\u0E01\u0E25\u0E32\u0E07", nativeVoiceId: "nadine" },
    { id: "builtin-bram", name: "Bram", description: "\u0E42\u0E17\u0E19\u0E17\u0E38\u0E49\u0E21", nativeVoiceId: "bram" },
    { id: "builtin-hugh", name: "Hugh", description: "\u0E42\u0E17\u0E19\u0E17\u0E38\u0E49\u0E21\u0E15\u0E48\u0E33", nativeVoiceId: "hugh" },
    { id: "builtin-lucian", name: "Lucian", description: "\u0E42\u0E17\u0E19\u0E17\u0E38\u0E49\u0E21\u0E25\u0E36\u0E01", nativeVoiceId: "lucian" }
  ].map((v) => ({
    ...v,
    audioUrl: `/voices/${v.nativeVoiceId}.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/${v.nativeVoiceId}.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: BUILTIN_VOICE_SCRIPT
  }))
];
var DEFAULT_MODELS = [
  {
    id: "fish-audio-s3-pro",
    displayName: "Fish Audio S3 Pro (\u0E1F\u0E23\u0E35)",
    openrouterModelId: "fish-audio/s3-pro:free",
    enabled: true,
    isDefault: true,
    supportsCloning: true,
    voices: [],
    maxChars: 2e3,
    costPerChar: 0,
    order: 1,
    note: "\u0E42\u0E21\u0E40\u0E14\u0E25\u0E04\u0E38\u0E13\u0E20\u0E32\u0E1E\u0E2A\u0E39\u0E07\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22\u0E41\u0E25\u0E30\u0E42\u0E04\u0E25\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07 (\u0E41\u0E19\u0E30\u0E19\u0E33)"
  },
  {
    id: "heygen-voice-1-turbo",
    displayName: "HeyGen Voice Turbo (\u0E1F\u0E23\u0E35)",
    openrouterModelId: "heygen/heygen-voice-1-turbo:free",
    enabled: true,
    isDefault: false,
    supportsCloning: true,
    voices: HEYGEN_VOICES,
    maxChars: 2e3,
    costPerChar: 0,
    order: 2,
    note: "\u0E40\u0E23\u0E47\u0E27 \u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E43\u0E19\u0E15\u0E31\u0E27 24 \u0E40\u0E2A\u0E35\u0E22\u0E07 \u0E44\u0E14\u0E49\u0E44\u0E1F\u0E25\u0E4C WAV"
  },
  {
    id: "fish-audio-s2-1-pro",
    displayName: "Fish Audio S2.1 Pro (\u0E1F\u0E23\u0E35)",
    openrouterModelId: "fish-audio/s2.1-pro-free:free",
    enabled: true,
    isDefault: false,
    supportsCloning: true,
    voices: [],
    maxChars: 2e3,
    costPerChar: 0,
    order: 3,
    note: "\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E08\u0E32\u0E01\u0E04\u0E25\u0E31\u0E07 (\u0E23\u0E30\u0E1A\u0E1A\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E41\u0E23\u0E01\u0E43\u0E2B\u0E49\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34)"
  }
];
function isAdminEmail(email) {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.includes(normalized);
}
function countChars(text) {
  return Array.from(text).length;
}
function calculateGenerationCost(chars, costPerChar, unlimited) {
  if (unlimited || costPerChar <= 0 || chars <= 0) return 0;
  return Math.ceil(chars * costPerChar);
}
function buildOpenRouterSpeechBody(params) {
  const body = {
    model: params.openrouterModelId,
    input: params.text,
    response_format: params.responseFormat || "mp3"
  };
  if (params.referenceAudioDataUrl && params.referenceAudioDataUrl.trim().length > 0) {
    const refs = [
      {
        type: "input_audio",
        input_audio: { data: params.referenceAudioDataUrl.trim() }
      }
    ];
    if (params.referenceText && params.referenceText.trim().length > 0) {
      refs.push({
        type: "text",
        text: params.referenceText.trim()
      });
    }
    body.input_references = refs;
  } else if (params.voice && params.voice.trim().length > 0 && params.voice !== "default") {
    body.voice = params.voice.trim();
  }
  return body;
}
function needsPcmFallback(status, errorText) {
  return status === 400 && /response_format/i.test(errorText) && /pcm/i.test(errorText);
}
function parsePcmContentType(contentType) {
  const ct = contentType || "";
  const rate = Number(/rate=(\d+)/i.exec(ct)?.[1]) || 44100;
  const channels = Number(/channels=(\d+)/i.exec(ct)?.[1]) || 1;
  return { rate, channels };
}
function pcmToWav(pcm, rate, channels) {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) v.setUint8(offset + i, str.charCodeAt(i));
  };
  const byteRate = rate * channels * 2;
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + pcm.byteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, byteRate, true);
  v.setUint16(32, channels * 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, "data");
  v.setUint32(40, pcm.byteLength, true);
  const out = new Uint8Array(44 + pcm.byteLength);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}
function shouldRetryOpenRouterResponse(status, byteLength) {
  if (status >= 500 && status <= 599) return true;
  if (status >= 200 && status < 300 && byteLength < MIN_AUDIO_BYTES) return true;
  return false;
}
function extractOpenRouterMessage(raw) {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return String(parsed?.error?.message || "").slice(0, 200);
  } catch {
    return raw.slice(0, 200);
  }
}
function cleanApiKey(raw) {
  return (raw || "").trim().replace(/^["']|["']$/g, "").trim().replace(/^bearer\s+/i, "").trim().replace(/^sk-or-/i, "sk-or-");
}
function translateOpenRouterErrorToThai(status, rawMessage) {
  if (status === 401 || status === 403) {
    const reason = extractOpenRouterMessage(rawMessage);
    return "OpenRouter \u0E44\u0E21\u0E48\u0E22\u0E2D\u0E21\u0E23\u0E31\u0E1A API Key \u0E17\u0E35\u0E48\u0E15\u0E31\u0E49\u0E07\u0E44\u0E27\u0E49" + (reason ? ` (\u0E40\u0E2B\u0E15\u0E38\u0E1C\u0E25\u0E08\u0E32\u0E01 OpenRouter: ${reason})` : "") + " \u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E15\u0E23\u0E27\u0E08\u0E04\u0E35\u0E22\u0E4C\u0E44\u0E14\u0E49\u0E17\u0E35\u0E48\u0E2B\u0E19\u0E49\u0E32\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2192 \u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32\u0E23\u0E30\u0E1A\u0E1A \u2192 \u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E04\u0E35\u0E22\u0E4C OpenRouter";
  }
  if (status === 429) {
    return "\u0E23\u0E30\u0E1A\u0E1A OpenRouter \u0E21\u0E35\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E2B\u0E19\u0E32\u0E41\u0E19\u0E48\u0E19\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2A\u0E31\u0E01\u0E04\u0E23\u0E39\u0E48\u0E41\u0E25\u0E49\u0E27\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07";
  }
  if (status === 400) {
    return `\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E04\u0E33\u0E02\u0E2D\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 (${rawMessage || "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E15\u0E23\u0E27\u0E08\u0E2A\u0E2D\u0E1A\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E1F\u0E25\u0E4C\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E49\u0E19\u0E41\u0E1A\u0E1A"})`;
  }
  if (status >= 500) {
    return "\u0E40\u0E0B\u0E34\u0E23\u0E4C\u0E1F\u0E40\u0E27\u0E2D\u0E23\u0E4C\u0E42\u0E21\u0E40\u0E14\u0E25\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E31\u0E14\u0E02\u0E49\u0E2D\u0E07\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 (5xx) \u0E23\u0E30\u0E1A\u0E1A\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E43\u0E2B\u0E49\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34\u0E41\u0E25\u0E49\u0E27\u0E41\u0E15\u0E48\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07\u0E20\u0E32\u0E22\u0E2B\u0E25\u0E31\u0E07";
  }
  if (status === 200) {
    return "\u0E42\u0E21\u0E40\u0E14\u0E25\u0E2A\u0E48\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E27\u0E48\u0E32\u0E07\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32: \u0E16\u0E49\u0E32\u0E43\u0E0A\u0E49\u0E20\u0E32\u0E29\u0E32\u0E44\u0E17\u0E22\u0E01\u0E31\u0E1A Fish Audio S2.1 Pro (\u0E1F\u0E23\u0E35) \u0E15\u0E49\u0E2D\u0E07\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E08\u0E32\u0E01\u0E04\u0E25\u0E31\u0E07\u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E2D\u0E07\u0E09\u0E31\u0E19\u0E01\u0E48\u0E2D\u0E19 \u0E2B\u0E23\u0E37\u0E2D\u0E25\u0E2D\u0E07\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E42\u0E21\u0E40\u0E14\u0E25";
  }
  return `\u0E40\u0E01\u0E34\u0E14\u0E02\u0E49\u0E2D\u0E1C\u0E34\u0E14\u0E1E\u0E25\u0E32\u0E14\u0E43\u0E19\u0E01\u0E32\u0E23\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07 (\u0E23\u0E2B\u0E31\u0E2A ${status})${rawMessage ? `: ${rawMessage}` : ""}`;
}
function checkSlidingWindowRateLimit(timestamps, nowMs, limit = RATE_LIMIT_PER_MIN, windowMs = 6e4) {
  const cutoff = nowMs - windowMs;
  const recent = timestamps.filter((ts) => ts > cutoff);
  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1e3));
    return { allowed: false, updatedTimestamps: recent, retryAfterSec };
  }
  return { allowed: true, updatedTimestamps: [...recent, nowMs], retryAfterSec: 0 };
}

// server/api.ts
dotenv.config();
var OPENROUTER_SPEECH_URL = "https://openrouter.ai/api/v1/audio/speech";
var firebaseConfig = firebase_applet_config_default;
var userRateLimitBuckets = /* @__PURE__ */ new Map();
var globalRateLimitBucket = [];
var NonRetryableError = class extends Error {
};
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
var pcmOnlyModels = /* @__PURE__ */ new Set();
async function callOpenRouterTTS(params) {
  const apiKey = cleanApiKey(process.env.OPENROUTER_API_KEY);
  if (!apiKey) {
    throw new Error("\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 OPENROUTER_API_KEY \u0E43\u0E19 Secrets \u0E02\u0E2D\u0E07\u0E23\u0E30\u0E1A\u0E1A");
  }
  if (!apiKey.startsWith("sk-or-")) {
    throw new NonRetryableError(
      `\u0E04\u0E48\u0E32 OPENROUTER_API_KEY \u0E17\u0E35\u0E48\u0E15\u0E31\u0E49\u0E07\u0E44\u0E27\u0E49\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E04\u0E35\u0E22\u0E4C\u0E02\u0E2D\u0E07 OpenRouter (\u0E15\u0E49\u0E2D\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E49\u0E19\u0E14\u0E49\u0E27\u0E22 sk-or-v1- \u0E41\u0E15\u0E48\u0E04\u0E48\u0E32\u0E17\u0E35\u0E48\u0E15\u0E31\u0E49\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E49\u0E19\u0E14\u0E49\u0E27\u0E22 "${apiKey.slice(0, 4)}\u2026" \u0E22\u0E32\u0E27 ${apiKey.length} \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23) \u0E43\u0E2B\u0E49\u0E41\u0E01\u0E49\u0E04\u0E48\u0E32\u0E43\u0E19 Environment Variables / Secrets \u0E41\u0E25\u0E49\u0E27 deploy \u0E43\u0E2B\u0E21\u0E48`
    );
  }
  let responseFormat = pcmOnlyModels.has(params.openrouterModelId) ? "pcm" : "mp3";
  params = { ...params, text: toSpeakableText(params.text) };
  let body = buildOpenRouterSpeechBody({ ...params, responseFormat });
  let lastStatus = 500;
  let lastErrorText = "";
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(OPENROUTER_SPEECH_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.APP_URL || "http://localhost:3000",
          "X-Title": "zgen"
        },
        body: JSON.stringify(body)
      });
      lastStatus = response.status;
      if (!response.ok) {
        lastErrorText = await response.text().catch(() => "");
        if (responseFormat === "mp3" && needsPcmFallback(response.status, lastErrorText)) {
          pcmOnlyModels.add(params.openrouterModelId);
          responseFormat = "pcm";
          body = buildOpenRouterSpeechBody({ ...params, responseFormat });
          attempt--;
          continue;
        }
        if (shouldRetryOpenRouterResponse(response.status, 0) && attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        throw new NonRetryableError(translateOpenRouterErrorToThai(response.status, lastErrorText));
      }
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (shouldRetryOpenRouterResponse(response.status, buffer.byteLength)) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        throw new Error(translateOpenRouterErrorToThai(200));
      }
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("pcm") || responseFormat === "pcm") {
        const { rate, channels } = parsePcmContentType(contentType);
        return { buffer: Buffer.from(pcmToWav(buffer, rate, channels)), attempts: attempt, mimeType: "audio/wav" };
      }
      return { buffer, attempts: attempt, mimeType: "audio/mpeg" };
    } catch (error) {
      if (error instanceof NonRetryableError) throw error;
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(translateOpenRouterErrorToThai(lastStatus, lastErrorText));
    }
  }
  throw new Error(translateOpenRouterErrorToThai(lastStatus, lastErrorText));
}
async function verifyBearerToken(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  if (token.startsWith("sk_studio_")) {
    const keyHash = crypto2.createHash("sha256").update(token).digest("hex");
    return { type: "apiKey", keyHash, rawKey: token };
  }
  try {
    const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
    return {
      type: "firebase",
      uid: decoded.uid,
      email: decoded.email || "",
      emailVerified: Boolean(decoded.email_verified),
      idToken: token
    };
  } catch {
    return null;
  }
}
async function firestoreRestGetDoc(collectionPath, docId, idToken) {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/${collectionPath}/${docId}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` }
  });
  if (!res.ok) return null;
  return res.json();
}
function fromFirestoreValue(val) {
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("arrayValue" in val) {
    const values = val.arrayValue?.values || [];
    return values.map(fromFirestoreValue);
  }
  if ("mapValue" in val) {
    const fields = val.mapValue?.fields || {};
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}
function parseFirestoreDoc(docJson) {
  if (!docJson?.fields) return null;
  const out = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}
function createApiApp() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      hasOpenRouterKey: Boolean(cleanApiKey(process.env.OPENROUTER_API_KEY))
    });
  });
  app.get("/api/admin/key-status", async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult || authResult.type !== "firebase" || !authResult.emailVerified || !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: "\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    const key = cleanApiKey(process.env.OPENROUTER_API_KEY);
    if (!key) {
      res.json({ hasKey: false, valid: false, message: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 OPENROUTER_API_KEY \u0E43\u0E19 Secrets" });
      return;
    }
    const looksRight = key.startsWith("sk-or-");
    try {
      const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: `Bearer ${key}` } });
      const text = await r.text();
      if (!r.ok) {
        res.json({
          hasKey: true,
          valid: false,
          keyLength: key.length,
          looksRight,
          status: r.status,
          message: extractOpenRouterMessage(text) || `HTTP ${r.status}`
        });
        return;
      }
      const data = JSON.parse(text).data || {};
      res.json({
        hasKey: true,
        valid: true,
        keyLength: key.length,
        looksRight,
        label: data.label,
        limitRemaining: data.limit_remaining,
        freeModelDailyRequests: data.free_model_daily_requests
      });
    } catch (err) {
      res.json({ hasKey: true, valid: false, message: err instanceof Error ? err.message : "\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E15\u0E48\u0E2D OpenRouter \u0E44\u0E21\u0E48\u0E44\u0E14\u0E49" });
    }
  });
  app.get("/api/models", async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E15\u0E31\u0E27\u0E15\u0E19\u0E14\u0E49\u0E27\u0E22 Bearer Token \u0E2B\u0E23\u0E37\u0E2D API Key" });
      return;
    }
    if (authResult.type === "firebase") {
      try {
        const projectId = firebaseConfig.projectId;
        const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
        const queryUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery`;
        const qRes = await fetch(queryUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${authResult.idToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: "models" }],
              where: {
                fieldFilter: {
                  field: { fieldPath: "enabled" },
                  op: "EQUAL",
                  value: { booleanValue: true }
                }
              }
            }
          })
        });
        if (qRes.ok) {
          const rows = await qRes.json();
          const models = rows.map((r) => parseFirestoreDoc(r.document || null)).filter(Boolean).sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
          if (models.length > 0) {
            res.json({ models });
            return;
          }
        }
      } catch {
      }
    }
    res.json({ models: DEFAULT_MODELS });
  });
  app.get("/api/me", async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E15\u0E31\u0E27\u0E15\u0E19\u0E14\u0E49\u0E27\u0E22 Bearer Token \u0E2B\u0E23\u0E37\u0E2D API Key" });
      return;
    }
    if (authResult.type === "apiKey") {
      res.status(501).json({
        error: "\u0E01\u0E32\u0E23\u0E40\u0E23\u0E35\u0E22\u0E01\u0E14\u0E49\u0E27\u0E22 API Key \u0E42\u0E14\u0E22\u0E15\u0E23\u0E07\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A /api/me \u0E15\u0E49\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E1C\u0E48\u0E32\u0E19 Firebase Cloud Functions \u0E17\u0E35\u0E48 deploy \u0E41\u0E25\u0E49\u0E27 (\u0E14\u0E39\u0E04\u0E39\u0E48\u0E21\u0E37\u0E2D\u0E43\u0E19 README.md)"
      });
      return;
    }
    const docJson = await firestoreRestGetDoc("users", authResult.uid, authResult.idToken);
    const profile = parseFirestoreDoc(docJson);
    if (!profile) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49" });
      return;
    }
    res.json({ user: profile });
  });
  app.get("/api/history", async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E15\u0E31\u0E27\u0E15\u0E19\u0E14\u0E49\u0E27\u0E22 Bearer Token \u0E2B\u0E23\u0E37\u0E2D API Key" });
      return;
    }
    if (authResult.type === "apiKey") {
      res.status(501).json({
        error: "\u0E01\u0E32\u0E23\u0E40\u0E23\u0E35\u0E22\u0E01\u0E14\u0E49\u0E27\u0E22 API Key \u0E42\u0E14\u0E22\u0E15\u0E23\u0E07\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A /api/history \u0E15\u0E49\u0E2D\u0E07\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E1C\u0E48\u0E32\u0E19 Firebase Cloud Functions \u0E17\u0E35\u0E48 deploy \u0E41\u0E25\u0E49\u0E27"
      });
      return;
    }
    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
    const queryUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery`;
    const qRes = await fetch(queryUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authResult.idToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "generations" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "uid" },
              op: "EQUAL",
              value: { stringValue: authResult.uid }
            }
          },
          limit: 50
        }
      })
    });
    if (!qRes.ok) {
      res.json({ history: [] });
      return;
    }
    const rows = await qRes.json();
    const history = rows.map((r) => parseFirestoreDoc(r.document || null)).filter(Boolean);
    res.json({ history });
  });
  app.post("/api/generate", async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E48\u0E07 Bearer API Key \u0E17\u0E35\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
      return;
    }
    if (authResult.type === "apiKey") {
      res.status(501).json({
        error: "\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49 API Key \u0E20\u0E32\u0E22\u0E19\u0E2D\u0E01 (sk_studio_...) \u0E23\u0E2D\u0E07\u0E23\u0E31\u0E1A\u0E40\u0E15\u0E47\u0E21\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A\u0E1A\u0E19 Firebase Cloud Functions \u0E17\u0E35\u0E48 deploy \u0E41\u0E25\u0E49\u0E27 \u0E42\u0E1B\u0E23\u0E14\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 VITE_FUNCTIONS_BASE_URL \u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E23\u0E35\u0E22\u0E01 Endpoint \u0E02\u0E2D\u0E07 Cloud Functions"
      });
      return;
    }
    if (!authResult.emailVerified) {
      res.status(403).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E2D\u0E35\u0E40\u0E21\u0E25\u0E01\u0E48\u0E2D\u0E19\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19" });
      return;
    }
    const {
      modelId,
      model,
      text,
      voice,
      referenceAudioBase64,
      referenceText,
      isAdminTest
    } = req.body || {};
    if (typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07" });
      return;
    }
    const now = Date.now();
    const userCheck = checkSlidingWindowRateLimit(userRateLimitBuckets.get(authResult.uid) || [], now);
    const globalCheck = checkSlidingWindowRateLimit(globalRateLimitBucket, now, GLOBAL_RATE_LIMIT_PER_MIN);
    if (!userCheck.allowed || !globalCheck.allowed) {
      const scope = !userCheck.allowed ? "user" : "global";
      const retryAfterSec = Math.max(userCheck.retryAfterSec, globalCheck.retryAfterSec);
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({ error: rateLimitMessageThai(scope, retryAfterSec), retryAfterSec, scope });
      return;
    }
    userRateLimitBuckets.set(authResult.uid, userCheck.updatedTimestamps);
    globalRateLimitBucket = globalCheck.updatedTimestamps;
    const userDoc = parseFirestoreDoc(await firestoreRestGetDoc("users", authResult.uid, authResult.idToken));
    if (userDoc?.disabled === true) {
      res.status(403).json({ error: "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    const targetModelKey = String(modelId || model || "");
    let modelDoc = targetModelKey ? parseFirestoreDoc(await firestoreRestGetDoc("models", targetModelKey, authResult.idToken)) : null;
    if (!modelDoc) {
      const fallback = DEFAULT_MODELS.find(
        (m) => m.id === targetModelKey || m.openrouterModelId === targetModelKey
      ) || DEFAULT_MODELS[0];
      modelDoc = fallback;
    }
    const openrouterModelId = String(modelDoc.openrouterModelId || "");
    const maxChars = Number(modelDoc.maxChars || 2e3);
    const costPerChar = Number(modelDoc.costPerChar || 0);
    const enabled = Boolean(modelDoc.enabled ?? true);
    const supportsCloning = Boolean(modelDoc.supportsCloning ?? true);
    if (isAdminTest && !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: "\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19\u0E17\u0E35\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E42\u0E21\u0E40\u0E14\u0E25\u0E44\u0E14\u0E49" });
      return;
    }
    if (!enabled && !isAdminEmail(authResult.email)) {
      res.status(400).json({ error: "\u0E42\u0E21\u0E40\u0E14\u0E25\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    const chars = countChars(text.trim());
    if (chars > maxChars) {
      res.status(400).json({ error: `\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E40\u0E01\u0E34\u0E19\u0E01\u0E33\u0E2B\u0E19\u0E14 (${chars}/${maxChars} \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23)` });
      return;
    }
    if (referenceAudioBase64 && !supportsCloning) {
      res.status(400).json({ error: "\u0E42\u0E21\u0E40\u0E14\u0E25\u0E17\u0E35\u0E48\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E44\u0E21\u0E48\u0E23\u0E2D\u0E07\u0E23\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E42\u0E04\u0E25\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07" });
      return;
    }
    const unlimited = userDoc ? Boolean(userDoc.unlimited) : true;
    const tokenBalance = userDoc ? Number(userDoc.tokenBalance || 0) : 1e4;
    const cost = calculateGenerationCost(chars, costPerChar, unlimited);
    if (!unlimited && tokenBalance < cost) {
      res.status(402).json({
        error: `\u0E42\u0E17\u0E40\u0E04\u0E47\u0E19\u0E44\u0E21\u0E48\u0E40\u0E1E\u0E35\u0E22\u0E07\u0E1E\u0E2D (\u0E15\u0E49\u0E2D\u0E07\u0E43\u0E0A\u0E49 ${cost} \u0E42\u0E17\u0E40\u0E04\u0E47\u0E19 \u0E04\u0E07\u0E40\u0E2B\u0E25\u0E37\u0E2D ${tokenBalance} \u0E42\u0E17\u0E40\u0E04\u0E47\u0E19)`
      });
      return;
    }
    const startedAt = Date.now();
    try {
      const { buffer, attempts, mimeType } = await callOpenRouterTTS({
        openrouterModelId,
        text: text.trim(),
        voice: typeof voice === "string" ? voice : void 0,
        referenceAudioDataUrl: typeof referenceAudioBase64 === "string" ? referenceAudioBase64 : void 0,
        referenceText: typeof referenceText === "string" ? referenceText : void 0
      });
      const durationMs = Date.now() - startedAt;
      const audioBase64 = buffer.toString("base64");
      res.json({
        id: `gen_${Date.now().toString(36)}`,
        audioBase64,
        mimeType,
        byteLength: buffer.byteLength,
        chars,
        cost,
        durationMs,
        attempts
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E14\u0E49\u0E43\u0E19\u0E02\u0E13\u0E30\u0E19\u0E35\u0E49";
      res.status(502).json({
        error: message,
        durationMs: Date.now() - startedAt
      });
    }
  });
  return app;
}

// server/vercel.ts
var vercel_default = createApiApp();
export {
  vercel_default as default
};
