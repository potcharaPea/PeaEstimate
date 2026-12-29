/* guide.js — คู่มือการใช้งาน (showGuide) + บทเรียนสอนพาทำ (LESSONS / startTour)
   สอนพาทำ = งานฝึก (demo + tutor) อยู่ในเครื่องเท่านั้น ไม่ซิงก์ · ไฮไลต์ปุ่มทีละขั้น ทำถูกแล้วไปขั้นถัดไปเอง
   ponytail: เช็กเงื่อนไขทุก 300 ms แทนการเกี่ยว event ในแอป — ไม่ต้องแตะโค้ดหลัก ถ้าหน้าตาเปลี่ยน แก้ selector ใน LESSONS */
'use strict';
const GUIDE = [
  ['เริ่มต้นใช้งาน', [
    '<b>สร้างงานสำรวจใหม่</b> — ปุ่มเหลืองหน้าแรก เลือกประเภทงาน + หน่วยงาน · ชื่องานเว้นว่างได้ แอปตั้งจากวันที่ให้',
    '<b>ขยายเขต</b> — ปักเสาใหม่ พาดสายใหม่ เดินไปทีละต้น (เปิดงานแล้วเข้าโหมดปักด่วนทันที)',
    '<b>ปรับปรุงระบบ</b> — รื้อ / เปลี่ยนอุปกรณ์บนแนวเสาเดิม',
    '<b>ปรับปรุงลูกถ้วย</b> — ปักพิกัดเสา แล้วใส่จำนวนลูกถ้วยรื้อถอน / ติดตั้งใหม่',
    '<b>ดูงานตัวอย่าง</b> — 14 ต้น มีทั้งแรงสูง หม้อแปลง แรงต่ำ ไฟสาธารณะ เทโคน เปลี่ยนสาย และรื้อถอน ลองกด แก้ ส่งออกได้ ไม่กระทบงานจริง',
    '<b>แตะการ์ดงาน</b> = เปิดงาน · <b>ปุ่ม ⋮</b> = เปลี่ยนชื่อ / ทำสำเนา / ลบงาน',
    '<b>บนคอม</b> — ค้นหา/กรองงานด้านซ้าย และสลับ <b>การ์ด / แผนที่</b> ดูทุกงานบนแผนที่เดียว · ในงาน แผนที่อยู่ซ้าย ข้อมูลอยู่ขวา']],
  ['โหมดบนแผนที่ (แถบบน)', [
    '<b>ปักด่วน</b> (งานขยายเขต) — เลือกขนาดเสาที่แถบล่าง แล้วแตะแผนที่ปักไปเรื่อยๆ ต่อสายให้เอง ไม่มีป๊อปอัป อุปกรณ์ค่อยเติมทีหลัง',
    '<b>เลือก</b> — แตะเสาเพื่อเปิดหน้าเสา แตะเส้นสายเพื่อเปิดหน้าสาย',
    '<b>วางเสา</b> — แตะแผนที่วางเสา ต่อสายจากเสาที่ไฮไลต์ให้เอง มีคำแนะนำมาตรฐานเด้งให้',
    '<b>ลากสาย</b> — แตะเสาต้นแรก แล้วแตะต้นที่สอง เพื่อเชื่อมสายเอง (เช่น แยกแนว)',
    '<b>หมุดอื่น</b> — ปักหมุดตัดต้นไม้ / มิเตอร์-บ้าน / หมายเหตุ',
    'แถบข้อความใต้โหมดบอกเสมอว่าตอนนี้แตะแล้วจะเกิดอะไร · มีปุ่ม <b>ยกเลิก</b> เวลาทำค้าง']],
  ['แผนที่ กฟภ. และระบบไฟฟ้าเดิม', [
    'ปุ่ม<b>ชั้นแผนที่</b> (ขวาบน) — แผนที่ฐานเริ่มที่<b>ภาพถ่าย กฟภ.</b> เปลี่ยนเป็นดาวเทียมหรือถนนได้',
    '<b>ระบบไฟฟ้าเดิม (GIS)</b> — เปิดแล้วเห็นเสา สาย หม้อแปลง โยงที่มีอยู่ ต้องซูมใกล้จึงเห็นเสา · ไว้ดูประกอบ ตำแหน่งอาจคลาดจากของจริง',
    'นอกเน็ต กฟภ. ใช้ได้ในเขต อ.คำชะอี หนองสูง ดงหลวง (รวมกกตูม) เมื่อเข้าสู่ระบบแล้ว',
    '<b>เก็บพื้นที่ในจอไว้ใช้ไม่มีเน็ต</b> — กดก่อนออกไปพื้นที่ไม่มีสัญญาณ']],
  ['สัญลักษณ์และสีบนแผนที่', [
    '<b>แนวสายแบบผัง กฟภ.</b> — เส้นขนานข้างแนวเสา: แรงสูงห่างเสา 4 ม. (ฝั่งถนน) แรงต่ำห่างเสา 6 ม. (ฝั่งบ้าน) เสาที่มีทั้งคู่ เส้นอยู่คนละข้าง · ซูมออก แอปถ่างเส้นออกให้ยังแยกจากเสา · ขึ้นผิดฝั่ง กด <b>สลับฝั่ง</b>',
    'ตัวเลขระหว่างเสา (เช่น 40 ม.) = ระยะห่างเสาถึงเสา',
    '<b>น้ำเงิน</b> = ติดตั้งใหม่ · <b>แดง</b> = รื้อถอน · <b>เขียว</b> = เปลี่ยนสาย · <b>ดำ</b> = ของเดิม',
    'เส้น<b>ขีด-จุด</b> = แรงสูง · เส้น<b>ขีด</b> = แรงต่ำ',
    '<b>ป้ายเสา</b> — สีตามงาน (น้ำเงิน = ใหม่, แดง = รื้อ, ดำ = เดิม) · <b>ซูมเข้าใกล้</b>แล้วบรรทัดล่างขึ้นขนาดเสา (IN = ใหม่, RM = รื้อ) และหัวเสา · ป้ายหลบสายและเสาให้เอง ถ้าวางห่างมีเส้นชี้ · ซูมออกแล้วที่ไม่พอ ป้ายย่อหรือซ่อน ซูมเข้าก็ขึ้น',
    '<b>กรอบม่วง</b>รอบเสา = เทโคน · ขีดสั้นปลายสมอโค้ง = สายยึดโยง',
    'หม้อแปลง ล่อฟ้า กราวด์ โคมไฟ วาดรอบเสา เชื่อมด้วย<b>เส้นประสีม่วง</b> (E-service line)']],
  ['ปุ่มบนแผนที่', [
    '<b>ปุ่มเหลืองล่างขวา "เสาตรงที่ยืน"</b> — ปักเสาที่พิกัด GPS ตอนนี้ · GPS ยังไม่แม่น ปุ่มโชว์ ±ม. แล้วปักให้เองเมื่อแม่นพอ (กดซ้ำ = ปักเลย)',
    '<b>ชิป GPS</b> ล่างซ้าย — ความแม่นยำตอนนี้ (เขียว = ดี, แดง = เกิน 15 ม.)',
    '<b>ป้าย "ต่อจาก P-xx"</b> — ต้นที่จะต่อสายไป · ✕ = เริ่มแนวใหม่ไม่ต่อสาย · ในปักด่วนแตะเสาต้นไหน = ต่อจากต้นนั้น',
    '<b>ปุ่มชนิดสาย (เช่น 3-50SAC)</b> ในปักด่วน — ตั้งสายครั้งเดียว ช่วงต่อไปใช้สายนี้ เปลี่ยนช่วงที่ปักแล้วพร้อมกันได้ · เปิด <b>พาดแรงต่ำบนเสาเดียวกันด้วย</b> เพื่อปักทีเดียวได้ทั้งแรงสูงและแรงต่ำ',
    '<b>ปุ่มสลับฝั่ง</b> ในปักด่วน — ย้ายสายทั้งแนวไปอีกข้างของเสา ให้แรงสูงอยู่ฝั่งถนน',
    '<b>ปุ่มระยะ (ระยะอิสระ / ห่าง 40 ม.)</b> ในปักด่วน — ตั้งระยะห่างเสา แล้วแตะแผนที่ไปทางที่จะเดินสาย แอปปักทุกๆ ระยะนั้นจากต้นที่ต่อ แตะไกลได้หลายต้นทีเดียว · เลือก อิสระ = ปักตรงที่แตะ',
    '<b>ปุ่มขวา</b> — ชั้นแผนที่ (เลือกดาวเทียม/ถนน/แผนที่ กฟภ. และเปิดเสา-สายเดิมจาก GIS) · ดูทั้งงาน · ไปตำแหน่งฉัน · ? คู่มือนี้',
    '<b>กดค้างที่เสา</b> (คอม = กดเมาส์ค้างหรือคลิกขวา) — ยกเสาลอยขึ้น ลากไปวาง หรือแตะที่ใหม่ · มีปุ่มใหญ่ ลบเสา / ยกเลิก ใต้แถบโหมด',
    '<b>ปุ่มเลิกทำ</b> (ลูกศรวนบนแถบบน, คอม Ctrl+Z) — ย้อนได้ทุกการกดในงาน · จอไม่ดับเองระหว่างเปิดงาน']],
  ['หน้าเสา', [
    '<b>ชื่อเสา</b> — แตะที่หัวเพื่อเปลี่ยนเลข · <b>GPS</b> = อัปเดตพิกัดตรงที่ยืน · <b>ย้าย</b> = แตะที่ใหม่บนแผนที่',
    '<b>ปักเสาใหม่ / เสาเดิม / รื้อเสาออก</b> + ขนาดเสา (น้ำเงิน = ติดตั้ง, แดง = รื้อ)',
    '<b>เทโคนเสา</b> — กดแล้วเลือกดินปกติ / ดินแข็ง / หิน แอปใส่ชุดพัสดุให้ตามขนาดเสา บนแผนที่มีกรอบม่วงรอบเสา',
    '<b>เหมือน P-xx</b> — คัดลอกรายการจากต้นก่อน · <b>สูตรด่วน</b> — ชุดรายการที่บันทึกไว้ (กด "บันทึกเป็นสูตรด่วน")',
    '<b>ชุดหัวเสา / Rack</b> — แตะชิป DE + DE = DE/DE, R1 + DE = R1,DE · ช่องแดงคือชุดที่รื้อ',
    '<b>คำแนะนำมาตรฐาน</b> (พับไว้) — มุมเลี้ยว→หัวเสา, โยงต้นปลาย/Storm, ช่วงเสายาว · ไม่บังคับ',
    '<b>รื้อถอน / ติดตั้ง</b> — กด "เพิ่ม" ค้นชื่อ/รหัสชุด SET หรือพัสดุ (ภาษาไทยได้ ★ = รายการโปรด) · ของรื้อแตะสลับ รื้อทิ้ง / ♻ นำกลับใช้',
    '<b>อุปกรณ์บนเสา</b> — หม้อแปลง (เฟส, kVA), LA, DOF, โคมไฟ ฯลฯ บนแผนที่วาดแบบเดียวกับ GIS พร้อมเส้นประสีม่วงเชื่อมกับเสา (E-service line) · เพิ่มพัสดุพวกนี้ในรายการติดตั้ง / รื้อถอน สัญลักษณ์ขึ้นเองและเข้า BOM · กดเพิ่มจากปุ่มสัญลักษณ์ = วาดผังอย่างเดียว ไม่เข้า BOM',
    '<b>สายยึดโยง</b> — บอกแค่ทิศที่ดึง ไม่ต้องหาพิกัดสมอ · "แตะทิศบนแผนที่" หรือหมุนทีละ 15°',
    '<b>ข้อความที่จะลงผัง</b> — ตัวอย่างข้อความแดง/น้ำเงินแบบผัง · <b>หมายเหตุ / รูปหน้างาน</b> · ติ๊ก <b>ก่อสร้างเสร็จแล้ว</b> ใช้ตามงาน']],
  ['หน้าสาย (แตะเส้นสาย)', [
    'แรงสูง 22/33kV / แรงต่ำ · งานสาย: พาดใหม่ / รื้อเดิม / รื้อเดิม+พาดใหม่ / สายเดิมไม่มีงาน',
    'ชนิดสาย + ผูกรหัสพัสดุ · จำนวนเส้น 1–4',
    '<b>ฝั่งที่พาดสาย</b> — แอปไม่รู้ว่าถนนอยู่ฝั่งไหน ถ้าขึ้นผิดฝั่งกด <b>สลับทั้งแนว</b> หรือ <b>ตั้งแต่ช่วงนี้ไป</b> (เช่น แนวเสาข้ามถนน)',
    '<b>พาดแรงต่ำ / แรงสูงบนเสาเดียวกัน</b> — เพิ่มสายอีกระบบบนเสาคู่เดิม แต่ละเส้นแตะแก้แยกกัน',
    'ระยะช่วงเสาคำนวณจากพิกัด พิมพ์แก้เองได้ · <b>สลับต้น/ปลาย</b> · <b>ใช้เป็นค่าเริ่มต้น</b> ให้เส้นถัดไป']],
  ['แท็บล่าง', [
    '<b>รายการเสา</b> — ทุกต้นพร้อมข้อความรื้อ/ติดตั้ง กรองรอทำ/เสร็จ ติ๊กเสร็จได้จากหน้านี้ · ปุ่มเพิ่มเสาตรงที่ยืน (ไม่ต้องเปิดแผนที่)',
    '<b>สรุป BOM</b> — จำนวนเสา ระยะสายใหม่/รื้อ โยง · ตารางแยกแผนก สลับ "แบบชุด SET" / "กระจายเป็นพัสดุ"',
    '<b>ส่งออก</b> — แพ็กเขียนแบบ ZIP (ชุดนำเข้า GIS แยกชั้นแบบงานออกแบบจริง + drawing_plan.md วิธีนำเข้า + BOM + รูป) · Excel ประมาณการ · KML (Google Earth) · CSV รายเสา · สำรองงาน .json — สร้างในเครื่อง ไม่ต้องมีเน็ต',
    'ใต้ส่งออกมี <b>ตั้งค่างานนี้</b> — ลากสายอัตโนมัติ, สูตรด่วน, เกณฑ์คำแนะนำ (ช่วงเสาสูงสุด, Storm Guy)']],
  ['งานปรับปรุงลูกถ้วย', [
    '<b>สำรวจด่วน</b> — ยืนที่เสา ดูพิกัด ใส่จำนวนถอดออก/ใส่ใหม่ (สูตร 3/3, 6/6, 1/1) แล้วกด "ปักหมุด" · ต้นถัดไปจำจำนวนเดิมให้',
    '<b>แผนที่จุดงาน</b> — ดู/แก้ตำแหน่ง · <b>ตารางสรุป</b> — รวมจำนวนทุกต้น · ส่งออก CSV มีแถวรวม']],
  ['บัญชี ซิงก์ ตั้งค่า', [
    'เข้าสู่ระบบแล้วงานซิงก์ขึ้นคลาวด์อัตโนมัติ เห็นงานของหน่วยงานเดียวกัน · สถานะซิงก์อยู่ใต้ชื่องานบนแถบบน',
    'ไม่มีเน็ตก็ทำงานได้ เก็บในเครื่องก่อน มีเน็ตแล้วส่งขึ้นเอง (แผนที่ต้องเคยเปิดดูตอนมีเน็ต)',
    '<b>ตั้งค่า</b> (เฟือง) — บัญชี, เสียงและการสั่น · ปุ่มพระจันทร์ = โหมดมืด · "มีอะไรใหม่" ดูอัปเดตย้อนหลัง']]
];
function showGuide() {
  closeAllSheets();
  sheet(head('คู่มือการใช้งาน') + `<div class="card"><div class="t1">สอนพาทำ</div><div class="t2" style="margin:4px 0 10px">${LESSONS.length} บทสั้นๆ แอปชี้ปุ่มให้ทำตามในงานฝึก ไม่กระทบงานจริง — เรียนแล้ว ${LESSONS.filter(x => learned().includes(x.id)).length} บท</div>
    <button class="btn accent" onclick="showLearn()">${ic('school')} เลือกบทเรียน</button></div>`
    + GUIDE.map(([t, its]) => `<details class="fold"><summary>${t}${ic('chevron-down', 's chev')}</summary><ul style="margin:0 0 8px;padding-left:20px;line-height:1.6">${its.map(x => `<li style="margin-bottom:6px">${x}</li>`).join('')}</ul></details>`).join('')
    + `<button class="btn tonal" style="margin-top:12px" onclick="closeSheet();openDemo()">${ic('map')} เปิดงานตัวอย่าง</button>`);
}
function offerTour() { /* ติดตั้งใหม่ครั้งแรก */
  sheet(head('ยินดีต้อนรับสู่ PEA Survey') + `<div class="card">ใช้ครั้งแรก? ให้แอปสอนพาทำทีละขั้นในงานฝึกได้ แบ่งเป็นบทสั้นๆ ไม่กระทบงานจริง · กลับมาเรียนต่อได้จากหน้าแรก</div>
    <button class="btn accent" onclick="startTour('draw')">${ic('school')} เริ่มบทแรก: ปักเสา พาดสาย</button>
    <button class="btn tonal" onclick="showLearn()">${ic('list-details')} ดูบทเรียนทั้งหมด</button>
    <button class="btn tonal" onclick="showGuide()">${ic('help-circle')} อ่านคู่มือ</button>
    <button class="btn ghost" onclick="closeSheet()">ไว้ทีหลัง</button>`);
}

/* ---------- สอนพาทำ: บทเรียนย่อย ----------
   LESSONS: id, i(ไอคอน), n(ชื่อ), d(คำอธิบาย), seed(ข้อมูลงานฝึก) หรือ home:true (หน้าแรก ไม่มีงาน), steps
   ขั้น: t = ข้อความ · el = ปุ่มที่ชี้ (selector หรือฟังก์ชัน) · done(c) = ทำสำเร็จแล้วไปต่อเอง (c = ค่าตอนเริ่มขั้น จาก tourBase) · when = ใช้ขั้นนี้เมื่อ
   เพิ่มฟีเจอร์ใหม่ → เพิ่มขั้นในบทที่ตรงกัน + ข้อความใน GUIDE */
const byLabel = s => poles().find(p => p.label === s), tb = m => `.toolbar [onclick="setMode('${m}')"]`, tabEl = k => `#tabs [onclick="showTab('${k}')"]`;
const sheetGone = s => !document.querySelector(s), foldEl = k => `#pole-sheet details[data-k="${k}"]`, foldOpen = k => !!(document.querySelector(foldEl(k)) || {}).open;
function seedLine(j, { it, pole, span }) { /* P-01–P-03 แรงสูง + P-04 ยังไม่ต่อสาย */
  const B = DEMO_AT, d = 0.00038;
  const a = pole(B.lat, B.lng, { struct: 'SP', items: [it('s', '20201')] }), b = pole(B.lat, B.lng + d, {}), c = pole(B.lat, B.lng + 2 * d, {}); pole(B.lat - d, B.lng + 2 * d, { height: '9' });
  span(a, b); span(b, c); j.activeId = c.id;
}
function seedIns(j, { pole }) { [0, 1, 2].forEach(i => { const p = pole(DEMO_AT.lat, DEMO_AT.lng + i * 0.0004, { kind: 'exist', height: '', done: i === 0 }); ctrSet(p, 0, 3); ctrSet(p, 1, 3) }) }
const LESSONS = [
  { id: 'draw', i: 'bolt', n: 'ปักเสา พาดสาย', d: 'ปักด่วน เลือกสาย ตั้งระยะห่างเสา ปักหมุดต้นไม้/บ้าน', steps: [
    { t: 'นี่คือ <b>งานฝึก</b> อยู่ในเครื่องนี้เท่านั้น ลองกดได้เต็มที่<br>ทำตามที่บอก — ทำถูกแล้วไปขั้นถัดไปเอง' },
    { el: '.toolbar', t: 'แถบโหมด — บอกแอปว่าแตะแผนที่แล้วจะให้ทำอะไร · งานขยายเขตเปิดมาอยู่ที่ <b>ปักด่วน</b> เหมาะกับเดินปักทีละต้น' },
    { el: '.qh', t: 'แตะเลือก<b>ขนาดเสา</b>ที่จะปัก ต้นต่อไปใช้ขนาดนี้จนกว่าจะเปลี่ยน แล้วกดถัดไป' },
    { t: 'แตะบนแผนที่ 1 ครั้ง เพื่อ<b>ปักเสาต้นแรก</b>', done: c => poles().length > c.np },
    { t: 'แตะอีกจุดห่างออกไป เพื่อปัก<b>ต้นที่ 2</b> — แอปต่อสายและบอกระยะให้เอง', done: c => spans().length > c.ns },
    { el: '[onclick="wireSheet()"]', t: 'แตะปุ่ม<b>ชนิดสาย</b> — ตั้งครั้งเดียว ช่วงต่อไปใช้สายนี้', done: () => !!$('#wire-sheet') },
    { el: '#wire-sheet', t: 'เลือกแรงสูง/แรงต่ำ ขนาดสาย จำนวนเส้น · เปลี่ยนช่วงที่ปักไปแล้วพร้อมกันได้ แล้วกด <b>ตกลง</b>', done: () => sheetGone('#wire-sheet') },
    { el: '[onclick="swapLine()"]', t: 'สายวางข้างแนวเสาแบบผัง กฟภ. — แรงสูงต้องอยู่<b>ฝั่งถนน</b> ถ้าขึ้นผิดฝั่ง แตะ <b>สลับฝั่ง</b> (ลองแตะดู)', done: c => JSON.stringify(job.flip) !== c.fl },
    { el: '[onclick="spacingSheet()"]', t: 'ทางตรงยาวๆ ไม่ต้องแตะทีละต้น — แตะปุ่ม<b>ระยะ</b>', done: () => !!$('#qs-in') },
    { el: '[onclick="setQS(40)"]', t: 'เลือก <b>40 ม.</b>', done: () => sheetGone('#qs-in') },
    { t: 'แตะแผนที่<b>ไกลๆ</b> ไปทางที่จะเดินสาย — แอปปักเสาทุกระยะที่ตั้งไว้ให้ทีเดียวหลายต้น', done: c => poles().length > c.np },
    { el: '.fromchip', t: 'ป้าย <b>ต่อจาก</b> = ต้นที่จะต่อสายไป · แตะ ✕ เพื่อเริ่มแนวใหม่ไม่ต่อสาย (แตะเสาต้นไหน = กลับไปต่อจากต้นนั้น)', done: () => !job.activeId },
    { el: '#gps-fab', t: 'หน้างานจริงใช้ปุ่มนี้ — <b>ปักเสาตรงที่ยืน</b> จาก GPS · ถ้ายังไม่แม่น แอปรอให้แม่นแล้วปักเอง กดซ้ำ = ปักเลย' },
    { el: '#gpsbox', t: 'ความแม่นยำ GPS ตอนนี้ — เขียว = ดี, แดง = คลาดเกิน 15 ม.' },
    { el: tb('place'), t: 'โหมด <b>วางเสา</b> คล้ายปักด่วน แต่มีคำแนะนำมาตรฐานเด้งให้ทุกต้น เหมาะกับงานที่กรอกละเอียด' },
    { el: tb('mark'), t: 'แตะ <b>หมุดอื่น</b> — ใช้ปักต้นไม้ที่ต้องตัด บ้านผู้ใช้ไฟ หรือหมายเหตุ', done: () => mode === 'mark' },
    { t: 'แตะแผนที่เพื่อปักหมุด', done: c => marks().length > c.nm },
    { el: '#pole-sheet .chips', t: 'เลือกว่าเป็น <b>ต้นไม้ / บ้าน / หมายเหตุ</b> · เพิ่มพัสดุ รูป และข้อความได้ แล้วกด <b>เสร็จ</b> ด้านล่าง', done: () => !curPid }] },
  { id: 'edit', i: 'arrows-move', n: 'ย้าย ลบ เลิกทำ ลากสายเอง', d: 'กดค้างย้ายเสา เลิกทำ เชื่อมสายแยกแนว', seed: seedLine, steps: [
    { t: 'ปักผิดที่? <b>กดค้างที่เสา</b>ต้นไหนก็ได้จนเสายกขึ้น (คอม = กดเมาส์ค้าง)', done: () => !!moveId },
    { t: '<b>ลากไปวาง</b> หรือแตะที่ใหม่ · มีปุ่มใหญ่ <b>ลบเสา / ยกเลิก</b> ใต้แถบโหมด', done: () => !moveId },
    { el: '#undo-btn', t: 'แตะ <b>เลิกทำ</b> เพื่อเอากลับที่เดิม — ย้อนได้ทุกการกดในงาน (คอม = Ctrl+Z)', done: c => undoStack.length < c.nu },
    { el: tb('link'), t: 'P-04 ยังไม่มีสาย — แตะโหมด <b>ลากสาย</b>', done: () => mode === 'link' },
    { t: 'แตะเสา <b>P-03</b> แล้วแตะ <b>P-04</b> เพื่อเชื่อมสาย', done: c => spans().length > c.ns },
    { el: '#span-sheet .btn.accent', t: 'หน้าสายเปิดให้แก้ชนิดได้เลย — กด <b>เสร็จ</b>', done: () => !curSid },
    { el: tb('select'), t: 'แตะโหมด <b>เลือก</b> — ใช้เปิดดู/แก้เสาและสาย', done: () => mode === 'select' },
    { t: 'แตะเสา <b>P-04</b>', done: () => !!curPid },
    { el: '#pole-sheet [onclick="renamePoint()"]', t: 'แตะชื่อเพื่อ<b>เปลี่ยนเลขเสา</b>ให้ตรงกับหน้างานได้' },
    { el: '#pole-sheet [onclick="startMove()"]', t: '<b>GPS</b> = อัปเดตพิกัดตรงที่ยืน · <b>ย้าย</b> = แตะที่ใหม่บนแผนที่' },
    { el: '#pole-sheet .btn.danger', t: 'กด <b>ลบเสานี้</b> แล้วยืนยัน — สายที่ต่ออยู่ถูกลบด้วย', done: c => poles().length < c.np },
    { el: '#undo-btn', t: 'ลบผิดก็กด <b>เลิกทำ</b> เสาและสายกลับมาครบ', done: c => poles().length > c.np },
    { el: '[onclick="fitAll()"]', t: 'ปุ่ม<b>ดูทั้งงาน</b> — ซูมให้เห็นทุกเสา · ปุ่มถัดไปพาไปตำแหน่งที่คุณยืน' }] },
  { id: 'pole', i: 'map-pin', n: 'กรอกหน้าเสา', d: 'ขนาดเสา เทโคน ชุดหัวเสา รายการติดตั้ง/รื้อถอน สูตรด่วน รูป', seed: seedLine, mode: 'select', steps: [
    { t: 'แตะเสา <b>P-02</b> เพื่อเปิดหน้าเสา', done: () => !!curPid },
    { el: '#pole-sheet .seg', t: 'ชนิดเสา: <b>ปักใหม่</b> (น้ำเงิน) / <b>เสาเดิม</b> (ขาว) / <b>รื้อออก</b> (แดง) · แถวถัดไปคือขนาดเสา' },
    { el: '#pole-sheet [onclick^="copyFrom"]', t: 'ต้นนี้เหมือนต้นก่อน? แตะ <b>เหมือน P-01</b> คัดลอกมาทั้งชุด', done: () => !!cur() && cur().items.length > 0 },
    { el: '#pole-sheet .chip.conc', t: 'แตะ <b>เทโคนเสา</b> — แอปใส่ชุดพัสดุตามขนาดเสาให้ และมีกรอบม่วงรอบเสาบนแผนที่', done: () => !!cur() && !!concItem(cur()) },
    { el: '#pole-sheet .chip.conc', t: 'เลือกชนิดดินข้างๆ ได้: <b>ดินปกติ / ดินแข็ง / หิน</b> · กดเทโคนซ้ำ = เอาออก' },
    { el: () => (document.querySelector('#pole-sheet [onclick^="addStruct"]') || {}).parentNode, t: '<b>ชุดหัวเสา</b> — แตะ <b>DE</b> ดู · แตะซ้ำได้ DE/DE, R1 แล้ว DE ได้ R1,DE · ช่องแดงคือชุดที่รื้อ', done: c => !!cur() && cur().struct !== c.st },
    { el: '#pole-sheet .work.cons .btn', t: 'แตะ <b>เพิ่ม</b> ในช่องติดตั้ง', done: () => !!$('#sq') },
    { el: '#sq', t: 'พิมพ์ค้นภาษาไทยหรือรหัสได้ เช่น <b>ลูกถ้วย</b> แล้วแตะรายการที่ต้องการ · ☆ = เก็บเป็นรายการโปรด', done: () => sheetGone('#sq') },
    { el: '#pole-sheet .work.cons .step', t: 'ปรับจำนวนด้วย <b>− ＋</b> หรือพิมพ์เลข · ✕ = ลบรายการ' },
    { el: '#pole-sheet .work.rem', t: 'ช่อง<b>รื้อถอน</b>ใช้แบบเดียวกัน · แตะคำว่า "รื้อทิ้ง" เพื่อสลับเป็น <b>♻ นำกลับใช้</b>' },
    { el: foldEl('adv') + ' summary', when: () => !!document.querySelector(foldEl('adv')), t: '<b>คำแนะนำตามมาตรฐาน</b> — เช่น มุมเลี้ยวควรใช้หัวเสาอะไร ต้องมีโยงไหม · กดใช้หรือไม่ใช้ก็ได้' },
    { el: '#pole-sheet [onclick="savePreset()"]', t: 'ชุดที่ใช้บ่อย กด <b>บันทึกเป็นสูตรด่วน</b> ต้นต่อไปแตะครั้งเดียวได้ครบชุด' },
    { el: '#pole-sheet .card.outline', t: '<b>ข้อความที่จะลงผัง</b> — น้ำเงิน = ติดตั้ง, แดง = รื้อ ตรงกับแบบใน GIS' },
    { el: '#pole-sheet textarea', t: 'ใส่<b>หมายเหตุ</b> · ถัดลงไปแนบ<b>รูปหน้างาน</b> และติ๊ก<b>ก่อสร้างเสร็จแล้ว</b>' },
    { el: '#pole-sheet .stickbar', t: 'เรียบร้อยแล้วกด <b>เสร็จต้นนี้</b>', done: () => !curPid }] },
  { id: 'equip', i: 'tool', n: 'หม้อแปลง ไฟสาธารณะ โยง', d: 'อุปกรณ์บนเสา สัญลักษณ์แบบ GIS เส้น E-service line ทิศสายยึดโยง', seed: seedLine, mode: 'select', steps: [
    { t: 'แตะเสา <b>P-02</b>', done: () => !!curPid },
    { el: foldEl('equip') + ' summary', t: 'แตะเปิดหัวข้อ <b>อุปกรณ์บนเสา</b>', done: () => foldOpen('equip') },
    { el: '[onclick="addEquip(\'tr\')"]', t: 'แตะ <b>หม้อแปลง</b>', done: () => !!cur() && allEquip(cur()).some(e => e.k === 'tr') },
    { el: foldEl('equip') + ' .item', t: 'เลือก <b>ติดตั้ง / รื้อ / มีอยู่เดิม</b> จำนวนเฟส และ kVA · บนแผนที่ใช้สัญลักษณ์เดียวกับ GIS' },
    { el: '[onclick="addEquip(\'la\')"]', t: 'แตะ <b>ล่อฟ้า</b> — บนแผนที่มี<b>เส้นประสีม่วง</b> (E-service line) เชื่อมกับสายให้', done: () => !!cur() && allEquip(cur()).some(e => e.k === 'la') },
    { el: '#pole-sheet .work.cons .btn', t: 'อีกวิธี: เพิ่มจากรายการพัสดุ สัญลักษณ์ขึ้นเอง — แตะ <b>เพิ่ม</b> ในช่องติดตั้ง', done: () => !!$('#sq') },
    { el: '#sq', t: 'พิมพ์ <b>ไฟสาธารณะ</b> แล้วเลือก STREET LIGHTING SET', done: () => !!cur() && allEquip(cur()).some(e => e.k === 'light') },
    { el: foldEl('equip') + ' .item', t: 'โคมไฟขึ้นให้แล้ว (ขีดเฉียง 4 มุมรอบเสา) และเข้า BOM ด้วย · เพิ่มจากปุ่มสัญลักษณ์จะ<b>ไม่เข้า BOM</b> ใช้วาดผังอย่างเดียว' },
    { el: foldEl('guys') + ' summary', t: 'แตะเปิดหัวข้อ <b>สายยึดโยง</b>', done: () => foldOpen('guys') },
    { el: '[onclick="addGuy()"]', t: 'แตะ <b>เพิ่มโยง</b> — แอปเดาทิศจากแนวสายให้ก่อน', done: () => !!cur() && (cur().guys || []).length > 0 },
    { el: '[onclick^="pickGuyDir"]', t: 'ทิศไม่ตรง? แตะ <b>แตะทิศบนแผนที่</b> (หรือหมุนทีละ 15°)', done: () => !!guyPick },
    { t: 'แตะแผนที่ไปทางที่สายโยงดึง — บอกแค่ทิศ ไม่ต้องหาตำแหน่งสมอ', done: () => !guyPick },
    { el: '#pole-sheet .stickbar', t: 'กด <b>เสร็จต้นนี้</b> แล้วดูสัญลักษณ์บนแผนที่', done: () => !curPid }] },
  { id: 'wire', i: 'route', n: 'หน้าสาย แรงสูง/แรงต่ำ', d: 'พาดใหม่ รื้อ เปลี่ยนสาย จำนวนเส้น ระยะช่วงเสา', seed: seedLine, mode: 'select', steps: [
    { t: 'แตะ<b>เส้นสาย</b>ระหว่างเสา', done: () => !!curSid },
    { el: '#span-sheet .seg', t: 'แตะ <b>แรงต่ำ</b> — บนแผนที่ แรงสูงเป็นเส้นขีด-จุด แรงต่ำเป็นเส้นขีด', done: () => !!curSid && curSpan().volt === 'LV' },
    { el: '#span-sheet [onclick="setSpan(\'st\',\'both\')"]', t: 'แตะ <b>รื้อเดิม + พาดใหม่</b> — เส้นเปลี่ยนเป็นสีเขียว (น้ำเงิน = พาดใหม่, แดง = รื้อ, ดำ = เดิม)', done: () => !!curSid && curSpan().st === 'both' },
    { el: () => document.querySelectorAll('#span-sheet .card')[1], t: '<b>ชนิดสาย</b>และ<b>จำนวนเส้น</b> · ผูกรหัสพัสดุได้ เพื่อให้ BOM ออกรหัสครบ' },
    { el: () => document.querySelectorAll('#span-sheet .card')[2], t: 'สายเดิมที่รื้อ ใส่คนละขนาดกับสายใหม่ได้' },
    { el: () => (document.querySelector('#span-sheet input[type=number]') || {}).parentNode, t: '<b>ระยะช่วงเสา</b>คิดจากพิกัด — วัดจริงได้เท่าไรพิมพ์ทับได้' },
    { el: '#sp-side', t: '<b>ฝั่งที่พาดสาย</b> — แรงสูงฝั่งถนน แรงต่ำฝั่งบ้าน ขึ้นผิดฝั่งกดสลับได้ · ปุ่มล่างใช้<b>พาดอีกระบบบนเสาเดียวกัน</b>' },
    { el: '#span-sheet [onclick="useAsDefault()"]', t: '<b>ใช้เป็นค่าเริ่มต้น</b> = เส้นถัดไปเป็นแบบนี้ · <b>สลับต้น/ปลาย</b> = กลับทิศเส้น' },
    { el: '#span-sheet .btn.accent', t: 'กด <b>เสร็จ</b>', done: () => !curSid }] },
  { id: 'gis', i: 'layers-subtract', n: 'แผนที่ กฟภ. และระบบเดิม', d: 'ภาพถ่าย กฟภ. เสา-สายเดิมจาก GIS เก็บไว้ใช้ไม่มีเน็ต', seed: seedLine, mode: 'select', steps: [
    { el: '[onclick="layerSheet()"]', t: 'แตะปุ่ม<b>ชั้นแผนที่</b>', done: () => !!$('#lay-body') },
    { el: '.lay-grid', t: 'เลือกแผนที่ฐาน — <b>ภาพถ่าย กฟภ.</b> เป็นตัวเริ่มต้น (ภาพเดียวกับใน GIS) เปลี่ยนเป็นดาวเทียมหรือถนนได้' },
    { el: '.lay.wide', t: '<b>ระบบไฟฟ้าเดิม (GIS)</b> — เปิดแล้วเห็นเสา สาย หม้อแปลง โยงที่มีอยู่ ใช้หาเสาที่จะแยกแนว · ไว้ดูประกอบ ตำแหน่งอาจคลาดจากของจริง' },
    { el: '[onclick="gisSave()"]', t: 'ไปที่ไม่มีเน็ต? ซูมไปบริเวณงาน แล้วกด<b>เก็บพื้นที่ในจอ</b>ไว้ล่วงหน้า' },
    { el: '#lay-body .btn.accent', t: 'นอกเน็ต กฟภ. ใช้ได้ในเขต อ.คำชะอี หนองสูง ดงหลวง และต้องเข้าสู่ระบบ — กด <b>ตกลง</b>', done: () => sheetGone('#lay-body') },
    { el: '[onclick="toggleMapFull()"]', when: () => desk(), t: 'บนคอม: ซ่อน/แสดงแผงขวา ให้<b>แผนที่เต็มจอ</b>' },
    { t: 'ซูมใกล้ๆ จะเห็นเสาและข้อความ ซูมออกแอปย่อสัญลักษณ์ให้ไม่ทับกัน' }] },
  { id: 'out', i: 'package-export', n: 'ตรวจงาน BOM และส่งออก', d: 'รายการเสา สรุปวัสดุ แพ็กเขียนแบบ Excel ตั้งค่างาน', seed: fillDemo, steps: [
    { el: tabEl('list'), t: 'งานนี้กรอกไว้ให้แล้ว 14 ต้น — แตะแท็บ <b>รายการเสา</b>', done: () => tab === 'list' },
    { el: '#view-list .seg', t: 'กรองดู <b>รอทำ / เสร็จ</b> ได้ · แตะการ์ดเพื่อเปิดหน้าเสา' },
    { el: '#view-list .card [aria-label="ทำเสร็จ"]', t: 'แตะช่องติ๊กที่เสา = <b>ก่อสร้างเสร็จแล้ว</b> ใช้ตามความคืบหน้างาน', done: c => poles().filter(p => p.done).length !== c.nd },
    { el: tabEl('bom'), t: 'แตะ <b>สรุป BOM</b>', done: () => tab === 'bom' },
    { el: '#view-bom .stats', t: 'จำนวนเสา ระยะสายใหม่/รื้อ และโยง — คิดให้จากที่กรอกไว้' },
    { el: '#view-bom .seg', t: 'แตะ <b>กระจายเป็นพัสดุ</b> — แตกชุด SET เป็นของทีละชิ้น', done: c => bomExpand !== c.be },
    { el: tabEl('export'), t: 'แตะ <b>ส่งออก</b>', done: () => tab === 'export' },
    { el: '#gis-card', t: '<b>ตรวจก่อนลง GIS</b> — แดง = ควรแก้ แตะแล้วไปที่เสา/สายนั้นเลย · "ค่าที่ใช้ลง GIS" ตั้งแรงดัน เฟส และชนิดโคม' },
    { el: '[onclick="exportPack()"]', t: '<b>แพ็กเขียนแบบ (ZIP)</b> — ชุดนำเข้า GIS ที่แยกชั้นและใส่รหัสแบบงานออกแบบจริง + วิธีนำเข้าให้คนหรือ Claude ทำตาม + BOM + รูป' },
    { el: '[onclick="exportXls()"]', t: '<b>Excel ประมาณการ</b> · ถัดไปมี KML เปิดใน Google Earth และ CSV รายเสา — สร้างในเครื่อง ไม่ต้องมีเน็ต' },
    { el: () => (document.querySelector('#view-export [onclick^="job.autoSpan"]') || {}).parentNode, t: '<b>ตั้งค่างานนี้</b> — ปิดต่อสายอัตโนมัติ หรือลบสูตรด่วนที่ไม่ใช้' },
    { el: () => (document.querySelector('#view-export [onclick^="setRule"]') || {}).parentNode, t: '<b>คำแนะนำมาตรฐาน</b> — เปิด/ปิด และตั้งระยะช่วงเสาสูงสุด ระยะ Storm Guy ได้' },
    { el: '[onclick="backupJob()"]', t: '<b>สำรองงาน (.json)</b> — ส่งให้คนอื่นหรือเก็บไว้ นำเข้ากลับได้ที่หน้าแรก' }] },
  { id: 'ins', i: 'building-broadcast-tower', n: 'งานปรับปรุงลูกถ้วย', d: 'สำรวจด่วน ใส่จำนวนถอด/ใส่ใหม่ ตารางสรุป', seed: seedIns, type: 'insulator', steps: [
    { el: '#view-survey .svmap', t: 'งานลูกถ้วยเปิดมาที่ <b>สำรวจด่วน</b> — แถบบนโชว์หมุดล่าสุดกับความคืบหน้า' },
    { el: '#view-survey .sv-lab', t: 'เลขเสาต้นถัดไป ตั้งให้เอง แก้ได้ · ข้างๆ คือ GPS' },
    { el: '#view-survey .counters', t: 'แดง = <b>ถอดออก</b>, น้ำเงิน = <b>ใส่ใหม่</b> — กด − ＋ หรือแตะ 1 / 3 / 6', },
    { el: '[onclick="svPreset(6)"]', t: 'สูตรด่วน: แตะ <b>6 / 6</b> (2 วงจร 3 เฟส)', done: () => !!insD && insD.q.every(x => x === 6) },
    { el: '#view-survey .stickbar', t: 'ยืนที่เสาแล้วกด <b>ปักหมุด</b> บันทึกพิกัด + จำนวน ต้นถัดไปจำจำนวนเดิมให้ (ตอนฝึกกดหรือข้ามก็ได้)' },
    { el: tabEl('map'), when: () => !desk(), t: 'แตะ <b>แผนที่จุดงาน</b> — ดูตำแหน่ง แตะเสาเพื่อแก้จำนวน กดค้างเพื่อย้าย', done: () => tab === 'map' },
    { el: tabEl('list'), t: 'แตะ <b>ตารางสรุป</b>', done: () => tab === 'list' },
    { el: '#view-list .stats', t: 'รวมจำนวนทุกต้น และ % ความคืบหน้า' },
    { el: '#ins-rows', t: 'แตะสถานะเพื่อสลับ <b>รอ / ดำเนินการแล้ว</b> · ค้นหาเลขเสาได้ · พิกัดเปิด Google Maps' },
    { el: '[onclick="exportInsCsv()"]', t: 'ดาวน์โหลดตารางเป็น <b>CSV</b> พร้อมแถวรวม' }] },
  { id: 'home', i: 'home', n: 'หน้าแรก บัญชี และซิงก์', d: 'สร้างงาน ค้นหา เข้าสู่ระบบ โหมดมืด ตั้งค่า', home: true, steps: [
    { el: '.hero .btn', t: 'แตะ <b>สร้างงานสำรวจใหม่</b>', done: () => !!$('#nj-types') },
    { el: '#nj-types', t: 'มี 3 แบบ: <b>ขยายเขต</b> (ปักเสาใหม่) · <b>ปรับปรุงระบบ</b> (รื้อ/เปลี่ยนบนแนวเดิม) · <b>ปรับปรุงลูกถ้วย</b>' },
    { el: () => { const b = $('#nj-ok'); return b && b.closest('.sheet').querySelector('button') }, t: 'ชื่องานเว้นว่างได้ แอปตั้งให้ · ตอนนี้ยังไม่ต้องสร้าง กด <b>✕</b> ปิด', done: () => sheetGone('#nj-types') },
    { el: '[onclick*="jobMenu"]', when: () => !!document.querySelector('[onclick*="jobMenu"]'), t: 'ปุ่ม ⋮ บนการ์ดงาน = <b>เปลี่ยนชื่อ / ทำสำเนา / ลบ</b> · แตะการ์ด = เปิดงาน' },
    { el: '.dh-side', when: () => desk() && !!document.querySelector('.dh-side'), t: 'บนคอมค้นหาและกรองงานได้ · ปุ่ม <b>การ์ด / แผนที่</b> ด้านบนสลับมาดูทุกงานบนแผนที่เดียว' },
    { el: () => (document.querySelector('#view-home [onclick="syncNow()"],#view-home [onclick^="openAuth"]') || {}).parentNode, when: () => !!document.querySelector('#view-home [onclick="syncNow()"],#view-home [onclick^="openAuth"]'), t: '<b>เข้าสู่ระบบ</b>แล้วงานซิงก์ให้ทีมในหน่วยงานเดียวกันเห็น · ไม่มีเน็ตก็ทำงานได้ มีเน็ตแล้วส่งขึ้นเอง' },
    { el: '#theme-btn', t: 'สลับ <b>โหมดมืด / สว่าง</b> — กลางแดดใช้โหมดสว่างอ่านง่ายกว่า' },
    { el: '#set-btn', t: 'แตะ <b>ตั้งค่า</b>', done: () => !!$('#st-snd') },
    { el: () => $('#st-snd') && $('#st-snd').parentNode, t: 'ปิดเสียงและการสั่นได้ที่นี่ · ด้านบนคือบัญชีของคุณ' },
    { el: () => { const b = $('#st-snd'); return b && b.closest('.sheet').querySelector('button') }, t: 'กด <b>✕</b> ปิด', done: () => sheetGone('#st-snd') },
    { el: '#view-home [onclick="showGuide()"]', t: 'กลับมาเรียนซ้ำหรือเปิดคู่มือได้ที่นี่ · ข้างๆ <b>มีอะไรใหม่</b> ดูอัปเดตย้อนหลัง' }] }
];
const learned = () => { try { return JSON.parse(localStorage.getItem('pea2-learn') || '[]') } catch (e) { return [] } };
function lessonsHTML() {
  const L = learned(), n = LESSONS.filter(x => L.includes(x.id)).length, nx = LESSONS.find(x => !L.includes(x.id));
  return `<div class="row t2" style="margin:0 2px 6px"><span class="grow">เรียนแล้ว ${n} / ${LESSONS.length} บท</span>บทละ 1–2 นาที</div><div class="prog" style="margin-bottom:12px"><i style="width:${Math.round(n * 100 / LESSONS.length)}%"></i></div>
    ${LESSONS.map((x, k) => `<button class="lesson ${x === nx ? 'next' : ''}" onclick="startTour('${x.id}')"><span class="li">${ic(x.i)}</span><span class="grow"><b>${k + 1}. ${x.n}</b><small>${x.d}</small></span>${L.includes(x.id) ? `<span class="ok" title="เรียนแล้ว">${ic('circle-check')}</span>` : x === nx ? '<span class="badge blue">เริ่ม</span>' : ''}</button>`).join('')}`;
}
function showLearn() { closeAllSheets(); sheet(head('สอนพาทำ') + `<div class="t2" style="margin-bottom:12px">แอปชี้ปุ่มให้ทำตามทีละขั้นในงานฝึก ไม่กระทบงานจริง — เลือกเรียนเฉพาะเรื่องที่อยากรู้ได้</div>${lessonsHTML()}
  <button class="btn tonal" style="margin-top:6px" onclick="showGuide()">${ic('help-circle', 's')} เปิดคู่มืออธิบายทุกปุ่ม</button>`) }

let _tour = null;
/* ค่าที่ตั้งระหว่างบทเรียน (ระยะห่างเสา ขนาดเสา) คืนให้เหมือนเดิมเมื่อจบ — เก็บลงเครื่องไว้ด้วย เผื่อปิดแอปกลางบท */
const TOUR_KEEP = ['pea2-qs', 'pea2-qh'];
function tourRestore() { let k = null; try { k = JSON.parse(localStorage.getItem('pea2-tour-keep') || 'null') } catch (e) { } if (!k) return; localStorage.removeItem('pea2-tour-keep'); TOUR_KEEP.forEach(x => k[x] == null ? localStorage.removeItem(x) : localStorage.setItem(x, k[x])) }
async function tourClean() { for (const x of (await dbAll()).filter(x => x.tutor && !x.del)) { x.del = true; await dbPut(x) } }
async function startTour(id) {
  const L = LESSONS.find(x => x.id === id); if (!L) return showLearn();
  closeAllSheets(); if (_tour) { clearInterval(_tour.t); _tour = null } tourRestore(); await tourClean();
  localStorage.setItem('pea2-tour-keep', JSON.stringify(Object.fromEntries(TOUR_KEEP.map(k => [k, localStorage.getItem(k)])))); localStorage.removeItem('pea2-qs');
  if (L.home) goHome();
  else {
    const j = blankJob({ name: 'งานฝึก: ' + L.n, type: L.type || 'expand', tutor: true }, L.seed); await dbPut(j);
    if (desk()) panelTab = ''; await openJob(j.id); if (L.mode) setMode(L.mode); bomExpand = false;
    if (map && !L.seed) { if (lastFix) lastFix._c = 1; map.setView([DEMO_AT.lat, DEMO_AT.lng], 18) }
  }
  if (!$('#tour')) document.body.insertAdjacentHTML('beforeend', '<div id="tour"><div class="tour-hole"></div><div class="tour-tip" role="dialog" aria-live="polite"></div></div>');
  _tour = { L, i: 0, el: null, t: setInterval(tourTick, 300) }; tourEnter();
}
const tourLost = () => !_tour.L.home && !(job && job.tutor);
function tourBase() { return job ? { np: poles().length, ns: spans().length, nm: marks().length, nu: undoStack.length, nd: poles().filter(p => p.done).length, be: bomExpand, fl: JSON.stringify(job.flip), st: (cur() || {}).struct } : {} }
/* เข้าขั้นใหม่: จำค่าตั้งต้น · ถ้าเงื่อนไขเป็นจริงอยู่แล้ว (ย้อนกลับมา/ทำไปก่อน) ให้กดถัดไปเอง ไม่กระโดดข้าม */
function tourEnter() { const s = _tour.L.steps[_tour.i]; _tour.el = null; _tour.lost = tourLost(); _tour.c = tourBase(); _tour.wait = false; try { _tour.wait = !!(s && s.done && !_tour.lost && !s.done(_tour.c)) } catch (e) { } tourDraw() }
function tourStep(d) {
  if (!_tour) return; const S = _tour.L.steps; let i = _tour.i + d; while (S[i] && S[i].when && !S[i].when()) i += d;
  if (i < 0) return; _tour.i = Math.min(i, S.length); SFX.pick();
  if (_tour.i === S.length) { const l = learned(); if (!l.includes(_tour.L.id)) localStorage.setItem('pea2-learn', JSON.stringify([...l, _tour.L.id])) }
  tourEnter();
}
function tourDraw() {
  const { L, i, wait, lost } = _tour, S = L.steps, s = S[i], tip = $('#tour .tour-tip'); if (!tip) return;
  if (lost) tip.innerHTML = `<div class="t1">ออกจากงานฝึกแล้ว</div><div class="t2" style="margin:4px 0 10px">บท "${L.n}" ยังไม่จบ</div><div class="row" style="gap:8px"><button class="btn sm ghost" onclick="tourEnd()">เลิกเรียน</button><span class="grow"></span><button class="btn sm accent" onclick="startTour('${L.id}')">เริ่มบทนี้ใหม่</button></div>`;
  else if (!s) { const nx = LESSONS[LESSONS.indexOf(L) + 1];
    tip.innerHTML = `<div class="t1">${ic('circle-check', 's')} จบบท "${L.n}"</div><div class="t2" style="margin:4px 0 10px">${nx ? 'บทต่อไป: ' + nx.n : 'ครบทุกบทแล้ว — ลองเปิดงานตัวอย่างหรือเริ่มงานจริงได้เลย'}</div><div class="row" style="gap:8px"><button class="btn sm ghost" onclick="tourEnd(true)">ดูบทเรียนทั้งหมด</button><span class="grow"></span>
      ${nx ? `<button class="btn sm accent" onclick="startTour('${nx.id}')">เรียนบทต่อไป</button>` : `<button class="btn sm accent" onclick="tourEnd()">จบ</button>`}</div>` }
  else tip.innerHTML = `<div class="row t2" style="margin-bottom:4px"><span class="grow">${L.n}</span>${i + 1} / ${S.length}</div><div class="prog" style="margin:0 0 8px"><i style="width:${Math.round((i + 1) * 100 / S.length)}%"></i></div><div style="line-height:1.55">${s.t}</div><div class="row" style="margin-top:10px;gap:8px">
      <button class="btn sm ghost" onclick="tourEnd()">ออก</button>${i ? '<button class="btn sm ghost" onclick="tourStep(-1)">ย้อน</button>' : ''}<span class="grow"></span>
      <button class="btn sm ${wait ? 'ghost' : 'accent'}" onclick="tourStep(1)">${wait ? 'ข้าม' : 'ถัดไป'}</button></div>`;
  tourTick();
}
function tourTick() {
  if (!_tour) return; const s = _tour.L.steps[_tour.i], hole = $('#tour .tour-hole'), tip = $('#tour .tour-tip'); if (!hole) return;
  if (tourLost() !== _tour.lost) return tourEnter();
  if (_tour.wait) { let ok = false; try { ok = s.done(_tour.c) } catch (e) { } if (ok) { _tour.wait = false; SFX.done(); return tourStep(1) } }
  const el = !_tour.lost && s && s.el && (typeof s.el === 'function' ? s.el() : document.querySelector(s.el)), r = el && el.getBoundingClientRect && el.getBoundingClientRect();
  if (r && r.width && r.height) {
    if (_tour.el !== el) { _tour.el = el; el.scrollIntoView({ block: 'center' }); return void requestAnimationFrame(tourTick) }
    Object.assign(hole.style, { display: 'block', left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    /* ป้ายไปอยู่ฝั่งที่ว่างกว่า ไม่ทับปุ่มที่ชี้ · ไม่มีที่พอ (ชี้ทั้งแผ่น) → ชิดขอบล่าง */
    const h = tip.offsetHeight, below = innerHeight - r.bottom - 14 >= h + 8, above = r.top - 14 >= h + 8;
    Object.assign(tip.style, below ? { top: r.bottom + 14 + 'px', bottom: 'auto' } : above ? { top: r.top - 14 - h + 'px', bottom: 'auto' } : { top: 'auto', bottom: '10px' });
  } else { hole.style.display = 'none'; Object.assign(tip.style, { top: 'calc(env(safe-area-inset-top,0px) + 150px)', bottom: 'auto' }) } /* ให้แตะแผนที่ → ไม่หรี่จอ */
}
async function tourEnd(menu) {
  if (!_tour) return; clearInterval(_tour.t); _tour = null; const o = $('#tour'); if (o) o.remove(); tourRestore();
  const was = job && job.tutor; await tourClean(); if (was) goHome(); if (menu) showLearn();
}
tourRestore(); /* ปิดแอปค้างกลางบทเมื่อครั้งก่อน */
