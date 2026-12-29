/* แผนที่ฐาน + ชั้น "ระบบไฟฟ้าเดิม" จากเซิร์ฟเวอร์ GIS กฟภ. (gisne2 — ภาคตะวันออกเฉียงเหนือ)
   - อ่านภาพอย่างเดียว (tile / export) ห้ามเรียก FeatureServer / PEA_EDIT และห้ามดึงชั้นมิเตอร์ (ข้อมูลผู้ใช้ไฟ)
   - แคชของ กฟภ. เป็น Web Mercator มาตรฐาน แต่ level 0 = ซูม 5 → zoomOffset -5 */
const GIS_URL = 'https://gisne2.pea.co.th/arcgis/rest/services/';
const BASES = {
  peasat: ['ภาพถ่าย กฟภ.', 'จาก GIS · ภาพเก่ากว่า', 'satellite', GIS_URL + 'PEA_RASTER_CACHE/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 18, attribution: 'กฟภ. / Esri' }],
  sat: ['ดาวเทียม Esri', 'ภาพใหม่กว่า', 'satellite', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 18, attribution: 'Esri' }],
  street: ['ถนน', 'OpenStreetMap', 'road', 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19, attribution: '© OpenStreetMap' }],
  nostra: ['ถนน NOSTRA', 'เฉพาะในเน็ต กฟภ.', 'road', GIS_URL + 'PEA_CACHE_NOSTRA/MapServer/tile/{z}/{y}/{x}', { minNativeZoom: 5, maxNativeZoom: 19, zoomOffset: -5, attribution: 'NOSTRA / กฟภ.' }]
};
/* ค่าเริ่มต้น = ภาพถ่าย กฟภ. · ใช้ชื่อคีย์ใหม่ (เดิม pea2-base) ให้ทุกเครื่องเริ่มที่ค่านี้ */
const BASE_KEY = 'pea2-base2';
const baseKey = () => { const k = localStorage.getItem(BASE_KEY); return BASES[k] ? k : 'peasat' };
function baseLayer(k) {
  const o = { maxZoom: 21, ...BASES[k][4] }, l = k === 'peasat' ? GP.layer(o) : L.tileLayer(BASES[k][3], o); /* ภาพถ่าย กฟภ.: เลือกแหล่งเองใน gispack.js */
  if (BASES[k][3].startsWith(GIS_URL)) { let bad = 0, told = false; /* เข้าไม่ถึง → บอกให้สลับแผนที่ */
    l.on('tileload', () => { bad = 0; told = false }).on('tileerror', () => { if (++bad >= 4 && !told) { told = true; toast(k === 'nostra' ? 'ถนน NOSTRA ใช้ได้เฉพาะในเน็ต กฟภ. — กดปุ่มชั้นแผนที่เพื่อเปลี่ยน' : 'โหลดแผนที่ไม่ได้ — เช็กเน็ต') } }) }
  return l;
}

/* ชั้นใน PEA/MapServer: สายส่ง 7, คาปาซิเตอร์ 10, รีโคลสเซอร์ 14, ATS/RMU 15, สวิตช์/ฟิวส์ 16, หม้อแปลง 17, AVR 18, สายแรงสูง 19, สายแรงต่ำ 27, เสา 29, ยึดโยง 31, 35 */
const GIS_LAYERS = '7,10,14,15,16,17,18,19,27,29,31,35';
const GIS_MINZ = 16, GIS_POLEZ = 18; /* เซิร์ฟเวอร์วาดสายที่มาตราส่วน ≤ 1:10,000 และเสา ≤ 1:4,000 */
const gisOn = () => localStorage.getItem('pea2-gis') === '1';
let _gisLay = null, _gisSeq = 0, _gisTimer = 0, _gisErr = false;
/* ขอภาพใบเดียวคลุมจอ (เผื่อขอบ 20%) หลังหยุดเลื่อน — ไม่ใช้ tile เพราะข้อความขนาดสายจะขาด/ซ้ำตามรอยต่อ และยิงเซิร์ฟเวอร์ถี่ */
function gisDraw(m) {
  clearTimeout(_gisTimer); const n = ++_gisSeq;
  if (!gisOn() || m.getZoom() < GIS_MINZ) { if (_gisLay) { _gisLay.remove(); _gisLay = null } return }
  _gisTimer = setTimeout(async () => {
    const s = m.getSize(); if (!s.x || !s.y) return;
    const b = m.getBounds().pad(.2), sw = L.CRS.EPSG3857.project(b.getSouthWest()), ne = L.CRS.EPSG3857.project(b.getNorthEast());
    const w = s.x * 1.4, h = s.y * 1.4, r = Math.min(window.devicePixelRatio > 1 ? 2 : 1, 4096 / Math.max(w, h));
    const live = await GP.live(); if (n !== _gisSeq) return;
    const off = live ? null : await GP.draw(sw, ne, w, h, r, m.getZoom()).catch(() => null); if (n !== _gisSeq) return;
    if (!live && !off) { if (!_gisErr) { _gisErr = true; toast(GP.member() ? 'ยังไม่มีข้อมูลระบบไฟฟ้าเดิมในเครื่อง — เช็กเน็ต หรือรอผู้ดูแลอัปโหลด' : 'เข้าสู่ระบบก่อน จึงดูระบบไฟฟ้าเดิมนอกเน็ต กฟภ. ได้') } return }
    const img = new Image();
    img.onload = () => { if (off) URL.revokeObjectURL(img.src); if (n !== _gisSeq) return; _gisErr = false; const old = _gisLay; _gisLay = L.imageOverlay(img, b, { pane: 'gis', interactive: false }).addTo(m); if (old) old.remove() };
    img.onerror = () => { if (n !== _gisSeq || _gisErr) return; _gisErr = true; toast('โหลดระบบไฟฟ้าเดิมจาก GIS ไม่ได้ — เช็กเน็ต หรือเซิร์ฟเวอร์ GIS อาจปิดอยู่') };
    img.src = off ? URL.createObjectURL(off) : GIS_URL + 'PEA/MapServer/export?' + new URLSearchParams({ bbox: [sw.x, sw.y, ne.x, ne.y].join(','), bboxSR: 3857, imageSR: 3857, size: Math.round(w * r) + ',' + Math.round(h * r), dpi: Math.round(96 * r), format: 'png32', transparent: true, layers: 'show:' + GIS_LAYERS, f: 'image' });
  }, 300);
}
function gisInit(m) { const p = m.createPane('gis'); p.style.zIndex = 350; p.style.pointerEvents = 'none'; m.on('moveend', () => gisDraw(m)); gisDraw(m) }
function toggleGis() {
  const on = !gisOn(); localStorage.setItem('pea2-gis', on ? '1' : '0'); _gisErr = false; SFX.pick(); gisDraw(map); renderLayers();
  if (on && map.getZoom() < GIS_POLEZ) toast('ซูมเข้าอีกเพื่อให้เห็นเสาเดิม');
}
function layerSheet() { const h = sheet('<div id="lay-body"></div>'); renderLayers(); return h }
function renderLayers() {
  const el = document.getElementById('lay-body'); if (!el) return; const cur = baseKey(), on = gisOn();
  el.innerHTML = head('ชั้นแผนที่') + `<div class="t1" style="margin-bottom:8px">แผนที่ฐาน</div>
    <div class="lay-grid">${Object.entries(BASES).map(([k, [n, d, i]]) => `<button class="lay ${cur === k ? 'on' : ''}" aria-pressed="${cur === k}" onclick="setBase('${k}');renderLayers()">${ic(i)}<b>${n}</b><span>${d}</span></button>`).join('')}</div>
    <div class="t1" style="margin:16px 0 8px">ซ้อนทับ</div>
    <button class="lay wide ${on ? 'on' : ''}" aria-pressed="${on}" onclick="toggleGis()">${ic('bolt')}<b>ระบบไฟฟ้าเดิม (GIS)</b><span>${on ? 'เปิดอยู่ — แตะเพื่อปิด' : 'ปิดอยู่ — แตะเพื่อเปิด'} · เสา สาย หม้อแปลง ยึดโยง · ซูมใกล้จึงเห็นเสา</span></button>
    <div class="t2" style="margin:10px 0 14px">ข้อมูลจาก GIS ไว้ดูประกอบเท่านั้น ตำแหน่งอาจคลาดจากของจริง · นอกเน็ต กฟภ. ใช้ได้ในเขต อ.คำชะอี หนองสูง ดงหลวง (รวมกกตูม)</div>
    <div class="row" style="gap:8px;margin-bottom:10px"><button class="btn tonal" onclick="gisSave()">${ic('download', 's')} เก็บพื้นที่ในจอไว้ใช้ไม่มีเน็ต</button><button class="btn sm ghost" style="width:auto" onclick="gisClear()" title="ล้างแผนที่ที่เก็บไว้ในเครื่อง">${ic('trash', 's')}</button></div>
    <div class="t2" id="gis-save"></div>
    ${(profile() || {}).is_admin ? `<div class="card outline" id="gis-up" style="margin-bottom:12px"></div>` : ''}
    <button class="btn accent" onclick="closeSheet()">${ic('check')} ตกลง</button>`; gisUpUI();
}
async function gisSave() {
  const say = t => { const e = document.getElementById('gis-save'); if (e) e.textContent = t };
  try { say('กำลังเตรียม…'); const r = await GP.saveArea(map.getBounds(), (d, n) => say(`กำลังเก็บ ${d}/${n}`)); say(''); toast(r.bad ? `เก็บไม่ครบ ขาด ${r.bad} จาก ${r.n} ชุด — กดซ้ำเพื่อเก็บที่ขาด` : 'เก็บแผนที่บริเวณนี้แล้ว ใช้ตอนไม่มีเน็ตได้') } catch (e) { say(''); toast(e.message) }
}
async function gisClear() { await GP.clear(); toast('ล้างแผนที่ที่เก็บไว้แล้ว — งานสำรวจไม่ถูกลบ') }
function gisUpUI() { /* การ์ดผู้ดูแล */
  const el = document.getElementById('gis-up'); if (!el) return; const u = GP.up;
  el.innerHTML = `<div class="t1">อัปโหลดแผนที่ กฟภ. ขึ้นคลาวด์ (ผู้ดูแล)</div><div class="t2" style="margin:4px 0 10px">กดจากคอมที่ต่อเน็ต กฟภ. · 3 อำเภอ ประมาณ 0.7 GB · เปิดหน้านี้ค้างไว้จนเสร็จ ปิดก่อนได้แล้วกดทำต่อ</div>
    ${u.msg ? `<div class="t2" style="margin-bottom:10px"><b>${esc(u.msg)}</b>${u.total ? ` ${u.done.toLocaleString()}/${u.total.toLocaleString()}` : ''}${u.bytes ? ` · ${(u.bytes / 1048576).toFixed(0)} MB` : ''}${u.bad ? ` · พลาด ${u.bad}` : ''}</div>` : ''}
    <button class="btn ${u.on ? 'ghost' : 'tonal'}" onclick="${u.on ? 'GP.up.stop=true' : 'GP.upload(gisUpUI)'}">${ic(u.on ? 'x' : 'cloud', 's')} ${u.on ? 'หยุด' : 'เริ่ม / ทำต่อ'}</button>`;
}
