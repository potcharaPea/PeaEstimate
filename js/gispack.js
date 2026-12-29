/* gispack.js — ใช้แผนที่ กฟภ. ได้จากเน็ตนอก / ไม่มีเน็ต
   ผู้ดูแลกด "อัปโหลด" ครั้งเดียวจากคอมในสำนักงาน → เก็บใน Supabase Storage bucket ส่วนตัว `gismap` (สมาชิกที่ล็อกอินอ่านได้ ผู้ดูแลเขียนได้)
     net.gz             ระบบจำหน่ายเดิมทั้งพื้นที่ (เสา สาย หม้อแปลง สวิตช์ ยึดโยง) + รายการแพ็กภาพ (cells)
     manifest.json      { v } = เวลาที่สร้าง net.gz ใช้เช็กว่ามีของใหม่
     img/12/x/y.bin     แพ็กภาพซูม 12–15 · img/16/x/y.bin แพ็กภาพซูม 16–18 (ซูม 18 มีเฉพาะใกล้แนวเสา/สาย ~150 ม.)
   แพ็ก = [uint32 ความยาว JSON][JSON {"z/x/y":[offset,len]}][ภาพ WebP ต่อกัน]
   ลำดับหาภาพ: ในเครื่อง → GIS ตรง (ในเน็ต กฟภ.) → คลาวด์ → Esri */
'use strict';
const GP = (() => {
  const AMPHOES = ['คำชะอี', 'หนองสูง', 'ดงหลวง'], PROV = 'มุกดาหาร'; /* กกตูมอยู่ใน อ.ดงหลวง */
  const R = 20037508.342787, SC = 10; /* พิกัดใน net เก็บเป็นจำนวนเต็ม 0.1 ม. (EPSG:3857) เทียบจุดอ้างอิง o */
  const MAPS = GIS_URL + 'PEA/MapServer/', RASTER = GIS_URL + 'PEA_RASTER_CACHE/MapServer/tile/';

  /* ---------- เก็บในเครื่อง (คนละฐานกับงานสำรวจ ล้างได้โดยงานไม่หาย) ---------- */
  let _d = null;
  const idb = () => _d || (_d = new Promise((res, rej) => { const q = indexedDB.open('pea-gis', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => res(q.result); q.onerror = () => { _d = null; rej(q.error) } }));
  const run = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error) }) };
  const lget = k => run('readonly', s => s.get(k)).catch(() => null), lput = (k, v) => run('readwrite', s => s.put(v, k));

  /* ---------- อยู่ในเน็ต กฟภ. ไหม (จำผล 5 นาที) ---------- */
  let _live = null, _liveAt = 0;
  function live() {
    if (_live && Date.now() - _liveAt < 300000) return _live;
    _liveAt = Date.now(); const c = new AbortController(), t = setTimeout(() => c.abort(), 4000);
    return _live = fetch(GIS_URL + 'PEA_RASTER_CACHE/MapServer?f=json', { signal: c.signal, cache: 'no-store' }).then(r => r.ok, () => false).finally(() => clearTimeout(t));
  }
  const member = () => { const p = window.CLOUD && CLOUD.profile(); return !!(p && p.approved) };

  /* ---------- ระบบจำหน่ายเดิม ---------- */
  const gz = async (data, dir) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(dir ? new CompressionStream('gzip') : new DecompressionStream('gzip'))).arrayBuffer());
  let _net = null, _netP = null, _netAt = 0;
  const setNet = async buf => { const n = JSON.parse(new TextDecoder().decode(await gz(buf, 0))); n.set = { 12: new Set(n.cells[12]), 16: new Set(n.cells[16]) }; return _net = n };
  async function netRefresh() { /* มีของใหม่บนคลาวด์ → โหลดทับ */
    const m = await CLOUD.getFile('manifest.json'); if (!m) return; const v = JSON.parse(new TextDecoder().decode(m)).v;
    if (_net && _net.v >= v) return; const b = await CLOUD.getFile('net.gz'); if (b) { await setNet(b); await lput('net', b) }
  }
  function net() {
    if (_net) return Promise.resolve(_net);
    if (_netP && Date.now() - _netAt < 20000) return _netP;
    _netAt = Date.now();
    return _netP = (async () => {
      const b = await lget('net'); if (b) { try { await setNet(b) } catch (e) { } }
      if (member()) { const p = netRefresh().catch(() => { }); if (!_net) await p }
      return _net; })();
  }

  /* ---------- แพ็กภาพ ---------- */
  const _pk = new Map(), _miss = new Map();
  const unpack = b => { const n = new DataView(b).getUint32(0), ix = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), m = new Map(); for (const k in ix) m.set(k, new Blob([new Uint8Array(b, 4 + n + ix[k][0], ix[k][1])], { type: 'image/webp' })); return m };
  const pkey = (r, x, y) => `img/${r}/${x}/${y}.bin`;
  function pack(r, x, y, cloud) {
    const k = pkey(r, x, y); if (_pk.has(k)) return _pk.get(k); if ((_miss.get(k) || 0) > Date.now()) return Promise.resolve(null);
    const p = (async () => {
      let b = await lget(k);
      if (!b && cloud && member()) { const n = await Promise.race([net(), new Promise(z => setTimeout(z, 6000))]);
        if (n && n.set[r].has(x + ',' + y)) { b = await CLOUD.getFile(k).catch(() => null); if (b) lput(k, b).catch(() => { }) } }
      if (!b) { _pk.delete(k); if (cloud) _miss.set(k, Date.now() + 30000); return null }
      return unpack(b); })().catch(() => { _pk.delete(k); return null });
    _pk.set(k, p); if (_pk.size > 60) _pk.delete(_pk.keys().next().value); return p;
  }

  /* ---------- ชั้นภาพถ่าย กฟภ. ---------- */
  function show(div, src, c, n) { /* n = จำนวนชั้นซูมที่ต้องขยาย (ใช้ภาพซูม z-n) */
    return new Promise((res, rej) => { const im = new Image(), own = typeof src !== 'string', u = own ? URL.createObjectURL(src) : src, s = 256 << n, m = (1 << n) - 1;
      im.alt = ''; im.style.cssText = `position:absolute;width:${s}px;height:${s}px;left:${-(c.x & m) * 256}px;top:${-(c.y & m) * 256}px`;
      im.onload = () => { if (own) URL.revokeObjectURL(u); div.replaceChildren(im); res() }; im.onerror = () => { if (own) URL.revokeObjectURL(u); rej(new Error('tile')) }; im.src = u }) }
  async function fill(div, c) {
    const lv = await live();
    if (c.z >= 12) { const r = c.z >= 16 ? 16 : 12, d = c.z - r, p = await pack(r, c.x >> d, c.y >> d, !lv);
      if (p) for (let n = 0; c.z - n >= r; n++) { const b = p.get(`${c.z - n}/${c.x >> n}/${c.y >> n}`); if (b) return show(div, b, c, n) } }
    if (lv && c.z >= 5) { try { return await show(div, `${RASTER}${c.z - 5}/${c.y}/${c.x}`, c, 0) } catch (e) { } }
    return show(div, BASES.sat[3].replace('{z}', c.z).replace('{y}', c.y).replace('{x}', c.x), c, 0);
  }
  const layer = opt => new (L.GridLayer.extend({ createTile(c, done) { const d = document.createElement('div'); d.style.overflow = 'hidden'; fill(d, c).then(() => done(null, d), e => done(e, d)); return d } }))(opt);

  /* ---------- วาดระบบจำหน่ายเดิมจาก net (ตอนอยู่นอกเน็ต กฟภ.) → คืน Blob ภาพ PNG ---------- */
  const LINE = { M: ['#b3001b', [14, 4, 2, 4], 2], L: ['#19c419', [9, 5], 2], H: ['#7a1fa2', [], 3] };
  async function draw(sw, ne, w, h, r, z) {
    const n = await net(); if (!n) return null;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * r); cv.height = Math.round(h * r); const g = cv.getContext('2d'); g.scale(cv.width / w, cv.height / h);
    const k = w / (ne.x - sw.x), X = v => (n.o[0] + v / SC - sw.x) * k, Y = v => (ne.y - n.o[1] - v / SC) * k, vis = (x, y) => x > -40 && y > -40 && x < w + 40 && y < h + 40;
    const text = (t, x, y, col) => { g.lineWidth = 3; g.setLineDash([]); g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y) };
    g.font = '600 11px "IBM Plex Sans Thai",sans-serif'; g.textBaseline = 'middle'; const lab = z >= GIS_POLEZ;
    for (const [t, name, paths] of n.l) for (const s of paths) {
      const p = []; let a = 0, b = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < s.length; i += 2) { a += s[i]; b += s[i + 1]; const x = X(a), y = Y(b); p.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) continue;
      const path = () => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke() }, st = LINE[t];
      g.setLineDash([]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = st[2] + 2; path(); g.setLineDash(st[1]); g.strokeStyle = st[0]; g.lineWidth = st[2]; path();
      if (lab && name) { let best = 0, m = null; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d > best) { best = d; m = [p[i - 1], p[i]] } }
        if (best > 70) { let an = Math.atan2(m[1][1] - m[0][1], m[1][0] - m[0][0]); if (Math.abs(an) > Math.PI / 2) an += Math.PI; g.save(); g.translate((m[0][0] + m[1][0]) / 2, (m[0][1] + m[1][1]) / 2); g.rotate(an); g.textAlign = 'center'; text(name, 0, -9, t === 'L' ? '#0b7a0b' : st[0]); g.restore(); g.textAlign = 'left' } }
    }
    if (lab) {
      g.setLineDash([]);
      for (const [a, b, an] of n.g) { const x = X(a), y = Y(b); if (!vis(x, y)) continue; const t = an * Math.PI / 180, dx = Math.sin(t), dy = -Math.cos(t), ex = x + dx * 20, ey = y + dy * 20;
        for (const [c, lw] of [['#fff', 4], ['#111', 1.8]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.moveTo(ex - dy * 6 - dx * 5, ey + dx * 6 - dy * 5); g.quadraticCurveTo(ex + dx * 5, ey + dy * 5, ex + dy * 6 - dx * 5, ey - dx * 6 - dy * 5); g.stroke() } }
      for (const [a, b, t] of n.p) { const x = X(a), y = Y(b); if (!vis(x, y)) continue; g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 1.5; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10); if (t) text(t, x + 9, y, '#111') }
      for (const [a, b, t] of n.s) { const x = X(a), y = Y(b); if (!vis(x, y)) continue; g.fillStyle = '#fff'; g.strokeStyle = '#b3001b'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke(); if (t) text(t, x + 9, y - 11, '#b3001b') }
      for (const [a, b, t] of n.t) { const x = X(a), y = Y(b); if (!vis(x, y)) continue; g.fillStyle = '#fff'; g.strokeStyle = '#0b3fd5'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y + 7); g.lineTo(x - 9, y + 7); g.closePath(); g.fill(); g.stroke(); if (t) text(t, x + 12, y + 11, '#0b3fd5') }
    }
    return new Promise(res => cv.toBlob(res));
  }

  /* ---------- เก็บพื้นที่ในจอไว้ใช้ตอนไม่มีเน็ต ---------- */
  const tx = (x, z) => Math.floor((x + R) / (2 * R / 2 ** z)), ty = (y, z) => Math.floor((R - y) / (2 * R / 2 ** z));
  async function saveArea(b, on) {
    const n = await net(); if (!n) throw new Error('ยังไม่มีแผนที่ กฟภ. บนคลาวด์ หรือยังไม่ได้เข้าสู่ระบบ');
    const a = L.CRS.EPSG3857.project(b.getSouthWest()), c = L.CRS.EPSG3857.project(b.getNorthEast()), list = [];
    for (const r of [12, 16]) for (let x = tx(a.x, r); x <= tx(c.x, r); x++) for (let y = ty(c.y, r); y <= ty(a.y, r); y++) if (n.set[r].has(x + ',' + y)) list.push(pkey(r, x, y));
    if (!list.length) throw new Error('บริเวณนี้อยู่นอกพื้นที่ที่เก็บไว้ (' + AMPHOES.join(' ') + ')');
    if (list.length > 200) throw new Error('พื้นที่กว้างไป ซูมเข้าอีกนิดแล้วลองใหม่');
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    let i = 0, bad = 0, done = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < list.length) { const k = list[i++]; try { if (!await lget(k)) { const d = await CLOUD.getFile(k); if (!d) throw 0; await lput(k, d); _miss.delete(k) } } catch (e) { bad++ } on(++done, list.length) } }));
    return { n: list.length, bad };
  }
  const clear = async () => { const u = await lget('uploaded'); await run('readwrite', s => s.clear()); if (u) await lput('uploaded', u); /* คงบันทึกว่าอัปโหลดถึงไหนไว้ */ _pk.clear(); _miss.clear(); _net = null; _netP = null };

  /* ---------- ผู้ดูแล: ดึงจาก GIS → บีบ → อัปโหลด (ต้องอยู่ในเน็ต กฟภ.) · ปิดแล้วกดใหม่ทำต่อจากเดิมได้ ---------- */
  const up = { on: false, stop: false, msg: '', done: 0, total: 0, bytes: 0, bad: 0 };
  const retry = async (fn, n = 3) => { for (let i = 1; ; i++) try { return await fn() } catch (e) { if (i >= n) throw e; await new Promise(r => setTimeout(r, 800 * i)) } };
  const query = (l, o) => retry(async () => { const j = await (await fetch(MAPS + l + '/query', { method: 'POST', body: new URLSearchParams({ where: '1=1', f: 'json', outSR: 3857, geometryPrecision: 1, ...o }) })).json(); if (j.error) throw new Error('GIS ชั้น ' + l + ': ' + j.error.message); return j.features });
  const inRings = (x, y, rs) => { let c = false; for (const r of rs) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], b = r[k]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
  const clean = s => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); /* ป้ายใน GIS มีแท็กจัดรูปแบบ เช่น <UND> */
  async function buildNet(tell) {
    const am = await query(53, { where: `AMPHOE_NAME IN (${AMPHOES.map(a => `'${a}'`).join(',')}) AND CHANGWAT_NAME='${PROV}'`, outFields: 'AMPHOE_NAME', maxAllowableOffset: 100 });
    if (am.length < AMPHOES.length) throw new Error('หาขอบเขตอำเภอใน GIS ไม่ครบ');
    const rs = am.flatMap(f => f.geometry.rings), all = rs.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]), bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], inA = (x, y) => am.some(f => inRings(x, y, f.geometry.rings));
    const o = [Math.floor(bb[0]), Math.floor(bb[1])], q = p => [Math.round((p[0] - o[0]) * SC), Math.round((p[1] - o[1]) * SC)];
    const out = { o, p: [], l: [], t: [], s: [], g: [] }, seen = new Set(), cells = [], S = 6000, near = new Set(), s19 = 2 * R / 2 ** 19;
    const mark = (x, y) => { const cx = Math.floor((x + R) / s19), cy = Math.floor((R - y) / s19); for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) near.add(((cx + i) >> 1) + ',' + ((cy + k) >> 1)) };
    for (let x = bb[0]; x < bb[2]; x += S) for (let y = bb[1]; y < bb[3]; y += S) cells.push([x, y, x + S, y + S]);
    const F = { 29: 'LABELTEXT,HEIGHT,OP_VOLT,MVTOPASSEMBLIES1,MVTOPASSEMBLIES2', 7: 'LABELTEXT', 19: 'LABELTEXT', 27: 'LABELTEXT', 17: 'LABELTEXT,RATEKVA', 16: 'FACILITYID', 31: 'ANGLE' }, KIND = { 7: 'H', 19: 'M', 27: 'L' };
    const n = cells.length; let d = 0;
    await Promise.all([0, 1, 2, 3].map(async () => { let c; while ((c = cells.shift())) { if (up.stop) return;
      for (const l in F) for (let off = 0; ; off += 1000) {
        const fs = await query(l, { geometry: c.join(','), geometryType: 'esriGeometryEnvelope', inSR: 3857, outFields: 'OBJECTID,' + F[l], orderByFields: 'OBJECTID', resultOffset: off, resultRecordCount: 1000 });
        for (const f of fs) { const a = f.attributes, id = l + '_' + a.OBJECTID, ge = f.geometry; if (seen.has(id) || !ge) continue; seen.add(id);
          if (KIND[l]) { if (!ge.paths.some(s => s.some(p => inA(p[0], p[1])))) continue;
            ge.paths.forEach(s => s.forEach((p, i) => { const b = s[i - 1] || p, m = Math.ceil(Math.hypot(p[0] - b[0], p[1] - b[1]) / 60); for (let k = 0; k <= m; k++) mark(b[0] + (p[0] - b[0]) * k / (m || 1), b[1] + (p[1] - b[1]) * k / (m || 1)) }));
            out.l.push([KIND[l], clean(a.LABELTEXT), ge.paths.map(s => { let e = [0, 0]; return s.flatMap(p => { const v = q(p), r = [v[0] - e[0], v[1] - e[1]]; e = v; return r }) })]); continue }
          if (!inA(ge.x, ge.y)) continue; const v = q([ge.x, ge.y]);
          if (l === '29') { mark(ge.x, ge.y); out.p.push([...v, clean(a.LABELTEXT) || (a.HEIGHT ? String(a.HEIGHT) : ''), a.HEIGHT, a.OP_VOLT, a.MVTOPASSEMBLIES1, a.MVTOPASSEMBLIES2]) }
          else if (l === '17') out.t.push([...v, clean(a.LABELTEXT) || (a.RATEKVA ? a.RATEKVA + ' kVA' : '')]);
          else if (l === '16') out.s.push([...v, a.FACILITYID || '']); else out.g.push([...v, Math.round(180 - (a.ANGLE || 0) + 720) % 360]) /* สัญลักษณ์ใน GIS: ทิศที่ดึง = 180 − ANGLE (เทียบกับภาพจริงแล้ว) */ }
        if (fs.length < 1000) break }
      tell('ดึงเสา/สายเดิม', ++d, n) } }));
    if (up.stop) return null;
    /* แพ็กที่ต้องมี: ช่องที่แตะเขตอำเภอ (เช็ก 5×5 จุด) หรือใกล้แนวสาย */
    const cellSet = r => { const st = new Set(), s = 2 * R / 2 ** r; for (let x = tx(bb[0], r); x <= tx(bb[2], r); x++) for (let y = ty(bb[3], r); y <= ty(bb[1], r); y++) { let hit = false; for (let i = 0; i <= 4 && !hit; i++) for (let k = 0; k <= 4 && !hit; k++) hit = inA(-R + (x + i / 4) * s, R - (y + k / 4) * s); if (hit) st.add(x + ',' + y) }
      near.forEach(t => { const [x, y] = t.split(',').map(Number); st.add((x >> (18 - r)) + ',' + (y >> (18 - r))) }); return [...st] };
    out.cells = { 12: cellSet(12), 16: cellSet(16) }; out.v = Date.now(); return { out, near };
  }
  async function buildPack(r, x, y, near) {
    const t = []; for (let z = r; z <= r + (r === 12 ? 3 : 2); z++) { const d = z - r; for (let i = 0; i < 1 << d; i++) for (let k = 0; k < 1 << d; k++) { const a = (x << d) + i, b = (y << d) + k; if (z < 18 || near.has(a + ',' + b)) t.push([z, a, b]) } }
    const got = await Promise.all(t.map(([z, a, b]) => retry(async () => { const s = await fetch(`${RASTER}${z - 5}/${b}/${a}`); if (s.status === 404) return null; if (!s.ok) throw new Error('GIS ' + s.status);
      const bl = await s.blob(); if (bl.size < 1000) return null; /* ภาพเปล่า (นอกพื้นที่ถ่าย) */
      const bm = await createImageBitmap(bl), c = new OffscreenCanvas(256, 256); c.getContext('2d').drawImage(bm, 0, 0); bm.close();
      const w = await c.convertToBlob({ type: 'image/webp', quality: .55 }); if (w.type !== 'image/webp') throw new Error('เบราว์เซอร์นี้บีบภาพ WebP ไม่ได้ — ใช้ Chrome หรือ Edge'); return new Uint8Array(await w.arrayBuffer()) })));
    const ix = {}; let o = 0; got.forEach((g, i) => { if (g) { ix[t[i].join('/')] = [o, g.length]; o += g.length } }); if (!o) return null;
    const h = new TextEncoder().encode(JSON.stringify(ix)), out = new Uint8Array(4 + h.length + o); new DataView(out.buffer).setUint32(0, h.length); out.set(h, 4); let p = 4 + h.length; got.forEach(g => { if (g) { out.set(g, p); p += g.length } }); return out;
  }
  async function upload(tick) {
    if (up.on) return; Object.assign(up, { on: true, stop: false, done: 0, total: 0, bytes: 0, bad: 0, msg: 'กำลังเริ่ม…' }); tick();
    try {
      _live = null; if (!await live()) throw new Error('ต้องกดจากคอมที่ต่อเน็ต กฟภ.');
      const b = await buildNet((m, d, n) => { Object.assign(up, { msg: m, done: d, total: n }); tick() });
      if (!b) { up.msg = 'หยุดแล้ว'; return }
      const bytes = await gz(JSON.stringify(b.out), 1); await CLOUD.putFile('net.gz', bytes); await CLOUD.putFile('manifest.json', new TextEncoder().encode(JSON.stringify({ v: b.out.v }))); await setNet(bytes.buffer); await lput('net', bytes.buffer);
      const list = [12, 16].flatMap(r => b.out.cells[r].map(c => [r, ...c.split(',').map(Number)])), was = new Set(await lget('uploaded') || []);
      Object.assign(up, { msg: 'ดึงและอัปโหลดภาพ', done: 0, total: list.length }); let i = 0, err = null, streak = 0;
      const mem = () => lput('uploaded', [...was]);
      await Promise.all([0, 1, 2].map(async () => { while (i < list.length && !up.stop) { const [r, x, y] = list[i++], k = pkey(r, x, y);
        if (!was.has(k)) { try { const d = await buildPack(r, x, y, b.near); if (d) { await retry(() => CLOUD.putFile(k, d)); up.bytes += d.length } was.add(k); streak = 0; if (was.size % 25 === 0) await mem() } catch (e) { up.bad++; err = e; if (++streak >= 8) up.stop = true } }
        up.done++; tick() } }));
      await mem(); up.msg = up.stop ? (err && streak >= 8 ? 'หยุด: ' + err.message : 'หยุดแล้ว — กดอีกครั้งเพื่อทำต่อ') : up.bad ? `เสร็จ แต่ไม่สำเร็จ ${up.bad} ชุด — กดอีกครั้งเพื่อทำซ้ำเฉพาะที่ขาด` : 'เสร็จแล้ว ทุกคนใช้ได้เลย';
    } catch (e) { up.msg = 'ไม่สำเร็จ: ' + e.message } finally { up.on = false; tick() }
  }
  return { live, net, draw, layer, saveArea, clear, upload, up, member, _t: { buildNet, buildPack, unpack, setNet, lput, gz, pkey, setLive: v => { _live = Promise.resolve(v); _liveAt = Date.now() } } };
})();
window.GP = GP;
