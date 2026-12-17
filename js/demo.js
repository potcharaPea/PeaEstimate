/* demo.js — งานตัวอย่าง (เก็บในเครื่องผู้เปิดเท่านั้น ไม่ซิงก์ขึ้น Supabase)
   เปิดด้วยปุ่ม "ดูงานตัวอย่าง" หรือลิงก์ ?demo
   ฉากสมมติ: ขยายเขตแรงสูง 22 kV แยกจากแนวเดิม (เสา P-96 ของงานลูกถ้วยบ้านซ่ง) ขึ้นเหนือ เลี้ยว 90° ไปทางตะวันออก
   ตั้งหม้อแปลง 3 เฟส 50 kVA แล้วพาดแรงต่ำต่อไปถึงบ้าน */
'use strict';
function buildDemoJob() {
  const t0 = Date.now(), dLat = 0.00063, dLng = 0.00066; // ≈ 70 ม.
  const base = { lat: 16.599572, lng: 104.432763 };
  const j = { id: uid(), name: 'ตัวอย่าง: ขยายเขต 22kV บ้านซ่ง ม.3 (หม้อแปลง 50 kVA)', type: 'expand', office: 'กฟส.คำชะอี', demo: true,
    created: t0, updatedAt: t0, by: 'งานตัวอย่าง', points: [], spans: [], presets: [] };
  migrateJob(j);
  const keep = job; job = j;
  const it = (t, c, st, q) => mkItem(t, c, st, q);
  const pole = (lat, lng, o) => { const p = newPoint('pole', { lat, lng }, 'map'); Object.assign(p, { equip: [], guys: [] }, o); return p };
  const guy = (brg, code, st) => ({ id: uid(), kind: 'de', brg, auto: false, st: st || 'cons', t: 's', code: code || '23005' });
  const eq = (k, st, x) => Object.assign({ id: uid(), k, st, lv: false, ph: 3, kva: 50 }, x || {});
  const span = (a, b, o) => { const s = Object.assign({ id: uid(), a: a.id, b: b.id, volt: 'MV', wire: '50AW', code: '1020010002', phases: 3, st: 'cons', remWire: '', remPhases: 3 }, o); touch(s); j.spans.push(s); return s };

  // แนวเหนือ: แยกจากเสาเดิม
  const P1 = pole(base.lat, base.lng, { kind: 'exist', height: '', struct: 'DE', done: true,
    note: 'เสาเดิมในแนว 22kV (ต้นเดียวกับ P-96 งานลูกถ้วย) — ติดคอนเด็ดเอนด์แยกสาย + ดรอปเอาท์ฟิวส์',
    items: [it('s', '20206', 'cons', 1), it('m', '1040010002', 'cons', 3)], equip: [eq('dof', 'cons')], guys: [guy(180)] });
  const P2 = pole(base.lat + dLat, base.lng, { kind: 'new', height: '12.2', struct: 'SP', done: true, items: [it('s', '20201', 'cons', 1)] });
  const P3 = pole(base.lat + 2 * dLat, base.lng, { kind: 'new', height: '12.2', struct: 'SP', note: 'แทนเสาไม้เดิมที่ผุ (รื้อออก)',
    items: [it('s', '20201', 'cons', 1), it('m', '1000000002', 'rem', 1)] });
  const P4 = pole(base.lat + 3 * dLat, base.lng, { kind: 'new', height: '12.2', struct: 'SP', items: [it('s', '20201', 'cons', 1)] });
  // ช่วงยาว ~95 ม. ข้ามลำห้วย (ตัวอย่างคำเตือนช่วงเสาเกิน 80 ม.)
  const P5 = pole(base.lat + 3 * dLat + 0.00086, base.lng, { kind: 'new', height: '12.2', struct: 'DE/DE', note: 'เสาเลี้ยว 90° ขึ้นไปทางตะวันออก',
    items: [it('s', '20206', 'cons', 2)], guys: [guy(0), guy(270)] });
  // แนวตะวันออก
  const P6 = pole(P5.lat, base.lng + dLng, { kind: 'new', height: '12.2', struct: 'SP', items: [it('s', '20201', 'cons', 1)] });
  const P7 = pole(P5.lat, base.lng + 2 * dLng, { kind: 'new', height: '12.2', struct: 'SP', items: [it('s', '20201', 'cons', 1)] });
  const P8 = pole(P5.lat, base.lng + 3 * dLng, { kind: 'new', height: '12.2', struct: 'DE, R4', note: 'ปลายสายแรงสูง ตั้งหม้อแปลง 3 เฟส 50 kVA',
    items: [it('s', '20206', 'cons', 1), it('s', '40203', 'cons', 1), it('m', '1050010005', 'cons', 1), it('m', '1040000000', 'cons', 3), it('m', '1040010002', 'cons', 3)],
    equip: [eq('tr', 'cons', { ph: 3, kva: 50 }), eq('la', 'cons'), eq('dof', 'cons'), eq('gr', 'cons', { lv: true })], guys: [guy(90)] });
  // แรงต่ำต่อไปบ้าน
  const P9 = pole(P5.lat, base.lng + 3 * dLng + 0.00038, { kind: 'new', height: '9', struct: 'R2/R2', note: 'เสาแรงต่ำเลี้ยว 90° — ลงโยงดึงออกด้านนอกโค้ง',
    items: [it('s', '10024', 'cons', 2)], guys: [guy(135, '13001')] });
  const P10 = pole(P5.lat + 0.00034, base.lng + 3 * dLng + 0.00038, { kind: 'new', height: '9', struct: 'R2', note: 'ปลายสายแรงต่ำ หน้าบ้านผู้ใช้ไฟ',
    items: [it('s', '10024', 'cons', 1)], guys: [guy(0, '13001')] });
  [P1, P2, P3, P4, P5, P6, P7, P8].reduce((a, b) => { span(a, b); return b });
  span(P8, P9, { volt: 'LV', wire: '50A', code: '', phases: 4 });
  span(P9, P10, { volt: 'LV', wire: '50A', code: '', phases: 4 });
  // หมุดอื่น
  const T = newPoint('tree', { lat: base.lat + 1.5 * dLat, lng: base.lng + 0.00012 }, 'map'); T.note = 'ตัดกิ่งมะม่วงใต้แนวสาย ประมาณ 10 ม.';
  const M = newPoint('meter', { lat: P10.lat + 0.00012, lng: P10.lng + 0.00016 }, 'map'); M.note = 'บ้านผู้ขอใช้ไฟ — มิเตอร์ 1 เฟส 15(45)A';
  M.items = [it('m', '1060050009', 'cons', 1), it('s', '41001', 'cons', 1)];
  j.presets.push({ id: uid(), name: 'SP เสา 12.2', items: [it('s', '20201', 'cons', 1)], struct: 'SP', structRm: '', height: '12.2' });
  j.activeId = P10.id; j.points.forEach(p => { p.ts = t0 });
  job = keep;
  return j;
}
async function openDemo(fresh) {
  const all = await dbAll(); let j = all.find(x => x.demo && !x.tutor && !x.del);
  if (j && fresh) { j.del = true; await dbPut(j); j = null }
  if (!j) { j = buildDemoJob(); await dbPut(j) }
  await openJob(j.id); toast('งานตัวอย่าง — ลองแตะเสา / เส้นสาย / แท็บสรุป BOM / ส่งออกได้เลย');
}
