# แนวทางทำงานใน FAB

เริ่มที่ [จุดส่งต่องาน](FAB_Specification/HANDOFF.md) อ่าน [แผนสาขา](FAB_Specification/ROADMAP.md) และ [การตัดสินใจและผลทดลอง](FAB_Specification/ENGINEERING_LOG.md) เทียบกับสาขา HEAD ไฟล์ที่ Git ติดตามและยังไม่ติดตาม งานที่ต้องเสร็จก่อน และหลักฐาน QA ล่าสุด รายงานความต่างแล้วทำต่อจากงานแรกที่ยังค้าง

อ่าน [มาตรฐานกลาง](Engineering_Standards/COMMON.md) [ข้อกำหนดผลิตภัณฑ์](FAB_Specification/PROJECT.md) และ [สถาปัตยกรรม](FAB_Specification/ARCHITECTURE.md) ตรวจคำสั่งในโฟลเดอร์ย่อย manifest ชุดทดสอบและ CI ที่มีจริง งานข้ามระบบให้อ่านทุกคู่มือที่เกี่ยวข้อง

- API งานเบื้องหลังและระบบภายนอกใช้ [Backend](Engineering_Standards/BACKEND.md)
- ข้อมูลและ migration ใช้ [Database](Engineering_Standards/DATABASE.md)
- เว็บใช้ [Frontend](Engineering_Standards/FRONTEND.md) และ [Design](FAB_Specification/DESIGN.md)
- งานโฮสต์ใช้ `Engineering_Standards/SERVER.md` เฉพาะเครื่องเมื่อได้รับอนุญาต ห้ามเผยแพร่ข้อมูลเครื่องแม้ใน repository ส่วนตัว

**ใช้ภาษาไทยเป็นหลัก** ใน Prompt, Engineering Report, QA Report, Documentation และ Handoff ของ FAB คงศัพท์เทคนิค คำสั่ง โค้ด path, URL, identifier และ configuration key ตามจริง

**Agent อ่าน Git ได้อย่างเดียว** ใช้ `GIT_OPTIONAL_LOCKS=0` เมื่อตรวจสอบ ห้ามเปลี่ยน index, refs, branch, history หรือ remote รวมถึง stage, commit, fetch, pull, push, switch, checkout, merge, rebase, reset, restore, stash และ clean ทั้งโดยตรงและผ่าน API รักษางานอื่นในเครื่อง

## การทำงานร่วมกัน

1. **ChatGPT — Technical Lead** วางแผนสถาปัตยกรรม ประเมินทางเลือก ผลกระทบ ความเสี่ยงและเสนอให้รับงานหรือแก้ไข
2. **Codex — Implementation และ Technical Investigation** ระบุขอบเขต สิ่งที่ไม่ทำ กฎที่ต้องรักษา ความล้มเหลว การย้อนกลับและวิธีตรวจ ก่อนลงมือ บังคับสิทธิ์ เงินและกำลังผลิตที่ backend/DB ใช้ระบบทดสอบแยกและ Sandbox ปกป้องข้อมูลลับ
3. **Gemini — Independent QA** ตรวจ working tree จริงซ้ำอย่างอิสระ รวมกรณีผิดพลาด ระบุระดับปัญหา หลักฐานและผลตรวจซ้ำ Codex แก้แล้วส่งกลับ ห้ามรับรอง QA ของตนเอง
4. **Project Owner** อนุมัติข้อกำหนด นโยบาย การเปลี่ยนสถาปัตยกรรมสำคัญ และทำ Git mutation ทั้งหมด ขออนุมัติก่อนงานทำลายข้อมูล เปลี่ยนขอบเขตความปลอดภัย เพิ่มค่าใช้จ่าย ติดต่อระบบภายนอกหรือ deploy หยุดส่วนที่เสี่ยงเมื่อมีข้อขัดแย้ง

ทุกฝ่ายใช้วิจารณญาณและหลักฐานที่ตรวจซ้ำได้ แยกข้อตกลง ข้อเสนอ และการทดลอง ผู้ทำงานปรับข้อกำหนด แผน บันทึกลงวันที่และจุดส่งต่อเมื่อจบแต่ละช่วงหรือก่อนเปลี่ยนบริบท ระบุไฟล์ค้างและเกณฑ์ตรวจต่อ ตรวจสถานะจริงอีกครั้งหลังเจ้าของรวมงาน
