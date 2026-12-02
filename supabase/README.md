# ตั้งค่า Supabase สำหรับ PEA Survey v2

> สถานะ: **รันแล้ว 1 ธ.ค. 2569** — โปรเจกต์ `pea-survey` (ref `hdgdosrlnjmwonusttou`, Singapore) ใน org potcharapree · Site URL = https://potcharapea.github.io/PeaEstimate/ · ทดสอบ RLS ผ่าน · Security Advisor 0 ข้อ

## 1. สร้างโปรเจกต์
- Region: **Southeast Asia (Singapore)**
- จดรหัสผ่านฐานข้อมูลเก็บเอง (ไม่ต้องใส่ในแอป)

## 2. รัน schema
Dashboard → **SQL Editor** → วางทั้งไฟล์ `schema.sql` → Run
จากนั้น Dashboard → **Advisors** (Security + Performance) ต้องไม่มีข้อเตือนสีแดง

## 3. ตั้งค่า Auth
- Authentication → Providers → **Email** เปิด
- จะให้ยืนยันอีเมลก่อนใช้งานหรือไม่ก็ได้ (Confirm email) — ถ้าเปิด ผู้สมัครต้องกดลิงก์ในอีเมลก่อน
- Authentication → URL Configuration → Site URL = ที่อยู่เว็บแอป (เช่น `https://potcharapea.github.io/PeaEstimate/`)

## 4. ใส่ค่าในแอป
แก้ `config.js` ที่รากของ repo:
```js
window.PEA_CONFIG = { supabaseUrl: 'https://xxxx.supabase.co', supabaseKey: 'sb_publishable_...' };
```
ใช้ **Publishable key เท่านั้น** — ห้ามใส่ secret / service_role key (ไฟล์นี้ขึ้นเว็บสาธารณะ)

## 5. ตั้งผู้ดูแลคนแรก + อนุมัติสมาชิก
1. สมัครสมาชิกจากในแอปด้วยบัญชีของผู้ดูแล
2. Dashboard → Table Editor → `profiles` → แถวของตัวเอง ตั้ง `approved = true`, `is_admin = true`, `office` ให้ถูก
3. สมาชิกใหม่: เปิด `profiles` แล้วติ๊ก `approved` + ตรวจ `office` (สมาชิกเห็นเฉพาะงานของ office ตัวเอง)

## ประหยัดโควตาแผนฟรี (egress 5 GB/เดือน)
- ฐานข้อมูลพัสดุ (~800KB) อยู่ในไฟล์ `data/catalog.js` บน GitHub Pages — **ไม่ได้ดึงจาก Supabase**
- รูปย่อเหลือ ~100-200KB ในเครื่องก่อนอัปโหลด และไม่ดาวน์โหลดรูปของคนอื่นอัตโนมัติ
- ซิงก์เฉพาะแถวที่เปลี่ยนหลังเวลาซิงก์ล่าสุด (`updated_at > ...`)
- แผนฟรี: ไม่มีคนใช้ 7 วัน โปรเจกต์จะหยุด → กด Restore ใน Dashboard (ข้อมูลไม่หาย และแอปยังเก็บงานในเครื่องได้ระหว่างนั้น)

## โครงสร้าง
| ตาราง | เก็บอะไร |
|---|---|
| `profiles` | สมาชิก: ชื่อ หน่วยงาน อนุมัติแล้วหรือยัง ผู้ดูแล |
| `jobs` | งานสำรวจ + ค่าตั้งของงาน (`data` jsonb: ตัวนับ สูตรด่วน สายเริ่มต้น) |
| `points` | เสา + หมุดอื่น · `geom` PostGIS สร้างจาก lat/lng อัตโนมัติ · `guys` = ทิศโยงเท่านั้น |
| `spans` | ช่วงสายระหว่างเสา 2 ต้น |
| `v_points_utm47` | view พิกัด X/Y UTM 47N แบบผัง กฟภ. |
| storage `photos` | รูปหน้างาน `<job_id>/<point_id>/<ไฟล์>.jpg` |

ทุกแถวมี `cts` (เวลาแก้ฝั่งเครื่อง) — trigger `private.lww()` ไม่ให้ข้อมูลเก่าทับข้อมูลใหม่

## ผู้ดูแลกลาง (migration 003 — 2 ธ.ค. 2569)
- ผู้ดูแล (`is_admin` + `approved`) เห็นและแก้งานได้ **ทุกหน่วยงาน** · สมาชิกทั่วไปเห็นเฉพาะหน่วยงานตัวเอง
- บัญชีกลาง: ชื่อผู้ใช้ `admin` (หน้าเข้าสู่ระบบพิมพ์ชื่อผู้ใช้ที่ไม่มี @ ได้ แอปเติม `@pea-survey.local` ให้) → อีเมลจริงในระบบ `admin@pea-survey.local`
- สร้าง: Dashboard → Authentication → Users → Add user → ติ๊ก Auto Confirm → แล้วตั้ง `approved`, `is_admin` ใน `profiles`
