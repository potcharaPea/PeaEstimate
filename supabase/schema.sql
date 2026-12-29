-- =====================================================================
-- PEA Survey v2 — Supabase schema
-- รันครั้งเดียวใน Supabase Dashboard → SQL Editor (โปรเจกต์ใหม่)
-- รันแล้ว 1 ธ.ค. 2569 ที่โปรเจกต์ pea-survey (hdgdosrlnjmwonusttou, Singapore, org potcharapree)
-- ทดสอบ RLS แล้ว (A/B/C คนละ office / ยังไม่อนุมัติ) · Security Advisor 0 ข้อ
--
-- แนวคิดสิทธิ์
--   - สมัครสมาชิกด้วยอีเมล/รหัสผ่าน → trigger สร้างแถวใน profiles (approved = false)
--   - ผู้ดูแล (is_admin) อนุมัติ / กำหนดหน่วยงานใน profiles
--   - สมาชิกที่อนุมัติแล้ว อ่าน/เขียนงานได้เฉพาะ office เดียวกับตัวเอง
--   - สิทธิ์อ่านจาก profiles (แก้ได้เฉพาะผู้ดูแล) ไม่ใช้ user_metadata เพราะผู้ใช้แก้เองได้
-- =====================================================================

create extension if not exists postgis with schema extensions;
create schema if not exists private;   -- ฟังก์ชันภายใน ไม่เปิดผ่าน Data API

-- ---------- profiles ----------
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null default '',
  office     text not null default '',
  approved   boolean not null default false,
  is_admin   boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- สร้างโปรไฟล์อัตโนมัติตอนสมัคร (ค่าจาก metadata ใช้แค่ตั้งต้น ยังไม่อนุมัติ)
create or replace function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, office)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', ''), coalesce(new.raw_user_meta_data->>'office', ''));
  return new;
end $$;
revoke execute on function private.new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.new_user();

-- helper: ข้อมูลของผู้ใช้ปัจจุบัน (security definer เพื่ออ่าน profiles ใน policy ได้โดยไม่วน RLS)
create or replace function private.my_office() returns text
language sql stable security definer set search_path = '' as $$
  select office from public.profiles where id = (select auth.uid()) and approved
$$;
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = (select auth.uid())), false)
$$;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.my_office(), private.is_admin() to authenticated;

create policy "profiles: read self or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
-- policy เดียว (Advisor เตือนถ้ามีหลาย permissive policy) · ผู้ใช้แก้ได้แค่คอลัมน์ name (column privilege ด้านล่าง)
create policy "profiles: update self or admin" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));
revoke update on public.profiles from authenticated;
grant update (name) on public.profiles to authenticated;
grant select on public.profiles to authenticated;
-- หมายเหตุ: ผู้ดูแลอนุมัติ/เปลี่ยนหน่วยงานผ่าน Dashboard (Table Editor ใช้สิทธิ์ postgres) หรือ SQL Editor

-- ---------- updated_at + last-writer-wins ----------
create or replace function private.lww() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.cts < old.cts then
    return old;               -- ข้อมูลที่ส่งมาเก่ากว่าของบนเซิร์ฟเวอร์ → เก็บของเดิม
  end if;
  new.updated_at := now();
  return new;
end $$;

-- ---------- jobs ----------
create table public.jobs (
  id         uuid primary key,
  office     text not null,
  name       text not null,
  type       text not null check (type in ('expand','improve','insulator')),
  data       jsonb not null default '{}'::jsonb,   -- counters, presets, defWire, defGuy, autoSpan
  del        boolean not null default false,
  cts        bigint not null default 0,            -- เวลาแก้ไขฝั่งเครื่อง (ms)
  updated_at timestamptz not null default now(),
  updated_by text not null default '',
  created_by uuid default auth.uid() references auth.users(id)
);
create index jobs_office_idx on public.jobs (office, updated_at desc);
create index jobs_created_by_idx on public.jobs (created_by);
alter table public.jobs enable row level security;
create trigger jobs_lww before insert or update on public.jobs for each row execute function private.lww();

create policy "jobs: same office read" on public.jobs for select to authenticated
  using (office = (select private.my_office()));
create policy "jobs: same office insert" on public.jobs for insert to authenticated
  with check (office = (select private.my_office()));
create policy "jobs: same office update" on public.jobs for update to authenticated
  using (office = (select private.my_office())) with check (office = (select private.my_office()));
-- ไม่มี delete: ลบแบบ soft delete (del = true)

-- ---------- points (เสา + หมุดอื่น) ----------
create table public.points (
  id          uuid primary key,
  job_id      uuid not null references public.jobs(id) on delete cascade,
  cat         text not null default 'pole',        -- pole | tree | meter | note
  no          int,
  label       text not null default '',
  lat         double precision,
  lng         double precision,
  geom        extensions.geography(point, 4326)
              generated always as (case when lat is null or lng is null then null
                else extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography end) stored,
  acc         int,
  src         text default '',
  kind        text,                                -- new | exist | remove
  height      text default '',
  struct      text default '',
  struct_rm   text default '',
  items       jsonb not null default '[]'::jsonb,  -- [{t,code,name,st,qty,dept,...}]
  guys        jsonb not null default '[]'::jsonb,  -- [{brg,st,t,code}] ทิศโยงเท่านั้น ไม่มีพิกัดสมอ
  equip       jsonb not null default '[]'::jsonb,  -- อุปกรณ์บนเสา [{k,st,lv,ph,kva}] k = tr|la|gr|dof|ds|lb|lbs|cap|rec|light
  note        text default '',
  done        boolean not null default false,
  del         boolean not null default false,
  photo_paths text[] not null default '{}',
  cts         bigint not null default 0,
  updated_at  timestamptz not null default now(),
  updated_by  text not null default ''
);
create index points_job_idx on public.points (job_id, updated_at);
create index points_geom_idx on public.points using gist (geom);
alter table public.points enable row level security;
create trigger points_lww before insert or update on public.points for each row execute function private.lww();

-- ---------- spans (ช่วงสาย) ----------
create table public.spans (
  id          uuid primary key,
  job_id      uuid not null references public.jobs(id) on delete cascade,
  a_id        uuid not null,
  b_id        uuid not null,
  volt        text not null default 'MV',          -- MV | LV
  wire        text default '',
  code        text default '',
  phases      int not null default 3,
  st          text not null default 'cons',        -- cons | rem | both | exist
  rem_wire    text default '',
  rem_phases  int,
  len_manual  double precision,
  del         boolean not null default false,
  cts         bigint not null default 0,
  updated_at  timestamptz not null default now(),
  updated_by  text not null default ''
);
create index spans_job_idx on public.spans (job_id, updated_at);
alter table public.spans enable row level security;
create trigger spans_lww before insert or update on public.spans for each row execute function private.lww();

-- policy ของ points / spans: งานต้องอยู่ในหน่วยงานเดียวกับผู้ใช้
create or replace function private.can_job(j uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jobs where id = j and office = (select private.my_office()))
$$;
grant execute on function private.can_job(uuid) to authenticated;

create policy "points: read"   on public.points for select to authenticated using ((select private.can_job(job_id)));
create policy "points: insert" on public.points for insert to authenticated with check ((select private.can_job(job_id)));
create policy "points: update" on public.points for update to authenticated using ((select private.can_job(job_id))) with check ((select private.can_job(job_id)));
create policy "spans: read"    on public.spans  for select to authenticated using ((select private.can_job(job_id)));
create policy "spans: insert"  on public.spans  for insert to authenticated with check ((select private.can_job(job_id)));
create policy "spans: update"  on public.spans  for update to authenticated using ((select private.can_job(job_id))) with check ((select private.can_job(job_id)));

grant select, insert, update on public.jobs, public.points, public.spans to authenticated;
revoke all on public.jobs, public.points, public.spans, public.profiles from anon;

-- ---------- Storage: รูปหน้างาน ----------
-- path = <job_id>/<point_id>/<file>.jpg  · bucket ส่วนตัว (ไม่ public) · จำกัดไฟล์ละ 1MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy "photos: read"   on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select private.can_job(((storage.foldername(name))[1])::uuid)));
create policy "photos: insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select private.can_job(((storage.foldername(name))[1])::uuid)));

-- ---------- view สำหรับเขียนแบบ: พิกัด UTM 47N แบบผัง กฟภ. ----------
create view public.v_points_utm47 with (security_invoker = true) as
  select p.id, p.job_id, p.label, p.kind, p.height, p.struct, p.struct_rm, p.guys,
         extensions.st_x(extensions.st_transform(p.geom::extensions.geometry, 32647)) as x47,
         extensions.st_y(extensions.st_transform(p.geom::extensions.geometry, 32647)) as y47
  from public.points p where not p.del and p.geom is not null;
grant select on public.v_points_utm47 to authenticated;

-- =====================================================================
-- migration 002 (รันแล้ว 1 ธ.ค. 2569): หน่วยงานเพิ่มเองได้ + ผู้ดูแลจัดการสมาชิกในแอป
--   - คนแรกที่สมัคร (ระบบยังไม่มี admin) = admin + อนุมัติอัตโนมัติ
--   - หน่วยงานที่พิมพ์ตอนสมัครถูกเพิ่มเข้า offices · สมาชิกที่อนุมัติแล้วเพิ่มหน่วยงานได้ · admin ลบได้
--   - admin แก้ office/approved/is_admin ของคนอื่นในแอป (trigger guard_profile กันคนทั่วไป)
-- =====================================================================
alter table public.profiles add column if not exists email text not null default '';

create table if not exists public.offices (
  name       text primary key check (char_length(btrim(name)) between 2 and 60),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null
);
create index if not exists offices_created_by_idx on public.offices (created_by);
alter table public.offices enable row level security;
create policy "offices: read all" on public.offices for select to anon, authenticated using (true);
create policy "offices: approved add" on public.offices for insert to authenticated
  with check ((select private.my_office()) is not null);
create policy "offices: admin delete" on public.offices for delete to authenticated
  using ((select private.is_admin()));
grant select on public.offices to anon, authenticated;
grant insert (name) on public.offices to authenticated;
grant delete on public.offices to authenticated;
insert into public.offices (name) values ('กฟส.คำชะอี'),('ผปร.คช.'),('ผบค.คช.'),('กฟส.หนองสูง'),('กฟส.ดงหลวง'),('กฟส.กกตูม')
  on conflict do nothing;

create or replace function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  first_admin boolean := not exists (select 1 from public.profiles where is_admin);
  off text := btrim(coalesce(new.raw_user_meta_data->>'office', ''));
begin
  insert into public.profiles (id, name, office, email, approved, is_admin)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', ''), off, coalesce(new.email, ''), first_admin, first_admin);
  if char_length(off) between 2 and 60 then
    insert into public.offices (name) values (off) on conflict do nothing;
  end if;
  return new;
end $$;

create or replace function private.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and not (select private.is_admin())
     and (new.office is distinct from old.office or new.approved is distinct from old.approved
          or new.is_admin is distinct from old.is_admin or new.email is distinct from old.email) then
    raise exception 'เฉพาะผู้ดูแลเท่านั้น';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function private.guard_profile();
grant update (name, office, approved, is_admin) on public.profiles to authenticated;

-- =====================================================================
-- migration 003 (2 ธ.ค. 2569): ผู้ดูแล (is_admin + approved) เห็น/แก้งานได้ทุกหน่วยงาน
--   สมาชิกทั่วไปยังเห็นเฉพาะ office ตัวเอง · บัญชีผู้ดูแลกลาง "admin" = admin@pea-survey.local
--   (สร้างใน Dashboard → Authentication → Add user + Auto Confirm แล้วตั้ง approved/is_admin ใน profiles)
-- =====================================================================
create or replace function private.see_all() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin and approved from public.profiles where id = (select auth.uid())), false)
$$;
revoke execute on function private.see_all() from public, anon;
grant execute on function private.see_all() to authenticated;

drop policy if exists "jobs: same office read" on public.jobs;
drop policy if exists "jobs: same office insert" on public.jobs;
drop policy if exists "jobs: same office update" on public.jobs;
create policy "jobs: same office read" on public.jobs for select to authenticated
  using (office = (select private.my_office()) or (select private.see_all()));
create policy "jobs: same office insert" on public.jobs for insert to authenticated
  with check (office = (select private.my_office()) or (select private.see_all()));
create policy "jobs: same office update" on public.jobs for update to authenticated
  using (office = (select private.my_office()) or (select private.see_all()))
  with check (office = (select private.my_office()) or (select private.see_all()));

create or replace function private.can_job(j uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jobs where id = j
    and (office = (select private.my_office()) or (select private.see_all())))
$$;

-- =====================================================================
-- migration 004 (2 ธ.ค. 2569): สมัครแล้วใช้งานได้ทันที ไม่ต้องรอผู้ดูแลอนุมัติ
--   approved = true ตั้งแต่สมัคร · ผู้ดูแลยังระงับได้ (ยกเลิกอนุมัติ = approved false)
--   is_admin ยังได้เฉพาะคนแรกของระบบ
-- =====================================================================
create or replace function private.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  first_admin boolean := not exists (select 1 from public.profiles where is_admin);
  off text := btrim(coalesce(new.raw_user_meta_data->>'office', ''));
begin
  insert into public.profiles (id, name, office, email, approved, is_admin)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', ''), off, coalesce(new.email, ''), true, first_admin);
  if char_length(off) between 2 and 60 then
    insert into public.offices (name) values (off) on conflict do nothing;
  end if;
  return new;
end $$;
update public.profiles set approved = true where not approved;   -- คนที่ค้างรออนุมัติอยู่

-- =====================================================================
-- 005: แผนที่ กฟภ. (js/gispack.js) — bucket ส่วนตัว · สมาชิกที่ใช้งานได้อ่านได้ · ผู้ดูแลเขียนได้
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gismap', 'gismap', false, 6291456, array['application/octet-stream'])
on conflict (id) do nothing;

create policy "gismap: member read" on storage.objects for select to authenticated
  using (bucket_id = 'gismap' and (select private.my_office()) is not null);
create policy "gismap: admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'gismap' and (select private.is_admin()));
create policy "gismap: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'gismap' and (select private.is_admin()))
  with check (bucket_id = 'gismap' and (select private.is_admin()));
