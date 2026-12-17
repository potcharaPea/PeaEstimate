# PEA Survey v2 (repo PeaEstimate)

แอปสำรวจขยายเขต / ปรับปรุงระบบจำหน่าย กฟภ. — ปักพิกัดเสาบนแผนที่ (แบบแอปสำรวจลูกถ้วย linepostsurvey.ai.studio) แล้วส่งออกแพ็กให้ Claude ช่วยเขียนแบบใน GIS ต่อ
v2 รื้อใหม่ทั้งหมดบน branch `v2-map` — จากแอปเดิมใช้แค่ฐานข้อมูลพัสดุ `data/catalog.js`

## โครงไฟล์
- `index.html` — โครงหน้า + CSS ทั้งหมด (design tokens แนว Material 3, โหมดมืด)
- `js/app.js` — UI + ข้อมูลงาน (IndexedDB `pea-survey`), BOM, ข้อความลงผัง, export
- `js/geo.js` — ระยะ/ทิศ/WGS84→UTM · **ผัง กฟภ. ใช้ UTM โซน 47N บังคับทั้งประเทศ** (ตรวจกับกริดผังจริงแล้ว)
- `js/export.js` — ZIP / Shapefile+DBF UTF-8 / CSV / Excel XML / KML เขียนเอง ไม่พึ่งไลบรารี
- `js/cloud.js` — ซิงก์ Supabase ผ่าน REST + สมัครสมาชิก · โปรเจกต์ pea-survey (hdgdosrlnjmwonusttou) org potcharapree — ต่อแล้ว
- `js/advisor.js` — คำแนะนำตามมาตรฐานตอนปักเสา (ป๊อปอัป ไม่บังคับ): มุมเลี้ยว→หัวเสา, โยงต้นปลาย/ด้านข้าง/Storm, ช่วงเสายาว, เทโคน · ค่าตั้งใน `job.rules` (ที่มาของเกณฑ์เขียนไว้หัวไฟล์ — ระยะช่วงเสาสูงสุดยังเป็นค่าตั้งต้น ไม่ได้มาจากระเบียบ)
- `js/guide.js` — คู่มือ (`GUIDE` อธิบายทุกปุ่ม) + สอนพาทำ (`TOUR` ชี้ปุ่มด้วย selector ทีละขั้น ในงานฝึก `tutor:true`) — เปลี่ยนหน้าตา/ปุ่มแล้วต้องแก้ข้อความและ selector ที่นี่ด้วย
- `js/icons.js` — Tabler Icons ฝังเป็น path · `fonts/` — IBM Plex Sans Thai
- `supabase/schema.sql` + `supabase/README.md` — ตาราง, RLS ตาม office, storage รูป
- `.claude/skills/` — Supabase official agent skills (ใช้ตอนทำฝั่งฐานข้อมูล)

## กติกาผัง กฟภ. ที่แอปเลียนแบบ
- สีแดง = รื้อถอน, สีน้ำเงิน = ติดตั้งใหม่
- เสาใหม่ = สี่เหลี่ยมทึบน้ำเงิน ข้อความ `12(IN)` · เสารื้อ = สี่เหลี่ยมขอบแดง `12(RM)`
- ชุดหัวเสา `DE/DE`, `R1,DE` (น้ำเงิน) · รื้อ `RM R1,R3` (แดง) · สาย `3-50AW(IN)`
- สายยึดโยง = ขีดสั้นจากเสาไปทางที่ดึง ปลายเป็นขีดขวาง — เก็บแค่ **ทิศ** ไม่เก็บพิกัดสมอ

## กับดัก
- `const X` ระดับบนสุดของ script ไม่กลายเป็น `window.X` — โมดูลที่ app.js เช็กด้วย `window.ADV` / `window.CLOUD` ต้อง assign ที่ท้ายไฟล์
- อย่าใส่ `//` คอมเมนต์กลางบรรทัดที่ยาวต่อ — ใช้ `/* */`
- รูป: `p.photos` = รายการ **id** (ไม่ใช่ data URL) ตัวรูปอยู่ใน IndexedDB store `photos` (DB v2) · `p.photoPaths` = ไฟล์บน Supabase ชื่อไฟล์ = id — อ่านรูปผ่าน `phGet(p,id)` (ไม่มีในเครื่องจะโหลดจาก Supabase) · งานเก่าแปลงด้วย `migratePhotos`
- ข้อความจากผู้ใช้/ฐานข้อมูลใน `onclick="..('${...}')"` ห้ามใช้ — `esc()` กัน `'` ไม่ได้ในแอตทริบิวต์ ให้ใช้ `data-x="${esc(v)}"` + `this.dataset.x`
- ซิงก์: งานที่เปิดอยู่ต้องใช้ตัวในหน่วยความจำ (`job`) ไม่ใช่ตัวจาก dbAll — ดู `doSync` ใน cloud.js · ค่าตั้งของงาน (rules/insLast/dismiss) ซิงก์ผ่าน `jobs.data`
- ทดสอบขนาดมือถือ: หน้าต่าง Chrome ย่อไม่ได้ → ทำไฟล์ชั่วคราวที่มี iframe กว้าง 390/360 px ชี้ `./` (origin เดียวกันจะสั่ง JS ในกรอบได้) แล้วลบทิ้งก่อน commit

## ทดสอบ
- เครื่องนี้ไม่มี Node/Python → เปิดด้วย static server PowerShell (HttpListener) ที่ `http://localhost:<port>/`
- บน localhost แอปไม่ลง service worker (กันแคชค้างตอนพัฒนา)
- แก้ไฟล์ที่อยู่ใน `ASSETS` แล้วต้องเพิ่มเลข `CACHE` ใน `sw.js`
- push `main` = ขึ้น GitHub Pages ทันที → ทำงานบน branch แล้วให้ผู้ใช้ตัดสินใจก่อน merge
- git: เครื่องนี้ไม่ได้ตั้ง user ให้ใช้ `-c user.name=potcharaPea -c user.email=...` ตามประวัติ repo
- `v1/index.html` — แอปเดิม (Pea Easy Estimation) เก็บไว้ให้คนที่ยังมีงานค้างเปิดดู/สำรองได้
- APP_VER ใน js/app.js แสดงที่หน้าแรก/ตั้งค่า — เพิ่มทุกครั้งที่ขึ้นเว็บ (ใช้เช็กว่ามือถือเปิดเวอร์ชันไหน) คู่กับเลข CACHE ใน sw.js + เพิ่มรายการบนสุดใน `CHANGES` (หน้า "มีอะไรใหม่" — เด้งให้ผู้ใช้เห็นครั้งแรกหลังอัปเดต) เขียนภาษาคนหน้างาน ไม่ใช่ศัพท์โค้ด
