// Vercel Serverless Function: ทุกคำขอ /api/* ถูก rewrite มาที่นี่ (ดู vercel.json)
// ใช้แอป Express ชุดเดียวกับ server.ts ส่วนหน้าเว็บ Vercel เสิร์ฟจาก dist/ เอง
import { createApiApp } from '../server/api.js';

export default createApiApp();
