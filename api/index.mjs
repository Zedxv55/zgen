// ฟังก์ชัน API บน Vercel (เขียนเอง ไม่ได้สร้างอัตโนมัติ)
// โหลดแอปจริงจาก ./_app.mjs (สร้างด้วย npm run build:api จาก server/vercel.ts)
// ถ้าโหลดไม่สำเร็จ จะตอบ JSON ที่บอกสาเหตุ แทนหน้า 500 เปล่าๆ ของ Vercel
let appPromise;

export default async function handler(req, res) {
  try {
    appPromise ||= import('./_app.mjs').then((m) => m.default);
    const app = await appPromise;
    return app(req, res);
  } catch (err) {
    appPromise = undefined;
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'API บน Vercel เริ่มทำงานไม่สำเร็จ',
        detail: String((err && err.code ? `${err.code}: ` : '') + (err && err.message)).slice(0, 500),
      })
    );
  }
}
