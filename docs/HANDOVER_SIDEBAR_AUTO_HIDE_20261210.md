# ส่งต่องาน: เมนู Auto hide และพื้นที่ออก PR

วันที่ 10 ธันวาคม 2026 — สถานะ: แก้ในเครื่องแล้ว ยังไม่ Commit หรือ Deploy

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
- `npx vite build --configLoader runner --outDir "$env:TEMP\prpd-autohide-build-20261210"` ผ่าน มีคำเตือน Bundle เกิน 500 kB ซึ่งมีอยู่ในโครงสร้างแอปเดิม
- Browser ในเครื่อง: Equipment PR มี 340 แถว ทดสอบความกว้าง 320, 768, 1024, 1280, 1440px; `document.scrollWidth` ไม่เกิน Viewport และ `table.scrollWidth` เท่ากับพื้นที่ตารางทุกขนาด; ตรวจเมนู Desktop เปิดซ้อนทับ, หน้า Raw Material ว่างที่ 1280px, การ์ด Equipment ที่ 390px และ Escape ปิดเมนูพร้อมคืน Focus

## ข้อจำกัดและงานถัดไป

- ยังไม่ได้ตรวจ Raw Material ที่มีข้อมูลจริงบน Browser รอบนี้; ชุดทดสอบ Component ตรวจแถว Raw Material ที่มีข้อมูลแล้ว
- ยังไม่ได้ทดสอบ iPhone Safari/Chrome บนอุปกรณ์จริง
- ยังไม่ได้ Deploy; เมื่อได้รับคำสั่ง Deploy ให้ Commit/Push และตรวจ GitHub Pages Actions กับหน้า Production หลังเผยแพร่
