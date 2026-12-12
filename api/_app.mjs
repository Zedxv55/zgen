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
function rateLimitMessageThai(scope, retryAfterSec, limit = scope === "global" ? GLOBAL_RATE_LIMIT_PER_MIN : RATE_LIMIT_PER_MIN) {
  return scope === "global" ? `\u0E15\u0E34\u0E14\u0E25\u0E34\u0E21\u0E34\u0E15: \u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49\u0E21\u0E35\u0E01\u0E32\u0E23\u0E40\u0E08\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19\u0E04\u0E23\u0E1A ${limit} \u0E04\u0E23\u0E31\u0E49\u0E07\u0E43\u0E19\u0E19\u0E32\u0E17\u0E35\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2D\u0E35\u0E01 ${retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E41\u0E25\u0E49\u0E27\u0E04\u0E48\u0E2D\u0E22\u0E40\u0E08\u0E19\u0E15\u0E48\u0E2D` : `\u0E15\u0E34\u0E14\u0E25\u0E34\u0E21\u0E34\u0E15: \u0E04\u0E38\u0E13\u0E40\u0E08\u0E19\u0E04\u0E23\u0E1A ${limit} \u0E04\u0E23\u0E31\u0E49\u0E07\u0E43\u0E19\u0E19\u0E32\u0E17\u0E35\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2D\u0E35\u0E01 ${retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E41\u0E25\u0E49\u0E27\u0E04\u0E48\u0E2D\u0E22\u0E40\u0E08\u0E19\u0E15\u0E48\u0E2D`;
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

// server/apiKeys.ts
var API_KEY_PATTERN = /^sk_studio_[a-f0-9]{48}$/;
var CACHE_MS = 3e4;
var cache = /* @__PURE__ */ new Map();
async function checkApiKey(keyHash, docsUrl, fetcher = fetch, now = Date.now()) {
  const hit2 = cache.get(keyHash);
  if (hit2 && hit2.until > now) return { ok: true, uid: hit2.uid };
  const down = hit2 && now - hit2.until < 432e5 ? { ok: true, uid: hit2.uid } : { ok: false, status: 503, error: "\u0E15\u0E23\u0E27\u0E08\u0E04\u0E35\u0E22\u0E4C\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07" };
  let res;
  try {
    res = await fetcher(`${docsUrl}/keyLookup/${keyHash}`);
  } catch {
    return down;
  }
  if (res.status === 429 || res.status >= 500) return down;
  const uid = res.ok ? (await res.json()).fields?.uid?.stringValue : void 0;
  if (!uid) {
    cache.delete(keyHash);
    return {
      ok: false,
      status: 401,
      error: "\u0E04\u0E35\u0E22\u0E4C\u0E19\u0E35\u0E49\u0E43\u0E0A\u0E49\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49 \u0E2D\u0E32\u0E08\u0E16\u0E39\u0E01\u0E25\u0E1A \u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A \u0E2B\u0E23\u0E37\u0E2D\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 \u0E43\u0E2B\u0E49\u0E40\u0E08\u0E49\u0E32\u0E02\u0E2D\u0E07\u0E04\u0E35\u0E22\u0E4C\u0E25\u0E47\u0E2D\u0E01\u0E2D\u0E34\u0E19\u0E41\u0E25\u0E49\u0E27\u0E40\u0E1B\u0E34\u0E14\u0E2B\u0E19\u0E49\u0E32 /developers \u0E1A\u0E19\u0E40\u0E27\u0E47\u0E1A 1 \u0E04\u0E23\u0E31\u0E49\u0E07 \u0E08\u0E32\u0E01\u0E19\u0E31\u0E49\u0E19\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48"
    };
  }
  if (cache.size > 5e3) cache.clear();
  cache.set(keyHash, { uid, until: now + CACHE_MS });
  return { ok: true, uid };
}
async function logApiUsage(docsUrl, use) {
  try {
    const res = await fetch(`${docsUrl}:commit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(2500),
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `${docsUrl.slice(docsUrl.indexOf("projects/"))}/apiUsage/${use.id}`,
              fields: {
                uid: { stringValue: use.uid },
                key: { stringValue: use.keyHash },
                model: { stringValue: use.model },
                chars: { integerValue: String(use.chars) }
              }
            },
            updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
            currentDocument: { exists: false }
          }
        ]
      })
    });
    if (!res.ok) console.error(`[api-usage] \u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 HTTP ${res.status}`);
  } catch (e) {
    console.error(`[api-usage] ${e instanceof Error ? e.message : e}`);
  }
}

// server/apiVoices.ts
import fs from "fs/promises";
import path from "path";

// src/data/freeVoices.json
var freeVoices_default = [
  { id: "th-01", name: "\u0E18\u0E35\u0E23\u0E4C", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general", "education"], desc: "\u0E2A\u0E38\u0E20\u0E32\u0E1E \u0E1F\u0E31\u0E07\u0E2A\u0E1A\u0E32\u0E22 \u0E43\u0E0A\u0E49\u0E44\u0E14\u0E49\u0E17\u0E38\u0E01\u0E07\u0E32\u0E19", thai: true },
  { id: "th-02", name: "\u0E13\u0E34\u0E0A\u0E32", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["news"], desc: "\u0E01\u0E23\u0E30\u0E0A\u0E31\u0E1A \u0E41\u0E1A\u0E1A\u0E1C\u0E39\u0E49\u0E1B\u0E23\u0E30\u0E01\u0E32\u0E28\u0E02\u0E48\u0E32\u0E27", thai: true },
  { id: "th-03", name: "\u0E01\u0E27\u0E34\u0E19", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["news"], desc: "\u0E2B\u0E19\u0E31\u0E01\u0E41\u0E19\u0E48\u0E19 \u0E41\u0E1A\u0E1A\u0E2D\u0E48\u0E32\u0E19\u0E02\u0E48\u0E32\u0E27", thai: true },
  { id: "th-04", name: "\u0E25\u0E25\u0E34\u0E19", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["story"], desc: "\u0E0A\u0E49\u0E32 \u0E25\u0E30\u0E21\u0E38\u0E19 \u0E40\u0E25\u0E48\u0E32\u0E19\u0E34\u0E17\u0E32\u0E19", thai: true },
  { id: "th-05", name: "\u0E1B\u0E01\u0E23\u0E13\u0E4C", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["story"], desc: "\u0E17\u0E38\u0E49\u0E21 \u0E0A\u0E49\u0E32 \u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E25\u0E36\u0E01\u0E25\u0E31\u0E1A", thai: true },
  { id: "th-06", name: "\u0E43\u0E1A\u0E40\u0E1F\u0E34\u0E23\u0E4C\u0E19", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["social", "ads"], desc: "\u0E2A\u0E14\u0E43\u0E2A \u0E40\u0E23\u0E47\u0E27 \u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E04\u0E25\u0E34\u0E1B\u0E2A\u0E31\u0E49\u0E19", thai: true },
  { id: "th-07", name: "\u0E40\u0E08\u0E15\u0E19\u0E4C", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["social", "ads"], desc: "\u0E04\u0E36\u0E01\u0E04\u0E31\u0E01 \u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E04\u0E25\u0E34\u0E1B\u0E2A\u0E31\u0E49\u0E19", thai: true },
  { id: "th-08", name: "\u0E21\u0E30\u0E25\u0E34", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["character"], desc: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E25\u0E47\u0E01 \u0E41\u0E1A\u0E1A\u0E40\u0E14\u0E47\u0E01\u0E43\u0E19\u0E01\u0E32\u0E23\u0E4C\u0E15\u0E39\u0E19", thai: true },
  { id: "th-09", name: "\u0E01\u0E49\u0E2D\u0E07", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["character"], desc: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E48\u0E33 \u0E41\u0E1A\u0E1A\u0E22\u0E31\u0E01\u0E29\u0E4C\u0E2B\u0E23\u0E37\u0E2D\u0E15\u0E31\u0E27\u0E23\u0E49\u0E32\u0E22", thai: true },
  { id: "th-10", name: "\u0E04\u0E23\u0E39\u0E41\u0E1E\u0E23", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["education"], desc: "\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E0A\u0E49\u0E32\u0E25\u0E07 \u0E40\u0E2B\u0E21\u0E32\u0E30\u0E01\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E2A\u0E2D\u0E19", thai: true },
  { id: "th-11", name: "\u0E04\u0E23\u0E39\u0E20\u0E39\u0E21\u0E34", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["education"], desc: "\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E0A\u0E49\u0E32\u0E25\u0E07 \u0E40\u0E2B\u0E21\u0E32\u0E30\u0E01\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E2A\u0E2D\u0E19", thai: true },
  { id: "th-12", name: "\u0E40\u0E2D\u0E27\u0E32", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general", "social"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-13", name: "\u0E40\u0E2D\u0E47\u0E21\u0E21\u0E48\u0E32", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general", "education"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-14", name: "\u0E17\u0E32\u0E25\u0E34\u0E15\u0E32", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general", "social"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-15", name: "\u0E27\u0E34\u0E25\u0E40\u0E25\u0E35\u0E22\u0E21", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-16", name: "\u0E44\u0E1A\u0E23\u0E2D\u0E31\u0E19", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general", "social"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-17", name: "\u0E41\u0E2D\u0E19\u0E14\u0E23\u0E39\u0E27\u0E4C", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general", "education"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-18", name: "\u0E08\u0E39\u0E40\u0E0B\u0E1B\u0E40\u0E1B", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-19", name: "\u0E2E\u0E22\u0E2D\u0E19\u0E0B\u0E39", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["general"], desc: "\u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-20", name: "\u0E40\u0E2D\u0E27\u0E32 \u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["story"], desc: "\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E0A\u0E49\u0E32\u0E46 \u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-21", name: "\u0E44\u0E1A\u0E23\u0E2D\u0E31\u0E19 \u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["story"], desc: "\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E0A\u0E49\u0E32\u0E46 \u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-22", name: "\u0E40\u0E2D\u0E47\u0E21\u0E21\u0E48\u0E32 \u0E42\u0E06\u0E29\u0E13\u0E32", gender: "f", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["ads"], desc: "\u0E01\u0E23\u0E30\u0E09\u0E31\u0E1A\u0E01\u0E23\u0E30\u0E40\u0E09\u0E07 \u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "th-23", name: "\u0E41\u0E2D\u0E19\u0E14\u0E23\u0E39\u0E27\u0E4C \u0E42\u0E06\u0E29\u0E13\u0E32", gender: "m", lang: "th", langName: "\u0E44\u0E17\u0E22", region: "", cats: ["ads"], desc: "\u0E01\u0E23\u0E30\u0E09\u0E31\u0E1A\u0E01\u0E23\u0E30\u0E40\u0E09\u0E07 \u0E2A\u0E33\u0E40\u0E19\u0E35\u0E22\u0E07\u0E15\u0E48\u0E32\u0E07\u0E0A\u0E32\u0E15\u0E34 \u0E1E\u0E39\u0E14\u0E44\u0E14\u0E49\u0E2B\u0E25\u0E32\u0E22\u0E20\u0E32\u0E29\u0E32", thai: true },
  { id: "w-af-za-adri", name: "Adri", gender: "f", lang: "af", langName: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E19\u0E2A\u0E4C", region: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false },
  { id: "w-af-za-willem", name: "Willem", gender: "m", lang: "af", langName: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E19\u0E2A\u0E4C", region: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false },
  { id: "w-sq-al-anila", name: "Anila", gender: "f", lang: "sq", langName: "\u0E41\u0E2D\u0E25\u0E40\u0E1A\u0E40\u0E19\u0E35\u0E22", region: "\u0E41\u0E2D\u0E25\u0E40\u0E1A\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sq-al-ilir", name: "Ilir", gender: "m", lang: "sq", langName: "\u0E41\u0E2D\u0E25\u0E40\u0E1A\u0E40\u0E19\u0E35\u0E22", region: "\u0E41\u0E2D\u0E25\u0E40\u0E1A\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-am-et-ameha", name: "Ameha", gender: "m", lang: "am", langName: "\u0E2D\u0E31\u0E21\u0E2E\u0E32\u0E23\u0E32", region: "\u0E40\u0E2D\u0E18\u0E34\u0E42\u0E2D\u0E40\u0E1B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-am-et-mekdes", name: "Mekdes", gender: "f", lang: "am", langName: "\u0E2D\u0E31\u0E21\u0E2E\u0E32\u0E23\u0E32", region: "\u0E40\u0E2D\u0E18\u0E34\u0E42\u0E2D\u0E40\u0E1B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-dz-amina", name: "Amina", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E41\u0E2D\u0E25\u0E08\u0E35\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-dz-ismael", name: "Ismael", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E41\u0E2D\u0E25\u0E08\u0E35\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-bh-ali", name: "Ali", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E1A\u0E32\u0E2B\u0E4C\u0E40\u0E23\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-bh-laila", name: "Laila", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E1A\u0E32\u0E2B\u0E4C\u0E40\u0E23\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-eg-salma", name: "Salma", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E2D\u0E35\u0E22\u0E34\u0E1B\u0E15\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-eg-shakir", name: "Shakir", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E2D\u0E35\u0E22\u0E34\u0E1B\u0E15\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-iq-bassel", name: "Bassel", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E2D\u0E34\u0E23\u0E31\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-iq-rana", name: "Rana", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E2D\u0E34\u0E23\u0E31\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-jo-sana", name: "Sana", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E08\u0E2D\u0E23\u0E4C\u0E41\u0E14\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-jo-taim", name: "Taim", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E08\u0E2D\u0E23\u0E4C\u0E41\u0E14\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-kw-fahed", name: "Fahed", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E04\u0E39\u0E40\u0E27\u0E15", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-kw-noura", name: "Noura", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E04\u0E39\u0E40\u0E27\u0E15", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-lb-layla", name: "Layla", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E40\u0E25\u0E1A\u0E32\u0E19\u0E2D\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-lb-rami", name: "Rami", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E40\u0E25\u0E1A\u0E32\u0E19\u0E2D\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ly-iman", name: "Iman", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E25\u0E34\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ly-omar", name: "Omar", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E25\u0E34\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ma-jamal", name: "Jamal", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E42\u0E21\u0E23\u0E47\u0E2D\u0E01\u0E42\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ma-mouna", name: "Mouna", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E42\u0E21\u0E23\u0E47\u0E2D\u0E01\u0E42\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-om-abdullah", name: "Abdullah", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E42\u0E2D\u0E21\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-om-aysha", name: "Aysha", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E42\u0E2D\u0E21\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-qa-amal", name: "Amal", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E01\u0E32\u0E15\u0E32\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-qa-moaz", name: "Moaz", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E01\u0E32\u0E15\u0E32\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-sa-hamed", name: "Hamed", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E0B\u0E32\u0E2D\u0E38\u0E14\u0E35\u0E2D\u0E32\u0E23\u0E30\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-sa-zariyah", name: "Zariyah", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E0B\u0E32\u0E2D\u0E38\u0E14\u0E35\u0E2D\u0E32\u0E23\u0E30\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-sy-amany", name: "Amany", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E0B\u0E35\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-sy-laith", name: "Laith", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E0B\u0E35\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-tn-hedi", name: "Hedi", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E15\u0E39\u0E19\u0E34\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-tn-reem", name: "Reem", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E15\u0E39\u0E19\u0E34\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ae-fatima", name: "Fatima", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A\u0E40\u0E2D\u0E21\u0E34\u0E40\u0E23\u0E15\u0E2A\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ae-hamdan", name: "Hamdan", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A\u0E40\u0E2D\u0E21\u0E34\u0E40\u0E23\u0E15\u0E2A\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ye-maryam", name: "Maryam", gender: "f", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E40\u0E22\u0E40\u0E21\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ar-ye-saleh", name: "Saleh", gender: "m", lang: "ar", langName: "\u0E2D\u0E32\u0E2B\u0E23\u0E31\u0E1A", region: "\u0E40\u0E22\u0E40\u0E21\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-az-az-babek", name: "Babek", gender: "m", lang: "az", langName: "\u0E2D\u0E32\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E44\u0E1A\u0E08\u0E32\u0E19", region: "\u0E2D\u0E32\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E44\u0E1A\u0E08\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-az-az-banu", name: "Banu", gender: "f", lang: "az", langName: "\u0E2D\u0E32\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E44\u0E1A\u0E08\u0E32\u0E19", region: "\u0E2D\u0E32\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E44\u0E1A\u0E08\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-bn-bd-nabanita", name: "Nabanita", gender: "f", lang: "bn", langName: "\u0E1A\u0E31\u0E07\u0E01\u0E25\u0E32", region: "\u0E1A\u0E31\u0E07\u0E01\u0E25\u0E32\u0E40\u0E17\u0E28", cats: ["general"], desc: "", thai: false },
  { id: "w-bn-bd-pradeep", name: "Pradeep", gender: "m", lang: "bn", langName: "\u0E1A\u0E31\u0E07\u0E01\u0E25\u0E32", region: "\u0E1A\u0E31\u0E07\u0E01\u0E25\u0E32\u0E40\u0E17\u0E28", cats: ["general"], desc: "", thai: false },
  { id: "w-bn-in-bashkar", name: "Bashkar", gender: "m", lang: "bn", langName: "\u0E1A\u0E31\u0E07\u0E01\u0E25\u0E32", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-bn-in-tanishaa", name: "Tanishaa", gender: "f", lang: "bn", langName: "\u0E1A\u0E31\u0E07\u0E01\u0E25\u0E32", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-bs-ba-vesna", name: "Vesna", gender: "f", lang: "bs", langName: "\u0E1A\u0E2D\u0E2A\u0E40\u0E19\u0E35\u0E22", region: "\u0E1A\u0E2D\u0E2A\u0E40\u0E19\u0E35\u0E22\u0E41\u0E25\u0E30\u0E40\u0E2E\u0E2D\u0E23\u0E4C\u0E40\u0E0B\u0E42\u0E01\u0E27\u0E35\u0E19\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-bs-ba-goran", name: "Goran", gender: "m", lang: "bs", langName: "\u0E1A\u0E2D\u0E2A\u0E40\u0E19\u0E35\u0E22", region: "\u0E1A\u0E2D\u0E2A\u0E40\u0E19\u0E35\u0E22\u0E41\u0E25\u0E30\u0E40\u0E2E\u0E2D\u0E23\u0E4C\u0E40\u0E0B\u0E42\u0E01\u0E27\u0E35\u0E19\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-bg-bg-borislav", name: "Borislav", gender: "m", lang: "bg", langName: "\u0E1A\u0E31\u0E25\u0E41\u0E01\u0E40\u0E23\u0E35\u0E22", region: "\u0E1A\u0E31\u0E25\u0E41\u0E01\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-bg-bg-kalina", name: "Kalina", gender: "f", lang: "bg", langName: "\u0E1A\u0E31\u0E25\u0E41\u0E01\u0E40\u0E23\u0E35\u0E22", region: "\u0E1A\u0E31\u0E25\u0E41\u0E01\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-my-mm-nilar", name: "Nilar", gender: "f", lang: "my", langName: "\u0E1E\u0E21\u0E48\u0E32", region: "\u0E40\u0E21\u0E35\u0E22\u0E19\u0E21\u0E32 (\u0E1E\u0E21\u0E48\u0E32)", cats: ["general"], desc: "", thai: false },
  { id: "w-my-mm-thiha", name: "Thiha", gender: "m", lang: "my", langName: "\u0E1E\u0E21\u0E48\u0E32", region: "\u0E40\u0E21\u0E35\u0E22\u0E19\u0E21\u0E32 (\u0E1E\u0E21\u0E48\u0E32)", cats: ["general"], desc: "", thai: false },
  { id: "w-ca-es-enric", name: "Enric", gender: "m", lang: "ca", langName: "\u0E04\u0E32\u0E15\u0E32\u0E25\u0E31\u0E19", region: "\u0E2A\u0E40\u0E1B\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ca-es-joana", name: "Joana", gender: "f", lang: "ca", langName: "\u0E04\u0E32\u0E15\u0E32\u0E25\u0E31\u0E19", region: "\u0E2A\u0E40\u0E1B\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-hk-hiugaai", name: "HiuGaai", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E40\u0E02\u0E15\u0E1B\u0E01\u0E04\u0E23\u0E2D\u0E07\u0E1E\u0E34\u0E40\u0E28\u0E29\u0E2E\u0E48\u0E2D\u0E07\u0E01\u0E07\u0E41\u0E2B\u0E48\u0E07\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E23\u0E31\u0E10\u0E1B\u0E23\u0E30\u0E0A\u0E32\u0E0A\u0E19\u0E08\u0E35\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-hk-hiumaan", name: "HiuMaan", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E40\u0E02\u0E15\u0E1B\u0E01\u0E04\u0E23\u0E2D\u0E07\u0E1E\u0E34\u0E40\u0E28\u0E29\u0E2E\u0E48\u0E2D\u0E07\u0E01\u0E07\u0E41\u0E2B\u0E48\u0E07\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E23\u0E31\u0E10\u0E1B\u0E23\u0E30\u0E0A\u0E32\u0E0A\u0E19\u0E08\u0E35\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-hk-wanlung", name: "WanLung", gender: "m", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E40\u0E02\u0E15\u0E1B\u0E01\u0E04\u0E23\u0E2D\u0E07\u0E1E\u0E34\u0E40\u0E28\u0E29\u0E2E\u0E48\u0E2D\u0E07\u0E01\u0E07\u0E41\u0E2B\u0E48\u0E07\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E23\u0E31\u0E10\u0E1B\u0E23\u0E30\u0E0A\u0E32\u0E0A\u0E19\u0E08\u0E35\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-cn-xiaoxiao", name: "Xiaoxiao", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-zh-cn-xiaoyi", name: "Xiaoyi", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["character", "story"], desc: "", thai: false },
  { id: "w-zh-cn-yunjian", name: "Yunjian", gender: "m", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-zh-cn-yunxi", name: "Yunxi", gender: "m", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["story"], desc: "", thai: false },
  { id: "w-zh-cn-yunxia", name: "Yunxia", gender: "m", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["character", "story"], desc: "", thai: false },
  { id: "w-zh-cn-yunyang", name: "Yunyang", gender: "m", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["news"], desc: "", thai: false },
  { id: "w-zh-cn-liaoning-xiaobei", name: "Xiaobei", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-tw-hsiaochen", name: "HsiaoChen", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E44\u0E15\u0E49\u0E2B\u0E27\u0E31\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-tw-yunjhe", name: "YunJhe", gender: "m", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E44\u0E15\u0E49\u0E2B\u0E27\u0E31\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-tw-hsiaoyu", name: "HsiaoYu", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E44\u0E15\u0E49\u0E2B\u0E27\u0E31\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-zh-cn-shaanxi-xiaoni", name: "Xiaoni", gender: "f", lang: "zh", langName: "\u0E08\u0E35\u0E19", region: "\u0E08\u0E35\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-hr-hr-gabrijela", name: "Gabrijela", gender: "f", lang: "hr", langName: "\u0E42\u0E04\u0E23\u0E40\u0E2D\u0E40\u0E0A\u0E35\u0E22", region: "\u0E42\u0E04\u0E23\u0E40\u0E2D\u0E40\u0E0A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-hr-hr-srecko", name: "Srecko", gender: "m", lang: "hr", langName: "\u0E42\u0E04\u0E23\u0E40\u0E2D\u0E40\u0E0A\u0E35\u0E22", region: "\u0E42\u0E04\u0E23\u0E40\u0E2D\u0E40\u0E0A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-cs-cz-antonin", name: "Antonin", gender: "m", lang: "cs", langName: "\u0E40\u0E0A\u0E47\u0E01", region: "\u0E40\u0E0A\u0E47\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-cs-cz-vlasta", name: "Vlasta", gender: "f", lang: "cs", langName: "\u0E40\u0E0A\u0E47\u0E01", region: "\u0E40\u0E0A\u0E47\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-da-dk-christel", name: "Christel", gender: "f", lang: "da", langName: "\u0E40\u0E14\u0E19\u0E21\u0E32\u0E23\u0E4C\u0E01", region: "\u0E40\u0E14\u0E19\u0E21\u0E32\u0E23\u0E4C\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-da-dk-jeppe", name: "Jeppe", gender: "m", lang: "da", langName: "\u0E40\u0E14\u0E19\u0E21\u0E32\u0E23\u0E4C\u0E01", region: "\u0E40\u0E14\u0E19\u0E21\u0E32\u0E23\u0E4C\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-nl-be-arnaud", name: "Arnaud", gender: "m", lang: "nl", langName: "\u0E14\u0E31\u0E15\u0E0A\u0E4C", region: "\u0E40\u0E1A\u0E25\u0E40\u0E22\u0E35\u0E22\u0E21", cats: ["general"], desc: "", thai: false },
  { id: "w-nl-be-dena", name: "Dena", gender: "f", lang: "nl", langName: "\u0E14\u0E31\u0E15\u0E0A\u0E4C", region: "\u0E40\u0E1A\u0E25\u0E40\u0E22\u0E35\u0E22\u0E21", cats: ["general"], desc: "", thai: false },
  { id: "w-nl-nl-colette", name: "Colette", gender: "f", lang: "nl", langName: "\u0E14\u0E31\u0E15\u0E0A\u0E4C", region: "\u0E40\u0E19\u0E40\u0E18\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-nl-nl-fenna", name: "Fenna", gender: "f", lang: "nl", langName: "\u0E14\u0E31\u0E15\u0E0A\u0E4C", region: "\u0E40\u0E19\u0E40\u0E18\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-nl-nl-maarten", name: "Maarten", gender: "m", lang: "nl", langName: "\u0E14\u0E31\u0E15\u0E0A\u0E4C", region: "\u0E40\u0E19\u0E40\u0E18\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-au-william", name: "William", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2D\u0E2D\u0E2A\u0E40\u0E15\u0E23\u0E40\u0E25\u0E35\u0E22", cats: ["general"], desc: "", thai: true },
  { id: "w-en-au-natasha", name: "Natasha", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2D\u0E2D\u0E2A\u0E40\u0E15\u0E23\u0E40\u0E25\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ca-clara", name: "Clara", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ca-liam", name: "Liam", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-en-hk-yan", name: "Yan", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E40\u0E02\u0E15\u0E1B\u0E01\u0E04\u0E23\u0E2D\u0E07\u0E1E\u0E34\u0E40\u0E28\u0E29\u0E2E\u0E48\u0E2D\u0E07\u0E01\u0E07\u0E41\u0E2B\u0E48\u0E07\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E23\u0E31\u0E10\u0E1B\u0E23\u0E30\u0E0A\u0E32\u0E0A\u0E19\u0E08\u0E35\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-en-hk-sam", name: "Sam", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E40\u0E02\u0E15\u0E1B\u0E01\u0E04\u0E23\u0E2D\u0E07\u0E1E\u0E34\u0E40\u0E28\u0E29\u0E2E\u0E48\u0E2D\u0E07\u0E01\u0E07\u0E41\u0E2B\u0E48\u0E07\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E23\u0E31\u0E10\u0E1B\u0E23\u0E30\u0E0A\u0E32\u0E0A\u0E19\u0E08\u0E35\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-en-in-neerja", name: "Neerja", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-in-neerja2", name: "Neerja", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-in-prabhat", name: "Prabhat", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ie-connor", name: "Connor", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E44\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ie-emily", name: "Emily", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E44\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ke-asilia", name: "Asilia", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E40\u0E04\u0E19\u0E22\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ke-chilemba", name: "Chilemba", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E40\u0E04\u0E19\u0E22\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-en-nz-mitchell", name: "Mitchell", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E19\u0E34\u0E27\u0E0B\u0E35\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-nz-molly", name: "Molly", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E19\u0E34\u0E27\u0E0B\u0E35\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ng-abeo", name: "Abeo", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E44\u0E19\u0E08\u0E35\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ng-ezinne", name: "Ezinne", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E44\u0E19\u0E08\u0E35\u0E40\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ph-james", name: "James", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E1F\u0E34\u0E25\u0E34\u0E1B\u0E1B\u0E34\u0E19\u0E2A\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-ph-rosa", name: "Rosa", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E1F\u0E34\u0E25\u0E34\u0E1B\u0E1B\u0E34\u0E19\u0E2A\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-sg-luna", name: "Luna", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E34\u0E07\u0E04\u0E42\u0E1B\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-sg-wayne", name: "Wayne", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E34\u0E07\u0E04\u0E42\u0E1B\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-en-za-leah", name: "Leah", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false },
  { id: "w-en-za-luke", name: "Luke", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false },
  { id: "w-en-tz-elimu", name: "Elimu", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E41\u0E17\u0E19\u0E0B\u0E32\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-tz-imani", name: "Imani", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E41\u0E17\u0E19\u0E0B\u0E32\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-en-gb-libby", name: "Libby", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E32\u0E0A\u0E2D\u0E32\u0E13\u0E32\u0E08\u0E31\u0E01\u0E23", cats: ["general"], desc: "", thai: false },
  { id: "w-en-gb-maisie", name: "Maisie", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E32\u0E0A\u0E2D\u0E32\u0E13\u0E32\u0E08\u0E31\u0E01\u0E23", cats: ["general"], desc: "", thai: false },
  { id: "w-en-gb-ryan", name: "Ryan", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E32\u0E0A\u0E2D\u0E32\u0E13\u0E32\u0E08\u0E31\u0E01\u0E23", cats: ["general"], desc: "", thai: false },
  { id: "w-en-gb-sonia", name: "Sonia", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E32\u0E0A\u0E2D\u0E32\u0E13\u0E32\u0E08\u0E31\u0E01\u0E23", cats: ["general"], desc: "", thai: false },
  { id: "w-en-gb-thomas", name: "Thomas", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E32\u0E0A\u0E2D\u0E32\u0E13\u0E32\u0E08\u0E31\u0E01\u0E23", cats: ["general"], desc: "", thai: false },
  { id: "w-en-us-ava", name: "Ava", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: false },
  { id: "w-en-us-andrew", name: "Andrew", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: false },
  { id: "w-en-us-emma", name: "Emma", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: false },
  { id: "w-en-us-brian", name: "Brian", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: false },
  { id: "w-en-us-ana", name: "Ana", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["character", "social"], desc: "", thai: false },
  { id: "w-en-us-andrew2", name: "Andrew", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: true },
  { id: "w-en-us-aria", name: "Aria", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-en-us-ava2", name: "Ava", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: true },
  { id: "w-en-us-brian2", name: "Brian", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: true },
  { id: "w-en-us-christopher", name: "Christopher", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-en-us-emma2", name: "Emma", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["social", "general"], desc: "", thai: true },
  { id: "w-en-us-eric", name: "Eric", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-en-us-guy", name: "Guy", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-en-us-jenny", name: "Jenny", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-en-us-michelle", name: "Michelle", gender: "f", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-en-us-roger", name: "Roger", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-en-us-steffan", name: "Steffan", gender: "m", lang: "en", langName: "\u0E2D\u0E31\u0E07\u0E01\u0E24\u0E29", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["news", "story"], desc: "", thai: false },
  { id: "w-et-ee-anu", name: "Anu", gender: "f", lang: "et", langName: "\u0E40\u0E2D\u0E2A\u0E42\u0E15\u0E40\u0E19\u0E35\u0E22", region: "\u0E40\u0E2D\u0E2A\u0E42\u0E15\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-et-ee-kert", name: "Kert", gender: "m", lang: "et", langName: "\u0E40\u0E2D\u0E2A\u0E42\u0E15\u0E40\u0E19\u0E35\u0E22", region: "\u0E40\u0E2D\u0E2A\u0E42\u0E15\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-fil-ph-angelo", name: "Angelo", gender: "m", lang: "fil", langName: "\u0E1F\u0E34\u0E25\u0E34\u0E1B\u0E1B\u0E34\u0E19\u0E2A\u0E4C", region: "\u0E1F\u0E34\u0E25\u0E34\u0E1B\u0E1B\u0E34\u0E19\u0E2A\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-fil-ph-blessica", name: "Blessica", gender: "f", lang: "fil", langName: "\u0E1F\u0E34\u0E25\u0E34\u0E1B\u0E1B\u0E34\u0E19\u0E2A\u0E4C", region: "\u0E1F\u0E34\u0E25\u0E34\u0E1B\u0E1B\u0E34\u0E19\u0E2A\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-fi-fi-harri", name: "Harri", gender: "m", lang: "fi", langName: "\u0E1F\u0E34\u0E19\u0E41\u0E25\u0E19\u0E14\u0E4C", region: "\u0E1F\u0E34\u0E19\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-fi-fi-noora", name: "Noora", gender: "f", lang: "fi", langName: "\u0E1F\u0E34\u0E19\u0E41\u0E25\u0E19\u0E14\u0E4C", region: "\u0E1F\u0E34\u0E19\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-be-charline", name: "Charline", gender: "f", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E40\u0E1A\u0E25\u0E40\u0E22\u0E35\u0E22\u0E21", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-be-gerard", name: "Gerard", gender: "m", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E40\u0E1A\u0E25\u0E40\u0E22\u0E35\u0E22\u0E21", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-ca-thierry", name: "Thierry", gender: "m", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-ca-antoine", name: "Antoine", gender: "m", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-ca-jean", name: "Jean", gender: "m", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-ca-sylvie", name: "Sylvie", gender: "f", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-fr-yvette", name: "Yvette", gender: "f", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-fr-yves", name: "Yves", gender: "m", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-ch-ariane", name: "Ariane", gender: "f", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E2A\u0E27\u0E34\u0E15\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-fr-ch-fabrice", name: "Fabrice", gender: "m", lang: "fr", langName: "\u0E1D\u0E23\u0E31\u0E48\u0E07\u0E40\u0E28\u0E2A", region: "\u0E2A\u0E27\u0E34\u0E15\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-gl-es-roi", name: "Roi", gender: "m", lang: "gl", langName: "\u0E01\u0E32\u0E25\u0E34\u0E40\u0E0B\u0E35\u0E22", region: "\u0E2A\u0E40\u0E1B\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-gl-es-sabela", name: "Sabela", gender: "f", lang: "gl", langName: "\u0E01\u0E32\u0E25\u0E34\u0E40\u0E0B\u0E35\u0E22", region: "\u0E2A\u0E40\u0E1B\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ka-ge-eka", name: "Eka", gender: "f", lang: "ka", langName: "\u0E08\u0E2D\u0E23\u0E4C\u0E40\u0E08\u0E35\u0E22", region: "\u0E08\u0E2D\u0E23\u0E4C\u0E40\u0E08\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ka-ge-giorgi", name: "Giorgi", gender: "m", lang: "ka", langName: "\u0E08\u0E2D\u0E23\u0E4C\u0E40\u0E08\u0E35\u0E22", region: "\u0E08\u0E2D\u0E23\u0E4C\u0E40\u0E08\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-de-at-ingrid", name: "Ingrid", gender: "f", lang: "de", langName: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E31\u0E19", region: "\u0E2D\u0E2D\u0E2A\u0E40\u0E15\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-de-at-jonas", name: "Jonas", gender: "m", lang: "de", langName: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E31\u0E19", region: "\u0E2D\u0E2D\u0E2A\u0E40\u0E15\u0E23\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-de-de-tanja", name: "Tanja", gender: "f", lang: "de", langName: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E31\u0E19", region: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E19\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-de-de-christoph", name: "Christoph", gender: "m", lang: "de", langName: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E31\u0E19", region: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E19\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-de-ch-jan", name: "Jan", gender: "m", lang: "de", langName: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E31\u0E19", region: "\u0E2A\u0E27\u0E34\u0E15\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-de-ch-leni", name: "Leni", gender: "f", lang: "de", langName: "\u0E40\u0E22\u0E2D\u0E23\u0E21\u0E31\u0E19", region: "\u0E2A\u0E27\u0E34\u0E15\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-el-gr-athina", name: "Athina", gender: "f", lang: "el", langName: "\u0E01\u0E23\u0E35\u0E01", region: "\u0E01\u0E23\u0E35\u0E0B", cats: ["general"], desc: "", thai: false },
  { id: "w-el-gr-nestoras", name: "Nestoras", gender: "m", lang: "el", langName: "\u0E01\u0E23\u0E35\u0E01", region: "\u0E01\u0E23\u0E35\u0E0B", cats: ["general"], desc: "", thai: false },
  { id: "w-gu-in-dhwani", name: "Dhwani", gender: "f", lang: "gu", langName: "\u0E04\u0E38\u0E0A\u0E23\u0E32\u0E15", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-gu-in-niranjan", name: "Niranjan", gender: "m", lang: "gu", langName: "\u0E04\u0E38\u0E0A\u0E23\u0E32\u0E15", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-he-il-avri", name: "Avri", gender: "m", lang: "he", langName: "\u0E2E\u0E34\u0E1A\u0E23\u0E39", region: "\u0E2D\u0E34\u0E2A\u0E23\u0E32\u0E40\u0E2D\u0E25", cats: ["general"], desc: "", thai: false },
  { id: "w-he-il-hila", name: "Hila", gender: "f", lang: "he", langName: "\u0E2E\u0E34\u0E1A\u0E23\u0E39", region: "\u0E2D\u0E34\u0E2A\u0E23\u0E32\u0E40\u0E2D\u0E25", cats: ["general"], desc: "", thai: false },
  { id: "w-hi-in-madhur", name: "Madhur", gender: "m", lang: "hi", langName: "\u0E2E\u0E34\u0E19\u0E14\u0E35", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-hi-in-swara", name: "Swara", gender: "f", lang: "hi", langName: "\u0E2E\u0E34\u0E19\u0E14\u0E35", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-hu-hu-noemi", name: "Noemi", gender: "f", lang: "hu", langName: "\u0E2E\u0E31\u0E07\u0E01\u0E32\u0E23\u0E35", region: "\u0E2E\u0E31\u0E07\u0E01\u0E32\u0E23\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-hu-hu-tamas", name: "Tamas", gender: "m", lang: "hu", langName: "\u0E2E\u0E31\u0E07\u0E01\u0E32\u0E23\u0E35", region: "\u0E2E\u0E31\u0E07\u0E01\u0E32\u0E23\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-is-is-gudrun", name: "Gudrun", gender: "f", lang: "is", langName: "\u0E44\u0E2D\u0E0B\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", region: "\u0E44\u0E2D\u0E0B\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-is-is-gunnar", name: "Gunnar", gender: "m", lang: "is", langName: "\u0E44\u0E2D\u0E0B\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", region: "\u0E44\u0E2D\u0E0B\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-id-id-ardi", name: "Ardi", gender: "m", lang: "id", langName: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", region: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-id-id-gadis", name: "Gadis", gender: "f", lang: "id", langName: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", region: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-iu-latn-ca-siqiniq", name: "Siqiniq", gender: "f", lang: "iu", langName: "\u0E2D\u0E34\u0E19\u0E38\u0E01\u0E15\u0E34\u0E15\u0E38\u0E15", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-iu-latn-ca-taqqiq", name: "Taqqiq", gender: "m", lang: "iu", langName: "\u0E2D\u0E34\u0E19\u0E38\u0E01\u0E15\u0E34\u0E15\u0E38\u0E15", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-iu-cans-ca-siqiniq", name: "Siqiniq", gender: "f", lang: "iu", langName: "\u0E2D\u0E34\u0E19\u0E38\u0E01\u0E15\u0E34\u0E15\u0E38\u0E15", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-iu-cans-ca-taqqiq", name: "Taqqiq", gender: "m", lang: "iu", langName: "\u0E2D\u0E34\u0E19\u0E38\u0E01\u0E15\u0E34\u0E15\u0E38\u0E15", region: "\u0E41\u0E04\u0E19\u0E32\u0E14\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-ga-ie-colm", name: "Colm", gender: "m", lang: "ga", langName: "\u0E44\u0E2D\u0E23\u0E34\u0E0A", region: "\u0E44\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ga-ie-orla", name: "Orla", gender: "f", lang: "ga", langName: "\u0E44\u0E2D\u0E23\u0E34\u0E0A", region: "\u0E44\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-it-it-giuseppe", name: "Giuseppe", gender: "m", lang: "it", langName: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", region: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", cats: ["general"], desc: "", thai: true },
  { id: "w-it-it-diego", name: "Diego", gender: "m", lang: "it", langName: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", region: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-it-it-elsa", name: "Elsa", gender: "f", lang: "it", langName: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", region: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-it-it-isabella", name: "Isabella", gender: "f", lang: "it", langName: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", region: "\u0E2D\u0E34\u0E15\u0E32\u0E25\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-ja-jp-keita", name: "Keita", gender: "m", lang: "ja", langName: "\u0E0D\u0E35\u0E48\u0E1B\u0E38\u0E48\u0E19", region: "\u0E0D\u0E35\u0E48\u0E1B\u0E38\u0E48\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ja-jp-nanami", name: "Nanami", gender: "f", lang: "ja", langName: "\u0E0D\u0E35\u0E48\u0E1B\u0E38\u0E48\u0E19", region: "\u0E0D\u0E35\u0E48\u0E1B\u0E38\u0E48\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-jv-id-dimas", name: "Dimas", gender: "m", lang: "jv", langName: "\u0E0A\u0E27\u0E32", region: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-jv-id-siti", name: "Siti", gender: "f", lang: "jv", langName: "\u0E0A\u0E27\u0E32", region: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-kn-in-gagan", name: "Gagan", gender: "m", lang: "kn", langName: "\u0E01\u0E31\u0E19\u0E19\u0E32\u0E14\u0E32", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-kn-in-sapna", name: "Sapna", gender: "f", lang: "kn", langName: "\u0E01\u0E31\u0E19\u0E19\u0E32\u0E14\u0E32", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-kk-kz-aigul", name: "Aigul", gender: "f", lang: "kk", langName: "\u0E04\u0E32\u0E0B\u0E31\u0E04", region: "\u0E04\u0E32\u0E0B\u0E31\u0E04\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-kk-kz-daulet", name: "Daulet", gender: "m", lang: "kk", langName: "\u0E04\u0E32\u0E0B\u0E31\u0E04", region: "\u0E04\u0E32\u0E0B\u0E31\u0E04\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-km-kh-piseth", name: "Piseth", gender: "m", lang: "km", langName: "\u0E40\u0E02\u0E21\u0E23", region: "\u0E01\u0E31\u0E21\u0E1E\u0E39\u0E0A\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-km-kh-sreymom", name: "Sreymom", gender: "f", lang: "km", langName: "\u0E40\u0E02\u0E21\u0E23", region: "\u0E01\u0E31\u0E21\u0E1E\u0E39\u0E0A\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-ko-kr-hyunsu", name: "Hyunsu", gender: "m", lang: "ko", langName: "\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35", region: "\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: true },
  { id: "w-ko-kr-injoon", name: "InJoon", gender: "m", lang: "ko", langName: "\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35", region: "\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false },
  { id: "w-ko-kr-sunhi", name: "SunHi", gender: "f", lang: "ko", langName: "\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35", region: "\u0E40\u0E01\u0E32\u0E2B\u0E25\u0E35\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false },
  { id: "w-lo-la-chanthavong", name: "Chanthavong", gender: "m", lang: "lo", langName: "\u0E25\u0E32\u0E27", region: "\u0E25\u0E32\u0E27", cats: ["general"], desc: "", thai: false },
  { id: "w-lo-la-keomany", name: "Keomany", gender: "f", lang: "lo", langName: "\u0E25\u0E32\u0E27", region: "\u0E25\u0E32\u0E27", cats: ["general"], desc: "", thai: false },
  { id: "w-lv-lv-everita", name: "Everita", gender: "f", lang: "lv", langName: "\u0E25\u0E31\u0E15\u0E40\u0E27\u0E35\u0E22", region: "\u0E25\u0E31\u0E15\u0E40\u0E27\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-lv-lv-nils", name: "Nils", gender: "m", lang: "lv", langName: "\u0E25\u0E31\u0E15\u0E40\u0E27\u0E35\u0E22", region: "\u0E25\u0E31\u0E15\u0E40\u0E27\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-lt-lt-leonas", name: "Leonas", gender: "m", lang: "lt", langName: "\u0E25\u0E34\u0E17\u0E31\u0E27\u0E40\u0E19\u0E35\u0E22", region: "\u0E25\u0E34\u0E17\u0E31\u0E27\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-lt-lt-ona", name: "Ona", gender: "f", lang: "lt", langName: "\u0E25\u0E34\u0E17\u0E31\u0E27\u0E40\u0E19\u0E35\u0E22", region: "\u0E25\u0E34\u0E17\u0E31\u0E27\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-mk-mk-aleksandar", name: "Aleksandar", gender: "m", lang: "mk", langName: "\u0E21\u0E32\u0E0B\u0E34\u0E42\u0E14\u0E40\u0E19\u0E35\u0E22", region: "\u0E21\u0E32\u0E0B\u0E34\u0E42\u0E14\u0E40\u0E19\u0E35\u0E22\u0E40\u0E2B\u0E19\u0E37\u0E2D", cats: ["general"], desc: "", thai: false },
  { id: "w-mk-mk-marija", name: "Marija", gender: "f", lang: "mk", langName: "\u0E21\u0E32\u0E0B\u0E34\u0E42\u0E14\u0E40\u0E19\u0E35\u0E22", region: "\u0E21\u0E32\u0E0B\u0E34\u0E42\u0E14\u0E40\u0E19\u0E35\u0E22\u0E40\u0E2B\u0E19\u0E37\u0E2D", cats: ["general"], desc: "", thai: false },
  { id: "w-ms-my-osman", name: "Osman", gender: "m", lang: "ms", langName: "\u0E21\u0E32\u0E40\u0E25\u0E22\u0E4C", region: "\u0E21\u0E32\u0E40\u0E25\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ms-my-yasmin", name: "Yasmin", gender: "f", lang: "ms", langName: "\u0E21\u0E32\u0E40\u0E25\u0E22\u0E4C", region: "\u0E21\u0E32\u0E40\u0E25\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ml-in-midhun", name: "Midhun", gender: "m", lang: "ml", langName: "\u0E21\u0E32\u0E25\u0E32\u0E22\u0E32\u0E25\u0E31\u0E21", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ml-in-sobhana", name: "Sobhana", gender: "f", lang: "ml", langName: "\u0E21\u0E32\u0E25\u0E32\u0E22\u0E32\u0E25\u0E31\u0E21", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-mt-mt-grace", name: "Grace", gender: "f", lang: "mt", langName: "\u0E21\u0E2D\u0E25\u0E15\u0E32", region: "\u0E21\u0E2D\u0E25\u0E15\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-mt-mt-joseph", name: "Joseph", gender: "m", lang: "mt", langName: "\u0E21\u0E2D\u0E25\u0E15\u0E32", region: "\u0E21\u0E2D\u0E25\u0E15\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-mr-in-aarohi", name: "Aarohi", gender: "f", lang: "mr", langName: "\u0E21\u0E23\u0E32\u0E10\u0E35", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-mr-in-manohar", name: "Manohar", gender: "m", lang: "mr", langName: "\u0E21\u0E23\u0E32\u0E10\u0E35", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-mn-mn-bataa", name: "Bataa", gender: "m", lang: "mn", langName: "\u0E21\u0E2D\u0E07\u0E42\u0E01\u0E40\u0E25\u0E35\u0E22", region: "\u0E21\u0E2D\u0E07\u0E42\u0E01\u0E40\u0E25\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-mn-mn-yesui", name: "Yesui", gender: "f", lang: "mn", langName: "\u0E21\u0E2D\u0E07\u0E42\u0E01\u0E40\u0E25\u0E35\u0E22", region: "\u0E21\u0E2D\u0E07\u0E42\u0E01\u0E40\u0E25\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ne-np-hemkala", name: "Hemkala", gender: "f", lang: "ne", langName: "\u0E40\u0E19\u0E1B\u0E32\u0E25", region: "\u0E40\u0E19\u0E1B\u0E32\u0E25", cats: ["general"], desc: "", thai: false },
  { id: "w-ne-np-sagar", name: "Sagar", gender: "m", lang: "ne", langName: "\u0E40\u0E19\u0E1B\u0E32\u0E25", region: "\u0E40\u0E19\u0E1B\u0E32\u0E25", cats: ["general"], desc: "", thai: false },
  { id: "w-nb-no-finn", name: "Finn", gender: "m", lang: "nb", langName: "\u0E19\u0E2D\u0E23\u0E4C\u0E40\u0E27\u0E22\u0E4C\u0E1A\u0E38\u0E04\u0E21\u0E2D\u0E25", region: "\u0E19\u0E2D\u0E23\u0E4C\u0E40\u0E27\u0E22\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-nb-no-pernille", name: "Pernille", gender: "f", lang: "nb", langName: "\u0E19\u0E2D\u0E23\u0E4C\u0E40\u0E27\u0E22\u0E4C\u0E1A\u0E38\u0E04\u0E21\u0E2D\u0E25", region: "\u0E19\u0E2D\u0E23\u0E4C\u0E40\u0E27\u0E22\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ps-af-gulnawaz", name: "GulNawaz", gender: "m", lang: "ps", langName: "\u0E1E\u0E31\u0E0A\u0E42\u0E15", region: "\u0E2D\u0E31\u0E1F\u0E01\u0E32\u0E19\u0E34\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ps-af-latifa", name: "Latifa", gender: "f", lang: "ps", langName: "\u0E1E\u0E31\u0E0A\u0E42\u0E15", region: "\u0E2D\u0E31\u0E1F\u0E01\u0E32\u0E19\u0E34\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-fa-ir-dilara", name: "Dilara", gender: "f", lang: "fa", langName: "\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E40\u0E0B\u0E35\u0E22", region: "\u0E2D\u0E34\u0E2B\u0E23\u0E48\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-fa-ir-farid", name: "Farid", gender: "m", lang: "fa", langName: "\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E40\u0E0B\u0E35\u0E22", region: "\u0E2D\u0E34\u0E2B\u0E23\u0E48\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-pl-pl-marek", name: "Marek", gender: "m", lang: "pl", langName: "\u0E42\u0E1B\u0E41\u0E25\u0E19\u0E14\u0E4C", region: "\u0E42\u0E1B\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-pl-pl-zofia", name: "Zofia", gender: "f", lang: "pl", langName: "\u0E42\u0E1B\u0E41\u0E25\u0E19\u0E14\u0E4C", region: "\u0E42\u0E1B\u0E41\u0E25\u0E19\u0E14\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-pt-br-thalita", name: "Thalita", gender: "f", lang: "pt", langName: "\u0E42\u0E1B\u0E23\u0E15\u0E38\u0E40\u0E01\u0E2A", region: "\u0E1A\u0E23\u0E32\u0E0B\u0E34\u0E25", cats: ["general"], desc: "", thai: true },
  { id: "w-pt-br-antonio", name: "Antonio", gender: "m", lang: "pt", langName: "\u0E42\u0E1B\u0E23\u0E15\u0E38\u0E40\u0E01\u0E2A", region: "\u0E1A\u0E23\u0E32\u0E0B\u0E34\u0E25", cats: ["general"], desc: "", thai: false },
  { id: "w-pt-br-francisca", name: "Francisca", gender: "f", lang: "pt", langName: "\u0E42\u0E1B\u0E23\u0E15\u0E38\u0E40\u0E01\u0E2A", region: "\u0E1A\u0E23\u0E32\u0E0B\u0E34\u0E25", cats: ["general"], desc: "", thai: false },
  { id: "w-pt-pt-duarte", name: "Duarte", gender: "m", lang: "pt", langName: "\u0E42\u0E1B\u0E23\u0E15\u0E38\u0E40\u0E01\u0E2A", region: "\u0E42\u0E1B\u0E23\u0E15\u0E38\u0E40\u0E01\u0E2A", cats: ["general"], desc: "", thai: false },
  { id: "w-pt-pt-raquel", name: "Raquel", gender: "f", lang: "pt", langName: "\u0E42\u0E1B\u0E23\u0E15\u0E38\u0E40\u0E01\u0E2A", region: "\u0E42\u0E1B\u0E23\u0E15\u0E38\u0E40\u0E01\u0E2A", cats: ["general"], desc: "", thai: false },
  { id: "w-ro-ro-alina", name: "Alina", gender: "f", lang: "ro", langName: "\u0E42\u0E23\u0E21\u0E32\u0E40\u0E19\u0E35\u0E22", region: "\u0E42\u0E23\u0E21\u0E32\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ro-ro-emil", name: "Emil", gender: "m", lang: "ro", langName: "\u0E42\u0E23\u0E21\u0E32\u0E40\u0E19\u0E35\u0E22", region: "\u0E42\u0E23\u0E21\u0E32\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ru-ru-dmitry", name: "Dmitry", gender: "m", lang: "ru", langName: "\u0E23\u0E31\u0E2A\u0E40\u0E0B\u0E35\u0E22", region: "\u0E23\u0E31\u0E2A\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ru-ru-svetlana", name: "Svetlana", gender: "f", lang: "ru", langName: "\u0E23\u0E31\u0E2A\u0E40\u0E0B\u0E35\u0E22", region: "\u0E23\u0E31\u0E2A\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sr-rs-nicholas", name: "Nicholas", gender: "m", lang: "sr", langName: "\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E40\u0E1A\u0E35\u0E22", region: "\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sr-rs-sophie", name: "Sophie", gender: "f", lang: "sr", langName: "\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E40\u0E1A\u0E35\u0E22", region: "\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-si-lk-sameera", name: "Sameera", gender: "m", lang: "si", langName: "\u0E2A\u0E34\u0E07\u0E2B\u0E25", region: "\u0E28\u0E23\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-si-lk-thilini", name: "Thilini", gender: "f", lang: "si", langName: "\u0E2A\u0E34\u0E07\u0E2B\u0E25", region: "\u0E28\u0E23\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-sk-sk-lukas", name: "Lukas", gender: "m", lang: "sk", langName: "\u0E2A\u0E42\u0E25\u0E27\u0E31\u0E01", region: "\u0E2A\u0E42\u0E25\u0E27\u0E30\u0E40\u0E01\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sk-sk-viktoria", name: "Viktoria", gender: "f", lang: "sk", langName: "\u0E2A\u0E42\u0E25\u0E27\u0E31\u0E01", region: "\u0E2A\u0E42\u0E25\u0E27\u0E30\u0E40\u0E01\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sl-si-petra", name: "Petra", gender: "f", lang: "sl", langName: "\u0E2A\u0E42\u0E25\u0E27\u0E35\u0E40\u0E19\u0E35\u0E22", region: "\u0E2A\u0E42\u0E25\u0E27\u0E35\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sl-si-rok", name: "Rok", gender: "m", lang: "sl", langName: "\u0E2A\u0E42\u0E25\u0E27\u0E35\u0E40\u0E19\u0E35\u0E22", region: "\u0E2A\u0E42\u0E25\u0E27\u0E35\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-so-so-muuse", name: "Muuse", gender: "m", lang: "so", langName: "\u0E42\u0E0B\u0E21\u0E32\u0E25\u0E35", region: "\u0E42\u0E0B\u0E21\u0E32\u0E40\u0E25\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-so-so-ubax", name: "Ubax", gender: "f", lang: "so", langName: "\u0E42\u0E0B\u0E21\u0E32\u0E25\u0E35", region: "\u0E42\u0E0B\u0E21\u0E32\u0E40\u0E25\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ar-elena", name: "Elena", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2D\u0E32\u0E23\u0E4C\u0E40\u0E08\u0E19\u0E15\u0E34\u0E19\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-es-ximena", name: "Ximena", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2A\u0E40\u0E1B\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ar-tomas", name: "Tomas", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2D\u0E32\u0E23\u0E4C\u0E40\u0E08\u0E19\u0E15\u0E34\u0E19\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-bo-marcelo", name: "Marcelo", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E42\u0E1A\u0E25\u0E34\u0E40\u0E27\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-bo-sofia", name: "Sofia", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E42\u0E1A\u0E25\u0E34\u0E40\u0E27\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-cl-catalina", name: "Catalina", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E0A\u0E34\u0E25\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-es-cl-lorenzo", name: "Lorenzo", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E0A\u0E34\u0E25\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-es-co-gonzalo", name: "Gonzalo", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E42\u0E04\u0E25\u0E2D\u0E21\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-co-salome", name: "Salome", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E42\u0E04\u0E25\u0E2D\u0E21\u0E40\u0E1A\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-cr-juan", name: "Juan", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E04\u0E2D\u0E2A\u0E15\u0E32\u0E23\u0E34\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-cr-maria", name: "Maria", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E04\u0E2D\u0E2A\u0E15\u0E32\u0E23\u0E34\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-cu-belkys", name: "Belkys", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E04\u0E34\u0E27\u0E1A\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-cu-manuel", name: "Manuel", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E04\u0E34\u0E27\u0E1A\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-do-emilio", name: "Emilio", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E23\u0E31\u0E10\u0E42\u0E14\u0E21\u0E34\u0E19\u0E34\u0E01\u0E31\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-es-do-ramona", name: "Ramona", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2A\u0E32\u0E18\u0E32\u0E23\u0E13\u0E23\u0E31\u0E10\u0E42\u0E14\u0E21\u0E34\u0E19\u0E34\u0E01\u0E31\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ec-andrea", name: "Andrea", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E2D\u0E01\u0E27\u0E32\u0E14\u0E2D\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ec-luis", name: "Luis", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E2D\u0E01\u0E27\u0E32\u0E14\u0E2D\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-es-sv-lorena", name: "Lorena", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E2D\u0E25\u0E0B\u0E31\u0E25\u0E27\u0E32\u0E14\u0E2D\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-es-sv-rodrigo", name: "Rodrigo", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E2D\u0E25\u0E0B\u0E31\u0E25\u0E27\u0E32\u0E14\u0E2D\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-es-gq-javier", name: "Javier", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2D\u0E34\u0E40\u0E04\u0E27\u0E17\u0E2D\u0E40\u0E23\u0E35\u0E22\u0E25\u0E01\u0E34\u0E19\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-es-gq-teresa", name: "Teresa", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2D\u0E34\u0E40\u0E04\u0E27\u0E17\u0E2D\u0E40\u0E23\u0E35\u0E22\u0E25\u0E01\u0E34\u0E19\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-es-gt-andres", name: "Andres", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E01\u0E31\u0E27\u0E40\u0E15\u0E21\u0E32\u0E25\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-gt-marta", name: "Marta", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E01\u0E31\u0E27\u0E40\u0E15\u0E21\u0E32\u0E25\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-hn-carlos", name: "Carlos", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2E\u0E2D\u0E19\u0E14\u0E39\u0E23\u0E31\u0E2A", cats: ["general"], desc: "", thai: false },
  { id: "w-es-hn-karla", name: "Karla", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2E\u0E2D\u0E19\u0E14\u0E39\u0E23\u0E31\u0E2A", cats: ["general"], desc: "", thai: false },
  { id: "w-es-mx-dalia", name: "Dalia", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E21\u0E47\u0E01\u0E0B\u0E34\u0E42\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-es-mx-jorge", name: "Jorge", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E21\u0E47\u0E01\u0E0B\u0E34\u0E42\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ni-federico", name: "Federico", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E19\u0E34\u0E01\u0E32\u0E23\u0E32\u0E01\u0E31\u0E27", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ni-yolanda", name: "Yolanda", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E19\u0E34\u0E01\u0E32\u0E23\u0E32\u0E01\u0E31\u0E27", cats: ["general"], desc: "", thai: false },
  { id: "w-es-pa-margarita", name: "Margarita", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E1B\u0E32\u0E19\u0E32\u0E21\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-pa-roberto", name: "Roberto", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E1B\u0E32\u0E19\u0E32\u0E21\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-py-mario", name: "Mario", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E1B\u0E32\u0E23\u0E32\u0E01\u0E27\u0E31\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-py-tania", name: "Tania", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E1B\u0E32\u0E23\u0E32\u0E01\u0E27\u0E31\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-pe-alex", name: "Alex", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E1B\u0E23\u0E39", cats: ["general"], desc: "", thai: false },
  { id: "w-es-pe-camila", name: "Camila", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E1B\u0E23\u0E39", cats: ["general"], desc: "", thai: false },
  { id: "w-es-pr-karina", name: "Karina", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E42\u0E15\u0E23\u0E34\u0E42\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-es-pr-victor", name: "Victor", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E42\u0E15\u0E23\u0E34\u0E42\u0E01", cats: ["general"], desc: "", thai: false },
  { id: "w-es-es-alvaro", name: "Alvaro", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2A\u0E40\u0E1B\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-es-es-elvira", name: "Elvira", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2A\u0E40\u0E1B\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-es-us-alonso", name: "Alonso", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-us-paloma", name: "Paloma", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2A\u0E2B\u0E23\u0E31\u0E10\u0E2D\u0E40\u0E21\u0E23\u0E34\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-uy-mateo", name: "Mateo", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2D\u0E38\u0E23\u0E38\u0E01\u0E27\u0E31\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-uy-valentina", name: "Valentina", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E2D\u0E38\u0E23\u0E38\u0E01\u0E27\u0E31\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ve-paola", name: "Paola", gender: "f", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E27\u0E40\u0E19\u0E0B\u0E38\u0E40\u0E2D\u0E25\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-es-ve-sebastian", name: "Sebastian", gender: "m", lang: "es", langName: "\u0E2A\u0E40\u0E1B\u0E19", region: "\u0E40\u0E27\u0E40\u0E19\u0E0B\u0E38\u0E40\u0E2D\u0E25\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-su-id-jajang", name: "Jajang", gender: "m", lang: "su", langName: "\u0E0B\u0E38\u0E19\u0E14\u0E32", region: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-su-id-tuti", name: "Tuti", gender: "f", lang: "su", langName: "\u0E0B\u0E38\u0E19\u0E14\u0E32", region: "\u0E2D\u0E34\u0E19\u0E42\u0E14\u0E19\u0E35\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sw-ke-rafiki", name: "Rafiki", gender: "m", lang: "sw", langName: "\u0E2A\u0E27\u0E32\u0E2E\u0E35\u0E25\u0E35", region: "\u0E40\u0E04\u0E19\u0E22\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-sw-ke-zuri", name: "Zuri", gender: "f", lang: "sw", langName: "\u0E2A\u0E27\u0E32\u0E2E\u0E35\u0E25\u0E35", region: "\u0E40\u0E04\u0E19\u0E22\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-sw-tz-daudi", name: "Daudi", gender: "m", lang: "sw", langName: "\u0E2A\u0E27\u0E32\u0E2E\u0E35\u0E25\u0E35", region: "\u0E41\u0E17\u0E19\u0E0B\u0E32\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sw-tz-rehema", name: "Rehema", gender: "f", lang: "sw", langName: "\u0E2A\u0E27\u0E32\u0E2E\u0E35\u0E25\u0E35", region: "\u0E41\u0E17\u0E19\u0E0B\u0E32\u0E40\u0E19\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-sv-se-mattias", name: "Mattias", gender: "m", lang: "sv", langName: "\u0E2A\u0E27\u0E35\u0E40\u0E14\u0E19", region: "\u0E2A\u0E27\u0E35\u0E40\u0E14\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-sv-se-sofie", name: "Sofie", gender: "f", lang: "sv", langName: "\u0E2A\u0E27\u0E35\u0E40\u0E14\u0E19", region: "\u0E2A\u0E27\u0E35\u0E40\u0E14\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-in-pallavi", name: "Pallavi", gender: "f", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-in-valluvar", name: "Valluvar", gender: "m", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-my-kani", name: "Kani", gender: "f", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E21\u0E32\u0E40\u0E25\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-my-surya", name: "Surya", gender: "m", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E21\u0E32\u0E40\u0E25\u0E40\u0E0B\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-sg-anbu", name: "Anbu", gender: "m", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E2A\u0E34\u0E07\u0E04\u0E42\u0E1B\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-sg-venba", name: "Venba", gender: "f", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E2A\u0E34\u0E07\u0E04\u0E42\u0E1B\u0E23\u0E4C", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-lk-kumar", name: "Kumar", gender: "m", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E28\u0E23\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-ta-lk-saranya", name: "Saranya", gender: "f", lang: "ta", langName: "\u0E17\u0E21\u0E34\u0E2C", region: "\u0E28\u0E23\u0E35\u0E25\u0E31\u0E07\u0E01\u0E32", cats: ["general"], desc: "", thai: false },
  { id: "w-te-in-mohan", name: "Mohan", gender: "m", lang: "te", langName: "\u0E40\u0E15\u0E25\u0E39\u0E01\u0E39", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-te-in-shruti", name: "Shruti", gender: "f", lang: "te", langName: "\u0E40\u0E15\u0E25\u0E39\u0E01\u0E39", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-tr-tr-emel", name: "Emel", gender: "f", lang: "tr", langName: "\u0E15\u0E38\u0E23\u0E01\u0E35", region: "\u0E15\u0E38\u0E23\u0E01\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-tr-tr-ahmet", name: "Ahmet", gender: "m", lang: "tr", langName: "\u0E15\u0E38\u0E23\u0E01\u0E35", region: "\u0E15\u0E38\u0E23\u0E01\u0E35", cats: ["general"], desc: "", thai: false },
  { id: "w-uk-ua-ostap", name: "Ostap", gender: "m", lang: "uk", langName: "\u0E22\u0E39\u0E40\u0E04\u0E23\u0E19", region: "\u0E22\u0E39\u0E40\u0E04\u0E23\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-uk-ua-polina", name: "Polina", gender: "f", lang: "uk", langName: "\u0E22\u0E39\u0E40\u0E04\u0E23\u0E19", region: "\u0E22\u0E39\u0E40\u0E04\u0E23\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ur-in-gul", name: "Gul", gender: "f", lang: "ur", langName: "\u0E2D\u0E39\u0E23\u0E14\u0E39", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ur-in-salman", name: "Salman", gender: "m", lang: "ur", langName: "\u0E2D\u0E39\u0E23\u0E14\u0E39", region: "\u0E2D\u0E34\u0E19\u0E40\u0E14\u0E35\u0E22", cats: ["general"], desc: "", thai: false },
  { id: "w-ur-pk-asad", name: "Asad", gender: "m", lang: "ur", langName: "\u0E2D\u0E39\u0E23\u0E14\u0E39", region: "\u0E1B\u0E32\u0E01\u0E35\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-ur-pk-uzma", name: "Uzma", gender: "f", lang: "ur", langName: "\u0E2D\u0E39\u0E23\u0E14\u0E39", region: "\u0E1B\u0E32\u0E01\u0E35\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-uz-uz-madina", name: "Madina", gender: "f", lang: "uz", langName: "\u0E2D\u0E38\u0E0B\u0E40\u0E1A\u0E01", region: "\u0E2D\u0E38\u0E0B\u0E40\u0E1A\u0E01\u0E34\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-uz-uz-sardor", name: "Sardor", gender: "m", lang: "uz", langName: "\u0E2D\u0E38\u0E0B\u0E40\u0E1A\u0E01", region: "\u0E2D\u0E38\u0E0B\u0E40\u0E1A\u0E01\u0E34\u0E2A\u0E16\u0E32\u0E19", cats: ["general"], desc: "", thai: false },
  { id: "w-vi-vn-hoaimy", name: "HoaiMy", gender: "f", lang: "vi", langName: "\u0E40\u0E27\u0E35\u0E22\u0E14\u0E19\u0E32\u0E21", region: "\u0E40\u0E27\u0E35\u0E22\u0E14\u0E19\u0E32\u0E21", cats: ["general"], desc: "", thai: false },
  { id: "w-vi-vn-namminh", name: "NamMinh", gender: "m", lang: "vi", langName: "\u0E40\u0E27\u0E35\u0E22\u0E14\u0E19\u0E32\u0E21", region: "\u0E40\u0E27\u0E35\u0E22\u0E14\u0E19\u0E32\u0E21", cats: ["general"], desc: "", thai: false },
  { id: "w-cy-gb-aled", name: "Aled", gender: "m", lang: "cy", langName: "\u0E40\u0E27\u0E25\u0E2A\u0E4C", region: "\u0E2A\u0E2B\u0E23\u0E32\u0E0A\u0E2D\u0E32\u0E13\u0E32\u0E08\u0E31\u0E01\u0E23", cats: ["general"], desc: "", thai: false },
  { id: "w-cy-gb-nia", name: "Nia", gender: "f", lang: "cy", langName: "\u0E40\u0E27\u0E25\u0E2A\u0E4C", region: "\u0E2A\u0E2B\u0E23\u0E32\u0E0A\u0E2D\u0E32\u0E13\u0E32\u0E08\u0E31\u0E01\u0E23", cats: ["general"], desc: "", thai: false },
  { id: "w-zu-za-thando", name: "Thando", gender: "f", lang: "zu", langName: "\u0E0B\u0E39\u0E25\u0E39", region: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false },
  { id: "w-zu-za-themba", name: "Themba", gender: "m", lang: "zu", langName: "\u0E0B\u0E39\u0E25\u0E39", region: "\u0E41\u0E2D\u0E1F\u0E23\u0E34\u0E01\u0E32\u0E43\u0E15\u0E49", cats: ["general"], desc: "", thai: false }
];

// server/apiVoices.ts
var API_VOICES = [
  ...BUILTIN_VOICES.map(
    (v) => ({ id: v.id, name: v.name, model: "zgen-v1", language: "\u0E44\u0E17\u0E22", thai: true, description: v.description })
  ),
  ...freeVoices_default.map(
    (v) => ({ id: v.id, name: v.name, model: "zgen-free", language: v.langName, thai: v.thai, description: v.desc })
  )
];
function findApiVoice(voice, model) {
  const pool = model ? API_VOICES.filter((v) => v.model === model) : API_VOICES;
  const want = typeof voice === "string" ? voice.trim().toLowerCase() : "";
  if (!want || want === "default") return pool[0] ?? null;
  return pool.find((v) => v.id.toLowerCase() === want) ?? pool.find((v) => v.name.toLowerCase() === want) ?? null;
}
var loaded = /* @__PURE__ */ new Map();
async function builtinReference(id) {
  const voice = BUILTIN_VOICES.find((v) => v.id === id);
  if (!voice) return null;
  let audio = loaded.get(id);
  if (!audio) {
    const file = path.basename(voice.audioUrl.split("?")[0]);
    for (const dir of ["public", "dist"]) {
      const data = await fs.readFile(path.join(process.cwd(), dir, "voices", file)).catch(() => null);
      if (data) {
        audio = `data:audio/mpeg;base64,${data.toString("base64")}`;
        loaded.set(id, audio);
        break;
      }
    }
  }
  if (!audio) throw new Error(`\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E44\u0E1F\u0E25\u0E4C\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E49\u0E19\u0E41\u0E1A\u0E1A ${voice.audioUrl}`);
  return { audio, text: voice.referenceText };
}

// server/publicData.ts
async function getDoc(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8e3) });
    if (!res.ok) return { status: res.status, fields: {} };
    return { status: 200, fields: (await res.json()).fields || {} };
  } catch {
    return { status: 503, fields: {} };
  }
}
var last = null;
async function publicInfo(docsUrl) {
  const [site, config] = await Promise.all([getDoc(`${docsUrl}/site/content`), getDoc(`${docsUrl}/system/config`)]);
  const answered = (s) => s === 200 || s === 404 || s === 403;
  if (!answered(site.status) || !answered(config.status)) return last && { info: last, fresh: false };
  last = {
    site: site.fields.json?.stringValue ?? null,
    config: {
      allowSignups: config.fields.allowSignups?.booleanValue ?? true,
      announcement: config.fields.announcement?.stringValue ?? "",
      updatedBy: config.fields.updatedBy?.stringValue ?? ""
    }
  };
  return { info: last, fresh: true };
}
var VOICE_KEY = /^[A-Za-z0-9_-]{1,120}$/;
var CHUNK = 7e5;
async function voiceFile(key, docsUrl) {
  let url = "";
  for (let n = 0; n < 10; n++) {
    const { status, fields } = await getDoc(`${docsUrl}/voiceAudio/${key}-${n}`);
    if (status !== 200) {
      if (n > 0 && status === 404) break;
      return { status: status === 404 || status === 403 ? 404 : 503 };
    }
    const part = fields.data?.stringValue || "";
    url += part;
    if (part.length < CHUNK) break;
  }
  const m = /^data:(audio\/[a-z0-9.+-]+)(?:;[a-z0-9=]+)*;base64,/i.exec(url);
  if (!m) return { status: 404 };
  return { status: 200, mime: m[1], data: Buffer.from(url.slice(m[0].length), "base64") };
}
var num = (v) => Number(v?.integerValue ?? v?.doubleValue ?? 0);
var nums = (v) => Object.fromEntries(Object.entries(v?.mapValue?.fields || {}).map(([k, x]) => [k, num(x)]));
var liveHit = null;
async function liveNumbers(docsUrl) {
  if (liveHit && Date.now() - liveHit.at < 1e4) return liveHit.live;
  const { status, fields } = await getDoc(`${docsUrl}/live/site`);
  if (status === 200) {
    const f = fields;
    liveHit = {
      live: { users: num(f.users), clips: num(f.clips), chars: num(f.chars), views: num(f.views), days: nums(f.days), viewDays: nums(f.viewDays), voices: nums(f.voices) },
      at: Date.now()
    };
  } else if (status === 404 || status === 403) liveHit = { live: null, at: Date.now() };
  return liveHit?.live;
}
function liveDay(at = Date.now()) {
  const t = new Date(at + 7 * 36e5);
  return `${t.getUTCFullYear()}-${t.getUTCMonth() + 1}-${t.getUTCDate()}`;
}
var seen = /* @__PURE__ */ new Map();
var visitTimes = [];
async function addVisit(ip, docsUrl) {
  const now = Date.now();
  if (now - (seen.get(ip) || 0) < 3e5) return;
  visitTimes = visitTimes.filter((t) => now - t < 6e4);
  if (visitTimes.length >= 120) return;
  visitTimes.push(now);
  if (seen.size > 2e4) seen.clear();
  seen.set(ip, now);
  const one = { integerValue: "1" };
  await fetch(`${docsUrl}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(4e3),
    body: JSON.stringify({
      writes: [
        {
          update: { name: `${docsUrl.slice(docsUrl.indexOf("projects/"))}/live/site`, fields: {} },
          updateMask: { fieldPaths: [] },
          updateTransforms: [
            { fieldPath: "views", increment: one },
            { fieldPath: `viewDays.\`${liveDay()}\``, increment: one }
          ],
          currentDocument: { exists: true }
        }
      ]
    })
  }).catch(() => {
  });
}

// src/site/legal.ts
var TERMS = `zgen \u0E40\u0E1B\u0E47\u0E19\u0E40\u0E27\u0E47\u0E1A\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1E\u0E39\u0E14\u0E08\u0E32\u0E01\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E14\u0E49\u0E27\u0E22 AI \u0E40\u0E21\u0E37\u0E48\u0E2D\u0E40\u0E23\u0E34\u0E48\u0E21\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 \u0E16\u0E37\u0E2D\u0E27\u0E48\u0E32\u0E04\u0E38\u0E13\u0E2D\u0E48\u0E32\u0E19\u0E41\u0E25\u0E30\u0E22\u0E2D\u0E21\u0E23\u0E31\u0E1A\u0E02\u0E49\u0E2D\u0E15\u0E01\u0E25\u0E07\u0E19\u0E35\u0E49

## \u0E2A\u0E34\u0E48\u0E07\u0E17\u0E35\u0E48\u0E17\u0E33\u0E44\u0E14\u0E49
- \u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E08\u0E32\u0E01\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13 \u0E41\u0E25\u0E49\u0E27\u0E19\u0E33\u0E44\u0E1B\u0E43\u0E0A\u0E49\u0E43\u0E19\u0E07\u0E32\u0E19\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13
- \u0E42\u0E04\u0E25\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07 \u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E40\u0E08\u0E49\u0E32\u0E02\u0E2D\u0E07\u0E2D\u0E19\u0E38\u0E0D\u0E32\u0E15\u0E43\u0E2B\u0E49\u0E04\u0E38\u0E13\u0E43\u0E0A\u0E49\u0E41\u0E25\u0E49\u0E27\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19

## \u0E2A\u0E34\u0E48\u0E07\u0E17\u0E35\u0E48\u0E2B\u0E49\u0E32\u0E21\u0E17\u0E33
- \u0E42\u0E04\u0E25\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E04\u0E19\u0E2D\u0E37\u0E48\u0E19\u0E42\u0E14\u0E22\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E2D\u0E19\u0E38\u0E0D\u0E32\u0E15 \u0E2B\u0E23\u0E37\u0E2D\u0E41\u0E2D\u0E1A\u0E2D\u0E49\u0E32\u0E07\u0E27\u0E48\u0E32\u0E40\u0E1B\u0E47\u0E19\u0E04\u0E19\u0E2D\u0E37\u0E48\u0E19
- \u0E43\u0E0A\u0E49\u0E2B\u0E25\u0E2D\u0E01\u0E25\u0E27\u0E07 \u0E09\u0E49\u0E2D\u0E42\u0E01\u0E07 \u0E1B\u0E25\u0E2D\u0E21\u0E02\u0E48\u0E32\u0E27 \u0E04\u0E38\u0E01\u0E04\u0E32\u0E21 \u0E2B\u0E23\u0E37\u0E2D\u0E17\u0E33\u0E2A\u0E34\u0E48\u0E07\u0E1C\u0E34\u0E14\u0E01\u0E0E\u0E2B\u0E21\u0E32\u0E22
- \u0E43\u0E0A\u0E49\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E25\u0E30\u0E40\u0E21\u0E34\u0E14\u0E25\u0E34\u0E02\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E02\u0E2D\u0E07\u0E04\u0E19\u0E2D\u0E37\u0E48\u0E19
- \u0E1E\u0E22\u0E32\u0E22\u0E32\u0E21\u0E40\u0E08\u0E32\u0E30\u0E23\u0E30\u0E1A\u0E1A \u0E2B\u0E25\u0E1A\u0E25\u0E34\u0E21\u0E34\u0E15 \u0E2B\u0E23\u0E37\u0E2D\u0E02\u0E32\u0E22\u0E15\u0E48\u0E2D\u0E04\u0E35\u0E22\u0E4C API

## \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E2A\u0E23\u0E49\u0E32\u0E07
\u0E04\u0E38\u0E13\u0E23\u0E31\u0E1A\u0E1C\u0E34\u0E14\u0E0A\u0E2D\u0E1A\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E43\u0E2A\u0E48\u0E41\u0E25\u0E30\u0E01\u0E32\u0E23\u0E19\u0E33\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E1B\u0E43\u0E0A\u0E49 \u0E41\u0E19\u0E30\u0E19\u0E33\u0E43\u0E2B\u0E49\u0E1A\u0E2D\u0E01\u0E1C\u0E39\u0E49\u0E1F\u0E31\u0E07\u0E27\u0E48\u0E32\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E08\u0E32\u0E01 AI \u0E42\u0E14\u0E22\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E04\u0E19\u0E2D\u0E32\u0E08\u0E40\u0E02\u0E49\u0E32\u0E43\u0E08\u0E1C\u0E34\u0E14\u0E27\u0E48\u0E32\u0E40\u0E1B\u0E47\u0E19\u0E04\u0E19\u0E08\u0E23\u0E34\u0E07 \u0E41\u0E25\u0E30\u0E04\u0E27\u0E23\u0E15\u0E23\u0E27\u0E08\u0E40\u0E07\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E02\u0E02\u0E2D\u0E07\u0E41\u0E1E\u0E25\u0E15\u0E1F\u0E2D\u0E23\u0E4C\u0E21\u0E17\u0E35\u0E48\u0E08\u0E30\u0E19\u0E33\u0E44\u0E1B\u0E25\u0E07

## \u0E1A\u0E23\u0E34\u0E01\u0E32\u0E23
- \u0E40\u0E27\u0E47\u0E1A\u0E22\u0E31\u0E07\u0E1E\u0E31\u0E12\u0E19\u0E32\u0E2D\u0E22\u0E39\u0E48 \u0E2D\u0E32\u0E08\u0E0A\u0E49\u0E32 \u0E2B\u0E22\u0E38\u0E14 \u0E2B\u0E23\u0E37\u0E2D\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E41\u0E1B\u0E25\u0E07\u0E44\u0E14\u0E49 \u0E41\u0E25\u0E30\u0E44\u0E21\u0E48\u0E23\u0E31\u0E1A\u0E1B\u0E23\u0E30\u0E01\u0E31\u0E19\u0E27\u0E48\u0E32\u0E43\u0E0A\u0E49\u0E44\u0E14\u0E49\u0E15\u0E25\u0E2D\u0E14\u0E40\u0E27\u0E25\u0E32
- \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E27\u0E49\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27\u0E43\u0E19\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E14\u0E32\u0E27\u0E19\u0E4C\u0E42\u0E2B\u0E25\u0E14\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E2D\u0E07
- \u0E21\u0E35\u0E25\u0E34\u0E21\u0E34\u0E15\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E43\u0E2B\u0E49\u0E17\u0E38\u0E01\u0E04\u0E19\u0E43\u0E0A\u0E49\u0E44\u0E14\u0E49\u0E17\u0E31\u0E48\u0E27\u0E16\u0E36\u0E07
- \u0E40\u0E23\u0E32\u0E2D\u0E32\u0E08\u0E1B\u0E34\u0E14\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E17\u0E35\u0E48\u0E17\u0E33\u0E1C\u0E34\u0E14\u0E02\u0E49\u0E2D\u0E15\u0E01\u0E25\u0E07\u0E19\u0E35\u0E49

## \u0E01\u0E32\u0E23\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E02\u0E49\u0E2D\u0E15\u0E01\u0E25\u0E07
\u0E40\u0E23\u0E32\u0E2D\u0E32\u0E08\u0E41\u0E01\u0E49\u0E44\u0E02\u0E02\u0E49\u0E2D\u0E15\u0E01\u0E25\u0E07\u0E19\u0E35\u0E49 \u0E42\u0E14\u0E22\u0E08\u0E30\u0E41\u0E2A\u0E14\u0E07\u0E09\u0E1A\u0E31\u0E1A\u0E25\u0E48\u0E32\u0E2A\u0E38\u0E14\u0E17\u0E35\u0E48\u0E2B\u0E19\u0E49\u0E32\u0E19\u0E35\u0E49 \u0E16\u0E49\u0E32\u0E21\u0E35\u0E04\u0E33\u0E16\u0E32\u0E21 \u0E01\u0E14\u0E1B\u0E38\u0E48\u0E21\u0E41\u0E08\u0E49\u0E07\u0E1B\u0E31\u0E0D\u0E2B\u0E32\u0E43\u0E19\u0E40\u0E27\u0E47\u0E1A\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22`;
var PRIVACY = `\u0E2B\u0E19\u0E49\u0E32\u0E19\u0E35\u0E49\u0E2D\u0E18\u0E34\u0E1A\u0E32\u0E22\u0E27\u0E48\u0E32 zgen \u0E40\u0E01\u0E47\u0E1A\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E2D\u0E30\u0E44\u0E23 \u0E40\u0E2D\u0E32\u0E44\u0E1B\u0E17\u0E33\u0E2D\u0E30\u0E44\u0E23 \u0E41\u0E25\u0E30\u0E04\u0E38\u0E13\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E2D\u0E30\u0E44\u0E23\u0E1A\u0E49\u0E32\u0E07

## \u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E17\u0E35\u0E48\u0E40\u0E01\u0E47\u0E1A
- **\u0E1A\u0E31\u0E0D\u0E0A\u0E35 Google** \u0E0A\u0E37\u0E48\u0E2D \u0E2D\u0E35\u0E40\u0E21\u0E25 \u0E41\u0E25\u0E30\u0E23\u0E39\u0E1B\u0E42\u0E1B\u0E23\u0E44\u0E1F\u0E25\u0E4C \u0E43\u0E0A\u0E49\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A
- **\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E19\u0E33\u0E21\u0E32\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07** \u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E40\u0E25\u0E37\u0E2D\u0E01 \u0E27\u0E31\u0E19\u0E40\u0E27\u0E25\u0E32 \u0E41\u0E25\u0E30\u0E08\u0E33\u0E19\u0E27\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E41\u0E2A\u0E14\u0E07\u0E43\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34 \u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A \u0E41\u0E25\u0E30\u0E17\u0E33\u0E2A\u0E16\u0E34\u0E15\u0E34 \u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E40\u0E27\u0E47\u0E1A\u0E40\u0E1B\u0E34\u0E14\u0E14\u0E39\u0E44\u0E14\u0E49 \u0E08\u0E36\u0E07\u0E44\u0E21\u0E48\u0E04\u0E27\u0E23\u0E43\u0E2A\u0E48\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E25\u0E31\u0E1A\u0E2B\u0E23\u0E37\u0E2D\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E2A\u0E48\u0E27\u0E19\u0E15\u0E31\u0E27\u0E02\u0E2D\u0E07\u0E04\u0E19\u0E2D\u0E37\u0E48\u0E19
- **\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E1C\u0E48\u0E32\u0E19 API** \u0E40\u0E01\u0E47\u0E1A\u0E08\u0E33\u0E19\u0E27\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23\u0E41\u0E25\u0E30\u0E27\u0E31\u0E19\u0E40\u0E27\u0E25\u0E32 \u0E44\u0E21\u0E48\u0E40\u0E01\u0E47\u0E1A\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21
- **\u0E08\u0E33\u0E19\u0E27\u0E19\u0E04\u0E19\u0E40\u0E02\u0E49\u0E32\u0E0A\u0E21** \u0E19\u0E31\u0E1A\u0E40\u0E1B\u0E47\u0E19\u0E22\u0E2D\u0E14\u0E23\u0E27\u0E21\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19 \u0E44\u0E21\u0E48\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E44\u0E2D\u0E1E\u0E35
- **\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E41\u0E08\u0E49\u0E07\u0E1B\u0E31\u0E0D\u0E2B\u0E32** \u0E40\u0E01\u0E47\u0E1A\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E2D\u0E35\u0E40\u0E21\u0E25\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13 \u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E43\u0E2B\u0E49\u0E15\u0E2D\u0E1A\u0E01\u0E25\u0E31\u0E1A\u0E44\u0E14\u0E49

## \u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13
- \u0E44\u0E1F\u0E25\u0E4C\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E2A\u0E23\u0E49\u0E32\u0E07 \u0E0B\u0E36\u0E48\u0E07\u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38\u0E41\u0E25\u0E49\u0E27\u0E25\u0E1A\u0E40\u0E2D\u0E07
- \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E2D\u0E31\u0E14\u0E44\u0E27\u0E49\u0E42\u0E04\u0E25\u0E19
- \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E04\u0E49\u0E32\u0E07\u0E44\u0E27\u0E49 \u0E41\u0E25\u0E30\u0E01\u0E32\u0E23\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 \u0E40\u0E0A\u0E48\u0E19 \u0E18\u0E35\u0E21

\u0E25\u0E49\u0E32\u0E07\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E40\u0E1A\u0E23\u0E32\u0E27\u0E4C\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E41\u0E25\u0E49\u0E27\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E2A\u0E48\u0E27\u0E19\u0E19\u0E35\u0E49\u0E08\u0E30\u0E2B\u0E32\u0E22\u0E17\u0E31\u0E49\u0E07\u0E2B\u0E21\u0E14

## \u0E2A\u0E48\u0E07\u0E15\u0E48\u0E2D\u0E43\u0E2B\u0E49\u0E43\u0E04\u0E23\u0E1A\u0E49\u0E32\u0E07
\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E01\u0E14\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07 \u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E41\u0E25\u0E30\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E15\u0E49\u0E19\u0E41\u0E1A\u0E1A (\u0E16\u0E49\u0E32\u0E21\u0E35) \u0E08\u0E30\u0E16\u0E39\u0E01\u0E2A\u0E48\u0E07\u0E44\u0E1B\u0E22\u0E31\u0E07\u0E1C\u0E39\u0E49\u0E43\u0E2B\u0E49\u0E1A\u0E23\u0E34\u0E01\u0E32\u0E23\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E14\u0E49\u0E27\u0E22 AI \u0E20\u0E32\u0E22\u0E19\u0E2D\u0E01 \u0E0B\u0E36\u0E48\u0E07\u0E2D\u0E32\u0E08\u0E2D\u0E22\u0E39\u0E48\u0E15\u0E48\u0E32\u0E07\u0E1B\u0E23\u0E30\u0E40\u0E17\u0E28 \u0E40\u0E27\u0E47\u0E1A\u0E43\u0E0A\u0E49 Google Firebase \u0E40\u0E01\u0E47\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E41\u0E25\u0E30\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34 \u0E41\u0E25\u0E30\u0E43\u0E0A\u0E49 Vercel \u0E01\u0E31\u0E1A Google \u0E43\u0E2B\u0E49\u0E1A\u0E23\u0E34\u0E01\u0E32\u0E23\u0E40\u0E27\u0E47\u0E1A \u0E40\u0E23\u0E32\u0E44\u0E21\u0E48\u0E02\u0E32\u0E22\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13

\u0E2B\u0E19\u0E49\u0E32\u0E1B\u0E01\u0E41\u0E2A\u0E14\u0E07\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E22\u0E2D\u0E14\u0E23\u0E27\u0E21 \u0E16\u0E49\u0E32\u0E21\u0E35\u0E01\u0E32\u0E23\u0E42\u0E1E\u0E2A\u0E15\u0E4C\u0E2D\u0E31\u0E19\u0E14\u0E31\u0E1A\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49 \u0E08\u0E30\u0E41\u0E2A\u0E14\u0E07\u0E2D\u0E35\u0E40\u0E21\u0E25\u0E41\u0E04\u0E48 2 \u0E15\u0E31\u0E27\u0E2B\u0E19\u0E49\u0E32

## \u0E40\u0E01\u0E47\u0E1A\u0E19\u0E32\u0E19\u0E41\u0E04\u0E48\u0E44\u0E2B\u0E19
\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E27\u0E49\u0E08\u0E19\u0E01\u0E27\u0E48\u0E32\u0E04\u0E38\u0E13\u0E08\u0E30\u0E25\u0E1A\u0E40\u0E2D\u0E07\u0E43\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34 \u0E2B\u0E23\u0E37\u0E2D\u0E02\u0E2D\u0E43\u0E2B\u0E49\u0E40\u0E23\u0E32\u0E25\u0E1A \u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E27\u0E49\u0E15\u0E25\u0E2D\u0E14\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E22\u0E31\u0E07\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19

## \u0E2A\u0E34\u0E17\u0E18\u0E34\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13
\u0E04\u0E38\u0E13\u0E02\u0E2D\u0E14\u0E39 \u0E41\u0E01\u0E49\u0E44\u0E02 \u0E25\u0E1A \u0E02\u0E2D\u0E2A\u0E33\u0E40\u0E19\u0E32 \u0E2B\u0E23\u0E37\u0E2D\u0E04\u0E31\u0E14\u0E04\u0E49\u0E32\u0E19\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E44\u0E14\u0E49 \u0E15\u0E32\u0E21\u0E01\u0E0E\u0E2B\u0E21\u0E32\u0E22\u0E04\u0E38\u0E49\u0E21\u0E04\u0E23\u0E2D\u0E07\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E2A\u0E48\u0E27\u0E19\u0E1A\u0E38\u0E04\u0E04\u0E25 (PDPA) \u0E01\u0E14\u0E1B\u0E38\u0E48\u0E21\u0E41\u0E08\u0E49\u0E07\u0E1B\u0E31\u0E0D\u0E2B\u0E32\u0E43\u0E19\u0E40\u0E27\u0E47\u0E1A\u0E41\u0E25\u0E49\u0E27\u0E1A\u0E2D\u0E01\u0E40\u0E23\u0E32\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22`;

// src/site/content.ts
var track = (voice, at) => ({ voice, at, sec: 0, peaks: "", name: "", url: "" });
var COVER_SECTIONS = ["timeline", "usage", "jobs", "blocks", "faq", "closing"];
var DEFAULT_SITE = {
  brand: { tabTitle: "zgen", name: "zgen", logo: "", theme: "dark" },
  nav: [
    { page: "studio", label: "\u0E2A\u0E15\u0E39\u0E14\u0E34\u0E42\u0E2D", show: true, url: "" },
    { page: "history", label: "\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34", show: true, url: "" },
    { page: "tokens", label: "\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08", show: true, url: "" },
    { page: "api", label: "API", show: true, url: "" }
  ],
  footer: {
    text: "zgen \u0E2D\u0E48\u0E32\u0E19\u0E27\u0E48\u0E32 \u0E0B\u0E35\u0E40\u0E08\u0E19",
    links: [
      { label: "\u0E02\u0E49\u0E2D\u0E15\u0E01\u0E25\u0E07\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19", url: "/p/terms" },
      { label: "\u0E04\u0E27\u0E32\u0E21\u0E40\u0E1B\u0E47\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E15\u0E31\u0E27", url: "/p/privacy" }
    ]
  },
  maintenance: { on: false, message: "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E1B\u0E23\u0E31\u0E1A\u0E1B\u0E23\u0E38\u0E07\u0E40\u0E27\u0E47\u0E1A \u0E40\u0E14\u0E35\u0E4B\u0E22\u0E27\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32" },
  limits: {
    stop: false,
    stopMessage: "\u0E1B\u0E34\u0E14\u0E23\u0E31\u0E1A\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 \u0E40\u0E14\u0E35\u0E4B\u0E22\u0E27\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32",
    apiOn: true,
    v1PerUser: 10,
    v1Total: 10,
    freePerUser: 10,
    freeTotal: 60,
    longChars: 2e4
  },
  cover: {
    headline: "\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E21\u0E32 \u0E40\u0E14\u0E35\u0E4B\u0E22\u0E27\u0E1E\u0E39\u0E14\u0E43\u0E2B\u0E49",
    sub: "\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1E\u0E39\u0E14\u0E43\u0E19\u0E44\u0E21\u0E48\u0E01\u0E35\u0E48\u0E27\u0E34\u0E19\u0E32\u0E17\u0E35 \u0E40\u0E25\u0E37\u0E2D\u0E01\u0E44\u0E14\u0E49 {\u0E08\u0E33\u0E19\u0E27\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07} \u0E40\u0E2A\u0E35\u0E22\u0E07 \u0E25\u0E2D\u0E07\u0E01\u0E14\u0E1F\u0E31\u0E07\u0E02\u0E49\u0E32\u0E07\u0E25\u0E48\u0E32\u0E07\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22 \u0E44\u0E21\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E2A\u0E21\u0E31\u0E04\u0E23",
    cta: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E43\u0E0A\u0E49\u0E14\u0E49\u0E27\u0E22 Google",
    login: "\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A",
    consent: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E43\u0E0A\u0E49\u0E41\u0E2A\u0E14\u0E07\u0E27\u0E48\u0E32\u0E22\u0E2D\u0E21\u0E23\u0E31\u0E1A\u0E02\u0E49\u0E2D\u0E15\u0E01\u0E25\u0E07\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E41\u0E25\u0E30\u0E19\u0E42\u0E22\u0E1A\u0E32\u0E22\u0E04\u0E27\u0E32\u0E21\u0E40\u0E1B\u0E47\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E15\u0E31\u0E27",
    order: COVER_SECTIONS,
    showTimeline: true,
    tracks: [track("builtin-liam", 0), track("builtin-saga", 2.6), track("builtin-bram", 1.1), track("builtin-atlas", 3.9), track("builtin-sabrina", 0.5), track("builtin-lucian", 3.1)],
    showUsage: true,
    usageTitle: "\u0E21\u0E35\u0E04\u0E19\u0E43\u0E0A\u0E49\u0E08\u0E23\u0E34\u0E07\u0E41\u0E25\u0E49\u0E27\u0E21\u0E32\u0E01\u0E01\u0E27\u0E48\u0E32",
    usageUnit: "\u0E04\u0E19",
    exactUsers: true,
    showChars: true,
    charsLabel: "\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23\u0E17\u0E35\u0E48\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E17\u0E31\u0E49\u0E07\u0E2B\u0E21\u0E14",
    showViews: true,
    viewsLabel: "\u0E04\u0E19\u0E40\u0E02\u0E49\u0E32\u0E0A\u0E21\u0E40\u0E27\u0E47\u0E1A",
    clipsLabel: "\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27 {\u0E08\u0E33\u0E19\u0E27\u0E19} \u0E04\u0E23\u0E31\u0E49\u0E07",
    showGraph: true,
    showJobs: true,
    jobsTitle: "\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E07\u0E32\u0E19\u0E41\u0E1A\u0E1A\u0E44\u0E2B\u0E19\u0E1A\u0E49\u0E32\u0E07",
    jobs: [
      { job: "\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07", voice: "builtin-atlas" },
      { job: "\u0E04\u0E25\u0E34\u0E1B\u0E2A\u0E31\u0E49\u0E19", voice: "th-06" },
      { job: "\u0E2D\u0E48\u0E32\u0E19\u0E02\u0E48\u0E32\u0E27", voice: "th-03" },
      { job: "\u0E42\u0E06\u0E29\u0E13\u0E32", voice: "th-07" },
      { job: "\u0E2A\u0E2D\u0E19\u0E2B\u0E19\u0E31\u0E07\u0E2A\u0E37\u0E2D", voice: "th-11" },
      { job: "\u0E1E\u0E32\u0E01\u0E22\u0E4C\u0E01\u0E32\u0E23\u0E4C\u0E15\u0E39\u0E19", voice: "th-08" }
    ],
    blocks: [],
    faqTitle: "\u0E04\u0E33\u0E16\u0E32\u0E21\u0E17\u0E35\u0E48\u0E1E\u0E1A\u0E1A\u0E48\u0E2D\u0E22",
    faq: [],
    showClosing: true,
    closing: "\u0E1B\u0E23\u0E30\u0E42\u0E22\u0E04\u0E41\u0E23\u0E01\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13 \u0E2D\u0E22\u0E32\u0E01\u0E43\u0E2B\u0E49\u0E43\u0E04\u0E23\u0E1E\u0E39\u0E14"
  },
  studio: {
    placeholder: "\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E43\u0E2B\u0E49 {\u0E40\u0E2A\u0E35\u0E22\u0E07} \u0E1E\u0E39\u0E14",
    button: "\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07",
    buttonQueue: "\u0E15\u0E48\u0E2D\u0E04\u0E34\u0E27",
    examples: [
      { label: "\u0E25\u0E2D\u0E07\u0E40\u0E1B\u0E34\u0E14\u0E04\u0E25\u0E34\u0E1B\u0E2A\u0E31\u0E49\u0E19", text: "\u0E23\u0E39\u0E49\u0E44\u0E2B\u0E21\u0E27\u0E48\u0E32\u0E21\u0E35\u0E2A\u0E34\u0E48\u0E07\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E17\u0E33\u0E17\u0E38\u0E01\u0E27\u0E31\u0E19 \u0E41\u0E15\u0E48\u0E44\u0E21\u0E48\u0E40\u0E04\u0E22\u0E2A\u0E31\u0E07\u0E40\u0E01\u0E15\u0E40\u0E25\u0E22 \u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E08\u0E30\u0E40\u0E25\u0E48\u0E32\u0E43\u0E2B\u0E49\u0E1F\u0E31\u0E07\u0E20\u0E32\u0E22\u0E43\u0E19\u0E2B\u0E19\u0E36\u0E48\u0E07\u0E19\u0E32\u0E17\u0E35" },
      {
        label: "\u0E25\u0E2D\u0E07\u0E40\u0E25\u0E48\u0E32\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E25\u0E36\u0E01\u0E25\u0E31\u0E1A",
        text: "\u0E04\u0E37\u0E19\u0E19\u0E31\u0E49\u0E19\u0E1D\u0E19\u0E15\u0E01\u0E2B\u0E19\u0E31\u0E01 \u0E44\u0E1F\u0E17\u0E31\u0E49\u0E07\u0E2B\u0E21\u0E39\u0E48\u0E1A\u0E49\u0E32\u0E19\u0E14\u0E31\u0E1A\u0E25\u0E07\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19 \u0E41\u0E25\u0E49\u0E27\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E04\u0E32\u0E30\u0E1B\u0E23\u0E30\u0E15\u0E39\u0E01\u0E47\u0E14\u0E31\u0E07\u0E02\u0E36\u0E49\u0E19 \u0E17\u0E31\u0E49\u0E07\u0E17\u0E35\u0E48\u0E1A\u0E49\u0E32\u0E19\u0E2B\u0E25\u0E31\u0E07\u0E19\u0E31\u0E49\u0E19\u0E44\u0E21\u0E48\u0E21\u0E35\u0E43\u0E04\u0E23\u0E2D\u0E22\u0E39\u0E48\u0E21\u0E32\u0E2A\u0E34\u0E1A\u0E1B\u0E35\u0E41\u0E25\u0E49\u0E27"
      },
      { label: "\u0E25\u0E2D\u0E07\u0E42\u0E06\u0E29\u0E13\u0E32\u0E23\u0E49\u0E32\u0E19\u0E04\u0E49\u0E32", text: "\u0E01\u0E32\u0E41\u0E1F\u0E14\u0E35\u0E46 \u0E44\u0E21\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E23\u0E2D\u0E27\u0E31\u0E19\u0E2B\u0E22\u0E38\u0E14 \u0E41\u0E27\u0E30\u0E21\u0E32\u0E0A\u0E34\u0E21\u0E41\u0E01\u0E49\u0E27\u0E41\u0E23\u0E01\u0E02\u0E2D\u0E07\u0E27\u0E31\u0E19\u0E44\u0E14\u0E49\u0E17\u0E35\u0E48\u0E23\u0E49\u0E32\u0E19\u0E40\u0E23\u0E32 \u0E40\u0E1B\u0E34\u0E14\u0E15\u0E31\u0E49\u0E07\u0E41\u0E15\u0E48\u0E40\u0E08\u0E47\u0E14\u0E42\u0E21\u0E07\u0E40\u0E0A\u0E49\u0E32" }
    ],
    defaultVersion: "zgen-v1",
    shelfV1: ["builtin-liam", "builtin-atlas", "builtin-saga", "builtin-sabrina", "builtin-bram"],
    shelfFree: ["th-01", "th-06", "th-04", "th-05", "th-03"],
    emotions: [
      { label: "\u0E15\u0E37\u0E48\u0E19\u0E40\u0E15\u0E49\u0E19", tag: "[excited]" },
      { label: "\u0E40\u0E28\u0E23\u0E49\u0E32", tag: "[sad]" },
      { label: "\u0E01\u0E23\u0E30\u0E0B\u0E34\u0E1A", tag: "[whisper]" },
      { label: "\u0E21\u0E35\u0E04\u0E27\u0E32\u0E21\u0E2A\u0E38\u0E02", tag: "[happy]" },
      { label: "\u0E42\u0E01\u0E23\u0E18", tag: "[angry]" },
      { label: "\u0E2B\u0E31\u0E27\u0E40\u0E23\u0E32\u0E30", tag: "[laughing]" },
      { label: "\u0E16\u0E2D\u0E19\u0E2B\u0E32\u0E22\u0E43\u0E08", tag: "[sigh]" }
    ],
    hiddenVoices: [],
    voiceEdits: [],
    showUses: true,
    showMine: true,
    showClips: true,
    clipsTitle: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E04\u0E38\u0E13\u0E2A\u0E23\u0E49\u0E32\u0E07"
  },
  history: {
    keepMinutes: 60,
    title: "\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34",
    sub: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E27\u0E49\u0E43\u0E19\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E19\u0E35\u0E49 {\u0E40\u0E27\u0E25\u0E32} \u0E41\u0E25\u0E49\u0E27\u0E2B\u0E32\u0E22\u0E40\u0E2D\u0E07 \u0E42\u0E2B\u0E25\u0E14\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E27\u0E49\u0E01\u0E48\u0E2D\u0E19\u0E19\u0E30 \u0E2A\u0E48\u0E27\u0E19\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E22\u0E31\u0E07\u0E2D\u0E22\u0E39\u0E48",
    reuse: "\u0E43\u0E0A\u0E49\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E19\u0E35\u0E49\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
    expired: "\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38\u0E41\u0E25\u0E49\u0E27",
    empty: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E2A\u0E23\u0E49\u0E32\u0E07"
  },
  plans: {
    show: true,
    title: "\u0E43\u0E0A\u0E49\u0E1F\u0E23\u0E35\u0E01\u0E48\u0E2D\u0E19 \u0E2D\u0E22\u0E32\u0E01\u0E44\u0E14\u0E49\u0E21\u0E32\u0E01\u0E01\u0E27\u0E48\u0E32\u0E19\u0E35\u0E49\u0E04\u0E48\u0E2D\u0E22\u0E40\u0E1E\u0E34\u0E48\u0E21",
    sub: "\u0E23\u0E32\u0E04\u0E32\u0E15\u0E48\u0E2D\u0E40\u0E14\u0E37\u0E2D\u0E19 \u0E22\u0E01\u0E40\u0E25\u0E34\u0E01\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E44\u0E2B\u0E23\u0E48\u0E01\u0E47\u0E44\u0E14\u0E49",
    button: "\u0E40\u0E1B\u0E34\u0E14\u0E40\u0E23\u0E47\u0E27\u0E46 \u0E19\u0E35\u0E49",
    note: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E2B\u0E49\u0E2A\u0E21\u0E31\u0E04\u0E23 \u0E23\u0E32\u0E22\u0E25\u0E30\u0E40\u0E2D\u0E35\u0E22\u0E14\u0E2D\u0E32\u0E08\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E01\u0E48\u0E2D\u0E19\u0E40\u0E1B\u0E34\u0E14\u0E08\u0E23\u0E34\u0E07",
    showBalance: true,
    balanceTitle: "\u0E42\u0E17\u0E40\u0E04\u0E47\u0E19\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13",
    unlimited: "\u0E44\u0E21\u0E48\u0E08\u0E33\u0E01\u0E31\u0E14",
    unlimitedNote: "\u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49\u0E43\u0E0A\u0E49\u0E44\u0E14\u0E49\u0E1F\u0E23\u0E35\u0E17\u0E38\u0E01\u0E2D\u0E22\u0E48\u0E32\u0E07",
    // ตัวเลขตั้งให้ไม่ขาดทุน ถ้าต้องใช้โมเดลแบบเสียเงิน (คิดตามไบต์ ภาษาไทย 1 ตัว = 3 ไบต์)
    items: [
      { name: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E15\u0E49\u0E19", price: 39, highlight: false, perks: ["zgen v1 \u0E40\u0E14\u0E37\u0E2D\u0E19\u0E25\u0E30 10,000 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23", "zgen free \u0E43\u0E0A\u0E49\u0E44\u0E14\u0E49\u0E40\u0E15\u0E47\u0E21\u0E17\u0E35\u0E48", "\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E27\u0E49 24 \u0E0A\u0E31\u0E48\u0E27\u0E42\u0E21\u0E07"] },
      { name: "\u0E04\u0E23\u0E35\u0E40\u0E2D\u0E40\u0E15\u0E2D\u0E23\u0E4C", price: 59, highlight: true, perks: ["zgen v1 \u0E40\u0E14\u0E37\u0E2D\u0E19\u0E25\u0E30 20,000 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23", "\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27\u0E02\u0E36\u0E49\u0E19\u0E04\u0E23\u0E31\u0E49\u0E07\u0E25\u0E30 5,000 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23", "\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E27\u0E49 7 \u0E27\u0E31\u0E19", "\u0E25\u0E2D\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E01\u0E48\u0E2D\u0E19\u0E43\u0E04\u0E23"] },
      { name: "\u0E42\u0E1B\u0E23", price: 99, highlight: false, perks: ["zgen v1 \u0E40\u0E14\u0E37\u0E2D\u0E19\u0E25\u0E30 40,000 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23", "\u0E44\u0E14\u0E49\u0E04\u0E34\u0E27\u0E01\u0E48\u0E2D\u0E19\u0E15\u0E2D\u0E19\u0E04\u0E19\u0E40\u0E22\u0E2D\u0E30", "\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E27\u0E49 30 \u0E27\u0E31\u0E19", "\u0E15\u0E48\u0E2D API \u0E43\u0E0A\u0E49\u0E01\u0E31\u0E1A\u0E07\u0E32\u0E19\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E44\u0E14\u0E49"] }
    ]
  },
  api: {
    title: "API \u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A AI \u0E41\u0E25\u0E30\u0E23\u0E30\u0E1A\u0E1A\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34",
    sub: "\u0E2A\u0E23\u0E49\u0E32\u0E07 API Key \u0E2A\u0E48\u0E27\u0E19\u0E15\u0E31\u0E27\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E43\u0E2B\u0E49 AI Agent \u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E04\u0E23\u0E34\u0E1B\u0E15\u0E4C\u0E40\u0E23\u0E35\u0E22\u0E01\u0E40\u0E08\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E1C\u0E48\u0E32\u0E19 REST API",
    aiTitle: "\u0E43\u0E2B\u0E49 AI \u0E43\u0E0A\u0E49\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E02\u0E2D\u0E07\u0E40\u0E27\u0E47\u0E1A",
    aiSub: "\u0E04\u0E31\u0E14\u0E25\u0E2D\u0E01\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E19\u0E35\u0E49\u0E44\u0E1B\u0E27\u0E32\u0E07\u0E43\u0E19\u0E41\u0E0A\u0E15\u0E01\u0E31\u0E1A AI \u0E44\u0E14\u0E49\u0E40\u0E25\u0E22 \u0E2D\u0E22\u0E48\u0E32\u0E2A\u0E48\u0E07\u0E04\u0E35\u0E22\u0E4C\u0E43\u0E2B\u0E49\u0E04\u0E19\u0E2D\u0E37\u0E48\u0E19"
  },
  feedback: {
    on: true,
    button: "\u0E41\u0E08\u0E49\u0E07\u0E1B\u0E31\u0E0D\u0E2B\u0E32",
    title: "\u0E1A\u0E2D\u0E01\u0E40\u0E23\u0E32\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22",
    sub: "\u0E40\u0E08\u0E2D\u0E1B\u0E31\u0E0D\u0E2B\u0E32 \u0E2D\u0E22\u0E32\u0E01\u0E44\u0E14\u0E49\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E44\u0E2B\u0E19\u0E40\u0E1E\u0E34\u0E48\u0E21 \u0E2B\u0E23\u0E37\u0E2D\u0E2D\u0E22\u0E32\u0E01\u0E43\u0E2B\u0E49\u0E21\u0E35\u0E2D\u0E30\u0E44\u0E23",
    kinds: ["\u0E41\u0E08\u0E49\u0E07\u0E1B\u0E31\u0E0D\u0E2B\u0E32", "\u0E02\u0E2D\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E40\u0E1E\u0E34\u0E48\u0E21", "\u0E41\u0E19\u0E30\u0E19\u0E33\u0E1F\u0E35\u0E40\u0E08\u0E2D\u0E23\u0E4C"],
    placeholder: "\u0E40\u0E25\u0E48\u0E32\u0E43\u0E2B\u0E49\u0E1F\u0E31\u0E07\u0E2B\u0E19\u0E48\u0E2D\u0E22",
    thanks: "\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E41\u0E25\u0E49\u0E27 \u0E02\u0E2D\u0E1A\u0E04\u0E38\u0E13\u0E21\u0E32\u0E01"
  },
  pages: [
    { slug: "terms", title: "\u0E02\u0E49\u0E2D\u0E15\u0E01\u0E25\u0E07\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19", body: TERMS },
    { slug: "privacy", title: "\u0E19\u0E42\u0E22\u0E1A\u0E32\u0E22\u0E04\u0E27\u0E32\u0E21\u0E40\u0E1B\u0E47\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E15\u0E31\u0E27", body: PRIVACY }
  ]
};
var NEW_ITEM = {
  nav: { page: "link", label: "\u0E40\u0E21\u0E19\u0E39\u0E43\u0E2B\u0E21\u0E48", show: true, url: "https://" },
  "footer.links": { label: "\u0E25\u0E34\u0E07\u0E01\u0E4C\u0E43\u0E2B\u0E21\u0E48", url: "/" },
  "cover.tracks": track("builtin-liam", 0),
  "cover.jobs": { job: "\u0E07\u0E32\u0E19\u0E43\u0E2B\u0E21\u0E48", voice: "builtin-liam" },
  "cover.blocks": { title: "\u0E2B\u0E31\u0E27\u0E02\u0E49\u0E2D\u0E43\u0E2B\u0E21\u0E48", text: "", button: "", url: "" },
  "cover.faq": { q: "\u0E04\u0E33\u0E16\u0E32\u0E21\u0E43\u0E2B\u0E21\u0E48", a: "" },
  "studio.examples": { label: "\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E43\u0E2B\u0E21\u0E48", text: "" },
  "studio.emotions": { label: "\u0E2D\u0E32\u0E23\u0E21\u0E13\u0E4C\u0E43\u0E2B\u0E21\u0E48", tag: "[calm]" },
  "studio.voiceEdits": { id: "", name: "", desc: "", crown: false },
  "plans.items": { name: "\u0E41\u0E1E\u0E47\u0E01\u0E40\u0E01\u0E08\u0E43\u0E2B\u0E21\u0E48", price: 0, highlight: false, perks: [] },
  pages: { slug: "new-page", title: "\u0E2B\u0E19\u0E49\u0E32\u0E43\u0E2B\u0E21\u0E48", body: "" }
};
var MAX_TEXT = { "brand.logo": 45e3, "pages.body": 2e4 };
function fit(def, raw, path2) {
  if (Array.isArray(def)) {
    if (!Array.isArray(raw)) return def;
    const t = NEW_ITEM[path2] ?? "";
    return raw.slice(0, 400).map((x) => fit(t, x, path2));
  }
  if (def && typeof def === "object") {
    const src = raw && typeof raw === "object" ? raw : {};
    const out = {};
    for (const [k, v] of Object.entries(def)) out[k] = fit(v, src[k], path2 ? `${path2}.${k}` : k);
    return out;
  }
  if (typeof raw !== typeof def) return def;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : def;
  return typeof raw === "string" ? raw.slice(0, MAX_TEXT[path2] ?? 3e3) : raw;
}
var between = (n, min, max) => Math.min(max, Math.max(min, Math.round(n)));
function mergeSite(raw) {
  const site = fit(DEFAULT_SITE, raw, "");
  const src = raw && typeof raw === "object" ? raw : {};
  if (src.menu && !src.nav) {
    const old = { history: src.menu.history, tokens: src.menu.plans, api: src.menu.api };
    site.nav = site.nav.map((n) => old[n.page] === false ? { ...n, show: false } : n);
  }
  site.nav = site.nav.filter((n) => ["studio", "history", "tokens", "api", "link"].includes(n.page));
  site.history.keepMinutes = between(site.history.keepMinutes, 5, 1440);
  const L = site.limits;
  L.v1PerUser = between(L.v1PerUser, 1, 60);
  L.v1Total = between(L.v1Total, 1, 200);
  L.freePerUser = between(L.freePerUser, 1, 60);
  L.freeTotal = between(L.freeTotal, 1, 300);
  L.longChars = between(L.longChars, 500, 5e4);
  if (site.brand.logo && !/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(site.brand.logo)) site.brand.logo = "";
  if (site.brand.theme !== "light") site.brand.theme = "dark";
  site.cover.tracks = site.cover.tracks.slice(0, 10).map((t) => ({ ...t, at: Math.min(10, Math.max(0, t.at)), sec: Math.min(30, Math.max(0, t.sec)) }));
  const order = [...new Set(site.cover.order.filter((s) => COVER_SECTIONS.includes(s)))];
  site.cover.order = [...order, ...COVER_SECTIONS.filter((s) => !order.includes(s))];
  return site;
}

// server/siteConfig.ts
var CACHE_MS2 = 3e4;
var hit = null;
async function getSite(docsUrl) {
  if (hit && Date.now() - hit.at < CACHE_MS2) return hit.site;
  let site = hit?.site ?? DEFAULT_SITE;
  try {
    const res = await fetch(`${docsUrl}/site/content`, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const json = (await res.json()).fields?.json?.stringValue;
      site = mergeSite(JSON.parse(json || "null"));
    }
  } catch {
  }
  hit = { site, at: Date.now() };
  return site;
}

// server/freeTts.ts
import * as msEdgeModule from "msedge-tts";

// server/freeVoices.json
var freeVoices_default2 = {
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
var VOICES = freeVoices_default2;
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
  const hit2 = previewCache.get(voiceId);
  if (hit2) return hit2;
  const audio = await synthesizeFree({ voiceId, text: SAMPLES[VOICES[voiceId].l] || "1, 2, 3, 4, 5" });
  if (previewCache.size >= 80) previewCache.delete(previewCache.keys().next().value);
  previewCache.set(voiceId, audio);
  return audio;
}

// server/versions.ts
import crypto2 from "crypto";
var ENGINE_FREE = "free-tts";
var PAID_PREFIX = "paid:";
var DEFAULT_ENGINES = {
  "zgen-v1": "fish-audio/s3-pro:free",
  "zgen-free": ENGINE_FREE
};
function isValidEngine(engine) {
  const model = engine.startsWith(PAID_PREFIX) ? engine.slice(PAID_PREFIX.length) : engine;
  return engine === ENGINE_FREE || model.length <= 90 && /^[a-z0-9~][\w.-]*\/[\w.-]+(:[\w.-]+)?$/i.test(model);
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
var FIRESTORE_DOCS = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId || "(default)"}/documents`;
var userRateLimitBuckets = /* @__PURE__ */ new Map();
var globalRateLimitBucket = [];
var freeUserBuckets = /* @__PURE__ */ new Map();
var freeGlobalBucket = [];
var previewBucket = [];
var voiceFileBucket = [];
var modelSecret = () => process.env.MODEL_SECRET?.trim() || cleanApiKey(process.env.OPENROUTER_API_KEY) || "zgen-dev";
var NonRetryableError = class extends Error {
};
var BusyError = class extends NonRetryableError {
};
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
var pcmOnlyModels = /* @__PURE__ */ new Set();
async function callOpenRouterTTS(params) {
  const paid = params.openrouterModelId.startsWith(PAID_PREFIX);
  if (paid) params = { ...params, openrouterModelId: params.openrouterModelId.slice(PAID_PREFIX.length) };
  const keyName = paid ? "OPENROUTER_API_KEY_PAID" : "OPENROUTER_API_KEY";
  const apiKey = cleanApiKey(process.env[keyName]);
  if (!apiKey) {
    throw new NonRetryableError(`\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 ${keyName} \u0E43\u0E19 Environment Variables \u0E02\u0E2D\u0E07\u0E40\u0E27\u0E47\u0E1A`);
  }
  if (!apiKey.startsWith("sk-or-")) {
    throw new NonRetryableError(
      `\u0E04\u0E48\u0E32 ${keyName} \u0E17\u0E35\u0E48\u0E15\u0E31\u0E49\u0E07\u0E44\u0E27\u0E49\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E04\u0E35\u0E22\u0E4C\u0E02\u0E2D\u0E07 OpenRouter (\u0E15\u0E49\u0E2D\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E49\u0E19\u0E14\u0E49\u0E27\u0E22 sk-or-v1- \u0E41\u0E15\u0E48\u0E04\u0E48\u0E32\u0E17\u0E35\u0E48\u0E15\u0E31\u0E49\u0E07\u0E02\u0E36\u0E49\u0E19\u0E15\u0E49\u0E19\u0E14\u0E49\u0E27\u0E22 "${apiKey.slice(0, 4)}\u2026" \u0E22\u0E32\u0E27 ${apiKey.length} \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23) \u0E43\u0E2B\u0E49\u0E41\u0E01\u0E49\u0E04\u0E48\u0E32\u0E43\u0E19 Environment Variables / Secrets \u0E41\u0E25\u0E49\u0E27 deploy \u0E43\u0E2B\u0E21\u0E48`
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
        if (response.status === 429 && !/per.day/i.test(lastErrorText)) throw new BusyError("busy");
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
    if (!API_KEY_PATTERN.test(token)) return null;
    return { type: "apiKey", keyHash: crypto3.createHash("sha256").update(token).digest("hex") };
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
  const res = await fetch(`${FIRESTORE_DOCS}/${collectionPath}/${docId}`, {
    headers: idToken ? { Authorization: `Bearer ${idToken}` } : {}
  });
  if (!res.ok) return null;
  return res.json();
}
var userHits = /* @__PURE__ */ new Map();
async function cachedUser(uid, idToken) {
  const hit2 = userHits.get(uid);
  if (hit2 && Date.now() - hit2.at < 6e4) return hit2.doc;
  const docJson = await firestoreRestGetDoc("users", uid, idToken);
  if (userHits.size > 5e3) userHits.clear();
  if (docJson) userHits.set(uid, { doc: docJson, at: Date.now() });
  return docJson;
}
async function apiKeyUid(keyHash, res) {
  const check = await checkApiKey(keyHash, FIRESTORE_DOCS);
  if (check.ok === true) return check.uid;
  res.status(check.status).json({ error: check.error });
  return null;
}
var versionsHit = null;
async function fetchPublicVersions() {
  if (versionsHit && Date.now() - versionsHit.at < 6e4) return versionsHit.docs;
  const docs = await Promise.all(
    Object.keys(DEFAULT_ENGINES).map((id) => firestoreRestGetDoc("models", id).then(parseFirestoreDoc).catch(() => null))
  );
  versionsHit = { docs: docs.filter((d) => Boolean(d?.id)), at: Date.now() };
  return versionsHit.docs;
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
var modelsHit = null;
async function fetchEnabledModelDocs(idToken) {
  if (modelsHit && Date.now() - modelsHit.at < 6e4) return modelsHit.docs;
  const docs = await readEnabledModelDocs(idToken);
  if (docs.length) modelsHit = { docs, at: Date.now() };
  return docs;
}
async function readEnabledModelDocs(idToken) {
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
      hasOpenRouterKey: Boolean(cleanApiKey(process.env.OPENROUTER_API_KEY)),
      hasPaidKey: Boolean(cleanApiKey(process.env.OPENROUTER_API_KEY_PAID))
    });
  });
  app.get("/api/admin/key-status", async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult || authResult.type !== "firebase" || !authResult.emailVerified || !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: "\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    const keyName = req.query.slot === "paid" ? "OPENROUTER_API_KEY_PAID" : "OPENROUTER_API_KEY";
    const key = cleanApiKey(process.env[keyName]);
    if (!key) {
      res.json({ hasKey: false, valid: false, message: `\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32 ${keyName} \u0E43\u0E19 Environment Variables` });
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
    if (authResult.type === "apiKey" && !await apiKeyUid(authResult.keyHash, res)) return;
    const docs = authResult.type === "firebase" ? await fetchEnabledModelDocs(authResult.idToken) : await fetchPublicVersions();
    const ids = docs.some((d) => d.id.startsWith("zgen-")) ? docs.filter((d) => d.id.startsWith("zgen-")).map((d) => d.id) : Object.keys(DEFAULT_ENGINES);
    const models = ids.flatMap((id) => {
      const v = resolveVersion(id, docs, modelSecret());
      return v ? [{ id, displayName: v.displayName, maxChars: v.maxChars, costPerChar: v.costPerChar }] : [];
    });
    res.json({ models });
  });
  app.get("/api/site", async (_req, res) => {
    const r = await publicInfo(FIRESTORE_DOCS);
    if (!r) {
      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({ error: "\u0E10\u0E32\u0E19\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E27\u0E48\u0E32\u0E07\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    res.setHeader("Cache-Control", r.fresh ? "public, max-age=0, s-maxage=60, stale-while-revalidate=86400, stale-if-error=86400" : "public, max-age=0, s-maxage=30");
    res.json(r.info);
  });
  app.get("/api/live", async (_req, res) => {
    const live = await liveNumbers(FIRESTORE_DOCS);
    if (live === void 0) {
      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({ error: "\u0E10\u0E32\u0E19\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E44\u0E21\u0E48\u0E27\u0E48\u0E32\u0E07\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=15, stale-while-revalidate=30");
    res.json({ live });
  });
  app.post("/api/visit", async (req, res) => {
    const ip = String(req.headers["x-forwarded-for"] || req.ip || "").split(",")[0].trim();
    await addVisit(ip, FIRESTORE_DOCS);
    res.setHeader("Cache-Control", "no-store");
    res.status(204).end();
  });
  app.get("/api/voice-file/:key", async (req, res) => {
    const check = checkSlidingWindowRateLimit(voiceFileBucket, Date.now(), 60);
    res.setHeader("Cache-Control", "no-store");
    if (!VOICE_KEY.test(req.params.key) || !check.allowed) {
      res.status(check.allowed ? 404 : 429).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E44\u0E1F\u0E25\u0E4C\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E19\u0E35\u0E49" });
      return;
    }
    voiceFileBucket = check.updatedTimestamps;
    const f = await voiceFile(req.params.key, FIRESTORE_DOCS);
    if (f.status !== 200 || !f.data || !f.mime) {
      res.status(f.status).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E44\u0E1F\u0E25\u0E4C\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E19\u0E35\u0E49" });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
    res.setHeader("Content-Type", f.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(f.data);
  });
  app.get("/api/voices", (_req, res) => {
    res.json({ voices: API_VOICES });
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
      const uid = await apiKeyUid(authResult.keyHash, res);
      if (uid) res.json({ user: { uid }, keyActive: true });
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
      res.status(400).json({ error: "\u0E14\u0E39\u0E1B\u0E23\u0E30\u0E27\u0E31\u0E15\u0E34\u0E44\u0E14\u0E49\u0E1A\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E40\u0E27\u0E47\u0E1A\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19 \u0E40\u0E2A\u0E35\u0E22\u0E07\u0E17\u0E35\u0E48\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E1C\u0E48\u0E32\u0E19 API \u0E08\u0E30\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E27\u0E49" });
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
    const viaKey = authResult.type === "apiKey";
    let uid;
    let idToken;
    if (authResult.type === "apiKey") {
      const keyUid = await apiKeyUid(authResult.keyHash, res);
      if (!keyUid) return;
      uid = keyUid;
    } else {
      if (!authResult.emailVerified) {
        res.status(403).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E2D\u0E35\u0E40\u0E21\u0E25\u0E01\u0E48\u0E2D\u0E19\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19" });
        return;
      }
      uid = authResult.uid;
      idToken = authResult.idToken;
    }
    const site = await getSite(FIRESTORE_DOCS);
    const { modelId, model, text, isAdminTest, speed, pitch, format } = req.body || {};
    let { voice, referenceAudioBase64, referenceText } = req.body || {};
    const isAdmin = authResult.type === "firebase" && isAdminEmail(authResult.email);
    if (!isAdmin && (site.limits.stop || site.maintenance.on)) {
      res.status(503).json({ error: site.maintenance.on ? site.maintenance.message : site.limits.stopMessage });
      return;
    }
    if (viaKey && !site.limits.apiOn) {
      res.status(503).json({ error: "\u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49\u0E1B\u0E34\u0E14\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E1C\u0E48\u0E32\u0E19 API \u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    if (typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E2A\u0E23\u0E49\u0E32\u0E07\u0E40\u0E2A\u0E35\u0E22\u0E07" });
      return;
    }
    if (isAdminTest && !isAdmin) {
      res.status(403).json({ error: "\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19\u0E17\u0E35\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E42\u0E21\u0E40\u0E14\u0E25\u0E44\u0E14\u0E49" });
      return;
    }
    const askedModel = String(modelId || model || "").trim().toLowerCase().replace(/\s+/g, "-");
    let targetModelKey = askedModel || "zgen-v1";
    if (viaKey && !referenceAudioBase64) {
      const found = findApiVoice(voice, askedModel || void 0);
      if (!found) {
        res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2B\u0E23\u0E37\u0E2D\u0E23\u0E38\u0E48\u0E19\u0E19\u0E35\u0E49 \u0E14\u0E39\u0E23\u0E32\u0E22\u0E0A\u0E37\u0E48\u0E2D\u0E44\u0E14\u0E49\u0E17\u0E35\u0E48 GET /api/voices" });
        return;
      }
      targetModelKey = found.model;
      if (found.model === "zgen-v1") {
        const ref = await builtinReference(found.id).catch((e) => {
          console.error(`[generate] ${e}`);
          return null;
        });
        if (!ref) {
          res.status(500).json({ error: "\u0E42\u0E2B\u0E25\u0E14\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E2D\u0E37\u0E48\u0E19" });
          return;
        }
        referenceAudioBase64 = ref.audio;
        referenceText = ref.text;
        voice = void 0;
      } else {
        voice = found.id;
      }
    }
    const [docs, userDocJson] = await Promise.all([
      idToken ? fetchEnabledModelDocs(idToken) : fetchPublicVersions(),
      idToken ? cachedUser(uid, idToken) : null
    ]);
    const userDoc = parseFirestoreDoc(userDocJson);
    if (userDoc?.disabled === true) {
      res.status(403).json({ error: "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A\u0E01\u0E32\u0E23\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    let version = resolveVersion(targetModelKey, docs, modelSecret());
    if (!version && isAdminTest) {
      const d = parseFirestoreDoc(await firestoreRestGetDoc("models", targetModelKey, idToken));
      if (d) version = resolveVersion(targetModelKey, [d], modelSecret());
    }
    if (!version) {
      res.status(400).json({ error: "\u0E23\u0E38\u0E48\u0E19\u0E40\u0E2A\u0E35\u0E22\u0E07\u0E19\u0E35\u0E49\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E40\u0E1B\u0E34\u0E14\u0E43\u0E2B\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E35\u0E40\u0E1F\u0E23\u0E0A\u0E2B\u0E19\u0E49\u0E32\u0E41\u0E25\u0E49\u0E27\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E23\u0E38\u0E48\u0E19\u0E43\u0E2B\u0E21\u0E48" });
      return;
    }
    const free = version.engine === ENGINE_FREE;
    const now = Date.now();
    const buckets = free ? freeUserBuckets : userRateLimitBuckets;
    const globalLimit = free ? site.limits.freeTotal : site.limits.v1Total;
    const userLimit = free ? site.limits.freePerUser : site.limits.v1PerUser;
    const userCheck = checkSlidingWindowRateLimit(buckets.get(uid) || [], now, userLimit);
    const globalCheck = checkSlidingWindowRateLimit(free ? freeGlobalBucket : globalRateLimitBucket, now, globalLimit);
    if (!userCheck.allowed || !globalCheck.allowed) {
      const scope = !userCheck.allowed ? "user" : "global";
      const retryAfterSec = Math.max(userCheck.retryAfterSec, globalCheck.retryAfterSec);
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({ error: rateLimitMessageThai(scope, retryAfterSec, scope === "user" ? userLimit : globalLimit), retryAfterSec, scope });
      return;
    }
    buckets.set(uid, userCheck.updatedTimestamps);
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
      const id = `gen_${Date.now().toString(36)}${crypto3.randomBytes(3).toString("hex")}`;
      if (authResult.type === "apiKey") {
        await logApiUsage(FIRESTORE_DOCS, { id, uid, keyHash: authResult.keyHash, model: targetModelKey, chars });
      }
      if (format === "audio") {
        res.setHeader("Content-Type", mimeType);
        res.end(buffer);
        return;
      }
      res.json({
        id,
        audioBase64: buffer.toString("base64"),
        mimeType,
        byteLength: buffer.byteLength,
        chars,
        cost,
        durationMs: Date.now() - startedAt
      });
    } catch (error) {
      if (error instanceof BusyError) {
        res.setHeader("Retry-After", "15");
        res.status(429).json({ error: "\u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49\u0E04\u0E19\u0E43\u0E0A\u0E49\u0E40\u0E22\u0E2D\u0E30 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D\u0E2A\u0E31\u0E01\u0E04\u0E23\u0E39\u0E48\u0E41\u0E25\u0E49\u0E27\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48", retryAfterSec: 15, scope: "global" });
        return;
      }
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
