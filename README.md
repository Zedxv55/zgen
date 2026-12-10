# สตูดิโอเจนเสียง AI (AI Voice Studio TH)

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
| `rateLimits/{uid}` | ตัวนับ Rate limit (เข้าถึงได้เฉพาะ Cloud Functions) | `timestamps[]`, `updatedAt` |

### โมเดลเริ่มต้น (สร้างอัตโนมัติใน Firestore เมื่อแอดมินเข้าใช้งานครั้งแรก)
1. `fish-audio/s3-pro:free` — **"Fish Audio S3 Pro (ฟรี)"** (รองรับโคลนเสียง, ค่าเริ่มต้น)
2. `heygen/heygen-voice-1-turbo:free` — **"HeyGen Voice Turbo (ฟรี)"** (รองรับโคลนเสียง)
3. `fish-audio/s2.1-pro-free:free` — **"Fish Audio S2.1 Pro (ฟรี)"** (รองรับโคลนเสียง)

---

## REST API Endpoints (Cloud Functions)

ทุก Endpoint ยืนยันตัวตนด้วย Header:
`Authorization: Bearer <API_KEY>` (คีย์ที่สร้างจากหน้า "API สำหรับ AI") หรือ Firebase ID Token

- **`GET /api/models`**  
  คืนค่ารายการโมเดลที่ `enabled: true` พร้อมรายการ `voices`
- **`POST /api/generate`**  
  Body:
  ```json
  {
    "model": "fish-audio/s3-pro:free",
    "text": "[excited] สวัสดีครับ",
    "voice": "default",
    "voiceProfileId": "vp_xxx",
    "referenceAudioBase64": "data:audio/wav;base64,...",
    "referenceText": "คำถอดเสียงของไฟล์ต้นแบบ"
  }
  ```
  Response: `{ "id": "...", "audioUrl": "...", "chars": 21, "cost": 0 }`  
  *หมายเหตุ: ระบบจำกัดอัตรา 10 ครั้ง/นาทีต่อผู้ใช้ และถ้าส่ง `referenceAudioBase64` หรือ `voiceProfileId` จะไม่ส่ง `voice` ไปยัง OpenRouter*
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
