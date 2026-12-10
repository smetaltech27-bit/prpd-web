# ส่งต่องาน: เมนู Auto hide และพื้นที่ออก PR

วันที่ 10 ธันวาคม 2026 — สถานะ: Deploy บน GitHub Pages แล้ว (Commit `97aab4a`); พี่ต้นทดสอบและยืนยันว่าผ่าน

## เป้าหมายและพฤติกรรม

- ซ่อนเมนูด้านซ้ายเป็นค่าเริ่มต้น และให้หน้าทำงานใช้ความกว้างเต็มจอทุกหน้า
- Desktop: ชี้เมาส์ที่ปุ่มเมนูบนแถบด้านบนหรือกดปุ่มเพื่อเปิดเมนูแบบซ้อนทับ; ปิดด้วยการเลื่อนเมาส์ออกจากเมนู, กดปุ่มปิด, คลิกพื้นที่นอกเมนู, กด Escape หรือเลือกหน้าอื่น
- Mobile/อุปกรณ์สัมผัส: เปิดด้วยปุ่มเมนู และปิดด้วยปุ่มปิด, พื้นที่นอกเมนู, Escape หรือเลือกหน้าอื่น ไม่มีการพึ่งพา Hover
- หน้า Raw Material PR และ Equipment PR: ตั้งแต่ 1280px ใช้ตารางยืดตามพื้นที่; ต่ำกว่า 1280px แสดงรายการเป็นการ์ด 2 คอลัมน์พร้อมชื่อข้อมูลแต่ละช่อง ช่องเลือก แก้ราคา/จำนวน/หมายเหตุ และลบรายการยังอยู่
- ตาราง History และ Settings ยังคงรูปแบบและการเลื่อนในตารางของเดิม

## ไฟล์ที่เปลี่ยน

| ไฟล์ | รายละเอียด |
| --- | --- |
| `src/components/AppShell.tsx` | ควบคุมการเปิด/ปิดเมนูด้วย Hover/Click/Keyboard, `aria-expanded`, `inert`, และแถบเมนูด้านบน |
| `src/components/PrBuilder.tsx` | เพิ่มชื่อช่องข้อมูลสำหรับการ์ดและชื่อควบคุมที่อ่านด้วย Screen Reader ได้ |
| `src/styles/index.css` | เมนูแบบซ้อนทับ, ตารางยืดตามจอ, การ์ดจอแคบ, Focus style และ Reduced Motion |
| `src/components/AppShell.test.tsx` | ตรวจปุ่ม, Hover, Escape และอุปกรณ์สัมผัส |
| `src/components/PrBuilder.test.tsx` | ตรวจชื่อข้อมูลการ์ดและช่องแก้ไขเมื่อเลือก Equipment |
| `docs/project-handoff.md` | อัปเดตพฤติกรรมหน้าเว็บและสถานะล่าสุด |

## การตรวจ

- `npx tsc -p tsconfig.app.json --noEmit --incremental false` ผ่าน
- `npx vitest run --configLoader runner` ผ่าน 82/82 tests จาก 19 ไฟล์
- `npm run test:worker` ผ่าน 6/6 tests และ `npm run check:migrations` ผ่าน 13 ไฟล์
- `npx vite build --configLoader runner --outDir "$env:TEMP\prpd-autohide-build-20261210"` ผ่าน มีคำเตือน Bundle เกิน 500 kB ซึ่งมีอยู่ในโครงสร้างแอปเดิม
- Browser ในเครื่อง: Equipment PR มี 340 แถว ทดสอบความกว้าง 320, 768, 1024, 1280, 1440px; `document.scrollWidth` ไม่เกิน Viewport และ `table.scrollWidth` เท่ากับพื้นที่ตารางทุกขนาด; ตรวจเมนู Desktop เปิดซ้อนทับ, หน้า Raw Material ว่างที่ 1280px, การ์ด Equipment ที่ 390px และ Escape ปิดเมนูพร้อมคืน Focus
- GitHub Actions run [`48455755109`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48455755109) ผ่าน `npm run check`, Build และ Deploy บน GitHub Pages
- GitHub Actions run [`48456103481`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48456103481) ผ่านหลังอัปเดตเอกสารผล Deploy
- Production: หน้า `#/equipment-pr` โหลด CSS `index-Cw5ltkga.css`, มีรายการ 340 แถว, ที่ 1280px ความกว้าง Document ไม่เกิน Viewport และตารางไม่ล้นแนวนอน; เมนูซ่อนเริ่มต้น เปิดด้วยปุ่ม และ Escape ปิดพร้อมคืน Focus
- พี่ต้นแจ้งเมื่อ 10 ธันวาคม 2026 ว่าทดสอบการใช้งานแล้วผ่าน; ไม่ได้ระบุอุปกรณ์หรือ Browser ที่ใช้ทดสอบ

## ข้อจำกัดและงานถัดไป

- ยังไม่ได้ตรวจ Raw Material ที่มีข้อมูลจริงบน Browser รอบนี้; ชุดทดสอบ Component ตรวจแถว Raw Material ที่มีข้อมูลแล้ว
- ยังไม่ได้ทดสอบ iPhone Safari/Chrome บนอุปกรณ์จริง
- `npm run check` บน Windows ในเครื่องติดสิทธิ์สร้างไฟล์ชั่วคราวที่ `node_modules/.vite-temp`; จึงรันส่วนย่อยด้วย `--configLoader runner` และ GitHub Actions ตรวจคำสั่งเต็มผ่านแล้ว
