# zgen — สตูดิโอเจนเสียง AI

เว็บแอปสร้างเสียงพูดภาษาไทยและโคลนเสียงด้วย AI พร้อมระบบประวัติ โทเค็น REST API สำหรับ AI Agent และหน้าจัดการผู้ดูแลระบบ

---

## โครงสร้างโปรเจกต์

```text
/
├── src/                        # Frontend (React + TypeScript + Vite + Tailwind CSS v4)
│   ├── components/             # UI Components (AppShell, AudioPlayer, VoiceRecorder, ErrorBoundary)
│   ├── lib/                    # Firebase client SDK initialization & error wrapper
│   ├── pages/                  # หน้าเว็บทั้งหมด (Login, Studio, History, Tokens, ApiKeys, Admin)
│   ├── services/               # Firestore/Storage services & TTS client
│   ├── types/                  # TypeScript interfaces
│   └── utils/                  # Pure logic + audio WAV/MP3 utilities + unit tests
├── functions/                  # Backend Firebase Cloud Functions v2 (Node.js/TypeScript)
│   └── src/
│       ├── index.ts            # REST API (/api/models, /api/generate, /api/me, /api/history, /api/admin/*)
│       ├── openrouter.ts       # ตัวกลางเรียก OpenRouter พร้อมระบบ Retry 4 ครั้ง (5xx หรือไฟล์ < 5KB)
│       ├── rateLimit.ts        # จำกัดอัตรา 10 ครั้ง/นาทีต่อผู้ใช้ใน Firestore
│       └── types.ts            # Admin email allowlist & types
├── server.ts                   # Express dev/preview server (Proxy OpenRouter สำหรับรันใน container)
├── firestore.rules             # กฎความปลอดภัย Firestore (RBAC, Validation, PII isolation)
├── storage.rules               # กฎความปลอดภัย Firebase Storage
├── firestore.indexes.json      # Composite indexes สำหรับ query ของผู้ใช้
├── firebase.json               # Config สำหรับ Hosting, Functions, Firestore และ Storage
└── firebase-blueprint.json     # Blueprint โครงสร้างข้อมูล Firestore
```

---

## โครงสร้าง Firestore Collections

| Collection | คำอธิบาย | ฟิลด์สำคัญ |
| :--- | :--- | :--- |
| `users/{uid}` | ข้อมูลบัญชีผู้ใช้และโทเค็น | `uid`, `email`, `displayName`, `role` (`admin` \| `user`), `tokenBalance`, `unlimited`, `disabled`, `createdAt`, `updatedAt` |
| `models/{modelId}` | รายการโมเดล TTS (ไม่ hardcode) | `id`, `displayName`, `openrouterModelId`, `enabled`, `isDefault`, `supportsCloning`, `voices[]`, `maxChars`, `costPerChar`, `order`, `note` |
| `generations/{id}` | ประวัติและ Log การเจนเสียงทุกครั้ง | `id`, `uid`, `modelId`, `modelName`, `text`, `voice`, `isCloned`, `chars`, `cost`, `status`, `durationMs`, `storagePath`, `audioUrl`, `error`, `createdAt` |
| `voiceProfiles/{id}` | เสียงต้นแบบที่ผู้ใช้บันทึกเป็น "เสียงของฉัน" | `id`, `uid`, `name`, `referenceText`, `storagePath`, `audioUrl`, `durationSec`, `mimeType`, `consentConfirmed`, `createdAt` |
| `apiKeys/{id}` | API Key ส่วนตัว (เก็บเฉพาะ SHA-256 hash) | `id`, `uid`, `name`, `keyHash`, `keyPrefix`, `revoked`, `createdAt` |
| `system/config` | การตั้งค่าระบบและประกาศ | `allowSignups`, `announcement`, `updatedAt`, `updatedBy` |
| `sharedVoices/{id}` | คลังเสียงกลางที่แอดมินเพิ่ม ทุกคนเลือกใช้ได้ (ไฟล์อยู่ใน Storage `sharedVoices/`) | `id`, `name`, `description`, `referenceText`, `storagePath`, `audioUrl`, `durationSec`, `mimeType`, `enabled`, `order`, `createdBy`, `createdAt`, `updatedAt` |
| `rateLimits/{uid}` | ตัวนับ Rate limit ต่อผู้ใช้ และ `rateLimits/_global` สำหรับลิมิตรวมทั้งเว็บ (เข้าถึงได้เฉพาะ Cloud Functions) | `timestamps[]`, `updatedAt` |

### โมเดลเริ่มต้น (สร้างอัตโนมัติใน Firestore เมื่อแอดมินเข้าใช้งานครั้งแรก)
1. `fish-audio/s3-pro:free` — **"Fish Audio S3 Pro (ฟรี)"** (รองรับโคลนเสียง, ค่าเริ่มต้น)
2. `heygen/heygen-voice-1-turbo:free` — **"HeyGen Voice Turbo (ฟรี)"** (รองรับโคลนเสียง)
3. `fish-audio/s2.1-pro-free:free` — **"Fish Audio S2.1 Pro (ฟรี)"** (รองรับโคลนเสียง)

---

## REST API Endpoints

> คู่มือล่าสุดอยู่ที่ [`public/llms.txt`](public/llms.txt) API ทำงานบน Vercel แล้ว ไม่ต้อง deploy Cloud Functions (ตารางด้านล่างเป็นของ Cloud Functions เดิม)

ทุก Endpoint ยืนยันตัวตนด้วย Header:
`Authorization: Bearer <API_KEY>` (คีย์ที่สร้างจากหน้า "API สำหรับ AI") หรือ Firebase ID Token

- **`GET /api/models`**  
  คืนค่ารายการโมเดลที่ `enabled: true` พร้อมรายการ `voices`
- **`GET /api/voices`**  
  คืนค่าคลังเสียงกลางที่เปิดใช้ `{ voices: [{ id, name, description, durationSec }] }`
- **`POST /api/generate`**  
  Body:
  ```json
  {
    "model": "fish-audio/s3-pro:free",
    "text": "[excited] สวัสดีครับ",
    "voice": "default",
    "sharedVoiceId": "sv_xxx",
    "voiceProfileId": "vp_xxx",
    "referenceAudioBase64": "data:audio/wav;base64,...",
    "referenceText": "คำถอดเสียงของไฟล์ต้นแบบ"
  }
  ```
  Response: `{ "id": "...", "audioUrl": "...", "chars": 21, "cost": 0 }`  
  *ลิมิต: ต่อผู้ใช้ 10 ครั้ง/นาที และรวมทั้งเว็บ 10 ครั้ง/นาที ถ้าติดลิมิตจะได้ HTTP 429 พร้อม `{ error, retryAfterSec }` และ Header `Retry-After` ให้รอแล้วค่อยส่งใหม่*  
  *หมายเหตุ: ถ้าส่ง `referenceAudioBase64` หรือ `voiceProfileId` จะไม่ส่ง `voice` ไปยัง OpenRouter*
- **`GET /api/me`**  
  คืนค่าข้อมูลผู้ใช้ `uid`, `email`, `displayName`, `role`, `unlimited`, `tokenBalance`, `disabled`
- **`GET /api/history`**  
  คืนค่าประวัติการเจนเสียงล่าสุด 50 รายการของผู้ใช้
- **`POST /api/admin/test-model`** (เฉพาะ Admin)  
  ทดสอบเจนประโยคสั้นๆ สำหรับโมเดลที่ระบุ
- **`POST /api/admin/reset-all-tokens`** (เฉพาะ Admin)  
  รีเซ็ต `tokenBalance` ของผู้ใช้ทุกคน

---

## การตั้งค่า Secret และ Deploy

### 1. ตั้งค่า Secret `OPENROUTER_API_KEY`
- **ใน AI Studio**: ไปที่ Settings -> Secrets แล้วเพิ่ม `OPENROUTER_API_KEY`
- **ใน Firebase Cloud Functions (Production)**:
  ```bash
  firebase functions:secrets:set OPENROUTER_API_KEY
  ```

### 2. ติดตั้ง Dependencies และ Build
```bash
npm install
npm --prefix functions install
npm run build
```

### 3. Deploy ขึ้น Firebase
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage,functions,hosting
```

---

## Deploy บน Vercel

- หน้าเว็บ: Vercel build ด้วย `npm run build` แล้วเสิร์ฟ `dist/`
- API: `api/index.mjs` คือฟังก์ชันที่ Vercel รันจริง (ตัวคั่นที่บอก error ตอนเริ่มทำงาน) โหลดแอปจาก `api/_app.mjs` ซึ่งสร้างจาก `server/vercel.ts` ด้วย `npm run build:api` (รวมอยู่ใน `npm run build` แล้ว) เป็น JavaScript ที่บันเดิลแล้ว Vercel จึงไม่ต้องคอมไพล์ TypeScript เอง ทุกคำขอ `/api/*` ถูก rewrite มาที่นี่ (ดู `vercel.json`)
- แก้โค้ดใน `server/*.ts` หรือ `src/utils/studioLogic.ts` แล้ว ต้องรัน `npm run build` และ commit `api/_app.mjs` ด้วย
- ต้องตั้ง Environment Variable `OPENROUTER_API_KEY` ใน Vercel → Project → Settings → Environment Variables แล้ว Redeploy
- เพิ่มโดเมน `*.vercel.app` ของโปรเจกต์ใน Firebase → Authentication → Authorized domains
- ต้องใช้ Node 22 ขึ้นไป (`engines` ใน package.json): firebase-admin ใช้แพ็กเกจ jose ที่เป็น ESM อย่างเดียว ซึ่ง Node 20 โหลดไม่ได้ (error `ERR_REQUIRE_ESM`)
- ข้อจำกัด: ขนาดคำขอสูงสุดประมาณ 4.5MB (ไฟล์โคลนเสียงยาวมากอาจเกิน), Rate limit ในหน่วยความจำนับแยกตามอินสแตนซ์ของ Vercel, แพ็กเกจ Hobby ห้ามใช้เชิงพาณิชย์
