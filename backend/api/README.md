# FAB API · Platform Foundation

ส่วนแรกของ 02 ใช้ Rust 2024, Axum และ Tokio บน macOS/Linux เปิด HTTP เฉพาะ IPv4 loopback ไม่ต้องมีฐานข้อมูล บัญชีผู้ใช้หรือ API key

## เริ่มและหยุดบน Mac

ใช้ Rust/Cargo พร้อม rustfmt และ Clippy (ตรวจด้วย 1.98.0), make และ Python 3 สำหรับ HTTP tests (ตรวจด้วย 3.14) จาก root ของ FAB

```bash
cd backend/api
make deps
cargo run --locked
```

`make deps` โหลด dependency ของ platform ปัจจุบันตาม Cargo.lock ต้องเข้าถึง registry เมื่อยังไม่มี cache หากมีครบแล้วใช้ `CARGO_NET_OFFLINE=true` นำหน้าคำสั่งได้ ไม่ต้องติดตั้ง Python packages

ใช้พอร์ต 8080 โดยปริยาย ตั้งเฉพาะโปรเซสด้วย `FAB_API_PORT=8081 cargo run --locked` หรือใช้ 0 เพื่อให้ OS เลือกพอร์ตว่าง อ่านพอร์ตจาก event `listening` ใน terminal ไฟล์ [.env.example](.env.example) เป็นตัวอย่าง ไม่มีการโหลด .env อัตโนมัติ ค่าที่ไม่ใช่เลขฐานสิบ 0–65535 หรือ bind ไม่ได้จะหยุดด้วย exit code ที่ไม่เป็นศูนย์

เปิด terminal อีกหน้าสำหรับตรวจพอร์ตเริ่มต้น

```bash
curl -q --noproxy '*' -i --max-time 3 http://127.0.0.1:8080/api/v1/health
```

GET คืน HTTP 200 และ JSON ที่มีเพียง `code` เท่ากับ `OK`, `message` เท่ากับ `API is running` และ `request_id` ที่สร้างใหม่ต่อคำขอ HEAD ไม่ส่ง body ผลนี้ยืนยันว่า API ตอบ HTTP ได้เท่านั้น ไม่มีการตรวจ DB, worker หรือบริการภายนอก กด Ctrl-C ใน terminal ที่รัน API เพื่อหยุดรับงานและรอคำขอค้างให้จบ รองรับ SIGTERM ด้วย

## โครงสร้างและการตรวจ

- [src/main.rs](src/main.rs) อ่าน config, เปิด listener, ประกอบ router, จัดการ shutdown และมี unit tests
- [openapi.json](openapi.json) ระบุสัญญา health ส่วน [tests/test_http.py](tests/test_http.py) เปิด binary จริงบนพอร์ตชั่วคราวและตรวจผ่าน HTTP
- [Makefile](Makefile) รวมคำสั่งสำหรับเครื่องพัฒนาและ [GitHub Actions](../../.github/workflows/foundation.yml) เมื่อ push หรือ pull request ไม่มีขั้น deploy

รันจาก backend/api

| คำสั่ง | งาน |
|---|---|
| `make lint` | ตรวจรูปแบบ Rust และ Clippy โดยถือว่า warning เป็น error |
| `make typecheck` | Cargo check ทุก target |
| `make test` | Rust unit tests และ HTTP tests ด้วย Python standard library |
| `make build` | Release build ที่ target/release/fab-api เมื่อใช้ค่า Cargo เริ่มต้น |
| `make verify` | deps, lint, typecheck, test และ build ตามลำดับ |

รอบนี้ยังไม่รวม Next.js, HTTPS proxy, Compose, migration, worker หรือ geometry และยังไม่มีผล CI ระยะไกล
