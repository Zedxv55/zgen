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
- **คลังเสียงกลาง** (`sharedVoices`): แอดมินลากไฟล์มาวางที่แอดมิน → คลังเสียง (`src/pages/admin/AdminVoices.tsx`) ผู้ใช้เลือกใช้ได้แต่แก้ไม่ได้
- **โคลนเสียงตัวเอง**: ผู้ใช้ทั่วไปอัดจากไมค์ได้อย่างเดียว (อัปโหลดไฟล์ได้เฉพาะแอดมิน) และ `voiceProfiles` อ่าน/ใช้ได้เฉพาะเจ้าของบัญชี

## 2.15 รุ่น zgen (ผู้ใช้ไม่เห็นโมเดลจริง)
- ผู้ใช้เห็นแค่ชื่อรุ่น (`zgen v1`, `zgen free`) โมเดลจริงอยู่ที่ `server/versions.ts` และแอดมินเปลี่ยนได้ที่หน้าแอดมิน → รุ่น zgen
- เอกสาร `models/zgen-*` ใน Firestore ผู้ใช้อ่านได้ ช่อง `openrouterModelId` จึงเก็บแบบเข้ารหัส (`z1.…`) ด้วย env `MODEL_SECRET` (ไม่ได้ตั้ง = ใช้ `OPENROUTER_API_KEY`) ถอดไม่ได้จะกลับไปใช้ค่าเริ่มต้น
- **ห้ามใส่ชื่อโมเดลจริงในโค้ดที่หน้าเว็บผู้ใช้โหลด** (`src/` ยกเว้นหน้าแอดมินซึ่งแยกไฟล์ด้วย `React.lazy`) และห้ามส่ง error ดิบจากผู้ให้บริการให้คนที่ไม่ใช่แอดมิน
- `zgen free` ใช้ Edge TTS (`server/freeTts.ts`) ซึ่งไม่ใช่ API ทางการของ Microsoft ข้อความผู้ใช้ต้องผ่าน `prepareFreeText` ก่อนเสมอ (กันแทรก SSML)
- รายการเสียงสร้างจาก `scripts/build-free-voices.mjs` ได้ `src/data/freeVoices.json` (หน้าเว็บ) และ `server/freeVoices.json` (ชื่อเสียงจริง ฝั่งเซิร์ฟเวอร์เท่านั้น)
- Cloud Functions (`functions/`) ยังไม่รองรับรุ่น zgen

## 2.16 ข้อมูลเก็บที่ไหน
- **โปรเจกต์นี้ไม่มี Firebase Storage** (bucket ตอบ 404) ห้ามเขียนโค้ดที่อัปโหลดไฟล์เข้า Storage
- เสียงที่ผู้ใช้สร้าง และเสียงที่ผู้ใช้อัดไว้โคลน: อยู่ใน IndexedDB ของเบราว์เซอร์ผู้ใช้ (`src/services/localStore.ts`) เสียงที่สร้างหมดอายุตาม `site.history.keepMinutes` (ค่าเริ่มต้น 60) Firestore เก็บแค่ข้อความ
- คลังเสียงแอดมิน: Firestore `sharedVoices` + `voiceAudio` (base64 หั่นชิ้น) ดู `src/services/voiceLibrary.ts`
- เนื้อหาหน้าเว็บที่แอดมินแก้ได้: Firestore `site/content` (JSON ก้อนเดียว) ดู `src/site/content.ts` เพิ่มช่องใหม่ที่ `DEFAULT_SITE` แล้ว `mergeSite` จัดการให้เอง
- สถิติและอันดับ: เบราว์เซอร์แอดมินอ่าน `generations` แล้วจำผลไว้ในเครื่อง (`src/services/usage.ts`) มุมมองโพสต์ต้องผ่าน `maskEmail` เสมอ
- ที่อยู่หน้าเว็บห้ามใช้ `/api` (บน Vercel เป็นของเซิร์ฟเวอร์) หน้า API อยู่ที่ `/developers`

## 2.17 API Key (`sk_studio_…`)
- ทำงานบน Vercel/AI Studio ได้เลย ไม่ต้องใช้ Cloud Functions (`functions/` เป็นของเก่า ไม่ได้ deploy)
- เว็บเขียน `keyLookup/{sha256 ของคีย์}` (`activateApiKeys`) เซิร์ฟเวอร์อ่านแบบไม่ล็อกอิน (`server/apiKeys.ts`) และ **firestore.rules เป็นคนเช็ก** ว่าคีย์ยังไม่ถูกระงับและเจ้าของยังไม่ถูกปิดบัญชี
- การเรียกผ่าน API ที่สำเร็จบันทึกลง `apiUsage` (uid, จำนวนตัวอักษร ไม่เก็บข้อความ) แอดมินนับรวมในหน้าสรุป หน่วยทุกที่คือตัวอักษร
- คู่มือสำหรับ AI: `public/llms.txt` แก้ API แล้วต้องแก้ไฟล์นี้ด้วย ไฟล์เสียงต้นแบบติดไปกับฟังก์ชันผ่าน `includeFiles` ใน `vercel.json`

## 2.18 ธีมสว่าง/มืด
- เขียนคลาสสีแบบธีมมืดอย่างเดียว ธีมสว่างสลับค่าตัวแปรสีใน `src/index.css` (`html.light`) ให้เอง
- ใช้ `bg-panel`, `text-white`, `text-zinc-400` ฯลฯ ห้ามใส่ hex ตรงๆ ยกเว้นตัวหนังสือบนพื้นสีประจำเสียง (`text-[#000]` หรือครอบด้วย `on-color`)

## 2.19 คิว บทยาว แจ้งปัญหา และเนื้อหาที่แอดมินแก้ได้
- สร้างเสียงทุกครั้งผ่านคิว `src/services/queue.ts` (อยู่นอก React เปลี่ยนหน้าแล้วทำต่อ) บทยาวแบ่งด้วย `splitText` แล้วรวมด้วย `joinAudio` (`src/utils/longText.ts`) ติดลิมิต (429) รอแล้วทำต่อเอง
- เพิ่มช่องที่แอดมินแก้ได้: ใส่ใน `DEFAULT_SITE` (`src/site/content.ts`) + ชื่อช่องใน `src/pages/admin/siteLabels.ts` ฟอร์มขึ้นเอง (`SiteForm.tsx`) เซิร์ฟเวอร์อ่านค่าเดียวกันผ่าน `server/siteConfig.ts` (ลิมิต ปิดปรับปรุง ปิด API)
- ลิงก์ที่แอดมินใส่ต้องผ่าน `safeUrl` เสมอ หน้าที่เขียนเองอยู่ที่ `/p/<slug>`
- แจ้งปัญหา: Firestore `feedback` ผู้ใช้อ่านของตัวเอง แอดมินตอบได้

## 2.20 โควตา Firestore (สำคัญ: เคยเต็มจนทั้งเว็บล็อกอินไม่ได้)
- ฐานข้อมูลฟรีอ่านได้วันละ 50,000 หน่วย รีเซ็ตราว 15:00 น. ไทย (14:00 ช่วงฤดูร้อนอเมริกา) **คิดตามขนาดข้อมูลที่กวาด** ไม่ใช่แค่จำนวนเอกสาร
- `voiceAudio` ก้อนใหญ่มาก ห้ามค้นด้วย `where` อ่านด้วยชื่อเอกสาร และผ่าน `/api/voice-file` (CDN) ก่อนเสมอ
- ข้อมูลที่ทุกคนอ่านเหมือนกันให้ผ่าน `/api/site` ห้ามเพิ่มการอ่าน Firestore ที่ทำงานทุกครั้งที่เปิดหน้า
- โควตาเต็มแล้วเว็บต้องยังเข้าใช้และสร้างเสียงได้ (`offlineProfile`) และห้ามแสดง error ดิบให้ผู้ใช้

## 2.21 ตัวเลขสดและคนเข้าชม
- Firestore `live/site` เก็บยอดรวม ผู้ใช้บวกได้ทีละ 1 ตามกฎ อ่านผ่าน `/api/live` (CDN 15 วินาที) หน้าปกถามทุก 20 วินาที แอดมินเปิดหน้าสรุปแล้วแก้ให้ตรงของจริง (`syncLive`)
- ยอดใช้รายเสียงอยู่ใน `live/site.voices` (รหัสเสียง -> ครั้ง) นับเฉพาะเสียงของเว็บ ย้อนหลังคำนวณจากชื่อเสียงในประวัติ (`usesById`)
- คนเข้าชมนับผ่าน `/api/visit` วันละครั้งต่อเบราว์เซอร์ ไม่บันทึกไอพี กุญแจวัน (`liveDay`) มี 3 ที่ต้องตรงกัน: กฎ, `server/publicData.ts`, `src/services/live.ts`

## 2.22 ประวัติแยกตามคน และคีย์สมาชิก
- ประวัติที่ผู้ใช้เห็นอ่านจาก `users/{uid}/gens` (อ่านเฉพาะของคนนั้น) `generations` ยังเขียนไว้ให้แอดมินดูและนับสถิติ
- สถิติแอดมินอ่านต่อด้วยรหัสเอกสาร (`gen_` + เวลา) ห้ามกลับไปเรียงด้วย createdAt เพราะจะกวาดทั้งชุดทุกครั้ง
- รุ่นที่โมเดลขึ้นต้น `paid:` เรียกด้วย `OPENROUTER_API_KEY_PAID` (แอดมินติ๊ก "ใช้คีย์สมาชิก" ในหน้ารุ่น)

## 2.2 Rate limit
- ต่อผู้ใช้ `RATE_LIMIT_PER_MIN` (10) และรวมทั้งเว็บ `GLOBAL_RATE_LIMIT_PER_MIN` (10) ต่อนาที (`src/utils/studioLogic.ts`, `server.ts`, `functions/src/rateLimit.ts`)
- ติดลิมิตตอบ HTTP 429 + `{ error, retryAfterSec }` + Header `Retry-After` หน้าเว็บนับถอยหลังแล้วเปิดปุ่มให้เองเมื่อครบเวลา

## 3. จุดแยกแยะระหว่าง Preview Server กับ Firebase Cloud Functions
- **`server.ts`**: ใช้สำหรับรันแอปใน AI Studio Preview (Port 3000) และทำหน้าที่เป็น Proxy `/api/generate` ไปยัง OpenRouter โดยตรวจสอบ Firebase ID Token ด้วย `server/firebaseToken.ts` (ใช้ crypto ของ Node ไม่ใช้ firebase-admin เพราะ firebase-admin โหลดบน Vercel ไม่ได้) โค้ด API อยู่ที่ `server/api.ts` ใช้ร่วมกับ Vercel (`api/index.mjs` → `api/_app.mjs`)
- **`functions/src/`**: โค้ด Cloud Functions v2 สำหรับ Deploy จริงบน Firebase (รองรับ API Key `Bearer sk_studio_...`, Upload ไฟล์เข้า Storage, หักโทเค็นแบบ Atomic Transaction และ Rate limit ใน Firestore)
- หาก Deploy Cloud Functions แล้ว สามารถตั้ง `VITE_FUNCTIONS_BASE_URL` เพื่อชี้ Frontend ไปยัง Cloud Functions ได้ทันที

## 4. คำสั่งตรวจสอบก่อน Commit / Deploy
```bash
npx --yes tsx --test src/utils/*.test.ts server/*.test.ts
npm run lint
npm run lint:rules
npm run build
npm --prefix functions run lint
```
