/* demo.js — งานตัวอย่าง (เก็บในเครื่องผู้เปิดเท่านั้น ไม่ซิงก์ขึ้น Supabase) + ชุดสร้างข้อมูลให้บทเรียนใน guide.js
   เปิดด้วยปุ่ม "ดูงานตัวอย่าง" หรือลิงก์ ?demo
   ฉากสมมติ บ้านซ่ง: แยกแรงสูง 22 kV จากแนวเดิมขึ้นเหนือ เลี้ยว 90° ไปตะวันออก ตั้งหม้อแปลง 3 เฟส 50 kVA
   พาดแรงต่ำ 4 เส้นพร้อมไฟสาธารณะไปในหมู่บ้าน เปลี่ยนสายแรงต่ำเดิม และรื้อเสา/สาย/โคมเก่าท้ายแนว
   เปลี่ยนเนื้องานตัวอย่าง → เพิ่ม DEMO_V (งานตัวอย่างเดิมที่ผู้ใช้ไม่เคยแก้ = แทนด้วยอันใหม่ · เคยแก้ = เก็บไว้) */
'use strict';
const DEMO_V = 3, DEMO_AT = { lat: 16.599572, lng: 104.432763 };
/* ตัวช่วยสร้างเสา/สาย — ต้องเรียกตอน job = j (newPoint ใช้ตัวแปร job) */
function demoKit(j) {
  const it = (t, c, st, q) => mkItem(t, c, st || 'cons', q || 1);
  return { it,
    pole: (lat, lng, o) => { const p = newPoint('pole', { lat, lng }, 'map'); Object.assign(p, { kind: 'new', height: '12.2', equip: [], guys: [] }, o); return p },
    mark: (cat, lat, lng, note, items) => Object.assign(newPoint(cat, { lat, lng }, 'map'), { note, items: items || [] }),
    guy: (brg, kind, st) => ({ id: uid(), kind, brg, auto: false, st: st || 'cons', t: 's', code: kind === 'lv' ? '13001' : '23005' }),
    eq: (k, st, x) => Object.assign({ id: uid(), k, st, lv: false, ph: 3, kva: 50 }, x || {}),
    span: (a, b, o) => { const s = Object.assign({ id: uid(), a: a.id, b: b.id, volt: 'MV', wire: '50AW', code: '1020010002', phases: 3, st: 'cons', remWire: '', remPhases: 3 }, o); touch(s); j.spans.push(s); return s } };
}
function blankJob(o, fill) {
  const t0 = Date.now(), j = Object.assign({ id: uid(), type: 'expand', office: myOffice(), demo: true, created: t0, updatedAt: t0, by: userName(), points: [], spans: [], presets: [] }, o);
  migrateJob(j); const keep = job; job = j; try { if (fill) fill(j, demoKit(j)) } finally { job = keep }
  j.points.forEach(p => { p.ts = t0 }); return j;
}
const LIGHT = '1070010301', LVW = { volt: 'LV', wire: '50A', code: '', phases: 4, remPhases: 4 };
function fillDemo(j, K) {
  const { it, pole, guy, eq, span, mark } = K, B = DEMO_AT, dLat = 0.00063, dLng = 0.00066, lv = 0.00035; /* ≈ 70 ม. / แรงต่ำ ≈ 39 ม. */
  const sp = () => it('s', '20201'), de = q => it('s', '20206', 'cons', q);
  /* แรงสูงขึ้นเหนือ — แยกจากเสาเดิม */
  const P1 = pole(B.lat, B.lng, { kind: 'exist', height: '', struct: 'DE', done: true, note: 'เสาเดิมในแนว 22kV — ติดคอนเด็ดเอนด์แยกสาย + ดรอปเอาต์', items: [de(1), it('m', '1040010002', 'cons', 3)], guys: [guy(180, 'de')] });
  const P2 = pole(B.lat + dLat, B.lng, { struct: 'SP', done: true, items: [sp()] });
  const P3 = pole(B.lat + 2 * dLat, B.lng, { struct: 'SP', note: 'ปักแทนเสาไม้เดิมที่ผุ (รื้อออก)', items: [sp(), it('m', '1000000002', 'rem')] });
  const P4 = pole(B.lat + 3 * dLat, B.lng, { struct: 'SP', note: 'ริมลำห้วย ลงสมอไม่ได้ — เทโคนเสา', items: [sp()] }); putConc(P4, 0);
  /* ช่วงยาว ~95 ม. ข้ามลำห้วย = ตัวอย่างคำเตือนช่วงเสาเกิน */
  const P5 = pole(B.lat + 3 * dLat + 0.00086, B.lng, { struct: 'DE/DE', note: 'เสาเลี้ยว 90° ไปทางตะวันออก', items: [de(2)], guys: [guy(0, 'de'), guy(270, 'de')] });
  const Y = P5.lat;
  const P6 = pole(Y, B.lng + dLng, { struct: 'SP', items: [sp(), it('m', '1040050000', 'cons', 3)], note: 'ติดสวิตช์ใบมีด (Disconnecting) ไว้ตัดตอน' });
  const P7 = pole(Y, B.lng + 2 * dLng, { struct: 'SP, R4', note: 'เสาร่วม: แรงสูงฝั่งหนึ่ง แรงต่ำอีกฝั่ง', items: [sp(), it('s', '20509'), it('s', '10001')] });
  const P8 = pole(Y, B.lng + 3 * dLng, { struct: 'DE, R4', note: 'ปลายสายแรงสูง ตั้งหม้อแปลง 3 เฟส 50 kVA จ่ายแรงต่ำไปทางตะวันออก',
    items: [de(1), it('s', '40203'), it('m', '1050010005'), it('m', '1040000000', 'cons', 3), it('m', '1040010002', 'cons', 3), it('s', '14005')], guys: [guy(0, 'de')] });
  [P1, P2, P3, P4, P5, P6, P7, P8].reduce((a, b) => { span(a, b); return b });
  /* แรงต่ำใหม่ 4 เส้น + ไฟสาธารณะ */
  const lvp = (la, ln, o) => pole(la, ln, Object.assign({ height: '9' }, o)), lamp = () => it('m', LIGHT), X = B.lng + 3 * dLng;
  const P9 = lvp(Y, X + lv, { struct: 'R4', items: [it('s', '10001'), lamp()] });
  const P10 = lvp(Y, X + 2 * lv, { struct: 'R4/R4', note: 'เสาแรงต่ำเลี้ยว 90° — โยงดึงออกนอกโค้ง', items: [it('s', '10004', 'cons', 2), lamp()], guys: [guy(45, 'lv')] });
  const P11 = lvp(Y - lv, X + 2 * lv, { struct: 'R4', items: [it('s', '10001'), lamp()] });
  const P12 = lvp(Y - 2 * lv, X + 2 * lv, { struct: 'R4', note: 'ปลายสายแรงต่ำใหม่ — ล่อฟ้าแรงต่ำ + กราวด์ ต่อเข้าแนวเดิม', items: [it('s', '10004'), it('s', '14003'), it('s', '14005'), lamp()] });
  [P8, P9, P10, P11, P12].reduce((a, b) => { span(a, b, LVW); return b });
  /* แรงต่ำย้อนกลับมาบนเสาแรงสูง (เสาร่วม) */
  span(P8, P7, LVW); span(P7, P6, LVW);
  /* แนวเดิม: เปลี่ยนสายช่วงแรก แล้วรื้อเสา สาย โคมเก่าช่วงท้าย */
  const P13 = pole(Y - 3 * lv, X + 2 * lv, { kind: 'exist', height: '', struct: 'R4', structRm: 'R2', note: 'เสาเดิม — เปลี่ยนแร็คและสายแรงต่ำ', items: [it('s', '10001'), it('s', '10021', 'rem')] });
  const P14 = pole(Y - 3 * lv, X + 3 * lv, { kind: 'remove', height: '8', structRm: 'R2', note: 'เสาเก่าไม่มีผู้ใช้ไฟแล้ว รื้อออก', items: [it('s', '10024', 'rem'), it('m', LIGHT, 'rem')] });
  span(P12, P13, Object.assign({}, LVW, { st: 'both', remWire: '25 THW-A', remPhases: 2 }));
  span(P13, P14, Object.assign({}, LVW, { st: 'rem', wire: '25 THW-A', phases: 2 }));
  mark('tree', B.lat + 1.5 * dLat, B.lng + 0.00012, 'ตัดกิ่งมะม่วงใต้แนวสาย ประมาณ 10 ม.');
  mark('meter', P11.lat - 0.00008, P11.lng + 0.0003, 'บ้านผู้ขอใช้ไฟ — มิเตอร์ 1 เฟส 15(45)A', [it('m', '1060050009'), it('s', '41001')]);
  mark('note', P4.lat + 0.0004, P4.lng - 0.00016, 'ลำห้วย — รถเครนเข้าได้เฉพาะฝั่งตะวันตก');
  j.presets.push({ id: uid(), name: 'SP เสา 12.2', items: [sp()], struct: 'SP', structRm: '', height: '12.2' },
    { id: uid(), name: 'แรงต่ำ R4 + ไฟถนน', items: [it('s', '10001'), lamp()], struct: 'R4', structRm: '', height: '9' });
  j.activeId = P12.id;
}
const buildDemoJob = () => blankJob({ name: 'ตัวอย่าง: แรงสูง + หม้อแปลง + แรงต่ำ + ไฟสาธารณะ บ้านซ่ง', office: 'กฟส.คำชะอี', by: 'งานตัวอย่าง', demoV: DEMO_V }, fillDemo);
async function openDemo(fresh) {
  closeAllSheets();
  const old = (await dbAll()).filter(x => x.demo && !x.tutor && !x.del);
  for (const x of old) if (x.demoV !== DEMO_V && x.updatedAt === x.created) { x.del = true; await dbPut(x) }
  let j = old.find(x => x.demoV === DEMO_V);
  if (j && fresh) { j.del = true; await dbPut(j); j = null }
  if (!j) { j = buildDemoJob(); await dbPut(j) }
  await openJob(j.id); setMode('select'); toast('งานตัวอย่าง — ลองแตะเสา / เส้นสาย / สรุป BOM / ส่งออกได้เลย');
}
