# AGENTS.md — คู่มือสำหรับ AI / นักพัฒนาที่เข้ามาพัฒนาต่อ

เอกสารนี้อธิบายข้อตกลงเชิงสถาปัตยกรรมและข้อกำหนดด้านความปลอดภัยของโปรเจกต์ **zgen** เพื่อให้ agent หรือนักพัฒนาสามารถแก้ไขและขยายฟีเจอร์ต่อได้อย่างปลอดภัย

## 1. กฎเหล็กด้านความปลอดภัย (ห้ามละเมิด)
1. **ห้ามนำ `OPENROUTER_API_KEY` มาไว้ในโค้ด Frontend (`src/`) เด็ดขาด**: คีย์ต้องอ่านจาก `process.env.OPENROUTER_API_KEY` ใน `server.ts` หรือ `defineSecret('OPENROUTER_API_KEY')` ใน `functions/src/index.ts` เท่านั้น
2. **สิทธิ์แอดมิน (Admin Allowlist)**: จำกัดเฉพาะ 2 อีเมลคือ `zbcd1053@gmail.com` และ `zeetosit@gmail.com` (พร้อม `email_verified === true`) และต้องตรวจสอบทั้งใน `firestore.rules`, `storage.rules`, `functions/src/index.ts` และ `server.ts`
3. **ห้ามผู้ใช้แก้ไขสิทธิ์และโทเค็นของตัวเอง**: ใน `firestore.rules` ห้ามผู้ใช้แก้ `role`, `tokenBalance`, `unlimited` หรือ `disabled` ใน `users/{uid}` การหักโทเค็นจริงทำใน Transaction ฝั่ง Cloud Functions (`functions/src/index.ts`)
4. **การเก็บ API Key**: เก็บเฉพาะ SHA-256 hash (`keyHash`) และคำนำหน้าแบบปิดบัง (`keyPrefix`) ใน `apiKeys/{id}` เท่านั้น ห้ามเก็บคีย์เต็มใน Firestore

## 2. รายละเอียดการเรียก OpenRouter TTS
- Endpoint: `POST https://openrouter.ai/api/v1/audio/speech`
- การโคลนเสียง: ส่ง `input_references` (ชนิด `input_audio` เป็น base64 data URL และ `text` เป็นคำถอดเสียงถ้ามี) และ **ห้ามส่งฟิลด์ `voice`** เมื่อมี `input_references`
- การ Retry อัตโนมัติ: ถ้า OpenRouter ตอบ HTTP `5xx` หรือขนาดไฟล์เสียง `< 5KB` (`5120` bytes) ให้รอ 3 วินาที แล้วลองใหม่สูงสุด 4 ครั้ง (`src/utils/studioLogic.ts`, `functions/src/openrouter.ts`, `server.ts`)

## 2.1 คลังเสียงและการโคลนเสียง
- **คลังเสียงกลาง** (`sharedVoices`): แอดมินเพิ่มที่หน้าแอดมิน → คลังเสียง (`src/components/SharedVoicesAdmin.tsx`) ผู้ใช้เลือกใช้ได้แต่แก้ไม่ได้ หน้าเว็บไม่มีปุ่มดาวน์โหลดไฟล์ต้นแบบ (ไฟล์ยังอ่านได้ผ่าน Storage สำหรับผู้ใช้ที่ล็อกอิน เพราะต้องส่งเป็น reference)
- **โคลนเสียงตัวเอง**: ผู้ใช้ทั่วไปอัดจากไมค์ได้อย่างเดียว (อัปโหลดไฟล์ได้เฉพาะแอดมิน) และ `voiceProfiles` อ่าน/ใช้ได้เฉพาะเจ้าของบัญชี

## 2.15 รุ่น zgen (ผู้ใช้ไม่เห็นโมเดลจริง)
- ผู้ใช้เห็นแค่ชื่อรุ่น (`zgen v1`, `zgen free`) โมเดลจริงอยู่ที่ `server/versions.ts` และแอดมินเปลี่ยนได้ที่หน้าแอดมิน → รุ่น zgen
- เอกสาร `models/zgen-*` ใน Firestore ผู้ใช้อ่านได้ ช่อง `openrouterModelId` จึงเก็บแบบเข้ารหัส (`z1.…`) ด้วย env `MODEL_SECRET` (ไม่ได้ตั้ง = ใช้ `OPENROUTER_API_KEY`) ถอดไม่ได้จะกลับไปใช้ค่าเริ่มต้น
- **ห้ามใส่ชื่อโมเดลจริงในโค้ดที่หน้าเว็บผู้ใช้โหลด** (`src/` ยกเว้นหน้าแอดมินซึ่งแยกไฟล์ด้วย `React.lazy`) และห้ามส่ง error ดิบจากผู้ให้บริการให้คนที่ไม่ใช่แอดมิน
- `zgen free` ใช้ Edge TTS (`server/freeTts.ts`) ซึ่งไม่ใช่ API ทางการของ Microsoft ข้อความผู้ใช้ต้องผ่าน `prepareFreeText` ก่อนเสมอ (กันแทรก SSML)
- รายการเสียงสร้างจาก `scripts/build-free-voices.mjs` ได้ `src/data/freeVoices.json` (หน้าเว็บ) และ `server/freeVoices.json` (ชื่อเสียงจริง ฝั่งเซิร์ฟเวอร์เท่านั้น)
- Cloud Functions (`functions/`) ยังไม่รองรับรุ่น zgen

## 2.2 Rate limit
- ต่อผู้ใช้ `RATE_LIMIT_PER_MIN` (10) และรวมทั้งเว็บ `GLOBAL_RATE_LIMIT_PER_MIN` (10) ต่อนาที (`src/utils/studioLogic.ts`, `server.ts`, `functions/src/rateLimit.ts`)
- ติดลิมิตตอบ HTTP 429 + `{ error, retryAfterSec }` + Header `Retry-After` หน้าเว็บนับถอยหลังแล้วเปิดปุ่มให้เองเมื่อครบเวลา

## 3. จุดแยกแยะระหว่าง Preview Server กับ Firebase Cloud Functions
- **`server.ts`**: ใช้สำหรับรันแอปใน AI Studio Preview (Port 3000) และทำหน้าที่เป็น Proxy `/api/generate` ไปยัง OpenRouter โดยตรวจสอบ Firebase ID Token ด้วย `server/firebaseToken.ts` (ใช้ crypto ของ Node ไม่ใช้ firebase-admin เพราะ firebase-admin โหลดบน Vercel ไม่ได้) โค้ด API อยู่ที่ `server/api.ts` ใช้ร่วมกับ Vercel (`api/index.mjs` → `api/_app.mjs`)
- **`functions/src/`**: โค้ด Cloud Functions v2 สำหรับ Deploy จริงบน Firebase (รองรับ API Key `Bearer sk_studio_...`, Upload ไฟล์เข้า Storage, หักโทเค็นแบบ Atomic Transaction และ Rate limit ใน Firestore)
- หาก Deploy Cloud Functions แล้ว สามารถตั้ง `VITE_FUNCTIONS_BASE_URL` เพื่อชี้ Frontend ไปยัง Cloud Functions ได้ทันที

## 4. คำสั่งตรวจสอบก่อน Commit / Deploy
```bash
npx --yes tsx --test src/utils/studioLogic.test.ts server/versions.test.ts
npm run lint
npm run lint:rules
npm run build
npm --prefix functions run lint
```
