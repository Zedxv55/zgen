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
import crypto3 from "crypto";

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
var FREE_GLOBAL_RATE_LIMIT_PER_MIN = 60;
function rateLimitMessageThai(scope, retryAfterSec, globalLimit = GLOBAL_RATE_LIMIT_PER_MIN) {
  return scope === "global" ? `\u0E15\u0E34\u0E14\u0E25\u0E34\u0E21\u0E34\u0E15: \u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49\u0E21\u0E35\u0E01\u0E32\u0E23\u0E40\u0E08\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19\u0E04\u0E23\u0E1A ${globalLimit} \u0E04\u0E23\u0E31\u0E49\u0E07\u0E43\u0E19\u0E19\u0E32\u0E17\u0E35\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2D\u0E35\u0E01 ${retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E41\u0E25\u0E49\u0E27\u0E04\u0E48\u0E2D\u0E22\u0E40\u0E08\u0E19\u0E15\u0E48\u0E2D` : `\u0E15\u0E34\u0E14\u0E25\u0E34\u0E21\u0E34\u0E15: \u0E04\u0E38\u0E13\u0E40\u0E08\u0E19\u0E04\u0E23\u0E1A ${RATE_LIMIT_PER_MIN} \u0E04\u0E23\u0E31\u0E49\u0E07\u0E43\u0E19\u0E19\u0E32\u0E17\u0E35\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2D\u0E35\u0E01 ${retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E41\u0E25\u0E49\u0E27\u0E04\u0E48\u0E2D\u0E22\u0E40\u0E08\u0E19\u0E15\u0E48\u0E2D`;
}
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
  if (params.speed && params.speed !== 1) body.speed = params.speed;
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
    return "\u0E44\u0E14\u0E49\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E27\u0E48\u0E32\u0E07\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48 \u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07";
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

// server/freeTts.ts
import * as msEdgeModule from "msedge-tts";

// server/freeVoices.json
var freeVoices_default = {
  "th-01": { v: "th-TH-NiwatNeural", r: 0, p: 0, l: "th" },
  "th-02": { v: "en-US-EmmaMultilingualNeural", r: 8, p: 0, l: "th" },
  "th-03": { v: "th-TH-NiwatNeural", r: 10, p: -4, l: "th" },
  "th-04": { v: "pt-BR-ThalitaMultilingualNeural", r: -12, p: -6, l: "th" },
  "th-05": { v: "th-TH-NiwatNeural", r: -14, p: -8, l: "th" },
  "th-06": { v: "en-US-AvaMultilingualNeural", r: 14, p: 10, l: "th" },
  "th-07": { v: "th-TH-NiwatNeural", r: 16, p: 6, l: "th" },
  "th-08": { v: "en-US-AvaMultilingualNeural", r: 6, p: 40, l: "th" },
  "th-09": { v: "th-TH-NiwatNeural", r: -8, p: -25, l: "th" },
  "th-10": { v: "en-US-EmmaMultilingualNeural", r: -6, p: 0, l: "th" },
  "th-11": { v: "th-TH-NiwatNeural", r: -6, p: 0, l: "th" },
  "th-12": { v: "en-US-AvaMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-13": { v: "en-US-EmmaMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-14": { v: "pt-BR-ThalitaMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-15": { v: "en-AU-WilliamMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-16": { v: "en-US-BrianMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-17": { v: "en-US-AndrewMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-18": { v: "it-IT-GiuseppeMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-19": { v: "ko-KR-HyunsuMultilingualNeural", r: 0, p: 0, l: "th" },
  "th-20": { v: "en-US-AvaMultilingualNeural", r: -12, p: -4, l: "th" },
  "th-21": { v: "en-US-BrianMultilingualNeural", r: -12, p: -4, l: "th" },
  "th-22": { v: "en-US-EmmaMultilingualNeural", r: 10, p: 4, l: "th" },
  "th-23": { v: "en-US-AndrewMultilingualNeural", r: 10, p: 0, l: "th" },
  "w-af-za-adri": { v: "af-ZA-AdriNeural", r: 0, p: 0, l: "af" },
  "w-af-za-willem": { v: "af-ZA-WillemNeural", r: 0, p: 0, l: "af" },
  "w-sq-al-anila": { v: "sq-AL-AnilaNeural", r: 0, p: 0, l: "sq" },
  "w-sq-al-ilir": { v: "sq-AL-IlirNeural", r: 0, p: 0, l: "sq" },
  "w-am-et-ameha": { v: "am-ET-AmehaNeural", r: 0, p: 0, l: "am" },
  "w-am-et-mekdes": { v: "am-ET-MekdesNeural", r: 0, p: 0, l: "am" },
  "w-ar-dz-amina": { v: "ar-DZ-AminaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-dz-ismael": { v: "ar-DZ-IsmaelNeural", r: 0, p: 0, l: "ar" },
  "w-ar-bh-ali": { v: "ar-BH-AliNeural", r: 0, p: 0, l: "ar" },
  "w-ar-bh-laila": { v: "ar-BH-LailaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-eg-salma": { v: "ar-EG-SalmaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-eg-shakir": { v: "ar-EG-ShakirNeural", r: 0, p: 0, l: "ar" },
  "w-ar-iq-bassel": { v: "ar-IQ-BasselNeural", r: 0, p: 0, l: "ar" },
  "w-ar-iq-rana": { v: "ar-IQ-RanaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-jo-sana": { v: "ar-JO-SanaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-jo-taim": { v: "ar-JO-TaimNeural", r: 0, p: 0, l: "ar" },
  "w-ar-kw-fahed": { v: "ar-KW-FahedNeural", r: 0, p: 0, l: "ar" },
  "w-ar-kw-noura": { v: "ar-KW-NouraNeural", r: 0, p: 0, l: "ar" },
  "w-ar-lb-layla": { v: "ar-LB-LaylaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-lb-rami": { v: "ar-LB-RamiNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ly-iman": { v: "ar-LY-ImanNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ly-omar": { v: "ar-LY-OmarNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ma-jamal": { v: "ar-MA-JamalNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ma-mouna": { v: "ar-MA-MounaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-om-abdullah": { v: "ar-OM-AbdullahNeural", r: 0, p: 0, l: "ar" },
  "w-ar-om-aysha": { v: "ar-OM-AyshaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-qa-amal": { v: "ar-QA-AmalNeural", r: 0, p: 0, l: "ar" },
  "w-ar-qa-moaz": { v: "ar-QA-MoazNeural", r: 0, p: 0, l: "ar" },
  "w-ar-sa-hamed": { v: "ar-SA-HamedNeural", r: 0, p: 0, l: "ar" },
  "w-ar-sa-zariyah": { v: "ar-SA-ZariyahNeural", r: 0, p: 0, l: "ar" },
  "w-ar-sy-amany": { v: "ar-SY-AmanyNeural", r: 0, p: 0, l: "ar" },
  "w-ar-sy-laith": { v: "ar-SY-LaithNeural", r: 0, p: 0, l: "ar" },
  "w-ar-tn-hedi": { v: "ar-TN-HediNeural", r: 0, p: 0, l: "ar" },
  "w-ar-tn-reem": { v: "ar-TN-ReemNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ae-fatima": { v: "ar-AE-FatimaNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ae-hamdan": { v: "ar-AE-HamdanNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ye-maryam": { v: "ar-YE-MaryamNeural", r: 0, p: 0, l: "ar" },
  "w-ar-ye-saleh": { v: "ar-YE-SalehNeural", r: 0, p: 0, l: "ar" },
  "w-az-az-babek": { v: "az-AZ-BabekNeural", r: 0, p: 0, l: "az" },
  "w-az-az-banu": { v: "az-AZ-BanuNeural", r: 0, p: 0, l: "az" },
  "w-bn-bd-nabanita": { v: "bn-BD-NabanitaNeural", r: 0, p: 0, l: "bn" },
  "w-bn-bd-pradeep": { v: "bn-BD-PradeepNeural", r: 0, p: 0, l: "bn" },
  "w-bn-in-bashkar": { v: "bn-IN-BashkarNeural", r: 0, p: 0, l: "bn" },
  "w-bn-in-tanishaa": { v: "bn-IN-TanishaaNeural", r: 0, p: 0, l: "bn" },
  "w-bs-ba-vesna": { v: "bs-BA-VesnaNeural", r: 0, p: 0, l: "bs" },
  "w-bs-ba-goran": { v: "bs-BA-GoranNeural", r: 0, p: 0, l: "bs" },
  "w-bg-bg-borislav": { v: "bg-BG-BorislavNeural", r: 0, p: 0, l: "bg" },
  "w-bg-bg-kalina": { v: "bg-BG-KalinaNeural", r: 0, p: 0, l: "bg" },
  "w-my-mm-nilar": { v: "my-MM-NilarNeural", r: 0, p: 0, l: "my" },
  "w-my-mm-thiha": { v: "my-MM-ThihaNeural", r: 0, p: 0, l: "my" },
  "w-ca-es-enric": { v: "ca-ES-EnricNeural", r: 0, p: 0, l: "ca" },
  "w-ca-es-joana": { v: "ca-ES-JoanaNeural", r: 0, p: 0, l: "ca" },
  "w-zh-hk-hiugaai": { v: "zh-HK-HiuGaaiNeural", r: 0, p: 0, l: "zh" },
  "w-zh-hk-hiumaan": { v: "zh-HK-HiuMaanNeural", r: 0, p: 0, l: "zh" },
  "w-zh-hk-wanlung": { v: "zh-HK-WanLungNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-xiaoxiao": { v: "zh-CN-XiaoxiaoNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-xiaoyi": { v: "zh-CN-XiaoyiNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-yunjian": { v: "zh-CN-YunjianNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-yunxi": { v: "zh-CN-YunxiNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-yunxia": { v: "zh-CN-YunxiaNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-yunyang": { v: "zh-CN-YunyangNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-liaoning-xiaobei": { v: "zh-CN-liaoning-XiaobeiNeural", r: 0, p: 0, l: "zh" },
  "w-zh-tw-hsiaochen": { v: "zh-TW-HsiaoChenNeural", r: 0, p: 0, l: "zh" },
  "w-zh-tw-yunjhe": { v: "zh-TW-YunJheNeural", r: 0, p: 0, l: "zh" },
  "w-zh-tw-hsiaoyu": { v: "zh-TW-HsiaoYuNeural", r: 0, p: 0, l: "zh" },
  "w-zh-cn-shaanxi-xiaoni": { v: "zh-CN-shaanxi-XiaoniNeural", r: 0, p: 0, l: "zh" },
  "w-hr-hr-gabrijela": { v: "hr-HR-GabrijelaNeural", r: 0, p: 0, l: "hr" },
  "w-hr-hr-srecko": { v: "hr-HR-SreckoNeural", r: 0, p: 0, l: "hr" },
  "w-cs-cz-antonin": { v: "cs-CZ-AntoninNeural", r: 0, p: 0, l: "cs" },
  "w-cs-cz-vlasta": { v: "cs-CZ-VlastaNeural", r: 0, p: 0, l: "cs" },
  "w-da-dk-christel": { v: "da-DK-ChristelNeural", r: 0, p: 0, l: "da" },
  "w-da-dk-jeppe": { v: "da-DK-JeppeNeural", r: 0, p: 0, l: "da" },
  "w-nl-be-arnaud": { v: "nl-BE-ArnaudNeural", r: 0, p: 0, l: "nl" },
  "w-nl-be-dena": { v: "nl-BE-DenaNeural", r: 0, p: 0, l: "nl" },
  "w-nl-nl-colette": { v: "nl-NL-ColetteNeural", r: 0, p: 0, l: "nl" },
  "w-nl-nl-fenna": { v: "nl-NL-FennaNeural", r: 0, p: 0, l: "nl" },
  "w-nl-nl-maarten": { v: "nl-NL-MaartenNeural", r: 0, p: 0, l: "nl" },
  "w-en-au-william": { v: "en-AU-WilliamMultilingualNeural", r: 0, p: 0, l: "en" },
  "w-en-au-natasha": { v: "en-AU-NatashaNeural", r: 0, p: 0, l: "en" },
  "w-en-ca-clara": { v: "en-CA-ClaraNeural", r: 0, p: 0, l: "en" },
  "w-en-ca-liam": { v: "en-CA-LiamNeural", r: 0, p: 0, l: "en" },
  "w-en-hk-yan": { v: "en-HK-YanNeural", r: 0, p: 0, l: "en" },
  "w-en-hk-sam": { v: "en-HK-SamNeural", r: 0, p: 0, l: "en" },
  "w-en-in-neerja": { v: "en-IN-NeerjaExpressiveNeural", r: 0, p: 0, l: "en" },
  "w-en-in-neerja2": { v: "en-IN-NeerjaNeural", r: 0, p: 0, l: "en" },
  "w-en-in-prabhat": { v: "en-IN-PrabhatNeural", r: 0, p: 0, l: "en" },
  "w-en-ie-connor": { v: "en-IE-ConnorNeural", r: 0, p: 0, l: "en" },
  "w-en-ie-emily": { v: "en-IE-EmilyNeural", r: 0, p: 0, l: "en" },
  "w-en-ke-asilia": { v: "en-KE-AsiliaNeural", r: 0, p: 0, l: "en" },
  "w-en-ke-chilemba": { v: "en-KE-ChilembaNeural", r: 0, p: 0, l: "en" },
  "w-en-nz-mitchell": { v: "en-NZ-MitchellNeural", r: 0, p: 0, l: "en" },
  "w-en-nz-molly": { v: "en-NZ-MollyNeural", r: 0, p: 0, l: "en" },
  "w-en-ng-abeo": { v: "en-NG-AbeoNeural", r: 0, p: 0, l: "en" },
  "w-en-ng-ezinne": { v: "en-NG-EzinneNeural", r: 0, p: 0, l: "en" },
  "w-en-ph-james": { v: "en-PH-JamesNeural", r: 0, p: 0, l: "en" },
  "w-en-ph-rosa": { v: "en-PH-RosaNeural", r: 0, p: 0, l: "en" },
  "w-en-sg-luna": { v: "en-SG-LunaNeural", r: 0, p: 0, l: "en" },
  "w-en-sg-wayne": { v: "en-SG-WayneNeural", r: 0, p: 0, l: "en" },
  "w-en-za-leah": { v: "en-ZA-LeahNeural", r: 0, p: 0, l: "en" },
  "w-en-za-luke": { v: "en-ZA-LukeNeural", r: 0, p: 0, l: "en" },
  "w-en-tz-elimu": { v: "en-TZ-ElimuNeural", r: 0, p: 0, l: "en" },
  "w-en-tz-imani": { v: "en-TZ-ImaniNeural", r: 0, p: 0, l: "en" },
  "w-en-gb-libby": { v: "en-GB-LibbyNeural", r: 0, p: 0, l: "en" },
  "w-en-gb-maisie": { v: "en-GB-MaisieNeural", r: 0, p: 0, l: "en" },
  "w-en-gb-ryan": { v: "en-GB-RyanNeural", r: 0, p: 0, l: "en" },
  "w-en-gb-sonia": { v: "en-GB-SoniaNeural", r: 0, p: 0, l: "en" },
  "w-en-gb-thomas": { v: "en-GB-ThomasNeural", r: 0, p: 0, l: "en" },
  "w-en-us-ava": { v: "en-US-AvaNeural", r: 0, p: 0, l: "en" },
  "w-en-us-andrew": { v: "en-US-AndrewNeural", r: 0, p: 0, l: "en" },
  "w-en-us-emma": { v: "en-US-EmmaNeural", r: 0, p: 0, l: "en" },
  "w-en-us-brian": { v: "en-US-BrianNeural", r: 0, p: 0, l: "en" },
  "w-en-us-ana": { v: "en-US-AnaNeural", r: 0, p: 0, l: "en" },
  "w-en-us-andrew2": { v: "en-US-AndrewMultilingualNeural", r: 0, p: 0, l: "en" },
  "w-en-us-aria": { v: "en-US-AriaNeural", r: 0, p: 0, l: "en" },
  "w-en-us-ava2": { v: "en-US-AvaMultilingualNeural", r: 0, p: 0, l: "en" },
  "w-en-us-brian2": { v: "en-US-BrianMultilingualNeural", r: 0, p: 0, l: "en" },
  "w-en-us-christopher": { v: "en-US-ChristopherNeural", r: 0, p: 0, l: "en" },
  "w-en-us-emma2": { v: "en-US-EmmaMultilingualNeural", r: 0, p: 0, l: "en" },
  "w-en-us-eric": { v: "en-US-EricNeural", r: 0, p: 0, l: "en" },
  "w-en-us-guy": { v: "en-US-GuyNeural", r: 0, p: 0, l: "en" },
  "w-en-us-jenny": { v: "en-US-JennyNeural", r: 0, p: 0, l: "en" },
  "w-en-us-michelle": { v: "en-US-MichelleNeural", r: 0, p: 0, l: "en" },
  "w-en-us-roger": { v: "en-US-RogerNeural", r: 0, p: 0, l: "en" },
  "w-en-us-steffan": { v: "en-US-SteffanNeural", r: 0, p: 0, l: "en" },
  "w-et-ee-anu": { v: "et-EE-AnuNeural", r: 0, p: 0, l: "et" },
  "w-et-ee-kert": { v: "et-EE-KertNeural", r: 0, p: 0, l: "et" },
  "w-fil-ph-angelo": { v: "fil-PH-AngeloNeural", r: 0, p: 0, l: "fil" },
  "w-fil-ph-blessica": { v: "fil-PH-BlessicaNeural", r: 0, p: 0, l: "fil" },
  "w-fi-fi-harri": { v: "fi-FI-HarriNeural", r: 0, p: 0, l: "fi" },
  "w-fi-fi-noora": { v: "fi-FI-NooraNeural", r: 0, p: 0, l: "fi" },
  "w-fr-be-charline": { v: "fr-BE-CharlineNeural", r: 0, p: 0, l: "fr" },
  "w-fr-be-gerard": { v: "fr-BE-GerardNeural", r: 0, p: 0, l: "fr" },
  "w-fr-ca-thierry": { v: "fr-CA-ThierryNeural", r: 0, p: 0, l: "fr" },
  "w-fr-ca-antoine": { v: "fr-CA-AntoineNeural", r: 0, p: 0, l: "fr" },
  "w-fr-ca-jean": { v: "fr-CA-JeanNeural", r: 0, p: 0, l: "fr" },
  "w-fr-ca-sylvie": { v: "fr-CA-SylvieNeural", r: 0, p: 0, l: "fr" },
  "w-fr-fr-yvette": { v: "fr-FR-YvetteNeural", r: 0, p: 0, l: "fr" },
  "w-fr-fr-yves": { v: "fr-FR-YvesNeural", r: 0, p: 0, l: "fr" },
  "w-fr-ch-ariane": { v: "fr-CH-ArianeNeural", r: 0, p: 0, l: "fr" },
  "w-fr-ch-fabrice": { v: "fr-CH-FabriceNeural", r: 0, p: 0, l: "fr" },
  "w-gl-es-roi": { v: "gl-ES-RoiNeural", r: 0, p: 0, l: "gl" },
  "w-gl-es-sabela": { v: "gl-ES-SabelaNeural", r: 0, p: 0, l: "gl" },
  "w-ka-ge-eka": { v: "ka-GE-EkaNeural", r: 0, p: 0, l: "ka" },
  "w-ka-ge-giorgi": { v: "ka-GE-GiorgiNeural", r: 0, p: 0, l: "ka" },
  "w-de-at-ingrid": { v: "de-AT-IngridNeural", r: 0, p: 0, l: "de" },
  "w-de-at-jonas": { v: "de-AT-JonasNeural", r: 0, p: 0, l: "de" },
  "w-de-de-tanja": { v: "de-DE-TanjaNeural", r: 0, p: 0, l: "de" },
  "w-de-de-christoph": { v: "de-DE-ChristophNeural", r: 0, p: 0, l: "de" },
  "w-de-ch-jan": { v: "de-CH-JanNeural", r: 0, p: 0, l: "de" },
  "w-de-ch-leni": { v: "de-CH-LeniNeural", r: 0, p: 0, l: "de" },
  "w-el-gr-athina": { v: "el-GR-AthinaNeural", r: 0, p: 0, l: "el" },
  "w-el-gr-nestoras": { v: "el-GR-NestorasNeural", r: 0, p: 0, l: "el" },
  "w-gu-in-dhwani": { v: "gu-IN-DhwaniNeural", r: 0, p: 0, l: "gu" },
  "w-gu-in-niranjan": { v: "gu-IN-NiranjanNeural", r: 0, p: 0, l: "gu" },
  "w-he-il-avri": { v: "he-IL-AvriNeural", r: 0, p: 0, l: "he" },
  "w-he-il-hila": { v: "he-IL-HilaNeural", r: 0, p: 0, l: "he" },
  "w-hi-in-madhur": { v: "hi-IN-MadhurNeural", r: 0, p: 0, l: "hi" },
  "w-hi-in-swara": { v: "hi-IN-SwaraNeural", r: 0, p: 0, l: "hi" },
  "w-hu-hu-noemi": { v: "hu-HU-NoemiNeural", r: 0, p: 0, l: "hu" },
  "w-hu-hu-tamas": { v: "hu-HU-TamasNeural", r: 0, p: 0, l: "hu" },
  "w-is-is-gudrun": { v: "is-IS-GudrunNeural", r: 0, p: 0, l: "is" },
  "w-is-is-gunnar": { v: "is-IS-GunnarNeural", r: 0, p: 0, l: "is" },
  "w-id-id-ardi": { v: "id-ID-ArdiNeural", r: 0, p: 0, l: "id" },
  "w-id-id-gadis": { v: "id-ID-GadisNeural", r: 0, p: 0, l: "id" },
  "w-iu-latn-ca-siqiniq": { v: "iu-Latn-CA-SiqiniqNeural", r: 0, p: 0, l: "iu" },
  "w-iu-latn-ca-taqqiq": { v: "iu-Latn-CA-TaqqiqNeural", r: 0, p: 0, l: "iu" },
  "w-iu-cans-ca-siqiniq": { v: "iu-Cans-CA-SiqiniqNeural", r: 0, p: 0, l: "iu" },
  "w-iu-cans-ca-taqqiq": { v: "iu-Cans-CA-TaqqiqNeural", r: 0, p: 0, l: "iu" },
  "w-ga-ie-colm": { v: "ga-IE-ColmNeural", r: 0, p: 0, l: "ga" },
  "w-ga-ie-orla": { v: "ga-IE-OrlaNeural", r: 0, p: 0, l: "ga" },
  "w-it-it-giuseppe": { v: "it-IT-GiuseppeMultilingualNeural", r: 0, p: 0, l: "it" },
  "w-it-it-diego": { v: "it-IT-DiegoNeural", r: 0, p: 0, l: "it" },
  "w-it-it-elsa": { v: "it-IT-ElsaNeural", r: 0, p: 0, l: "it" },
  "w-it-it-isabella": { v: "it-IT-IsabellaNeural", r: 0, p: 0, l: "it" },
  "w-ja-jp-keita": { v: "ja-JP-KeitaNeural", r: 0, p: 0, l: "ja" },
  "w-ja-jp-nanami": { v: "ja-JP-NanamiNeural", r: 0, p: 0, l: "ja" },
  "w-jv-id-dimas": { v: "jv-ID-DimasNeural", r: 0, p: 0, l: "jv" },
  "w-jv-id-siti": { v: "jv-ID-SitiNeural", r: 0, p: 0, l: "jv" },
  "w-kn-in-gagan": { v: "kn-IN-GaganNeural", r: 0, p: 0, l: "kn" },
  "w-kn-in-sapna": { v: "kn-IN-SapnaNeural", r: 0, p: 0, l: "kn" },
  "w-kk-kz-aigul": { v: "kk-KZ-AigulNeural", r: 0, p: 0, l: "kk" },
  "w-kk-kz-daulet": { v: "kk-KZ-DauletNeural", r: 0, p: 0, l: "kk" },
  "w-km-kh-piseth": { v: "km-KH-PisethNeural", r: 0, p: 0, l: "km" },
  "w-km-kh-sreymom": { v: "km-KH-SreymomNeural", r: 0, p: 0, l: "km" },
  "w-ko-kr-hyunsu": { v: "ko-KR-HyunsuMultilingualNeural", r: 0, p: 0, l: "ko" },
  "w-ko-kr-injoon": { v: "ko-KR-InJoonNeural", r: 0, p: 0, l: "ko" },
  "w-ko-kr-sunhi": { v: "ko-KR-SunHiNeural", r: 0, p: 0, l: "ko" },
  "w-lo-la-chanthavong": { v: "lo-LA-ChanthavongNeural", r: 0, p: 0, l: "lo" },
  "w-lo-la-keomany": { v: "lo-LA-KeomanyNeural", r: 0, p: 0, l: "lo" },
  "w-lv-lv-everita": { v: "lv-LV-EveritaNeural", r: 0, p: 0, l: "lv" },
  "w-lv-lv-nils": { v: "lv-LV-NilsNeural", r: 0, p: 0, l: "lv" },
  "w-lt-lt-leonas": { v: "lt-LT-LeonasNeural", r: 0, p: 0, l: "lt" },
  "w-lt-lt-ona": { v: "lt-LT-OnaNeural", r: 0, p: 0, l: "lt" },
  "w-mk-mk-aleksandar": { v: "mk-MK-AleksandarNeural", r: 0, p: 0, l: "mk" },
  "w-mk-mk-marija": { v: "mk-MK-MarijaNeural", r: 0, p: 0, l: "mk" },
  "w-ms-my-osman": { v: "ms-MY-OsmanNeural", r: 0, p: 0, l: "ms" },
  "w-ms-my-yasmin": { v: "ms-MY-YasminNeural", r: 0, p: 0, l: "ms" },
  "w-ml-in-midhun": { v: "ml-IN-MidhunNeural", r: 0, p: 0, l: "ml" },
  "w-ml-in-sobhana": { v: "ml-IN-SobhanaNeural", r: 0, p: 0, l: "ml" },
  "w-mt-mt-grace": { v: "mt-MT-GraceNeural", r: 0, p: 0, l: "mt" },
  "w-mt-mt-joseph": { v: "mt-MT-JosephNeural", r: 0, p: 0, l: "mt" },
  "w-mr-in-aarohi": { v: "mr-IN-AarohiNeural", r: 0, p: 0, l: "mr" },
  "w-mr-in-manohar": { v: "mr-IN-ManoharNeural", r: 0, p: 0, l: "mr" },
  "w-mn-mn-bataa": { v: "mn-MN-BataaNeural", r: 0, p: 0, l: "mn" },
  "w-mn-mn-yesui": { v: "mn-MN-YesuiNeural", r: 0, p: 0, l: "mn" },
  "w-ne-np-hemkala": { v: "ne-NP-HemkalaNeural", r: 0, p: 0, l: "ne" },
  "w-ne-np-sagar": { v: "ne-NP-SagarNeural", r: 0, p: 0, l: "ne" },
  "w-nb-no-finn": { v: "nb-NO-FinnNeural", r: 0, p: 0, l: "nb" },
  "w-nb-no-pernille": { v: "nb-NO-PernilleNeural", r: 0, p: 0, l: "nb" },
  "w-ps-af-gulnawaz": { v: "ps-AF-GulNawazNeural", r: 0, p: 0, l: "ps" },
  "w-ps-af-latifa": { v: "ps-AF-LatifaNeural", r: 0, p: 0, l: "ps" },
  "w-fa-ir-dilara": { v: "fa-IR-DilaraNeural", r: 0, p: 0, l: "fa" },
  "w-fa-ir-farid": { v: "fa-IR-FaridNeural", r: 0, p: 0, l: "fa" },
  "w-pl-pl-marek": { v: "pl-PL-MarekNeural", r: 0, p: 0, l: "pl" },
  "w-pl-pl-zofia": { v: "pl-PL-ZofiaNeural", r: 0, p: 0, l: "pl" },
  "w-pt-br-thalita": { v: "pt-BR-ThalitaMultilingualNeural", r: 0, p: 0, l: "pt" },
  "w-pt-br-antonio": { v: "pt-BR-AntonioNeural", r: 0, p: 0, l: "pt" },
  "w-pt-br-francisca": { v: "pt-BR-FranciscaNeural", r: 0, p: 0, l: "pt" },
  "w-pt-pt-duarte": { v: "pt-PT-DuarteNeural", r: 0, p: 0, l: "pt" },
  "w-pt-pt-raquel": { v: "pt-PT-RaquelNeural", r: 0, p: 0, l: "pt" },
  "w-ro-ro-alina": { v: "ro-RO-AlinaNeural", r: 0, p: 0, l: "ro" },
  "w-ro-ro-emil": { v: "ro-RO-EmilNeural", r: 0, p: 0, l: "ro" },
  "w-ru-ru-dmitry": { v: "ru-RU-DmitryNeural", r: 0, p: 0, l: "ru" },
  "w-ru-ru-svetlana": { v: "ru-RU-SvetlanaNeural", r: 0, p: 0, l: "ru" },
  "w-sr-rs-nicholas": { v: "sr-RS-NicholasNeural", r: 0, p: 0, l: "sr" },
  "w-sr-rs-sophie": { v: "sr-RS-SophieNeural", r: 0, p: 0, l: "sr" },
  "w-si-lk-sameera": { v: "si-LK-SameeraNeural", r: 0, p: 0, l: "si" },
  "w-si-lk-thilini": { v: "si-LK-ThiliniNeural", r: 0, p: 0, l: "si" },
  "w-sk-sk-lukas": { v: "sk-SK-LukasNeural", r: 0, p: 0, l: "sk" },
  "w-sk-sk-viktoria": { v: "sk-SK-ViktoriaNeural", r: 0, p: 0, l: "sk" },
  "w-sl-si-petra": { v: "sl-SI-PetraNeural", r: 0, p: 0, l: "sl" },
  "w-sl-si-rok": { v: "sl-SI-RokNeural", r: 0, p: 0, l: "sl" },
  "w-so-so-muuse": { v: "so-SO-MuuseNeural", r: 0, p: 0, l: "so" },
  "w-so-so-ubax": { v: "so-SO-UbaxNeural", r: 0, p: 0, l: "so" },
  "w-es-ar-elena": { v: "es-AR-ElenaNeural", r: 0, p: 0, l: "es" },
  "w-es-es-ximena": { v: "es-ES-XimenaNeural", r: 0, p: 0, l: "es" },
  "w-es-ar-tomas": { v: "es-AR-TomasNeural", r: 0, p: 0, l: "es" },
  "w-es-bo-marcelo": { v: "es-BO-MarceloNeural", r: 0, p: 0, l: "es" },
  "w-es-bo-sofia": { v: "es-BO-SofiaNeural", r: 0, p: 0, l: "es" },
  "w-es-cl-catalina": { v: "es-CL-CatalinaNeural", r: 0, p: 0, l: "es" },
  "w-es-cl-lorenzo": { v: "es-CL-LorenzoNeural", r: 0, p: 0, l: "es" },
  "w-es-co-gonzalo": { v: "es-CO-GonzaloNeural", r: 0, p: 0, l: "es" },
  "w-es-co-salome": { v: "es-CO-SalomeNeural", r: 0, p: 0, l: "es" },
  "w-es-cr-juan": { v: "es-CR-JuanNeural", r: 0, p: 0, l: "es" },
  "w-es-cr-maria": { v: "es-CR-MariaNeural", r: 0, p: 0, l: "es" },
  "w-es-cu-belkys": { v: "es-CU-BelkysNeural", r: 0, p: 0, l: "es" },
  "w-es-cu-manuel": { v: "es-CU-ManuelNeural", r: 0, p: 0, l: "es" },
  "w-es-do-emilio": { v: "es-DO-EmilioNeural", r: 0, p: 0, l: "es" },
  "w-es-do-ramona": { v: "es-DO-RamonaNeural", r: 0, p: 0, l: "es" },
  "w-es-ec-andrea": { v: "es-EC-AndreaNeural", r: 0, p: 0, l: "es" },
  "w-es-ec-luis": { v: "es-EC-LuisNeural", r: 0, p: 0, l: "es" },
  "w-es-sv-lorena": { v: "es-SV-LorenaNeural", r: 0, p: 0, l: "es" },
  "w-es-sv-rodrigo": { v: "es-SV-RodrigoNeural", r: 0, p: 0, l: "es" },
  "w-es-gq-javier": { v: "es-GQ-JavierNeural", r: 0, p: 0, l: "es" },
  "w-es-gq-teresa": { v: "es-GQ-TeresaNeural", r: 0, p: 0, l: "es" },
  "w-es-gt-andres": { v: "es-GT-AndresNeural", r: 0, p: 0, l: "es" },
  "w-es-gt-marta": { v: "es-GT-MartaNeural", r: 0, p: 0, l: "es" },
  "w-es-hn-carlos": { v: "es-HN-CarlosNeural", r: 0, p: 0, l: "es" },
  "w-es-hn-karla": { v: "es-HN-KarlaNeural", r: 0, p: 0, l: "es" },
  "w-es-mx-dalia": { v: "es-MX-DaliaNeural", r: 0, p: 0, l: "es" },
  "w-es-mx-jorge": { v: "es-MX-JorgeNeural", r: 0, p: 0, l: "es" },
  "w-es-ni-federico": { v: "es-NI-FedericoNeural", r: 0, p: 0, l: "es" },
  "w-es-ni-yolanda": { v: "es-NI-YolandaNeural", r: 0, p: 0, l: "es" },
  "w-es-pa-margarita": { v: "es-PA-MargaritaNeural", r: 0, p: 0, l: "es" },
  "w-es-pa-roberto": { v: "es-PA-RobertoNeural", r: 0, p: 0, l: "es" },
  "w-es-py-mario": { v: "es-PY-MarioNeural", r: 0, p: 0, l: "es" },
  "w-es-py-tania": { v: "es-PY-TaniaNeural", r: 0, p: 0, l: "es" },
  "w-es-pe-alex": { v: "es-PE-AlexNeural", r: 0, p: 0, l: "es" },
  "w-es-pe-camila": { v: "es-PE-CamilaNeural", r: 0, p: 0, l: "es" },
  "w-es-pr-karina": { v: "es-PR-KarinaNeural", r: 0, p: 0, l: "es" },
  "w-es-pr-victor": { v: "es-PR-VictorNeural", r: 0, p: 0, l: "es" },
  "w-es-es-alvaro": { v: "es-ES-AlvaroNeural", r: 0, p: 0, l: "es" },
  "w-es-es-elvira": { v: "es-ES-ElviraNeural", r: 0, p: 0, l: "es" },
  "w-es-us-alonso": { v: "es-US-AlonsoNeural", r: 0, p: 0, l: "es" },
  "w-es-us-paloma": { v: "es-US-PalomaNeural", r: 0, p: 0, l: "es" },
  "w-es-uy-mateo": { v: "es-UY-MateoNeural", r: 0, p: 0, l: "es" },
  "w-es-uy-valentina": { v: "es-UY-ValentinaNeural", r: 0, p: 0, l: "es" },
  "w-es-ve-paola": { v: "es-VE-PaolaNeural", r: 0, p: 0, l: "es" },
  "w-es-ve-sebastian": { v: "es-VE-SebastianNeural", r: 0, p: 0, l: "es" },
  "w-su-id-jajang": { v: "su-ID-JajangNeural", r: 0, p: 0, l: "su" },
  "w-su-id-tuti": { v: "su-ID-TutiNeural", r: 0, p: 0, l: "su" },
  "w-sw-ke-rafiki": { v: "sw-KE-RafikiNeural", r: 0, p: 0, l: "sw" },
  "w-sw-ke-zuri": { v: "sw-KE-ZuriNeural", r: 0, p: 0, l: "sw" },
  "w-sw-tz-daudi": { v: "sw-TZ-DaudiNeural", r: 0, p: 0, l: "sw" },
  "w-sw-tz-rehema": { v: "sw-TZ-RehemaNeural", r: 0, p: 0, l: "sw" },
  "w-sv-se-mattias": { v: "sv-SE-MattiasNeural", r: 0, p: 0, l: "sv" },
  "w-sv-se-sofie": { v: "sv-SE-SofieNeural", r: 0, p: 0, l: "sv" },
  "w-ta-in-pallavi": { v: "ta-IN-PallaviNeural", r: 0, p: 0, l: "ta" },
  "w-ta-in-valluvar": { v: "ta-IN-ValluvarNeural", r: 0, p: 0, l: "ta" },
  "w-ta-my-kani": { v: "ta-MY-KaniNeural", r: 0, p: 0, l: "ta" },
  "w-ta-my-surya": { v: "ta-MY-SuryaNeural", r: 0, p: 0, l: "ta" },
  "w-ta-sg-anbu": { v: "ta-SG-AnbuNeural", r: 0, p: 0, l: "ta" },
  "w-ta-sg-venba": { v: "ta-SG-VenbaNeural", r: 0, p: 0, l: "ta" },
  "w-ta-lk-kumar": { v: "ta-LK-KumarNeural", r: 0, p: 0, l: "ta" },
  "w-ta-lk-saranya": { v: "ta-LK-SaranyaNeural", r: 0, p: 0, l: "ta" },
  "w-te-in-mohan": { v: "te-IN-MohanNeural", r: 0, p: 0, l: "te" },
  "w-te-in-shruti": { v: "te-IN-ShrutiNeural", r: 0, p: 0, l: "te" },
  "w-tr-tr-emel": { v: "tr-TR-EmelNeural", r: 0, p: 0, l: "tr" },
  "w-tr-tr-ahmet": { v: "tr-TR-AhmetNeural", r: 0, p: 0, l: "tr" },
  "w-uk-ua-ostap": { v: "uk-UA-OstapNeural", r: 0, p: 0, l: "uk" },
  "w-uk-ua-polina": { v: "uk-UA-PolinaNeural", r: 0, p: 0, l: "uk" },
  "w-ur-in-gul": { v: "ur-IN-GulNeural", r: 0, p: 0, l: "ur" },
  "w-ur-in-salman": { v: "ur-IN-SalmanNeural", r: 0, p: 0, l: "ur" },
  "w-ur-pk-asad": { v: "ur-PK-AsadNeural", r: 0, p: 0, l: "ur" },
  "w-ur-pk-uzma": { v: "ur-PK-UzmaNeural", r: 0, p: 0, l: "ur" },
  "w-uz-uz-madina": { v: "uz-UZ-MadinaNeural", r: 0, p: 0, l: "uz" },
  "w-uz-uz-sardor": { v: "uz-UZ-SardorNeural", r: 0, p: 0, l: "uz" },
  "w-vi-vn-hoaimy": { v: "vi-VN-HoaiMyNeural", r: 0, p: 0, l: "vi" },
  "w-vi-vn-namminh": { v: "vi-VN-NamMinhNeural", r: 0, p: 0, l: "vi" },
  "w-cy-gb-aled": { v: "cy-GB-AledNeural", r: 0, p: 0, l: "cy" },
  "w-cy-gb-nia": { v: "cy-GB-NiaNeural", r: 0, p: 0, l: "cy" },
  "w-zu-za-thando": { v: "zu-ZA-ThandoNeural", r: 0, p: 0, l: "zu" },
  "w-zu-za-themba": { v: "zu-ZA-ThembaNeural", r: 0, p: 0, l: "zu" }
};

// server/freeTts.ts
var { MsEdgeTTS, OUTPUT_FORMAT } = msEdgeModule.default ?? msEdgeModule;
var VOICES = freeVoices_default;
function isFreeVoice(id) {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(VOICES, id);
}
function prepareFreeText(text) {
  return text.replace(/\[[a-z][a-z ,'-]{1,40}\]/gi, " ").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/\s+/g, " ").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
var signed = (n) => n >= 0 ? `+${n}` : String(n);
var clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
async function synthesizeFree({ voiceId, text, speed = 1, pitch = 0 }) {
  const voice = VOICES[voiceId];
  const rate = clamp(Math.round((1 + voice.r / 100) * clamp(speed, 0.5, 2) * 100 - 100), -60, 120);
  const hz = clamp(Math.round(voice.p + clamp(pitch, -30, 30)), -60, 60);
  const input = prepareFreeText(text);
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 500 * attempt));
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 8e3, synthesisTimeoutMs: 12e3 });
    try {
      await tts.setMetadata(voice.v, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(input, { rate: `${signed(rate)}%`, pitch: `${signed(hz)}Hz` });
      const chunks = [];
      for await (const c of audioStream) chunks.push(c);
      const audio = Buffer.concat(chunks);
      if (audio.length > 1e3) return audio;
      lastError = new Error("empty audio");
    } catch (err) {
      lastError = err;
    } finally {
      tts.close();
    }
  }
  throw lastError;
}
var SAMPLES = {
  th: "\u0E2A\u0E27\u0E31\u0E2A\u0E14\u0E35 \u0E19\u0E35\u0E48\u0E04\u0E37\u0E2D\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E08\u0E32\u0E01\u0E0B\u0E35\u0E40\u0E08\u0E19 \u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E41\u0E25\u0E49\u0E27",
  en: "Hello! This is a sample voice from zee gen, ready to tell your story.",
  zh: "\u4F60\u597D\uFF0C\u8FD9\u662F\u4E00\u6BB5\u793A\u4F8B\u8BED\u97F3\u3002",
  ja: "\u3053\u3093\u306B\u3061\u306F\u3002\u3053\u308C\u306F\u97F3\u58F0\u306E\u30B5\u30F3\u30D7\u30EB\u3067\u3059\u3002",
  ko: "\uC548\uB155\uD558\uC138\uC694. \uC774\uAC83\uC740 \uC0D8\uD50C \uC74C\uC131\uC785\uB2C8\uB2E4.",
  vi: "Xin ch\xE0o, \u0111\xE2y l\xE0 gi\u1ECDng n\xF3i m\u1EABu.",
  id: "Halo, ini adalah contoh suara.",
  ms: "Helo, ini ialah contoh suara.",
  fr: "Bonjour, ceci est un exemple de voix.",
  de: "Hallo, das ist eine H\xF6rprobe.",
  es: "Hola, esta es una voz de muestra.",
  pt: "Ol\xE1, esta \xE9 uma voz de exemplo.",
  it: "Ciao, questa \xE8 una voce di esempio.",
  ru: "\u0417\u0434\u0440\u0430\u0432\u0441\u0442\u0432\u0443\u0439\u0442\u0435, \u044D\u0442\u043E \u043F\u0440\u0438\u043C\u0435\u0440 \u0433\u043E\u043B\u043E\u0441\u0430.",
  ar: "\u0645\u0631\u062D\u0628\u0627\u060C \u0647\u0630\u0647 \u0639\u064A\u0646\u0629 \u0645\u0646 \u0627\u0644\u0635\u0648\u062A.",
  hi: "\u0928\u092E\u0938\u094D\u0924\u0947, \u092F\u0939 \u090F\u0915 \u0928\u092E\u0942\u0928\u093E \u0906\u0935\u093E\u091C\u093C \u0939\u0948\u0964",
  lo: "\u0EAA\u0EB0\u0E9A\u0EB2\u0E8D\u0E94\u0EB5 \u0E99\u0EB5\u0EC9\u0EC1\u0EA1\u0EC8\u0E99\u0EAA\u0EBD\u0E87\u0E95\u0EBB\u0EA7\u0EA2\u0EC8\u0EB2\u0E87",
  km: "\u179F\u17BD\u179F\u17D2\u178F\u17B8 \u1793\u17C1\u17C7\u1787\u17B6\u179F\u17C6\u17A1\u17C1\u1784\u1782\u17C6\u179A\u17BC\u17D4",
  my: "\u1019\u1004\u103A\u1039\u1002\u101C\u102C\u1015\u102B\u104B \u1012\u102B\u1000 \u1014\u1019\u1030\u1014\u102C\u1021\u101E\u1036\u1015\u102B\u104B"
};
var previewCache = /* @__PURE__ */ new Map();
async function freeVoicePreview(voiceId) {
  const hit = previewCache.get(voiceId);
  if (hit) return hit;
  const audio = await synthesizeFree({ voiceId, text: SAMPLES[VOICES[voiceId].l] || "1, 2, 3, 4, 5" });
  if (previewCache.size >= 80) previewCache.delete(previewCache.keys().next().value);
  previewCache.set(voiceId, audio);
  return audio;
}

// server/versions.ts
import crypto2 from "crypto";
var ENGINE_FREE = "free-tts";
var DEFAULT_ENGINES = {
  "zgen-v1": "fish-audio/s3-pro:free",
  "zgen-free": ENGINE_FREE
};
function isValidEngine(engine) {
  return engine === ENGINE_FREE || engine.length <= 90 && /^[a-z0-9~][\w.-]*\/[\w.-]+(:[\w.-]+)?$/i.test(engine);
}
function sealKey(secret) {
  return crypto2.createHash("sha256").update(`zgen-model-seal:${secret}`).digest();
}
function sealEngine(engine, secret) {
  const iv = crypto2.randomBytes(12);
  const cipher = crypto2.createCipheriv("aes-256-gcm", sealKey(secret), iv);
  const data = Buffer.concat([cipher.update(engine, "utf8"), cipher.final()]);
  return `z1.${Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url")}`;
}
function openEngine(stored, secret) {
  if (!stored.startsWith("z1.")) return isValidEngine(stored) ? stored : null;
  try {
    const raw = Buffer.from(stored.slice(3), "base64url");
    const d = crypto2.createDecipheriv("aes-256-gcm", sealKey(secret), raw.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(raw.subarray(12, 28));
    const engine = Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
    return isValidEngine(engine) ? engine : null;
  } catch {
    return null;
  }
}
function resolveVersion(id, enabledDocs, secret) {
  const configured = enabledDocs.some((d) => d.id.startsWith("zgen-"));
  const doc = enabledDocs.find((d) => d.id === id);
  if (doc) {
    const engine = openEngine(doc.openrouterModelId, secret) || DEFAULT_ENGINES[id];
    return engine ? { displayName: doc.displayName, engine, maxChars: doc.maxChars || 2e3, costPerChar: doc.costPerChar || 0 } : null;
  }
  if (!configured && DEFAULT_ENGINES[id]) {
    return { displayName: id === "zgen-free" ? "zgen free" : "zgen v1", engine: DEFAULT_ENGINES[id], maxChars: 2e3, costPerChar: 0 };
  }
  return null;
}

// server/api.ts
dotenv.config();
var OPENROUTER_SPEECH_URL = "https://openrouter.ai/api/v1/audio/speech";
var firebaseConfig = firebase_applet_config_default;
var userRateLimitBuckets = /* @__PURE__ */ new Map();
var globalRateLimitBucket = [];
var freeUserBuckets = /* @__PURE__ */ new Map();
var freeGlobalBucket = [];
var previewBucket = [];
var modelSecret = () => process.env.MODEL_SECRET?.trim() || cleanApiKey(process.env.OPENROUTER_API_KEY) || "zgen-dev";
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
    const keyHash = crypto3.createHash("sha256").update(token).digest("hex");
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
async function fetchEnabledModelDocs(idToken) {
  try {
    const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
    const r = await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${databaseId}/documents:runQuery`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: "models" }],
            where: { fieldFilter: { field: { fieldPath: "enabled" }, op: "EQUAL", value: { booleanValue: true } } }
          }
        })
      }
    );
    if (!r.ok) return [];
    const rows = await r.json();
    return rows.map((x) => parseFirestoreDoc(x.document || null)).filter((x) => Boolean(x?.id)).sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
  } catch {
    return [];
  }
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
    const docs = authResult.type === "firebase" ? await fetchEnabledModelDocs(authResult.idToken) : [];
    const ids = docs.some((d) => d.id.startsWith("zgen-")) ? docs.filter((d) => d.id.startsWith("zgen-")).map((d) => d.id) : Object.keys(DEFAULT_ENGINES);
    const models = ids.flatMap((id) => {
      const v = resolveVersion(id, docs, modelSecret());
      return v ? [{ id, displayName: v.displayName, maxChars: v.maxChars, costPerChar: v.costPerChar }] : [];
    });
    res.json({ models });
  });
  app.get("/api/voice-preview/:id", async (req, res) => {
    const id = req.params.id;
    if (!isFreeVoice(id)) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E19\u0E35\u0E49" });
      return;
    }
    const check = checkSlidingWindowRateLimit(previewBucket, Date.now(), 120);
    if (!check.allowed) {
      res.setHeader("Retry-After", String(check.retryAfterSec));
      res.status(429).json({ error: "\u0E21\u0E35\u0E04\u0E19\u0E1F\u0E31\u0E07\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E40\u0E22\u0E2D\u0E30 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07" });
      return;
    }
    previewBucket = check.updatedTimestamps;
    try {
      const audio = await freeVoicePreview(id);
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=2592000");
      res.end(audio);
    } catch {
      res.status(502).json({ error: "\u0E42\u0E2B\u0E25\u0E14\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08" });
    }
  });
  app.post("/api/admin/engines", async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult || authResult.type !== "firebase" || !authResult.emailVerified || !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: "\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    const { seal, open } = req.body || {};
    if (typeof seal === "string") {
      const engine = seal.trim();
      if (!isValidEngine(engine)) {
        res.status(400).json({ error: "\u0E0A\u0E37\u0E48\u0E2D\u0E42\u0E21\u0E40\u0E14\u0E25\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 \u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07: \u0E1C\u0E39\u0E49\u0E43\u0E2B\u0E49\u0E1A\u0E23\u0E34\u0E01\u0E32\u0E23/\u0E0A\u0E37\u0E48\u0E2D\u0E42\u0E21\u0E40\u0E14\u0E25:free" });
        return;
      }
      res.json({ sealed: sealEngine(engine, modelSecret()) });
      return;
    }
    const items = Array.isArray(open) ? open.slice(0, 100) : [];
    const engines = {};
    for (const it of items) {
      const id = String(it.id || "");
      const value = String(it.value || "");
      const opened = openEngine(value, modelSecret());
      engines[id] = { engine: opened || DEFAULT_ENGINES[id] || "", broken: !opened && value.startsWith("z1.") };
    }
    res.json({ engines, freeEngine: ENGINE_FREE, secretSet: Boolean(process.env.MODEL_SECRET?.trim()) });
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
    const { modelId, model, text, voice, referenceAudioBase64, referenceText, isAdminTest, speed, pitch } = req.body || {};
    const isAdmin = isAdminEmail(authResult.email);
    if (typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07" });
      return;
    }
    if (isAdminTest && !isAdmin) {
      res.status(403).json({ error: "\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19\u0E17\u0E35\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E42\u0E21\u0E40\u0E14\u0E25\u0E44\u0E14\u0E49" });
      return;
    }
    const targetModelKey = String(modelId || model || "zgen-v1");
    const [docs, userDocJson] = await Promise.all([
      fetchEnabledModelDocs(authResult.idToken),
      firestoreRestGetDoc("users", authResult.uid, authResult.idToken)
    ]);
    const userDoc = parseFirestoreDoc(userDocJson);
    if (userDoc?.disabled === true) {
      res.status(403).json({ error: "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    let version = resolveVersion(targetModelKey, docs, modelSecret());
    if (!version && isAdminTest) {
      const d = parseFirestoreDoc(await firestoreRestGetDoc("models", targetModelKey, authResult.idToken));
      if (d) version = resolveVersion(targetModelKey, [d], modelSecret());
    }
    if (!version) {
      res.status(400).json({ error: "\u0E23\u0E38\u0E48\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E19\u0E35\u0E49\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E2B\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E35\u0E40\u0E1F\u0E23\u0E0A\u0E2B\u0E19\u0E49\u0E32\u0E41\u0E25\u0E49\u0E27\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E23\u0E38\u0E48\u0E19\u0E43\u0E2B\u0E21\u0E48" });
      return;
    }
    const free = version.engine === ENGINE_FREE;
    const now = Date.now();
    const buckets = free ? freeUserBuckets : userRateLimitBuckets;
    const globalLimit = free ? FREE_GLOBAL_RATE_LIMIT_PER_MIN : GLOBAL_RATE_LIMIT_PER_MIN;
    const userCheck = checkSlidingWindowRateLimit(buckets.get(authResult.uid) || [], now);
    const globalCheck = checkSlidingWindowRateLimit(free ? freeGlobalBucket : globalRateLimitBucket, now, globalLimit);
    if (!userCheck.allowed || !globalCheck.allowed) {
      const scope = !userCheck.allowed ? "user" : "global";
      const retryAfterSec = Math.max(userCheck.retryAfterSec, globalCheck.retryAfterSec);
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({ error: rateLimitMessageThai(scope, retryAfterSec, globalLimit), retryAfterSec, scope });
      return;
    }
    buckets.set(authResult.uid, userCheck.updatedTimestamps);
    if (free) freeGlobalBucket = globalCheck.updatedTimestamps;
    else globalRateLimitBucket = globalCheck.updatedTimestamps;
    const chars = countChars(text.trim());
    if (chars > version.maxChars) {
      res.status(400).json({ error: `\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E40\u0E01\u0E34\u0E19\u0E01\u0E33\u0E2B\u0E19\u0E14 (${chars}/${version.maxChars} \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23)` });
      return;
    }
    const voiceId = isAdminTest && !voice ? "th-01" : voice;
    if (free) {
      if (referenceAudioBase64) {
        res.status(400).json({ error: "zgen free \u0E42\u0E04\u0E25\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E40\u0E1B\u0E47\u0E19 zgen v1" });
        return;
      }
      if (!isFreeVoice(voiceId)) {
        res.status(400).json({ error: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E19\u0E35\u0E49\u0E43\u0E0A\u0E49\u0E01\u0E31\u0E1A zgen free \u0E44\u0E21\u0E48\u0E44\u0E14\u0E49 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E43\u0E2B\u0E21\u0E48" });
        return;
      }
      if (!prepareFreeText(text)) {
        res.status(400).json({ error: "zgen free \u0E44\u0E21\u0E48\u0E2D\u0E48\u0E32\u0E19\u0E41\u0E17\u0E47\u0E01\u0E2D\u0E32\u0E23\u0E21\u0E13\u0E4C \u0E01\u0E23\u0E38\u0E13\u0E32\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E40\u0E1E\u0E34\u0E48\u0E21" });
        return;
      }
    }
    const unlimited = userDoc ? Boolean(userDoc.unlimited) : true;
    const tokenBalance = userDoc ? Number(userDoc.tokenBalance || 0) : 1e4;
    const cost = calculateGenerationCost(chars, version.costPerChar, unlimited);
    if (!unlimited && tokenBalance < cost) {
      res.status(402).json({
        error: `\u0E42\u0E17\u0E40\u0E04\u0E47\u0E19\u0E44\u0E21\u0E48\u0E40\u0E1E\u0E35\u0E22\u0E07\u0E1E\u0E2D (\u0E15\u0E49\u0E2D\u0E07\u0E43\u0E0A\u0E49 ${cost} \u0E42\u0E17\u0E40\u0E04\u0E47\u0E19 \u0E04\u0E07\u0E40\u0E2B\u0E25\u0E37\u0E2D ${tokenBalance} \u0E42\u0E17\u0E40\u0E04\u0E47\u0E19)`
      });
      return;
    }
    const safeSpeed = Math.min(2, Math.max(0.5, Number(speed) || 1));
    const startedAt = Date.now();
    try {
      const { buffer, mimeType } = free ? {
        buffer: await synthesizeFree({
          voiceId,
          text: toSpeakableText(text.trim()),
          speed: safeSpeed,
          pitch: Number(pitch) || 0
        }),
        mimeType: "audio/mpeg"
      } : await callOpenRouterTTS({
        openrouterModelId: version.engine,
        text: text.trim(),
        voice: typeof voice === "string" && !isFreeVoice(voice) ? voice : void 0,
        referenceAudioDataUrl: typeof referenceAudioBase64 === "string" ? referenceAudioBase64 : void 0,
        referenceText: typeof referenceText === "string" ? referenceText : void 0,
        speed: safeSpeed
      });
      res.json({
        id: `gen_${Date.now().toString(36)}${crypto3.randomBytes(3).toString("hex")}`,
        audioBase64: buffer.toString("base64"),
        mimeType,
        byteLength: buffer.byteLength,
        chars,
        cost,
        durationMs: Date.now() - startedAt
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`[generate] ${targetModelKey}: ${detail}`);
      res.status(502).json({
        error: isAdmin ? detail : "\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07 \u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07/\u0E23\u0E38\u0E48\u0E19",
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
