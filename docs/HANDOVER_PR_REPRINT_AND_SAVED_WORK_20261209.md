# ใบส่งต่องาน: พิมพ์ PR ซ้ำและบันทึกงาน PR ที่ยังไม่พิมพ์

- วันที่: 9 ธันวาคม 2026 (เวลาไทย)
- โปรเจกต์: PRPD — Purchase Request and Production Document
- Feature commits: `d7c6471` (Reprint), `7ac0b37` (Save/Open งานค้าง)
- Production: [PR History](https://smetaltech27-bit.github.io/prpd-web/#/pr-history), [Raw Material PR](https://smetaltech27-bit.github.io/prpd-web/#/raw-material-pr), [Equipment PR](https://smetaltech27-bit.github.io/prpd-web/#/equipment-pr)
- Deploy runs: [Reprint `48272843949`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48272843949), [Save/Open `48302936971`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48302936971)

## เป้าหมายและผลลัพธ์

1. **Reprint:** หน้า PR History เลือกได้หนึ่งหรือหลายเลข PR แล้วกด **พิมพ์ PR ที่เลือก** เพื่อดูตัวอย่างและพิมพ์เอกสารเดิมด้วยเลขเดิม ผู้ใช้ยืนยันว่า Production ใช้งานได้
2. **Save/Open งานค้าง:** หน้าออก PR ทั้งสองประเภทกด **บันทึกงาน** เพื่อดาวน์โหลดไฟล์ `.json` ก่อนจองเลข PR และวันถัดมากด **เปิดไฟล์งาน** เลือกไฟล์นั้นกลับมาทำต่อได้

สองฟีเจอร์ใช้ขั้นตอนคนละช่วงของงาน: ไฟล์งานค้างเก็บก่อนจองเลข PR ส่วน Reprint อ่าน PR สถานะ `submitted` ที่บันทึกใน History แล้ว ไม่มีการแก้ Schema, Auth, Dependency หรือ Cloudflare Worker

## วิธีใช้งานและกติกา

### งานค้างก่อนพิมพ์

1. กรอกข้อมูลหรือเลือกรายการในหน้า Raw Material PR หรือ Equipment PR แล้วกด **บันทึกงาน** Browser จะเริ่มดาวน์โหลดไฟล์ชื่อ `PRPD-PR-Draft-<ประเภท>-<วันที่กรุงเทพฯ>.json`
2. เมื่อต้องการทำต่อ ให้เปิดหน้า PR ประเภทเดิม กด **เปิดไฟล์งาน** และเลือกไฟล์ `.json` ที่เก็บไว้ ระบบคืนช่องกรอก รายการที่เลือก จำนวน ราคา Comment และ Due Date ตามไฟล์
3. ถ้าหน้ามีงานที่กรอกค้างอยู่ ระบบถามยืนยันก่อนแทนข้อมูลเดิม; ไฟล์เสีย ไฟล์คนละประเภท หรือไฟล์รุ่นที่ไม่รองรับจะแสดงข้อผิดพลาดโดยไม่แทนข้อมูลปัจจุบัน
4. ตรวจ Due Date และรายการก่อน Preview/Print วันที่ย้อนหลังยังถูกห้ามตามกติกาเดิม การเปลี่ยน Due Date หลักของ Raw Material จะอัปเดตรายการที่เลือกไว้ด้วย

ไฟล์เก็บในเครื่องผู้ใช้ ไม่มี Auto-save หรือ Cloud sync และไม่ผูกกับเลข PR การบันทึก/เปิดไฟล์ถูกปิดเมื่อมีเลข PR ที่จองแล้ว เพื่อไม่ให้ไฟล์งานค้างกับ Draft บนฐานข้อมูลสับสนกัน

### พิมพ์เอกสารเดิม

1. ใน PR History ค้นหาและติ๊ก Checkbox ของเลข PR ที่ต้องการ จะเลือกหลายเลขในแท็บเดียวกันก็ได้
2. กด **พิมพ์ PR ที่เลือก** ระบบดึง Header และรายการทุกบรรทัดของแต่ละ PR จากฐานข้อมูล แม้ผลค้นหาจะแสดงเพียงบางบรรทัด แล้วเปิดตัวอย่างแยกเอกสารตามเลข PR
3. กด **พิมพ์เอกสาร** เพื่อเรียกหน้าต่างพิมพ์ของ Browser โดยใช้เลข PR และข้อมูลที่บันทึกไว้เดิม ไม่จองเลขใหม่และไม่แก้ประวัติ

## ไฟล์และ Data flow

| ไฟล์ | หน้าที่ |
| --- | --- |
| `src/pages/HistoryPage.tsx` | เลือกตามเลข PR, โหลดเอกสาร, เปิด Preview และเรียก `window.print()` |
| `src/services/prpdRepository.ts` | `getSubmittedPrsForReprint()` อ่าน PR สถานะ `submitted` และรายการครบจากตารางเดิม แบ่งคำขอเป็นชุดและอ่านรายการหลายหน้า |
| `src/components/PrBuilder.tsx` | ปุ่ม Save/Open, คืน State ของฟอร์มและรายการ, ยืนยันก่อนแทนงานเดิม และตรวจ Due Date ก่อนพิมพ์ |
| `src/features/pr/savedWork.ts` | รูปแบบไฟล์ `prpd-pr-work` รุ่น 1, ตรวจข้อมูลก่อนเปิด และสร้างไฟล์ดาวน์โหลด; จำกัดไฟล์ 5 MB และไม่เกิน 5,000 รายการ |
| `src/styles/index.css` | จัดวางปุ่มบน Desktop/Tablet/Mobile และรูปแบบ Preview ของ Reprint |
| `src/pages/HistoryPage.ui.test.tsx`, `src/services/prReprint.test.ts` | ทดสอบการเลือก PR และอ่านเอกสารครบเพื่อ Reprint |
| `src/components/PrBuilder.savedWork.test.tsx`, `src/features/pr/savedWork.test.ts` | ทดสอบ Save/Open, คืนข้อมูล, ไฟล์ผิดประเภท/เสีย, การยืนยันแทนงาน และ Due Date เก่า |

ไฟล์ `.json` มีข้อมูล Vendor และราคา ผู้ใช้ต้องเก็บในพื้นที่ที่เหมาะสม หาก Master item ถูกปิดใช้งานหรือลบ ข้อมูลจากไฟล์ยังแสดงให้ตรวจและแก้รายการได้ แต่ RPC เดิมจะไม่ยอมออก PR สำหรับ item ที่ไม่ Active ต้องเลือกรายการที่ใช้งานได้ใหม่

## การตรวจและการเผยแพร่

- Reprint: ก่อน Deploy ตรวจ TypeScript, Frontend 68 tests และ Vite production build ผ่าน; GitHub Pages run `48272843949` ผ่าน และพี่ต้นทดลอง Production แล้วแจ้งว่าใช้งานได้
- Save/Open: ตรวจ TypeScript, Frontend 77 tests, Worker 6 tests, Migration static checks 13 ไฟล์ และ Vite production build ผ่าน; GitHub Pages run `48302936971` ผ่านทั้ง Build/Deploy และเปิด Production เห็นปุ่มใหม่ทั้งสองหน้า
- ตรวจ Layout ของ Save/Open ใน Browser ที่ขนาด Desktop และ Mobile 390×844 แล้ว; Working tree หลัง Deploy สะอาดและ `main` ตรงกับ `origin/main`

## ข้อจำกัดและแนวทางรับช่วงต่อ

- ยังไม่ได้ทดสอบการดาวน์โหลดและเปิดไฟล์กลับบน Production ด้วยข้อมูลจริง รวมถึง iPhone Safari/Chrome บนอุปกรณ์จริง; Tests ครอบคลุมการคืนข้อมูลและการตรวจไฟล์ใน Test environment แล้ว
- หากแก้โครงสร้างไฟล์งาน ให้รักษาการอ่านไฟล์รุ่น 1 หรือกำหนด Migration ชัดเจน พร้อมเพิ่ม Test สำหรับไฟล์เก่า อย่าเปลี่ยนความหมายของ `format`, `version` และ `kind` เงียบ ๆ
- หากแก้ Reprint ให้คงเงื่อนไข `submitted`, ดึงทุกบรรทัดจากฐานข้อมูล, ใช้เลขเดิม และไม่เรียกขั้นตอนจองเลขหรืออัปเดต PR
- ถ้าจะเพิ่ม Cloud draft/sync ภายหลัง ต้องออกแบบ Schema, สิทธิ์เข้าถึง, การชนกันของงานหลายอุปกรณ์ และ Migration แยกจากไฟล์ JSON รุ่นนี้ก่อน
- เครื่องนี้มี GitHub หลายบัญชี ค่าเริ่มต้นของ Git เคยใช้บัญชีที่ไม่มีสิทธิ์ Push Repo นี้ การ Deploy รอบ Save/Open ใช้ `git -c credential.username=smetaltech27-bit push origin main` เฉพาะคำสั่ง โดยไม่ได้เปลี่ยนบัญชีหลักถาวร
