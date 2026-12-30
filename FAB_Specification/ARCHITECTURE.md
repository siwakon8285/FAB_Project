# FAB — สถาปัตยกรรมและข้อกำหนดทางเทคนิค

> v1.0 · 2026-12-30 · อ้างอิง [ข้อกำหนด](PROJECT.md) และ [มาตรฐาน](../AGENTS.md) ยืนยันรุ่นและผลทดลองใน [บันทึก](ENGINEERING_LOG.md) ก่อนเลือกใช้

## 1. องค์ประกอบและเหตุผล

| ส่วน | แนวทาง | เหตุผลและข้อจำกัด |
|---|---|---|
| เว็บ | Next.js, React, TypeScript, Tailwind CSS, Radix และ TanStack Query เมื่อจำเป็น | SEO/SSR สำหรับหน้าสาธารณะ พื้นที่โต้ตอบ สัญญาระบุชนิดและการเข้าถึง |
| ภาพเคลื่อนไหว | GSAP + ScrollTrigger, Motion for React เฉพาะจุด, CSS, ทดลอง Lenis ได้ | แบ่งผู้ควบคุมแต่ละองค์ประกอบ ป้องกันการแย่งควบคุม |
| ดูโมเดล | Three.js + React Three Fiber | โต้ตอบฝั่งผู้ใช้ ไม่รันวงวาดภาพบนเซิร์ฟเวอร์ |
| API | Rust, Axum, Tokio, SQLx, REST/OpenAPI | คุมธุรกรรม งาน async และทรัพยากร เทียบรุ่นที่รองรับ |
| Geometry | Python, Trimesh, NumPy แยกงาน CPU | เครื่องมือ mesh พร้อมใช้ ทดลอง PrusaSlicer หรือ OrcaSlicer เฉพาะเมื่อผ่าน CLI ความแม่นยำและใบอนุญาต ใช้ราคาที่ร้านยืนยันได้ |
| ข้อมูล | PostgreSQL 18 ผ่าน Docker แยก DEV/TEST | ข้อบังคับเชิงสัมพันธ์และธุรกรรม คิวถาวรร่วมกับ Rust worker ลดบริการเพิ่ม |
| รูปภาพ | Cloudinary อัปโหลดแบบลงนาม ส่งภาพส่วนตัวแบบตรวจสิทธิ์ | ต้องพิสูจน์ความเป็นส่วนตัว โควตาและ CDN |
| โมเดลและเอกสาร | เสนอ R2 ส่วนตัวที่รองรับ S3 | ลดภาระดิสก์ ต้องผ่าน EXP-003 |
| การเงิน | Stripe Sandbox Checkout, webhook และคืนเงิน | จ่ายจำลองเท่านั้น ไม่ใช้ Connect หรือเงินจริง |
| อีเมล | Resend API | ส่งจริง ต้องตรวจ DNS ไม่ตั้ง mail server เอง |
| แชต | Axum WebSocket, REST และ PostgreSQL | เรียลไทม์และประวัติถาวร |
| ทดสอบและ CI | cargo, Ruff/pytest, lint/typecheck, Bruno, Playwright, k6, GitHub Actions | วัดสัญญา ความปลอดภัย โหลดและเส้นทางผู้ใช้ |
| โฮสต์ | Ubuntu, Docker Compose, Nginx และ Cloudflare Tunnel | ใช้โครงสร้างเดิมเมื่อผ่านการตรวจและแยกโครงการแล้ว |

ใน 02 ตรวจรุ่นที่รองรับ ความเข้ากันได้ ใบอนุญาต ฮาร์ดแวร์ขั้นต่ำ ตรึง lockfile, image tag/digest ห้ามใช้ `latest` ในรุ่นส่งมอบ ยังไม่เพิ่ม Redis/Kafka/Kubernetes/Elasticsearch จนมีหลักฐาน ไม่เพิ่มผู้ให้บริการชำระเงินอื่น ยกเว้นตัวจำลองสำหรับทดสอบซ้ำในเครื่อง

## 2. เส้นทางข้อมูลเชิงตรรกะ

```mermaid
flowchart TB
  U[Public / Customer / Designer / Partner / Admin] --> CF[Cloudflare + Named Tunnel]
  CF --> N[Nginx - verified origin TLS]
  N --> F[Next.js frontend]
  N --> A[Rust Axum API / WebSocket]
  F --> A
  A --> P[(PostgreSQL FAB DB)]
  W[Rust background worker] --> P
  W -->|IPC| G[Isolated Python geometry / slicer runner]
  A --> R[Private R2]
  W --> R
  A --> C[Cloudinary authenticated media]
  A --> S[Stripe Sandbox]
  S --> A
  W --> E[Resend]
  U -. signed direct upload .-> R
  U -. signed direct upload .-> C
```

ให้เว็บ API และ WebSocket ใช้ origin เดียวผ่าน Nginx ฝั่ง SSR เรียก API ภายในได้ ไม่เปิดพอร์ต DB, worker หรือ geometry สู่สาธารณะ ให้เฉพาะ API และ worker ถือข้อมูลรับรองตามงาน ลูกศรไปบริการภายนอกแสดงหน้าที่ ไม่ยืนยันว่าติดตั้งแล้ว

## 3. Clean Architecture และทิศทางการพึ่งพา

```mermaid
flowchart TB
  I[Infrastructure: Axum / SQLx / external adapters] --> A[Application: use cases / ports / transactions]
  A --> D[Domain: business rules / invariants / value types]
```

Domain และ Application เป็นเจ้าของ interface ส่วน Infrastructure ทำ adapter โค้ดพึ่งเข้าด้านใน แต่ขณะรันเรียกออกผ่าน port ได้ ไม่บังคับ OOP หรือโครงโฟลเดอร์ ใช้ modular monolith แยก Identity, Partner/Catalog, Projects/Design, Geometry/Assets, Quote/Matching, Orders/Production/Shipping, Payment/Ledger/Settlement, Messaging/Notification และ Support/Admin/Reporting ติดต่อผ่าน use case หรือสัญญา ห้ามเขียนข้ามโมดูลตามอำเภอใจ รวมการเปลี่ยนยอดที่สัมพันธ์กันในธุรกรรมเดียว เรียกภายนอกนอกช่วงล็อก ใช้ outbox และกระบวนการกู้คืน แยก Python เพื่อจำกัดความเสี่ยงของการประมวลผล ไม่ต้องแยกทุกโมดูลเป็นบริการ

## 4. แบบจำลองข้อมูลเบื้องต้น

| ตารางตัวอย่าง | กฎที่ต้องรักษา |
|---|---|
| users, credentials, sessions, verification_tokens, roles, grants | อีเมลตามกฎ normalization ไม่ซ้ำ เก็บ hash วันหมดอายุ การถอนและสถานะอนุมัติแยกกัน |
| provider_profiles, applications, machines, capabilities, rate_cards | เจ้าของ การอนุมัติ รุ่นความสามารถ กำลังผลิตและยอดจอง |
| projects, design_requests, design_versions, catalog_models, assets | รุ่นคงที่ สิทธิ์และความเป็นส่วนตัว งานออกแบบอ้างบรีฟและผลที่รับ งานผลิตอ้างรุ่นที่รับ |
| model_analysis, manufacturing_config, quote_versions, offers | hash โมเดล หน่วย รุ่นโปรไฟล์ ราคายืนยันคงที่ อายุและข้อเสนอเดียวที่รับ |
| service_orders, production_jobs, qc_records, shipments, shipment_events | DESIGN/PRINT ข้อมูลตรึง การเปลี่ยนสถานะ หลักฐานและแหล่งที่มา |
| payment_attempts, provider_events, refunds | รหัสภายนอกไม่ซ้ำ ตรวจเงิน สกุลเงิน การลองซ้ำและกระทบยอด |
| ledger_accounts, ledger_transactions, ledger_entries, settlements, payout_batches/items | เดบิตเครดิตสมดุล เพิ่มอย่างเดียว แหล่งรายการและสิทธิ์ไม่ซ้ำ จำกัดยอด แก้ด้วยรายการกลับ |
| rooms, room_members, messages, attachments, read_markers | ขอบเขตงาน cursor คงที่ client id ไม่ซ้ำ ตรวจสมาชิก |
| review_windows, disputes, support_tickets, reviews | รับเอง อัตโนมัติ หรือระงับพร้อมหลักฐาน รีวิวไม่ซ้ำ |
| notifications, jobs/outbox, audit_events, policy_versions | ลองซ้ำ สัญญาเช่างาน ป้องกันผลซ้ำ รหัสติดตามและรุ่นนโยบายคงที่ |

ใช้ UUID หรือรหัสทึบเทียบเท่า เวลา UTC แสดง Asia/Bangkok จำนวนเงินหน่วยย่อยจำนวนเต็มตรวจ overflow พร้อมสกุลเงิน จำนวนสินค้าบวก geometry ต้องเป็นค่าจำกัด ใช้ FK/unique/check ดัชนีค้นและแบ่งหน้า migration ผ่าน migrator แยก runtime สิทธิ์ต่ำสุด เก็บ key และ metadata ไม่เก็บ Base64 หรือลิงก์ชั่วคราว หลีกเลี่ยงลบการเงินและหลักฐานถาวร กำหนดอายุและการปกปิด สำรอง DB กับไฟล์แยกและทดลองกู้ในระบบแยก

### สถานะและการทำงานพร้อมกัน

เสนอแยกวงจรสถานะดังนี้

Payment (pending/paid/failed/refund_pending/partially_refunded/refunded), Fulfillment (pending/in_progress/delivered/accepted/cancelled), Design version/revision, Production (queued/printing/rework/qc_passed/packed), Shipment (pending/handed_off/in_transit/delivered/exception), Settlement (pending/blocked/approved/reversed), Payout (queued/processing/simulated_paid/failed), Dispute (open/review/resolved/closed).

แยกรุ่นแบบและรอบแก้ แยกข้อพิพาทจากผู้ประมวลผลกับเคสภายใน ตรวจผู้กระทำ สถานะและเงื่อนไขที่เซิร์ฟเวอร์ ใช้ row lock หรือ compare-and-swap พร้อม unique constraint ห้ามเริ่มก่อนตรวจเงิน ห้ามรับราคาซ้ำ ชำระบัญชี จ่ายหรือคืนซ้ำ ใช้กฎการแข่งขันใน FR-08 กระทบยอดผลที่ไม่ชัดก่อนทำซ้ำ

### บัญชีคู่จำลอง

รับเงินโดยเดบิตบัญชีพักและเครดิตภาระต่อร้าน ค่าบริการรอรับรู้ ค่าส่งและภาษีแยกตามนโยบาย เมื่อรับงานย้ายเป็นยอดเจ้าหนี้พร้อมจ่ายและรายได้ที่รับรู้ จ่ายจำลองลดเจ้าหนี้และบัญชีพัก แยกต้นทุนผู้ประมวลผลและการปรับค่าธรรมเนียม ทุกชุดสมดุลในสกุลเดียว มีแหล่งที่มาและ idempotency key เฉพาะ ห้ามแก้รายการเดิม กระทบยอดรับ คืน ค่าธรรมเนียม และ dispute กับ Sandbox แยกจากการจ่ายภายใน ห้ามอ้างยอด Stripe เปลี่ยนจาก simulator หากทำธุรกิจจริงต้องทบทวนบัญชีใหม่

รับเหตุการณ์กลุ่ม `charge.dispute.*` ผูก dispute ID กับ payment และ order บันทึก event ID สถานะ จำนวน สกุลเงินและหลักฐาน ระงับ settlement ทันทีเมื่อเปิด แยกการถอนและคืนยอดตามหลักฐาน Balance Transaction ใช้รหัสผลทางการเงินป้องกันลงซ้ำแม้คนละ event เมื่อปิดให้ตรวจผลและกระทบยอดก่อนกลับรายการกรณีชนะหรือตัดยอดเสียกรณีแพ้ ตรวจทุก hold ก่อนปลด ทดสอบเหตุการณ์ย้อนลำดับและหลัง payout ตาม EXP-005 และ FR-08

## 5. สัญญา API และบัญชี

REST `/api/v1` เก็บหรือสร้าง OpenAPI ซ้ำได้ สร้าง client TS หรือทดสอบสัญญา คืน JSON มีรหัส ข้อความ request ID และข้อผิดพลาดรายช่อง รองรับ cursor ห้ามส่ง debug ลับ ใช้ endpoint สำหรับการกระทำ ตรวจสิทธิ์ CSRF และ idempotency ตามความเสี่ยง ห้ามรับ status ไปเขียนตรง ตัวอย่างเส้นทางที่ยังไม่ตรึง

`/auth/register`, `/auth/verify`, `/auth/login`, `/auth/reset`, `/projects`, `/assets/upload-intents`, `/assets/{id}/complete`, `/models/{id}/analysis`, `/design-requests`, `/quotes`, `/offers/{id}/accept`, `/orders`, `/orders/{id}/checkout`, `/webhooks/stripe`, `/orders/{id}/qc`, `/shipments`, `/orders/{id}/accept`, `/disputes`, `/rooms/{id}/messages`, `/notifications`, `/admin/reports`, `/admin/refunds`

`/api/v1/ws` ตรวจ session และ Origin ก่อน upgrade ตรวจสิทธิ์รายห้องก่อนสมัครและส่ง บันทึกก่อนกระจาย ซิงก์ด้วย REST cursor เมื่อกลับมา จำกัดอัตราและขนาด ถอนสิทธิ์ทันที เริ่ม API หนึ่ง instance หากขยายต้องมี fanout/outbox ถาวรและตรวจการส่ง

### การยืนยันตัวตนและการสร้าง Super Admin ครั้งแรก

- ตรวจ verified ก่อนให้ session ปกติ ตรวจซ้ำที่ protected API, WS และไฟล์ ห้ามใช้ reset ข้ามการยืนยัน การขอส่งใหม่ตอบสถานะ เนื้อหาและเวลาที่ใกล้เคียงโดยจัดคิว จำกัดตาม IP และอีเมลที่ normalize มีช่วงพักและเพดานรวม ไม่เผยว่ามีบัญชี
- เสนอ CLI เฉพาะผู้ปฏิบัติที่ได้รับอนุญาต ตรวจ environment, DB และตัวตนก่อน เรียกแยกจาก migration และการเปิดแอป ห้ามฝังบัญชี รหัสผ่านหรือ secret ใน source, Git, migration, argv หรือ log ใช้ transaction ล็อกสถานะ bootstrap และ unique marker ถาวร สร้างคำเชิญ Super Admin ที่ยังไม่มีสิทธิ์ได้ครั้งเดียว บันทึก audit ผู้ดำเนินการและผล การเรียกซ้ำหรือพร้อมกันต้องปฏิเสธแม้บัญชีเดิมถูกลบ
- ส่งลิงก์เปิดหน้ารับคำเชิญพร้อมรหัสแยกในอีเมล ใช้รหัสครั้งเดียวอายุสั้น จำกัดการลอง เก็บเพียง hash ยืนยันอีเมล ตั้งรหัสผ่านและลงทะเบียน TOTP ผ่านขั้นตอนจำกัดสิทธิ์ พิสูจน์ MFA ก่อนเปิดใช้และทุกครั้งก่อนเข้า session สิทธิ์สูง หมุน session และเพิกถอนของเดิม ทดสอบหมดอายุ ใช้ซ้ำ ล้มเหลวกลางทางและกู้คืนผ่านขั้นตอนตรวจสอบตัวตนที่มี audit ออกคำเชิญทดแทนให้บัญชีเดิมพร้อมเพิกถอนของเก่า ห้ามเปิด bootstrap ซ้ำหรือข้าม MFA

## 6. ไฟล์และการคำนวณ geometry

1. สาขา 06 กำหนดสัญญาอ้างอิง `asset_id` แบบทึบพร้อม purpose, owner, version, visibility และสถานะ ร่างไม่มีไฟล์ได้ ห้ามเผยแพร่หรือสั่งพิมพ์จากรายการที่ยังไม่พร้อม 07 ตรวจผู้ใช้ วัตถุประสงค์ สมาชิก ชนิด โควตาและขนาด สุ่ม key เฉพาะเจ้าของและงาน ออก signed upload อายุสั้น จำกัด CORS ห้ามลงนาม key ตามใจ client
2. อัปโหลดตรง กักกันจนตรวจข้อมูลจากผู้ให้บริการ key เจ้าของ ขนาด รูปแบบ checksum เมื่อรองรับ ผูกกับ byte ที่แก้ไม่ได้หรือคัดลอกไป key ที่ป้องกันเขียนแล้วตรวจสำเนา ปฏิเสธไฟล์เสีย ใหญ่เกินหรือผิดชนิด finalize ซ้ำได้ เก็บกวาดไฟล์กำพร้า ทดสอบใช้สิทธิ์อัปโหลดซ้ำหลังตรวจ
3. Worker ดาวน์โหลดแบบจำกัดขนาด ตรวจ STL ASCII/binary หน่วย mm/inch แปลงเป็น mm ตรวจพิกัด bounding box จำนวน polygon ผิวปิด ปริมาตรเฉพาะเมื่อเชื่อถือได้ เก็บ hash รุ่น parser/profile และคำเตือน ห้ามซ่อมต้นฉบับโดยไม่ยินยอม OBJ/3MF ต้องผ่านการทดสอบลิงก์ภายนอก path traversal และ archive bomb ห้ามรัน G-code จากผู้ใช้
4. ผลิตภาพตัวอย่างจำกัดขนาด เช่น GLB เมื่อทำได้ โหลดเมื่อจำเป็น มีภาพสำรองมือถือ คีย์บอร์ดและสรุปมิติ ให้เซิร์ฟเวอร์เป็นแหล่งจริง สำหรับ FR-02 ต้องมีตัวอย่าง 3 มิติที่ใช้งานได้ก่อนเริ่ม 72h ผูกผลตรวจ หน่วยและ hash เข้ากับรุ่นอนุมัติ หากไม่มีวิธีปลอดภัยให้ระงับการส่งตรวจ ไม่อ้างว่าภาพป้องกันการคัดลอกได้
5. Cloudinary เผยแพร่เฉพาะรูปที่อนุญาต รูปแชต QC และจัดส่งต้องตรวจสิทธิ์ทั้งต้นฉบับและอนุพันธ์ จำกัด transformation ใช้ `f_auto/q_auto` เมื่อเข้ากันได้ รักษาต้นฉบับหลักฐาน ตรวจแผนบริการและลิงก์หมดอายุ หากพิสูจน์ไม่ได้ให้ปิดการส่งหรือขออนุมัติที่เก็บส่วนตัวอื่น R2 ยังเป็นข้อเสนอสำหรับโมเดล ภาพตัวอย่างและเอกสาร ห้าม bucket สาธารณะ ตรวจสิทธิ์ก่อนออก signed GET อายุสั้น ทดสอบการส่งต่อลิงก์และข้อจำกัดการถอนสิทธิ์ คุมค่าใช้จ่าย อายุไฟล์ โควตาและการล้างทั้งสองบริการ ห้ามมี secret บน client

### F-01 — ทดลอง IPC ใน EXP-001

- **A** เสนอให้ `fab-worker` ติดต่อ supervisor ของ `fab-geometry` ผ่าน Unix Domain Socket ใน volume เฉพาะ จำกัดเจ้าของ สิทธิ์และตรวจ peer ใช้ dedicated scratch volume แยกจาก socket และข้อมูลถาวร ส่งเฉพาะ job ID ที่สร้างเอง hash ขนาดและ profile ที่อนุญาต กำหนดรุ่นและขนาดข้อความ ไม่รับ path หรือคำสั่ง shell จากผู้ใช้
- **B** เปรียบเทียบการส่ง byte ผ่าน socket แบบจำกัดกรอบ ขนาด เวลาและ backpressure ให้ supervisor สร้าง scratch ส่วนตัวใน runner ลดพื้นที่เขียนร่วม แลกกับต้นทุนคัดลอกและหน่วยความจำ
- ทั้งคู่ใช้ `network_mode: none` เฉพาะ geometry ไม่มี DB/provider credentials, Docker socket หรือพอร์ต ใช้ nonroot, root FS อ่านอย่างเดียว แยก child ต่อ job ให้เห็นเฉพาะ input อ่านอย่างเดียวและ output ของงานนั้น ห้ามเห็น socket หรืองานอื่น การแยกชื่อโฟลเดอร์อย่างเดียวไม่พอ ต้องพิสูจน์การแยกสิทธิ์หรือ mount namespace จริง จำกัด CPU, RAM, PID, เวลาและดิสก์ต่อ job รวม subprocess ใช้ขีดจำกัด container เสริม ฆ่าทั้งกลุ่มเมื่อเกินเวลา หากจำกัดได้เฉพาะทั้ง container ให้บันทึกข้อจำกัดและห้ามอ้างว่าแยกต่อ job สำเร็จ
- เปิดไฟล์จาก directory handle ที่ไว้ใจได้ ปฏิเสธ absolute path, traversal, symlink ทุกระดับ hard link และไฟล์พิเศษ ตรวจขนาดก่อนและระหว่างอ่าน เขียนผลชั่วคราวแล้วส่งมอบแบบ atomic Rust ตรวจ schema JSON รุ่น job ID, hash, ค่า finite และขนาดผลก่อนบันทึก เก็บกวาดเมื่อสำเร็จ ล้มเหลว timeout และหลัง restart โดยตรวจ lease ไม่ลบงานที่ยังทำ
- ทดสอบทั้งสองแบบด้วย fixture และขีดจำกัดเดียวกันตาม EXP-001 ถ้าป้องกันข้ามงานไม่ได้ให้ปิดการประมวลผลไฟล์สาธารณะ การให้คนยืนยันราคาไม่ทดแทน isolation

## 7. งานเบื้องหลังและบริการเชื่อมต่อ

คิว PostgreSQL เก็บ scheduled_at จำนวนครั้ง เจ้าของและอายุ lease ใช้ `FOR UPDATE SKIP LOCKED` ใน transaction สั้น ทำงานนอกล็อก ต่ออายุและกู้ lease ที่หมด กำหนด backoff/jitter จำนวนครั้งสูงสุด บันทึกความล้มเหลวและ dedupe key รองรับ at-least-once โดยผลไม่ซ้ำ ใช้ transactional outbox สำหรับแชต แจ้งเตือนและการเงิน แยกทรัพยากร CPU จากอีเมลและชำระบัญชี เริ่ม geometry ครั้งละงานแล้ววัด ตั้งงานเตือน ตรวจรับ จ่ายจำลอง ล้างและกระทบยอด บันทึกผู้กระทำ เหตุการณ์และเวลา ตรวจเงื่อนไขธุรกิจก่อนทุกครั้ง

- Stripe ใช้ key ทดสอบและตรวจ environment ปฏิเสธ live คำนวณยอด สกุลและคำสั่งที่ server ใช้ hosted Checkout ตรวจลายเซ็น raw body ป้องกัน replay และผลซ้ำ ตรวจสถานะภายนอกและความล้มเหลว async คืนเงินแบบ idempotent ไม่เก็บข้อมูลบัตร แสดงป้ายและใบรับ Sandbox
- Resend ใช้โดเมนส่งที่ยืนยันผ่าน `MAIL_DOMAIN` ตรวจ SPF/DKIM/DMARC ตามบริบท เสนอให้ลิงก์ยืนยันและรีเซ็ตเปิดเฉพาะแบบฟอร์ม ไม่มีข้อมูลรับรองใน URL ให้กรอกรหัสแยกจากอีเมลแล้วส่งผ่าน POST ใช้ครั้งเดียว เก็บ hash และวันหมดอายุ จำกัดจำนวนครั้งลองและยกเลิกรหัสเดิมเมื่อส่งใหม่ ต้องยืนยันชัดเจน ห้าม GET จาก prefetch เปลี่ยนสถานะ ไม่ส่งโมเดลลับ รับมือโควตาและส่งไม่สำเร็จ ต้องพิสูจน์ส่งจริงก่อนส่งงาน
- ขนส่งใช้ allowlist เว็บทางการ ตรวจเลขติดตาม หลักฐาน แหล่งข้อมูลและเวลา ลูกค้าหรือ Operations ยืนยันตาม FR-06 ไม่สร้างเหตุการณ์เท็จหรือสัญญา API สด

## 8. ความปลอดภัยและการปฏิบัติการ

รับมือยึดบัญชี ยกระดับสิทธิ์ IDOR ข้อมูลรั่วข้ามห้อง ปลอม webhook/ราคา จ่ายซ้ำ ไฟล์อันตราย XSS CSRF SSRF ลิงก์รั่ว spam ใช้ทรัพยากรเกินและผู้ดูแลใช้อำนาจผิด ใช้ Argon2id, session สุ่มทึบเก็บ hash หมุนและเพิกถอนเมื่อเปลี่ยนสิทธิ์รวม WS, TOTP และการกู้บัญชี, least privilege, audit, security headers, sanitize, ห้ามดึง URL ที่ไม่น่าเชื่อถือ หมุน secret สแกน dependency ตรวจ OWASP ASVS และ WCAG 2.2 AA ตามขอบเขต ห้ามอ้างผ่านโดยไม่มีหลักฐาน

ชี้แจงเดโม ข้อมูลที่ใช้ ช่องทางติดต่อ อายุและคำขอลบ เก็บเท่าที่จำเป็นพร้อมรุ่นเงื่อนไขและความยินยอม ไม่เก็บบัตรประชาชนหรือธนาคารจริง จำกัดการส่งออกการเงินและการเข้าถึงเคส กำหนด retention และ backup ก่อนเปิดสาธารณะ log แบบมีโครงสร้างพร้อม correlation ID ห้าม token รหัสผ่าน บัตร ข้อมูลส่วนตัวและ signed URL ติดตาม health/readiness อายุคิว latency ข้อผิดพลาดและทรัพยากร

## 9. Docker และเส้นทางในเครื่อง (F-10)

DEV/TEST ใช้ Docker Compose PostgreSQL 18 แยกฐาน volume และข้อมูลรับรอง ตรวจพอร์ตว่าง ผูก loopback เฉพาะเมื่อจำเป็น ตรวจ image และ PGDATA ก่อนใช้ mount `/var/lib/postgresql` ของ PG18 ใช้ hostname ภายในระหว่าง container แยก DB ทดสอบที่ทิ้งได้และจำลองบริการภายนอกเป็นค่าเริ่มต้น

เสนอ reverse proxy ในเครื่องให้ browser ใช้ HTTPS origin เดียวที่เชื่อถือได้ตาม `PUBLIC_ORIGIN` ส่ง `/api/v1/ws` พร้อม Upgrade และ Connection ไป Axum ด้วย WSS ฝั่ง browser ส่ง `/api/v1/*` คง path ไป API ที่เหลือไป Next.js รวม HMR ตรวจ Host และเชื่อ forwarded headers จาก proxy ที่กำหนดเท่านั้น ทดสอบ Next.js rewrite เป็นทางเลือกเมื่อพิสูจน์ WS upgrade และ cookie ได้เท่าเทียม เก็บ private key นอก Git

ใช้ cookie แบบ Secure, HttpOnly, SameSite ตาม flow กำหนด path ครอบคลุม API และ WS ตรวจ CSRF token และ Origin เมื่อเปลี่ยนข้อมูลผ่าน cookie ตรวจ Origin แบบตรง scheme/host/port ก่อน WS upgrade ปฏิเสธเมื่อขาดหรือผิด ห้ามเปิด CORS กว้างหรือปิด Secure ใน DEV ทดสอบ login, logout, reconnect, session หมดอายุและคำขอปลอมแยกจาก webhook ซึ่งใช้ลายเซ็น

02 จัดทำ `compose.yaml`, `compose.prod.yaml`, Dockerfile สำหรับเว็บ API geometry และ worker ตามเหมาะสม `.dockerignore`, `.env.example`, CI และสคริปต์ ตรวจ `.gitignore` ใช้ multi-stage ตรึงรุ่น nonroot healthcheck restart policy จำกัดทรัพยากร named volume และ migration แบบครั้งเดียว ห้าม secret ใน image, build args หรือ CI สำหรับ PR

รายละเอียดเครื่องอยู่ใน SERVER.md เฉพาะเครื่อง ใช้ตัวแปรตัวอย่าง `DEPLOY_ROOT`, `ORIGIN_URL`, `PROXY_NETWORK` ตรวจรุ่น PostgreSQL Docker เครือข่าย RAM ดิสก์ สิทธิ์และ mount ก่อนใช้ instance เดิม อย่าสร้างซ้ำหรือติดตั้งผ่าน apt แยกฐาน `fab` บทบาท `fab_runtime` และ `fab_migrator` จำกัดสิทธิ์ DB ส่วนตัว ห้ามกระทบระบบอื่น ตรวจ DNS, Named Tunnel, HTTPS ถึง Nginx, SAN ผู้ออกใบรับรองและ trust ห้ามเปลี่ยนระบบร่วมโดยไม่มีอนุมัติ ตรวจสำรองและกู้แบบแยก เตรียมย้อน image/config และ migration ที่เข้ากันได้ การทดสอบ Sandbox ภายนอกต้องได้รับอนุญาต

## 10. การตรวจรับ

ตรวจ format, lint, type, unit, integration บน PostgreSQL, API contract, Bruno, Playwright, dependency scan และ build ทดสอบไฟล์อันตราย สิทธิ์ข้ามผู้ใช้ webhook ซ้ำ รับงานหรือจ่ายซ้ำ ทดสอบเส้นทางผลิตตรงและออกแบบต่อผลิต ยกเลิก คืนเงิน ระงับข้อพิพาท จอหลายขนาด แป้นพิมพ์ ลดการเคลื่อนไหว กู้คืนและย้อนรุ่น ใช้ k6 วัด p50/p95 อัตราผิดพลาดและทรัพยากร กำหนดโหลดและเกณฑ์หลังวัดเครื่อง รายงานเทียบฐานจริง แยกผลจำลองจากบริการจริงตาม [แผน](ROADMAP.md)
