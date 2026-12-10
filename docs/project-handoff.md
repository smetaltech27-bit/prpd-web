# PRPD Project Handoff

เอกสารนี้สรุปสถานะของระบบ PRPD เพื่อใช้พัฒนาต่อ ตรวจสอบปัญหา หรือส่งต่องานให้ Developer/AI ตัวอื่น โดยอ้างอิง Codebase ณ วันที่ **10 ธันวาคม 2026**

> เมื่อระบบมีการเปลี่ยนแปลงเชิง Feature, Database, Security, Deployment หรือ Business rule ให้แก้หัวข้อ “การแก้ไขล่าสุด” และส่วนที่เกี่ยวข้องในเอกสารนี้พร้อมกับ Code ทุกครั้ง

## 1. เป้าหมายของแอป

PRPD ย่อมาจาก **Purchase Request and Production Document** เป็น Web Application ของ S Metal Tech สำหรับรวมงานต่อไปนี้ไว้ในระบบเดียว:

- ออกใบขอซื้อวัตถุดิบและวัสดุอุปกรณ์
- แยกใบ PR ตาม Vendor และจัดเลขเอกสารอัตโนมัติ
- เก็บและค้นประวัติ PR
- สร้างและพิมพ์ Work Order
- ค้นหา Preview และพิมพ์ Drawing, Inprocess Check Sheet และ QC Check Sheet
- จัดการ Master Data และไฟล์เอกสารผ่านหน้า Settings ที่จำกัดสิทธิ์
- ย้ายข้อมูลเดิมจาก Google Sheets/XLSX และโฟลเดอร์เอกสารเข้าสู่ Supabase + Cloudflare R2

ระบบสร้างขึ้นเพื่อแทน/รักษา Workflow สำคัญจาก Google Apps Script เดิม โดยเพิ่ม Transaction, RLS, Private file storage, Audit และ Responsive UI

## 2. Technology และบริการที่ใช้

| ส่วน | Technology / Service |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router แบบ Hash Router |
| UI | Custom CSS และ Lucide React icons |
| Database/Auth | Supabase Postgres, Supabase Auth, RLS และ RPC |
| ไฟล์เอกสาร | Cloudflare R2 private bucket `prpd-documents` |
| File gateway | Cloudflare Worker `prpd-document-gateway` |
| Frontend hosting | GitHub Pages |
| CI/CD | GitHub Actions workflow `.github/workflows/deploy-pages.yml` |
| Test | Vitest, Testing Library และ Node test runner สำหรับ Worker |

Production frontend: <https://smetaltech27-bit.github.io/prpd-web/>

## 3. Architecture และ Data flow

```mermaid
flowchart LR
    U[ผู้ใช้งาน] --> P[React + GitHub Pages]
    P --> A[Supabase Auth]
    P --> D[Supabase Database + RPC + RLS]
    P --> W[Cloudflare Document Worker]
    W --> A
    W --> D
    W --> R[Private R2: prpd-documents]
    S[Settings Admin] --> P
    P -->|Admin session| D
    P -->|PUT/DELETE + token| W
```

หลักสำคัญ:

- Frontend ไม่เก็บ R2 credential และไม่เปิด R2 Public Access
- การอ่านไฟล์ส่ง Supabase access token ไปยัง Worker; Worker ตรวจ JWT และตรวจว่า `storage_path` เป็น Metadata ที่ Active จริงก่อนอ่าน R2
- การ Upload/Delete ไฟล์ต้องเป็น `settings_admin`
- Supabase เก็บข้อมูลธุรกิจ, Metadata, Version และ path ของไฟล์ ส่วน R2 เก็บ Binary object
- GitHub Pages ใช้ Hash Router เพื่อให้ Refresh route ย่อยได้โดยไม่ต้องตั้ง rewrite rule

## 4. Route และหน้าจอหลัก

| Route | หน้าที่ |
| --- | --- |
| `#/raw-material-pr` | ออกใบสั่งขอซื้อวัตถุดิบ |
| `#/equipment-pr` | ออกใบขอซื้อวัสดุอุปกรณ์ |
| `#/work-order` | ออกใบสั่งงานและชุดเอกสารการผลิต |
| `#/print/drawing` | ค้นหา Preview และพิมพ์ Drawing |
| `#/print/inprocess` | ค้นหา Preview และพิมพ์ Inprocess Check Sheet |
| `#/print/qc` | ค้นหา Preview และพิมพ์ QC Check Sheet |
| `#/pr-history` | ค้นหา Export พิมพ์ซ้ำ และลบประวัติ PR ตามสิทธิ์ |
| `#/settings` | จัดการ Master Data และ Document Files |

Route และการโหลด Master catalog เริ่มที่ `src/app/App.tsx` ส่วนเมนูหลักอยู่ที่ `src/components/AppShell.tsx`

เมนูหลักซ่อนเป็นค่าเริ่มต้นเพื่อให้พื้นที่ทำงานเต็มจอ: Desktop เปิดด้วยการชี้เมาส์หรือกดปุ่มเมนูบนแถบด้านบน, Mobile/อุปกรณ์สัมผัสเปิดด้วยปุ่ม; ปิดได้ด้วยปุ่มปิด, คลิกพื้นที่นอกเมนู, ปุ่ม Escape หรือเปลี่ยนหน้า โดย Desktop ปิดเมื่อเมาส์ออกจากเมนูด้วย ตารางออก PR สองประเภทแสดงแบบยืดตามจอตั้งแต่ 1280px และเป็นการ์ดบนจอที่แคบกว่า เพื่อไม่ให้ต้องเลื่อนตารางแนวนอน; ตารางข้อมูลหนาแน่นใน History/Settings ยังใช้การเลื่อนภายในตารางตามเดิม

## 5. Business rules สำคัญ

### 5.1 Raw Material PR

- ผู้ใช้กรอก Item FG, จำนวนที่จะผลิต และ Due Date
- ระบบค้นหา Raw Material ของ Item FG แบบไม่แยกตัวพิมพ์เล็ก–ใหญ่
- ดึงทุกรายการ/ทุก Vendor ที่ตรงกัน แล้วคำนวณจำนวนสั่งซื้อจาก `ceil(จำนวนผลิต / usage)`
- ตารางแสดงคอลัมน์ Dimension จาก Raw Material Master แทน Spec
- ชื่อหัวคอลัมน์ทุกช่องในตาราง Raw Material จัดกึ่งกลางแนวนอน ส่วนข้อมูล No., Item FG, Code RM, Type, จำนวนผลิต, Q’ty, Price และปุ่มจัดการจัดกึ่งกลางให้ตรงแนวคอลัมน์ ขณะที่ Vendor, Name Part, Dimension และ Comment คงชิดซ้ายเพื่ออ่านข้อความยาวง่าย
- ผู้ใช้แก้ Q’ty, Price และ Comment ของแต่ละบรรทัดได้ ส่วน Due Date ใช้ค่าหลักด้านบนร่วมกันทั้งชุดและไม่แสดงช่องแก้รายบรรทัด
- Due Date ห้ามย้อนหลังวันปัจจุบันตามเขตเวลา Bangkok
- ปุ่ม “ล้างข้อมูล” ด้านบนล้างเฉพาะ Item FG, จำนวนผลิต และ Due Date โดยไม่ล้างรายการ Raw Material ที่ดึงมาแล้วในตาราง
- ตำแหน่งปุ่มบน Desktop/Mobile เรียง “ล้างข้อมูล” ทางซ้าย แล้ว “ดึงข้อมูล” ทางขวา และไม่มีปุ่มล้างรายการทั้งหมดด้านล่างเพื่อป้องกันการกดพลาด

### 5.2 Equipment PR

- ต้องระบุ Due Date ก่อนเลือก Checkbox ของรายการ
- เมื่อเลือกรายการ ช่อง Price และ Q’ty จะเปลี่ยนเป็นช่องที่แก้ไขได้
- ค้นหาได้จาก Code, Name, Spec และกรอง Vendor ได้
- ปุ่มล้างข้อมูลลบเฉพาะ Selection/State บนหน้าจอ ไม่ลบ Master Data

### 5.3 PR number และการพิมพ์

- หน้าออก PR ทั้งสองประเภทมี “บันทึกงาน” เพื่อดาวน์โหลดไฟล์ `.json` ที่เก็บช่องกรอกและรายการที่แก้ไขไว้ และ “เปิดไฟล์งาน” เพื่อทำต่อในภายหลัง; ไฟล์เก็บบนเครื่องผู้ใช้ ไม่ได้ Sync ข้ามอุปกรณ์ และมี Vendor/ราคาอยู่ในไฟล์
- การบันทึก/เปิดไฟล์ทำได้ก่อนจองเลข PR เท่านั้น; เปิดไฟล์ผิดประเภทหรือไฟล์เสียจะไม่แทนข้อมูลเดิม และถ้ามีข้อมูลที่กำลังกรอกอยู่ต้องยืนยันก่อนแทนที่
- เมื่อเปิดไฟล์เก่าให้ตรวจ Due Date ก่อน Preview/Print; ระบบยังห้ามพิมพ์เมื่อ Due Date ย้อนหลังวันปัจจุบัน
- รายการ Equipment ที่บันทึกไว้ยังแสดงแม้ Master เปลี่ยนหรือถูกกรองออก แต่ถ้า Master item ถูกปิดใช้งานหรือลบ ระบบฐานข้อมูลจะไม่ยอมออก PR สำหรับรายการนั้น ต้องเลือกรายการที่ใช้งานได้ใหม่
- รูปแบบเลขคือ `PR-YYMM-NNNN`
- หนึ่ง Vendor ได้หนึ่ง PR; การสร้างหลาย Vendor ในครั้งเดียวทำผ่าน RPC แบบ Transaction
- Preview ยังไม่ถือว่าเป็นประวัติที่ส่งแล้ว
- เมื่อกดพิมพ์ ระบบจองเลข PR ชั่วคราว และเก็บ Draft
- ผู้ใช้ต้องยืนยันว่าพิมพ์แล้วจึงเปลี่ยนเป็น `submitted` และแสดงใน PR History
- หน้า PR History เลือกตามเลข PR แล้วเปิดตัวอย่างเพื่อพิมพ์ซ้ำได้ โดยดึง Header และ Lines ที่บันทึกไว้ครบทั้งฉบับ แม้ตัวกรองจะแสดงเพียงบางบรรทัด; ใช้เลข PR เดิม ไม่สร้างหรือแก้ข้อมูล และแยกหน้าเอกสารเมื่อเลือกหลายเลข
- หากกลับไปแก้ไข ระบบใช้เลขที่จองเดิมเมื่อเหมาะสมและอัปเดต Draft
- ลำดับเลขใน `private.pr_sequences` ต้องเดินหน้าเสมอ แม้ลบประวัติแล้วก็ห้ามนำเลขเก่ากลับมาใช้
- เอกสาร PR พิมพ์ A4 Landscape สูงสุด 16 รายการต่อหน้า และลายเซ็นอยู่หน้าสุดท้าย
- ตารางในเอกสาร Preview/Print ใช้หัวคอลัมน์ Dimension โดย Raw Material แสดงเฉพาะค่า `dimension` จาก Master Data และไม่ต่อค่า `spec` เข้ามา ส่วน Equipment ยังคงรายละเอียด `spec / dimension` ตาม Flow เดิม

### 5.4 Work Order และเอกสารการผลิต

- ค้นหา Production Item Master แบบไม่แยกตัวพิมพ์เล็ก–ใหญ่
- Work Order ใช้ Item FG, QTY และ Delivery Date เพื่อสร้าง Preview
- ชุดพิมพ์ประกอบด้วย Work Order, Inprocess Check Sheet และ Drawing
- หากเอกสารบางชนิดไม่มี Active asset ระบบแสดง Placeholder ว่าไม่พบไฟล์แทนการล้มทั้ง Flow
- เมนู Drawing/Inprocess/QC รองรับการค้นด้วย Item FG, Part Name หรือ Drawing No.

### 5.5 Item FG และชื่อไฟล์ใน R2

- Item FG ใน Master/Metadata เก็บและแสดงเป็นตัวพิมพ์ใหญ่ เช่น `11223TA`
- Object Key ใน R2 ตั้งใจ Normalize เป็นตัวพิมพ์เล็กและ URL-safe เช่น `inprocess/11223ta/v001/11223ta.jpg`
- Upload ใหม่จาก Settings ใช้ immutable path รูปแบบ `<type>/<item-fg-lowercase>/revisions/<uuid>.<ext>` จึงไม่เขียนทับไฟล์เดิม
- การค้นหา Item FG ใน Supabase ใช้ `ILIKE` หรือ `upper(trim(...))` จึงไม่แยกตัวพิมพ์เล็ก–ใหญ่
- ตอนเปิดไฟล์ Frontend ใช้ `storage_path` จาก Supabase Metadata แบบตรงตัว และ Worker ใช้ path เดียวกันอ่าน R2
- ห้าม Rename/Move Object ใน R2 Dashboard ด้วยมือ เพราะ Metadata จะชี้ path เก่าและทำให้เปิดไฟล์ไม่พบ

## 6. Authentication, Authorization และ Security

- ผู้ใช้งานปกติใช้ Supabase Anonymous Auth เพื่อให้คำขอผ่าน role `authenticated`
- Settings ใช้ Supabase Email/Password ของ Admin แยกจาก Session ปกติ
- หลัง Login Settings ต้องผ่าน RPC `is_settings_admin()`
- Settings session ไม่ Persist และ Lock อัตโนมัติเมื่อไม่มีการใช้งาน 15 นาที
- Invite/Recovery link เปิดหน้า One-time Password Setup และตรวจทั้งอีเมลที่กำหนดกับ Admin role
- Database เปิด RLS; ห้ามใช้ `service_role` ใน Browser, `.env` ที่ขึ้นต้น `VITE_*`, GitHub Pages หรือ Repository
- Worker อนุญาต Origin ตาม `ALLOWED_ORIGINS`, จำกัดชนิด/ขนาดไฟล์ และตรวจ immutable path
- R2 Public Access ต้องคงเป็น Disabled

ข้อจำกัดที่ต้องตัดสินใจก่อนเปิดกว้างสู่อินเทอร์เน็ต: Anonymous Auth ทำให้ผู้ที่เข้าถึงเว็บสามารถเป็น authenticated operator ได้ หากข้อมูล Vendor/ราคา/ประวัติเป็นความลับ ควรเพิ่ม Employee Login/SSO หรือวางระบบหลัง Private gateway

## 7. กติกาการลบข้อมูลล่าสุด

การลบทั้งหมดต้องปลดล็อก Settings และยืนยันข้อความใน Modal ก่อน

### PR History

- ลบได้เฉพาะ PR สถานะ `submitted` ที่เลือก
- ลบทั้ง Header และ Lines ของเอกสารนั้น
- จำกัดสูงสุด 5,000 PR ต่อคำขอ
- ไม่แก้หรือลดเลข Sequence ดังนั้นเลข PR ที่ลบแล้วจะไม่ถูกใช้ซ้ำ

### Raw Material / Equipment Master

- Settings ทั้งสองแท็บมีปุ่ม “แสดงข้อมูลทั้งหมด”: ล้างคำค้นหา/Vendor และโหลดทุกหน้าครั้งละไม่เกิน 500 รายการ โดยคงตัวเลือกแสดงรายการที่ปิดใช้งาน; ค่าเริ่มต้นแสดงเฉพาะ Active
- ปุ่ม “Export Excel” ส่งออกเฉพาะรายการที่กำลังแสดงในตารางของแท็บ Raw Material หรือ Factory Supply / Equipment ตามลำดับคอลัมน์บนจอ โดยตัด Checkbox และคอลัมน์จัดการออก; Raw Material เริ่มด้วย `ITEM FG` ส่วน Equipment เริ่มด้วย `CODE RM`; `PRICE`/`USAGE` เป็นเซลล์ตัวเลขและชื่อไฟล์ใช้วันที่ปฏิทินกรุงเทพฯ รูปแบบ SpreadsheetML `.xls` โดยไม่เพิ่ม Dependency
- เลือกรายแถวหรือเลือกทั้งหมดจากรายการที่แสดง แล้วกด “ลบรายการที่เลือก” และยืนยันใน Modal; ลบทีละรายการผ่าน RPC เดิม จึงไม่ใช่ Transaction เดียวทั้งชุด หากบางรายการล้มเหลว จะนำออกเฉพาะรายการที่ลบสำเร็จและเก็บรายการที่ล้มเหลวไว้พร้อมการเลือกและข้อความสรุป
- การค้นหาใหม่/เปลี่ยนแท็บ/เปลี่ยนตัวเลือก Active จะล้างการเลือก; ยกเลิกก่อนยืนยันจะไม่เรียก API ลบ ปุ่มแก้ไข/เปิด–ปิดใช้งาน/ลบรายแถวยังคงอยู่
- ลบถาวรได้เมื่อไม่มี PR History อ้างอิง Record นั้น
- ถ้ามี History อ้างอิง ระบบปฏิเสธการลบและให้ใช้ “ปิดใช้งาน” แทน เพื่อรักษาความถูกต้องของเอกสารเดิม
- รายการที่ปิดใช้งานสามารถเปิดกลับมาใช้งานได้จาก Settings

### Document Files

- ถ้า Item มาจาก Production Item Master: ลบ Production Item, Document Metadata ทุก Revision และพยายามลบไฟล์จริงใน R2/Supabase Storage
- ถ้า Item มาจาก Raw Material Master: ลบเฉพาะ Document Metadata และไฟล์เอกสาร แต่ **ไม่ลบ Raw Material Master ข้ามเมนู**
- Database จะคืนรายการ `storage_path` ให้ Frontend ส่งต่อไปลบผ่าน Private Worker
- ถ้าลบ Metadata สำเร็จแต่ลบไฟล์จริงบางรายการไม่สำเร็จ UI จะแจ้งจำนวนไฟล์ค้างให้ตรวจ R2; ไม่ควรกล่าวว่าลบครบโดยไม่มีการตรวจผล

Migration ที่เกี่ยวข้อง:

- `202608280001_delete_pr_history.sql`
- `202608310001_delete_settings_records.sql`

## 8. โครงสร้าง Code ที่ควรรู้

| Path | ความรับผิดชอบ |
| --- | --- |
| `src/app/App.tsx` | Routes, Session bootstrap และโหลด Catalog |
| `src/components/AppShell.tsx` | Layout, Sidebar, Settings lock/unlock |
| `src/components/PrBuilder.tsx` | Raw Material/Equipment PR workflow ปัจจุบัน |
| `src/features/pr/` | Types, calculation, pagination, print document และ tests |
| `src/components/DocumentSearch.tsx` | ค้นหา Preview และพิมพ์ Production documents |
| `src/pages/WorkOrderPage.tsx` | Work Order Preview/Print |
| `src/pages/HistoryPage.tsx` | PR History, Excel export, Reprint และ protected delete |
| `src/pages/SettingsPage.tsx` | Master Data, Production Item และ Document management |
| `src/features/settings/masterExport.ts` | สร้างและดาวน์โหลด Excel จากรายการ Master ที่แสดงใน Settings |
| `src/services/prpdRepository.ts` | Supabase queries/RPC และ mapping |
| `src/services/documentStorage.ts` | สร้าง immutable R2 path และเรียก Worker อ่าน/เขียน/ลบไฟล์ |
| `src/services/settingsAccess.ts` | Settings login, role check และ inactivity lock |
| `cloudflare-worker/src/index.js` | Private R2 gateway, JWT/RLS check, upload/read/delete |
| `supabase/migrations/` | Schema, Functions, RLS และ Feature migrations ตามลำดับ |
| `docs/data-migration.md` | Runbook สำหรับ Legacy import และ Security |

หมายเหตุ: มี `src/features/pr/PrBuilder.tsx` ซึ่งเป็น Builder รุ่น Component-oriented เดิม แต่ Route Production ปัจจุบันใช้ `src/components/PrBuilder.tsx` อย่าแก้ผิดไฟล์โดยดูจากชื่อเพียงอย่างเดียว ให้ตาม Import จาก `src/app/App.tsx` ก่อนเสมอ

## 9. Database objects หลัก

- `vendors`
- `raw_materials`
- `factory_supplies`
- `production_items`
- `document_assets`
- `purchase_requests`
- `purchase_request_lines`
- `profiles`
- `audit_logs`
- `private.pr_sequences`

RPC สำคัญประกอบด้วยการค้น Master/Document, จองและยืนยัน PR, จัดการ Production Item, ตรวจ Admin role และ protected delete รายละเอียดจริงต้องตรวจ migration ล่าสุดเสมอ ห้ามอ้างจากชื่อ Function หรือเอกสารเก่าเพียงอย่างเดียว

## 10. Environment และ Secret handling

Frontend ต้องการ:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
VITE_SETTINGS_ADMIN_EMAIL
VITE_DOCUMENT_WORKER_URL
```

GitHub Actions อ่านค่าเหล่านี้จาก Repository Variables ส่วน Local ใช้ `.env.local` ซึ่งห้าม Commit

Worker ใช้:

- R2 binding `DOCUMENTS` → bucket `prpd-documents`
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY` เป็น Worker secret/variable ที่ต้องตั้งใน Cloudflare
- `ALLOWED_ORIGINS`
- `MAX_UPLOAD_BYTES` ปัจจุบัน 25 MB

ห้ามบันทึก Password, OTP, Service Role key, R2 API token หรือข้อมูล Generated import ที่มี Vendor/ราคา/Local paths ลง Git หรือเอกสารนี้

## 11. Local development และการตรวจคุณภาพ

```bash
npm install
copy .env.example .env.local
npm run dev
```

ก่อน Commit/Deploy ให้รัน:

```bash
npm run check
```

คำสั่งนี้รันตามลำดับ:

1. Frontend/unit/UI tests ด้วย Vitest
2. Worker tests
3. TypeScript build + Vite production build
4. Supabase migration static checks

สถานะล่าสุด ณ Commit `b51ae46`: Frontend 48 tests และ Worker 6 tests ผ่าน พร้อม TypeScript/Vite production build และ Migration static checks 12 ไฟล์ โดย Vite มีคำเตือน Bundle JavaScript ใหญ่กว่า 500 kB ซึ่งยังไม่ทำให้ Build fail

การทดสอบ Database migration แบบ Static ไม่แทนการ Apply กับ Disposable/Staging Postgres การแก้ SQL ต้องทดสอบสิทธิ์ RLS และ Transaction บน Staging ก่อน Production

## 12. Deployment

### Frontend

- Push เข้า Branch `main`
- GitHub Actions รัน `npm ci` และ `npm run check`
- เมื่อผ่านจึง Deploy `dist/` ไป GitHub Pages
- Workflow: `.github/workflows/deploy-pages.yml`

### Supabase

- Apply migration ตามชื่อไฟล์จากเก่าไปใหม่
- ต้อง Backup และทดสอบบน Staging ก่อน Production
- การแก้ Schema/RLS/RPC เป็นงานเสี่ยงและต้องได้รับอนุมัติโดยชัดเจน

### Cloudflare Worker

- Config อยู่ที่ `cloudflare-worker/wrangler.jsonc`
- การเปลี่ยน Worker ต้องรัน Worker tests และ Deploy แยกจาก GitHub Pages
- ห้ามเปลี่ยน R2 bucket binding, Origin, Secret หรือ Security rule โดยไม่ตรวจผลกระทบ

## 13. การแก้ไขล่าสุด

เรียงจากใหม่ไปเก่า:

หมายเหตุการตรวจ 14 ตุลาคม 2026: `npm run check` รอบสุดท้าย exit 0 แต่ `src/lib/print/print.test.ts` เดิมมี Timer ค้าง ทำให้รอบก่อนหน้าเกิด `window is not defined` หลัง teardown และรอบสุดท้ายมี stderr `Not implemented: window.print`; ไม่ได้แก้ไฟล์การพิมพ์ใน Scope นี้ ส่วนการทดสอบ Settings ใหม่ผ่านครบและไม่มีข้อผิดพลาดนี้

| Commit | การเปลี่ยนแปลง |
| --- | --- |
| `97aab4a` — 10 ธันวาคม 2026 | ปรับเมนูด้านซ้ายเป็น Auto hide และขยายพื้นที่ทำงานเต็มจอ พร้อมตาราง Raw Material/Equipment PR แบบยืดตามจอหรือการ์ดเมื่อจอแคบ; เพิ่มชื่อช่องแก้ไขสำหรับ Accessibility; ไม่เปลี่ยน Schema/Auth/Dependency; Local ผ่าน Frontend 82 tests, Worker 6 tests, TypeScript, Vite build และ Migration static checks; GitHub Pages Actions run [`48455755109`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48455755109) ผ่าน Build/Deploy และรอบบันทึกเอกสาร [`48456103481`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48456103481) ผ่าน; Production โหลด CSS `index-Cw5ltkga.css` และตรวจ Equipment 340 แถวที่ 1280px ไม่ล้นแนวนอน พร้อมเมนูเปิด/ปิดด้วย Escape; **พี่ต้นยืนยันว่าทดสอบใช้งานแล้วผ่านเมื่อ 10 ธันวาคม 2026** โดยไม่ได้ระบุอุปกรณ์ที่ใช้ทดสอบ; Codex ยังไม่ได้ทดสอบ iPhone Safari/Chrome จริง; ดู [`HANDOVER_SIDEBAR_AUTO_HIDE_20261210.md`](HANDOVER_SIDEBAR_AUTO_HIDE_20261210.md) |
| `7ac0b37` — 9 ธันวาคม 2026 | เพิ่มบันทึกและเปิดไฟล์งาน PR ก่อนจองเลข สำหรับ Raw Material และ Equipment โดยใช้ JSON ดาวน์โหลดลงเครื่อง, ตรวจชนิดและโครงสร้างไฟล์ก่อนเปิด, ยืนยันก่อนแทนข้อมูลที่กรอกอยู่, และแสดงรายการ Equipment ที่เคยเลือกแม้ Master เปลี่ยน; ไม่เปลี่ยน Schema/Auth/Dependency; TypeScript, Frontend 77 tests, Worker 6 tests, Migration static checks 13 ไฟล์ และ Vite production build ผ่าน; GitHub Pages Actions run [`48302936971`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48302936971) ผ่าน Build/Deploy และตรวจว่าปุ่มใหม่แสดงบน Production ทั้งสองหน้าแล้ว; ดูรายละเอียดใน [`HANDOVER_PR_REPRINT_AND_SAVED_WORK_20261209.md`](HANDOVER_PR_REPRINT_AND_SAVED_WORK_20261209.md) |
| `d7c6471` — 9 ธันวาคม 2026 | เพิ่ม Reprint จาก PR History สำหรับ Raw Material และ Equipment: เลือกหนึ่งหรือหลายเลข PR, ดึงข้อมูลเอกสารที่บันทึกไว้ครบโดยไม่ใช้เฉพาะแถวผลค้นหา, ดูตัวอย่างก่อนพิมพ์ และพิมพ์ด้วยเลขเดิม; ไม่เปลี่ยน Schema/Auth/Dependency; ก่อน Deploy ตรวจ TypeScript, Frontend 68 tests และ Vite production build ผ่าน; GitHub Pages Actions run [`48272843949`](https://github.com/smetaltech27-bit/prpd-web/actions/runs/48272843949) ผ่าน และพี่ต้นยืนยันว่า Production ใช้งานได้; ดูรายละเอียดใน [`HANDOVER_PR_REPRINT_AND_SAVED_WORK_20261209.md`](HANDOVER_PR_REPRINT_AND_SAVED_WORK_20261209.md) |
| `70330a0` — 24 พฤศจิกายน 2026 | หน้า PR History กรองวันที่เอกสารแบบรวมวันต้นและวันท้ายด้วย “จากวันที่–ถึงวันที่” โดยปล่อยขอบด้านใดด้านหนึ่งว่างได้; แสดงข้อผิดพลาดเมื่อวันเริ่มหลังวันสิ้นสุด; ใช้ RPC ใหม่ `search_pr_history_range` แบบ `security invoker` และคง RPC เดิมไว้; เพิ่ม migration `202611240001_search_pr_history_range.sql` และ UI tests; Supabase Production Apply SQL ผ่าน SQL Editor แล้ว, ตรวจ `anon` เรียกไม่ได้/`authenticated` เรียกได้ และผลวันเดียว 52 รายการเท่า RPC เดิม; GitHub Pages Actions run `45346283247` ผ่าน Build/Deploy; พี่ต้นยืนยันว่า Production ใช้งานได้ รายละเอียดและข้อจำกัดอยู่ใน [`HANDOVER_PR_HISTORY_DATE_RANGE_20261124.md`](HANDOVER_PR_HISTORY_DATE_RANGE_20261124.md) |
| `c99ace4` — 15 ตุลาคม 2026 | เพิ่มปุ่ม Export Excel ใน Settings ทั้ง Raw Material และ Factory Supply / Equipment โดยส่งออกแถวที่กำลังแสดงและเรียงคอลัมน์เหมือนตาราง (ไม่รวม Checkbox/จัดการ), ใช้หัว `ITEM FG` หรือ `CODE RM` ตามแท็บ, เก็บ `PRICE`/`USAGE` เป็นตัวเลข, แสดงช่องว่าง/สถานะเหมือนหน้าเว็บ และใช้วันที่กรุงเทพฯ ในชื่อไฟล์; ไม่เพิ่ม Package หรือแก้ Schema/API/Auth; `npm run check` ผ่าน 63 frontend tests + 6 worker tests, Build และ 12 migration static checks; Browser ดาวน์โหลดและ Parse ไฟล์จริงผ่านทั้ง Raw Material 4 รายการกับ Equipment 103 รายการ; Deploy GitHub Pages สำเร็จใน Actions run `38653714377` และ Production HTML/asset `index-CTUllWAi.js` ตอบ HTTP 200 พร้อมพบปุ่ม Export, MIME, หัวตาราง และส่วนประกอบชื่อไฟล์ครบ |
| `d6abefc` — 14 ตุลาคม 2026 | เพิ่มแสดง Master ทั้งหมดและ Checkbox สำหรับลบหลายรายการใน Settings ทั้ง Raw Material และ Equipment; อ่านข้อมูลครบทุกหน้าพร้อมป้องกันผลโหลดจากแท็บเก่า, ใช้สิทธิ์/RPC เดิม, สรุปผลลบบางส่วน; แก้การ์ดตารางล้นบนมือถือ และจำกัด Modal ลบหลายรายการให้อยู่ในจอแนวนอน; `npm run check` ผ่าน 60 frontend tests + 6 worker tests, Build และ 12 migration static checks; Browser ตรวจด้วยข้อมูลจำลองบน Desktop และ 390×844/844×390 รวมรายการยืนยันสั้นและยาว 103 รายการ; ผู้ใช้ตรวจ Localhost กับข้อมูลจริงผ่านแล้ว; Deploy GitHub Pages สำเร็จใน Actions run `38529713753` และ Production HTML/asset ตอบ HTTP 200 พร้อมพบปุ่มแสดงทั้งหมด, ลบหลายรายการ, ข้อความสรุป และ Logic pagination; ยังไม่ได้ทดสอบ iPhone Safari/Chrome จริงหรือ Toolbar ย่อ–ขยาย และไม่ได้เรียกลบข้อมูลจริงระหว่างการตรวจของ Codex |
| `0be44f9` — 1 ตุลาคม 2026 | Settings แท็บ Factory Supply / Equipment เพิ่มคอลัมน์ CODE RM ก่อน PART จาก `orderCode` และข้อความช่องค้นหา; ตัวช่วยค้นหา Master รองรับ Code RM แบบบางส่วน ไม่แยกตัวพิมพ์เล็ก–ใหญ่ และยังกรอง Vendor ร่วมกันได้ (Raw Material ใช้ตัวช่วยเดียวกันจึงค้นหารหัสได้ด้วย); ไม่เปลี่ยน Schema หรือขั้นตอนบันทึกข้อมูล; `npm run check` ผ่าน 50 frontend tests, 6 worker tests, Build และ Migration static checks; Deploy GitHub Pages สำเร็จใน Actions run `36829838997` และผู้ใช้ตรวจ Production ผ่านแล้ว |
| `b51ae46` | หน้า Preview/Print ของ Raw Material แสดงเฉพาะค่า Dimension และไม่ต่อค่า Spec พร้อม Regression test; Deploy GitHub Pages สำเร็จใน Actions run `34680933016` และตรวจ Production/asset ตอบกลับ HTTP 200 |
| `11f3186` | จัดข้อมูลตาราง Raw Material ตามชนิดคอลัมน์ พร้อมจัดตัวเลขในช่อง Q’ty/Price กึ่งกลางให้ตรงกับหัวคอลัมน์ และเพิ่ม Regression test |
| `bb157c2` | จัดชื่อหัวคอลัมน์ทุกช่องของตาราง Raw Material ให้อยู่กึ่งกลาง โดยไม่กระทบตารางอื่น |
| `80262de` | หน้า Raw Material PR แสดง Dimension แทน Spec, ตัด Due Date รายบรรทัด และเปลี่ยนหัวคอลัมน์ใน Preview/Print เป็น Dimension พร้อม Regression tests |
| `dc83edb` | สลับตำแหน่งปุ่มหน้า Raw Material PR ให้ “ล้างข้อมูล” อยู่ซ้ายและ “ดึงข้อมูล” อยู่ขวา พร้อม Test ยืนยันลำดับ |
| `cb5060b` | ย้ายปุ่มล้างข้อมูลขึ้นมาไว้ข้างปุ่มดึงข้อมูล ให้ล้างเฉพาะ Item FG/จำนวนผลิต/Due Date โดยคงรายการที่เลือกไว้ และนำปุ่มล้างรายการทั้งหมดด้านล่างออก |
| `4bb64e2` | เปลี่ยนชื่อเมนู “ใบสั่งงาน” เป็น “ออกใบสั่งงาน” |
| `f06f9ff` | เปลี่ยนชื่อเมนู Raw Material และ Equipment เป็น “ออกใบสั่งขอซื้อวัตถุดิบ” และ “ออกใบขอซื้อวัสดุอุปกรณ์” |
| `c7b20cc` | เพิ่ม protected delete ใน Settings ทั้ง Master และ Document Files พร้อมกติกาไม่ลบ Raw Material Master จากเมนูเอกสาร |
| `2d8328a` | เพิ่มการลบ PR History แบบเลือกหลายรายการสำหรับ Settings Admin โดยไม่ย้อนเลข Sequence |
| `af8ec7e` | ปรับความกว้าง Modal เพิ่ม Production Item/Document ให้เหมาะกับเนื้อหา |
| `9c91e88` | ลดขนาด Card อัปโหลดเอกสารให้กระชับ |
| `6344874` | จัดตำแหน่ง Production Item Modal ให้อยู่กลางหน้าจอ |
| `b2c7f73` | ขยายพื้นที่ Settings และ Modal เพื่อใช้งานกับข้อมูลจำนวนมาก |
| `47095f9` | เพิ่มการเปิดใช้งาน Master item ที่ถูกปิดกลับมาใหม่ |
| `547988f` / `fe4cada` | ปรับโครงสร้างและพื้นที่ตาราง Settings |
| `ed918de` | Export PR History ที่กรองแล้วเป็น Excel |
| `572a91a` / `6c5a378` | ปรับหัวตาราง Equipment PR และการอ่านตาราง Raw Material |
| `41fda1f` | เพิ่มปุ่มล้างข้อมูลหน้า Work Order |
| `ca019f7` | กำหนด Bottom print margin ของ Inprocess เป็น 4 mm หลังปรับทดสอบหลายรอบ |

ดูประวัติเต็มด้วย `git log --oneline` และอ่าน Diff/Migration ของ Commit ที่เกี่ยวข้องก่อนแก้ต่อ

## 14. Known risks และงานปรับปรุงที่ควรพิจารณา

1. JavaScript bundle ปัจจุบันมีคำเตือนเกิน 500 kB; พิจารณา Route-level dynamic import/code splitting เมื่อจะปรับ Performance
2. GitHub Actions แสดงคำเตือน Action runtime Node.js 20 บางตัวถูกบังคับรันบน Node.js 24; ควรติดตามและอัปเดต Action major version เมื่อผู้ให้บริการรองรับ
3. Anonymous Auth เหมาะกับ Flow ไม่มี Login แต่ไม่ใช่การจำกัดผู้ใช้ระดับองค์กร
4. R2 upload และ Supabase Metadata insert ไม่ใช่ Transaction เดียวกัน จึงมีโอกาสเกิด Orphan object เมื่อ Upload สำเร็จแต่ Metadata fail
5. การลบ Metadata สำเร็จก่อนลบ R2 อาจเหลือไฟล์จริงค้าง ต้องตรวจข้อความ Partial failure
6. Generated migration/import artifacts มีข้อมูลธุรกิจและ Local paths ต้องคงอยู่ใน `.gitignore`
7. Modal ใหม่หรือ Modal ที่แก้ต้องทดสอบ iPhone Safari/Chrome, toolbar ย่อ/ขยาย, Portrait/Landscape และ Safe Area ตามมาตรฐานโปรเจกต์

## 15. Checklist สำหรับ Developer/AI ที่รับช่วงต่อ

1. อ่าน `README.md`, เอกสารนี้ และ `docs/data-migration.md`
2. ตรวจ `git status` และรักษาการแก้ไขเดิมที่ยังไม่ Commit
3. ตาม Route → Import → Service/RPC จริงก่อนแก้ ห้ามเดาจากชื่อไฟล์
4. ตรวจ Migration ล่าสุดและ RLS ก่อนแก้ Data flow/Auth/Delete
5. รักษา Business rule ของ PR number, print confirmation, Raw Material cross-menu delete และ immutable R2 path
6. ห้ามเปิดเผย Secret หรือ Commit `.env.local`/generated imports
7. เพิ่มหรือแก้ Test ให้ตรง Feature แล้วรัน `npm run check`
8. ถ้าแก้ Database/Worker ให้ทดสอบ Target นั้นแยกและ Deploy ตามลำดับที่ปลอดภัย
9. หลังแก้ Code และตรวจผ่าน ให้ Commit, Push `main`, รอ GitHub Pages Workflow สำเร็จ และตรวจ Production ตามคำสั่งประจำของเจ้าของโปรเจกต์
10. อัปเดตหัวข้อ “การแก้ไขล่าสุด” ในเอกสารนี้เมื่อมีการเปลี่ยนแปลงสำคัญ
