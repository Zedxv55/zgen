// ต้นฉบับของฟังก์ชัน Vercel: npm run build:api จะบันเดิลไฟล์นี้เป็น api/index.mjs (ไฟล์ที่ Vercel รันจริง)
// ใช้แอป Express ชุดเดียวกับ server.ts ส่วนหน้าเว็บ Vercel เสิร์ฟจาก dist/ เอง
import { createApiApp } from './api.js';

export default createApiApp();
