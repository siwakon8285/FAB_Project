# FAB Web · สถานะ API

หน้าเดียวสำหรับทดสอบการเชื่อมต่อบน Mac ใช้ Next.js App Router, TypeScript และ npm ตาม package-lock.json ใช้ Node.js 24 และ Chrome สำหรับทดสอบผ่านเบราว์เซอร์

## เริ่มบนเครื่องพัฒนา

เปิด [API](../../backend/api/README.md) จาก root ใน terminal แรก

```bash
cd backend/api
cargo run --locked
```

เปิดเว็บจาก root ใน terminal ที่สอง

```bash
cd frontend/web
npm ci
npm run dev
```

เปิด http://127.0.0.1:3000/ แล้วกด “ตรวจอีกครั้ง” เพื่ออ่านผลใหม่ หยุดด้วย Ctrl-C ทั้งสอง terminal หากเปลี่ยนพอร์ต API ให้กำหนด `FAB_API_PORT` เป็นเลขพอร์ตเดียวกันในทั้งสอง terminal ก่อนเริ่ม เช่น `FAB_API_PORT=8081 npm run dev` ฝั่งเว็บใช้ [.env.example](.env.example) เป็นตัวอย่างสำหรับ .env.local ได้ ห้ามใส่ credential

Browser เรียก `GET /api/health` ที่ origin เดิม จากนั้น Next.js ตรวจ `GET /api/v1/health` ของ Rust บน IPv4 loopback โดยไม่ส่งต่อ cookie หรือ header จากผู้ใช้ ไม่ตาม redirect และรอไม่เกิน 3 วินาที ถ้า HTTP และ JSON ตรงสัญญาจะส่ง 200 พร้อม `{"ok":true}` หากตรวจไม่สำเร็จจะส่ง 503 พร้อม `{"ok":false}` หน้าเว็บจำกัดเวลารอ 5 วินาทีต่อครั้ง เวลาแสดงเป็นเวลาไทยและระยะเวลาที่ browser ใช้ตรวจรวมทั้งเส้นทาง

ผลครอบคลุมเฉพาะการตอบ HTTP ของ API ไม่มีการตรวจ DB, worker หรือผู้ให้บริการภายนอก ไม่ใช่การอนุมัติใช้กับ Production

## ตรวจใน frontend/web

- `npm run lint` ตรวจ ESLint รวมกฎ Next.js และ React Hooks
- `npm run typecheck` สร้าง route types แล้วตรวจ TypeScript
- `npm test` ตรวจ API client ผ่าน Node test runner
- `npm run build` สร้าง production build และ `npm start` เปิดผล build เฉพาะ loopback
- `npm run verify` ตรวจ lint, types, unit tests และ build ตามลำดับ
- `npm run test:e2e` หลัง build ใช้ Playwright เปิด Chrome, Next.js และ Rust API ชั่วคราวบนพอร์ต 43110 และ 43111 ตรวจการเชื่อมต่อจริงและจำลอง 503 เพื่อตรวจการกู้คืน ต้องมี Cargo และพอร์ตว่างทั้งคู่

[GitHub Actions](../../.github/workflows/foundation.yml) แยกงาน api และ web ไม่มีขั้น deploy
