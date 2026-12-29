/* app.js — PEA Survey v2 : สำรวจขยายเขต / ปรับปรุง แบบปักพิกัดบนแผนที่
   - ข้อมูลเก็บในเครื่อง (IndexedDB) ก่อนเสมอ → ใช้ได้ตอนไม่มีสัญญาณ
   - ซิงก์ Supabase (js/cloud.js) เมื่อใส่ config.js และเข้าสู่ระบบแล้ว
   - จากแอปเดิมใช้แค่ฐานข้อมูลพัสดุ/ชุด SET (data/catalog.js) */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) });
const fmt = n => { const v = parseFloat(Number(n || 0).toFixed(2)); return v.toLocaleString('en-US', { maximumFractionDigits: 2 }) };
const today = () => new Date().toISOString().slice(0, 10);
/* เสียง + สั่น ตอนกด (สังเคราะห์ด้วย WebAudio ไม่ต้องโหลดไฟล์ ใช้ได้ออฟไลน์) · ปิดได้ในตั้งค่า */
const SFX = (() => {
  let ac = null;
  const on = () => localStorage.getItem('pea2-sound') !== 'off';
  const ctx = () => { if (!on()) return null; try { if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C() } if (ac.state === 'suspended') ac.resume(); return ac } catch (e) { return null } };
  function tone(f1, f2, dur, type, vol, delay) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  const buzz = ms => { try { if (on() && navigator.vibrate) navigator.vibrate(ms) } catch (e) { } };
  return {
    up() { tone(600, 1200, 0.09, 'sine', 0.22); buzz(6) },
    down() { tone(900, 450, 0.09, 'sine', 0.18); buzz(6) },
    pick() { tone(700, 1050, 0.07, 'triangle', 0.18); tone(1050, 1400, 0.07, 'triangle', 0.18, 0.07); buzz(8) },
    drop() { tone(900, 300, 0.35, 'sine', 0.1); tone(140, 60, 0.12, 'sine', 0.5, 0.36); tone(784, 784, 0.18, 'sine', 0.15, 0.48); tone(1175, 1175, 0.3, 'sine', 0.15, 0.6); setTimeout(() => buzz(25), 380) },
    done() { tone(660, 660, 0.12, 'sine', 0.16); tone(990, 990, 0.22, 'sine', 0.16, 0.1); buzz(12) },
    del() { tone(320, 110, 0.2, 'sine', 0.25); buzz(20) },
    on, set(v) { localStorage.setItem('pea2-sound', v ? 'on' : 'off') }
  };
})();
const safeName = s => String(s || 'งาน').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, '_').slice(0, 60);

/* ---------- ค่าคงที่ ---------- */
const OFFICES = ['กฟส.คำชะอี', 'ผปร.คช.', 'ผบค.คช.', 'กฟส.หนองสูง', 'กฟส.ดงหลวง', 'กฟส.กกตูม'];
const JOB_TYPES = {
  expand: { name: 'ขยายเขต', icon: 'bolt', desc: 'ปักเสาใหม่ พาดสายใหม่ เดินไปทีละต้น', kind: 'new', autoSpan: true },
  improve: { name: 'ปรับปรุงระบบ', icon: 'tool', desc: 'รื้อ / เปลี่ยนอุปกรณ์บนแนวเสาเดิม', kind: 'exist', autoSpan: true },
  insulator: { name: 'ปรับปรุงลูกถ้วย', icon: 'building-broadcast-tower', desc: 'ปักพิกัดเสา แล้วใส่จำนวนลูกถ้วยรื้อถอน / ติดตั้งใหม่', kind: 'exist', autoSpan: false }
};
const APP_VER = '2.38 · 29 ธ.ค. 2569'; // เพิ่มทุกครั้งที่ขึ้นเว็บ — ใช้เช็กว่ามือถือเปิดเวอร์ชันไหนอยู่
const DEPTS = ['แรงสูง', 'แรงต่ำ', 'หม้อแปลง', 'มิเตอร์', 'ไฟสาธารณะ', 'คาปาซิเตอร์'];
const POLE_CODES = { '8': '1000010001', '9': '1000010002', '12': '1000010004', '12.2': '1000010012', '14': '1000010006', '14.3': '1000010013', '22': '1000010011' };
const STRUCTS_MV = ['SP', 'DP', 'DE', 'DDE', 'DE.AL', 'SP.AL', 'DP.AL', 'BA', 'CSC', 'CTB', 'CCB'];
const STRUCTS_LV = ['R1', 'R2', 'R3', 'R4'];
const WIRES = { MV: ['50SAC', '185SAC', '50ACSR', '50A', '120A', '185A'], LV: ['50AW', '95AW', '25AW', '50A', '95A'] }; /* ชื่อสายตามรายการใน GIS (แรงสูงไม่มี AW) — ขนาดอื่นพิมพ์เองได้ */
const DEF_GUY = { t: 's', code: '13033' }; // ANCHOR GUY, GY-02, 50 SQ.MM. ... ON 12 M. POLE
const DEF_COUNTERS = [
  { st: 'rem', t: 's', code: '24004', short: 'Pin Type' },        // SET OF INSULATOR PIN TYPE 22 KV.
  { st: 'cons', t: 'm', code: '1030010101', short: 'Line Post' }  // INSULATOR,PIN POST TYPE 22 KV.
];
const MARKS = { tree: { n: 'ตัดต้นไม้', i: 'tree' }, meter: { n: 'มิเตอร์ / บ้าน', i: 'home' }, note: { n: 'หมายเหตุ', i: 'note' } };
const COLOR = { cons: '#1f6feb', rem: '#d92d45', both: '#9333ea', exist: '#26232e' };
/* สีบนแผนที่ = ชั้นงานออกแบบใน GIS (PEA_PRJ_EXP_DESIGN / DFC_*): ติดตั้งน้ำเงิน รื้อแดง เปลี่ยน (รื้อ+ติดตั้ง) เขียว เดิมดำ */
const GCOL = { cons: '#0070ff', rem: '#ff0000', both: '#38c400', exist: '#111', svc: '#a000ff' }; /* svc = E-service line */
const PREFIX = { pole: 'P-', tree: 'T-', meter: 'M-', note: 'N-' };
// อุปกรณ์บนเสา — สัญลักษณ์ตามตาราง "สัญลักษณ์" ในผัง กฟภ. (Esrith PEA Generate)
const EQUIP = {
  tr: { n: 'หม้อแปลง', ab: 'TR', svg: '<path d="M12 4L21 20H3Z"/>' },
  la: { n: 'ล่อฟ้า', ab: 'LA', lv: true, svg: '<rect x="7" y="8" width="10" height="13"/><path d="M12 2v7"/><path d="M9 11h6l-3 7z" fill="currentColor"/>' },
  gr: { n: 'สายต่อลงดิน', ab: 'GR', lv: true, svg: '<path d="M12 3v10M5 13h14M8 17h8M10.5 21h3"/>' },
  dof: { n: 'Dropout Fuse', ab: 'DOF', svg: '<path d="M3 17h5M8 17c3-3 5-9 1-11c-3 2 1 8 4 11h8"/>' },
  ds: { n: 'Disconnecting Switch', ab: 'DS', svg: '<path d="M3 17h6l7-9M15 17h6"/>' },
  ab: { n: 'Air Break Switch', ab: 'AB' },
  lb: { n: 'Load Break', ab: 'LB', svg: '<path d="M3 17h6l6-8M15 17h6M13 7l4 3M14 5l3 2"/>' },
  lbs: { n: 'Load Break SF6', ab: 'LBS(SF6)', svg: '<rect x="4" y="5" width="16" height="13"/><path d="M2 16h6l6-7M14 16h8M13 8l3 2M14 6l3 2"/>' },
  cap: { n: 'Capacitor', ab: 'CAP', svg: '<path d="M12 2v8M5 10h14M5 14h14M12 14v8"/>' },
  rec: { n: 'Recloser', ab: 'REC', svg: '<rect x="4" y="4" width="16" height="16"/><text x="12" y="17" text-anchor="middle" font-size="13" font-weight="900" fill="currentColor" stroke="none" font-family="serif">R</text>' },
  light: { n: 'โคมไฟถนน', ab: 'SL', svg: '<rect x="8" y="8" width="8" height="8"/><path d="M3 3l5 5M21 3l-5 5M3 21l5-5M21 21l-5-5"/>' }
};
/* สัญลักษณ์อุปกรณ์ ลอกสัดส่วนจากภาพสัญลักษณ์จริงในชั้น PEA_PRJ_EXP_DESIGN (หน่วย = พิกเซลที่ 400 dpi, เสา = 30)
   จุด 0,0 = จุดที่ต่อกับสาย · สวิตช์นอนบนแนวสาย (แกน x) · ติดตั้ง/รื้อ = เส้นหนา, ของเดิม = เส้นบางสีดำ */
const ONLINE = ['dof', 'ds', 'ab', 'lb', 'lbs', 'rec']; /* วางทับแนวสายและหมุนตามสาย */
function gisSym(k, st) {
  const c = GCOL[st] || GCOL.exist, ex = st !== 'cons' && st !== 'rem', bd = st === 'cons' ? '#000' : c, bg = st === 'cons' ? c : '#fff', L = (d, w) => `<path d="${d}" stroke="${c}" stroke-width="${ex ? Math.max(1.8, w * .4) : w}" fill="none"/>`;
  if (k === 'tr') return `<path d="M0 -20L17.3 10H-17.3Z" fill="${bg}" stroke="${bd}" stroke-width="${ex ? 2 : 8}"/>`;
  if (k === 'la') return `<path d="M-17 -17H17V17H-17Z" fill="${bg}" stroke="${bd}" stroke-width="${ex ? 2 : 9}"/><path d="M0 -28V-12" stroke="${bd}" stroke-width="${ex ? 2 : 4}"/><path d="M-5 -13H5L0 12Z" fill="${bd}"/>`;
  if (k === 'gr') return L('M0 -21V3', 6) + L('M-15 3.5H15', 5) + L('M-10 12H10', 5) + L('M-5 20.5H5', 5);
  if (k === 'dof') return L('M-27 0H-7', 8) + L('M9 0H28', 8) + L('M-12 0L13 -29M8 -33L17 -26M-8 1C7 1 6 -11 0 -19C-6 -28 -1 -35 7 -32', 3.4);
  if (k === 'ds') return L('M-27 0H-8L16 -30', 6) + L('M9 0H28', 6);
  if (k === 'ab') return L('M-27 0H-8L9 -28M9 1H28M6 -7V8', 5) + L('M0 -36L17 -26M-3 -31L14 -21M-6 -26L11 -16', 3);
  if (k === 'lb') return L('M-23 0H-7L6 -22', 5.5) + L('M7 0H23', 5.5) + L('M0 -31L14 -23', 8) + L('M-3.5 -22.5L10 -15', 2.8);
  if (k === 'lbs') return `<path d="M-18 -28H18V7H-18Z" fill="#fff" stroke="${c}" stroke-width="${ex ? 2 : 5}"/>` + L('M-30 0H-8L4 -17', 3) + L('M6 0H30', 3) + L('M-2 -22L10 -15M-4 -18L8 -11M-6 -14L6 -7', 2.2);
  if (k === 'cap') return L('M0 -21V-5', 5) + L('M-13 -5H13', 5) + L('M-13 5H13', 5) + L('M0 5V21', 5);
  if (k === 'rec') return `<path d="M-21 -21H21V21H-21Z" fill="#fff" stroke="${c}" stroke-width="${ex ? 2 : 9}"/><text y="10" text-anchor="middle" font-size="29" font-weight="700" fill="${c}" font-family="'Times New Roman',serif">R</text>`;
  return L('M-31 -31L-14 -14M31 -31L14 -14M-31 31L-14 14M31 31L14 14', 6); /* light = ขีดเฉียง 4 มุมรอบเสา */
}
const gisSvg = (k, st, size) => `<svg width="${size || 32}" height="${size || 32}" viewBox="-36 -40 72 72" style="background:#fff;border-radius:6px;flex:0 0 auto">${k === 'light' ? '<path d="M-10 -10H10V10H-10Z" fill="none" stroke="#111" stroke-width="2"/>' : ''}${gisSym(k, st)}</svg>`;
/* จัดวางอุปกรณ์รอบเสาแบบ GIS + เส้น E-service line (เส้นประสีม่วงทุกเส้น — ผู้ใช้กำหนด)
   หม้อแปลงหันยอดเข้าแนวสาย, ล่อฟ้า/กราวด์ตั้งตรงถัดออกไป, สวิตช์อยู่บนสาย (มีหม้อแปลง → DOF อยู่บนเส้นที่ลงหม้อแปลง) · คืน { svg, side } side = ทิศที่วาง */
/* รายการพัสดุ → สัญลักษณ์: ใส่โคมไฟ/หม้อแปลง/ล่อฟ้า ฯลฯ ที่ "ติดตั้ง" หรือ "รื้อถอน" แล้วขึ้นบนแผนที่เอง ไม่ต้องกดที่ "อุปกรณ์บนเสา" ซ้ำ
   ดูจากชื่อในฐานข้อมูลพัสดุ — ตัด อะไหล่ ตู้ควบคุม ที่จับ ออก */
const EQ_NOT = /HANGER|CONTROL (UNIT|CABINET)|CONTACTOR|FUSE (LINK|HOLDER)|CLAMP|METER INS|LOW VOLTAGE FOR|PHOTO.?ELECTRIC (SWITCH|CONTROL)$/;
const EQ_RULE = [['tr', /^(CSP-)?TR\. ?,?INST|^TRANSFORMER.*K(VA|AV)|^TR\.,/], ['la', /IGH?TI?N?ING ARRESTER/], ['gr', /GROUNDING CONNECTION|^GROUNDING TYPE|^ROD,GROUND/], ['ab', /AIR BREAK SWITCH|^SWITCH,AIR BREAK/], ['dof', /^CUT-?OUT,FUSE/], ['ds', /^SWITCH,DISCONNECTING/],
  ['rec', /RECLOSER/], ['lbs', /S[FP]\.? ?6.*LOAD BREAK|SF LODE BREAK/], ['lb', /LOAD BREAK/], ['cap', /CAPACITOR/], ['light', /STREET ?LIGHT|LUMINAIRE/]];
function itemEquip(it) {
  if (!(it.qty > 0) || it.t === 'c') return null; const n = itemName(it).toUpperCase(); if (EQ_NOT.test(n)) return null;
  const r = EQ_RULE.find(x => x[1].test(n)); if (!r) return null; const kva = n.match(/([\d,]+) ?K(?:VA|AV)/);
  return { k: r[0], st: it.st === 'cons' ? 'cons' : 'rem', lv: /\bLT\.|250-500 V|\b(230|400) V\b/.test(n), ph: /3-P|3 ?PHASE/.test(n) ? 3 : 1, kva: kva ? +kva[1].replace(/,/g, '') : 0, auto: true };
}
function allEquip(p) { /* ที่กดเพิ่มเอง + ที่ได้จากรายการพัสดุ (ชนิดและสถานะเดียวกันไม่วาดซ้ำ) */
  const out = [...(p.equip || [])];
  (p.items || []).forEach(it => { const e = itemEquip(it); if (!e) return; const m = out.find(x => x.k === e.k && x.st === e.st); if (!m) out.push(e); else if (m.auto && !m.kva && e.kva) { m.kva = e.kva; m.ph = e.ph } });
  return out;
}
function equipDraw(p, ss, W) {
  const all = allEquip(p), eq = all.filter(e => e.k !== 'light'), rad = Math.PI / 180, Z = .42, off = concItem(p) ? 6 : 0;
  if (!all.length) return null;
  const n1 = v => v.toFixed(1), links = [], syms = [], obs = []; /* obs = พื้นที่ที่ป้ายเสาต้องหลบ */
  const ad = (a, d, r) => [a[0] + d[0] * r, a[1] + d[1] * r], brg = d => Math.atan2(d[0], -d[1]) / rad, unit = v => { const n = Math.hypot(v[0], v[1]) || 1; return [v[0] / n, v[1] / n] };
  const put = (e, [x, y], r) => obs.push([x, y, 22, 22]) && syms.push(`<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(r || 0)}) scale(${Z})">${gisSym(e.k, e.st)}</g>`);
  const link = (a, b) => obs.push([a[0], a[1], b[0], b[1], true]) && links.push(`<path d="M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}"/>`);
  const flat = b => { let r = (((b - 90) % 180) + 180) % 180; return r > 90 ? r - 180 : r }; /* หมุนตามสายแต่ไม่กลับหัว */
  const trs = eq.filter(e => e.k === 'tr'), sw = eq.filter(e => ONLINE.includes(e.k)), sh = eq.filter(e => e.k !== 'tr' && !ONLINE.includes(e.k));
  /* จุดที่สายผ่านข้างเสานี้ (px) — ทิศตามแนวสาย: ln = ไปตามสาย, bk = อีกด้านของเสา */
  const px = f => f && [f.x * W.ppm, -f.y * W.ppm], F = (W.feet || {})[p.id] || {}, mv = px(F.MV), lv = px(F.LV), main = F.MV || F.LV, ln = main ? [main.o[0][0], -main.o[0][1]] : [1, 0];
  const bk = main && main.o[1] ? [main.o[1][0], -main.o[1][1]] : [-ln[0], -ln[1]], perp = [ln[1], -ln[0]];
  const mh = mv ? unit(mv) : lv ? unit([-lv[0], -lv[1]]) : perp, lh = lv ? unit(lv) : [-mh[0], -mh[1]], O = [0, 0];
  sw.forEach((e, i) => put(e, ad(mv || lv || O, ln, (mv || lv ? 18 : 24) + off + i * 25), flat(brg(ln)))); /* สวิตช์อยู่บนเส้น */
  trs.forEach((e, i) => { const c = ad(O, bk, 26 + off + i * 48), t = ad(c, bk, Math.abs(bk[0]) > .6 ? 12 : 18); /* หม้อแปลงข้างเสา ในแนวเสา ระหว่างแรงสูงกับแรงต่ำ */
    link(mv || O, c); if (lv) link(c, lv); put(e, c, brg(mh)); if (e.auto && !e.kva || [F.MV, F.LV].some(f => f && f.o.some((o, k) => o[0] * bk[0] - o[1] * bk[1] > .7 && f.d[k] * W.ppm < 100 + off))) return; /* เสาถัดไปชิด → ไม่เขียน kVA ทับเสา (ซูมเข้าแล้วขึ้น) */
    const an = Math.abs(bk[0]) <= .6 ? 'middle' : bk[0] < 0 ? 'end' : 'start'; obs.push([t[0] + (an === 'end' ? -20 : an === 'start' ? 20 : 0), t[1], 42, 13]);
    syms.push(`<text class="eqt" x="${n1(t[0])}" y="${n1(t[1] + 4)}" text-anchor="${an}" fill="${GCOL[e.st] || GCOL.exist}">${+e.kva || 30} kVA</text>`) });
  [[sh.filter(e => !e.lv), mv, mh], [sh.filter(e => e.lv), lv, lh]].forEach(([l, ft, h]) => l.forEach((e, i) => { /* ล่อฟ้า กราวด์ ฯลฯ อยู่ถัดจากเส้นที่ต่อ ออกไปด้านนอก */
    const c = ad(ad(ft || O, h, ft ? 23 : 30 + off), ln, (i - (l.length - 1) / 2) * 25); link(ft || O, c); put(e, c, 0) }));
  const lt = all.find(e => e.k === 'light'); /* โคมไฟ = ขีด 4 มุมรอบเสา หมุนตามเสา */
  if (lt) obs.push([0, 0, 28, 28]) && syms.push(`<g transform="rotate(${poleRot(p, ss)}) scale(${off ? Z * 1.45 : Z})">${gisSym('light', lt.st)}</g>`);
  return { obs, svg: `<svg width="2" height="2" viewBox="-1 -1 2 2" style="overflow:visible;filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 1.5px #fff)"><g fill="none" stroke="${GCOL.svc}" stroke-width="1.6" stroke-dasharray="4 2.5.5">${links.join('')}</g>${syms.join('')}</svg>` };
}
function eqText(e) { // ข้อความแบบผัง: 1-P,30 kVA(IN) · LV LA(IN) · DOF(RM)
  const E = EQUIP[e.k], tag = e.st === 'cons' ? '(IN)' : e.st === 'rem' ? '(RM)' : ''; if (e.k === 'tr' && e.auto && !e.kva) return 'TR' + tag;
  if (e.k === 'tr') return `${e.ph || 1}-P,${e.kva || 30} kVA${tag}`;
  return `${E.lv && e.lv ? 'LV ' : ''}${E.ab}${tag}`;
}

/* ---------- แคตตาล็อก ---------- */
let CAT = [], SETS = {}, MATS = {}, CATIDX = {};
function loadCatalog() {
  CAT = window.PEA_CATALOG || []; SETS = window.PEA_SETS || {}; MATS = window.PEA_MATS || {};
  CAT.forEach(e => { e._s = (e.n + ' ' + e.c).toLowerCase(); CATIDX[e.t + ':' + e.c] = e });
}
function matInfo(code) { const m = MATS[code]; return { n: m ? m[0] : ('พัสดุ ' + code), u: m ? m[1] : '' } }
function catName(t, code) { const e = CATIDX[t + ':' + code]; return e ? e.n : (t === 'm' ? matInfo(code).n : 'ชุด ' + code) }
function catDept(t, code) { const e = CATIDX[t + ':' + code]; const d = (e && e.d && e.d[0]) || ''; return DEPTS.find(x => d.includes(x)) || 'แรงสูง' }
function unitOf(it) { return it.t === 's' ? 'ชุด' : (it.t === 'c' ? (it.unit || '') : matInfo(it.code).u) }
function itemName(it) { return it.name || catName(it.t, it.code) }
function shortName(it) {
  if (it.short) return it.short;
  const n = itemName(it).replace(/^SET OF\s+/i, '').replace(/\s+/g, ' ');
  return n.length > 34 ? n.slice(0, 33) + '…' : n;
}
function compsOf(it) { return it.comps || SETS[it.code] || [] }
function mkItem(t, code, st, qty, extra) {
  return Object.assign({ id: uid(), t, code, name: t === 'c' ? '' : catName(t, code), st: st || 'cons', qty: qty == null ? 1 : qty, dept: catDept(t, code) }, extra || {});
}

/* ---------- toast / sheet / ask ---------- */
function toast(m, undoFn) {
  const t = $('#toast'); clearTimeout(t._h); t.classList.remove('act');
  t.innerHTML = '<span>' + esc(m) + '</span>' + (undoFn ? '<button onclick="_undo()">เลิกทำ</button>' : '');
  t._u = undoFn || null; if (undoFn) t.classList.add('act'); t.classList.add('show');
  t._h = setTimeout(() => { t.classList.remove('show', 'act'); t._u = null }, undoFn ? 5500 : 2200);
}
function _undo() { const t = $('#toast'); const f = t._u; t._u = null; t.classList.remove('show', 'act'); if (f) f() }
const _sheetStack = [];
function sheet(html, onClose) {
  const el = document.createElement('div'); el.className = 'sheet-bg';
  el.innerHTML = '<div class="sheet">' + html + '</div>';
  el.addEventListener('click', e => { if (e.target === el) closeSheet() });
  $('#sheets').appendChild(el); _sheetStack.push({ el, onClose }); return el;
}
function closeSheet() { const s = _sheetStack.pop(); if (!s) return; s.el.remove(); if (s.onClose) s.onClose() }
function closeAllSheets() { while (_sheetStack.length) closeSheet() }
function dropSheet(el) { const i = _sheetStack.findIndex(s => s.el === el); if (i >= 0) _sheetStack.splice(i, 1); el.remove() }
function head(title, undo) { return `<div class="sheet-head"><span class="ttl">${title}</span>${undo ? `<button class="ibtn close sheet-undo ${undoStack.length ? '' : 'hidden'}" onclick="undoLast()" aria-label="ย้อนกลับ">${ic('arrow-back-up')}</button>` : ''}<button class="ibtn close" onclick="closeSheet()" aria-label="ปิด">${ic('x')}</button></div>` }
function ask(msg, ok, danger) {
  return new Promise(res => {
    const el = sheet(head('ยืนยัน') + `<div class="card">${esc(msg)}</div>
      <button class="btn ${danger ? 'red' : ''}" id="ask-ok">${esc(ok || 'ตกลง')}</button><button class="btn ghost" id="ask-no">ยกเลิก</button>`, () => res(false));
    el.querySelector('#ask-ok').onclick = () => { dropSheet(el); res(true) };
    el.querySelector('#ask-no').onclick = () => closeSheet();
  });
}
function askText(title, val, ph) {
  return new Promise(res => {
    const el = sheet(head(esc(title)) + `<input id="ask-in" value="${esc(val || '')}" placeholder="${esc(ph || '')}"><button class="btn" id="ask-ok">บันทึก</button>`, () => res(null));
    const inp = el.querySelector('#ask-in'); setTimeout(() => inp.focus(), 60);
    const done = () => { const v = inp.value.trim(); dropSheet(el); res(v) };
    el.querySelector('#ask-ok').onclick = done; inp.onkeydown = e => { if (e.key === 'Enter') done() };
  });
}

/* ---------- IndexedDB ---------- */
let _db = null;
function db() {
  return new Promise((res, rej) => {
    if (_db) return res(_db);
    const r = indexedDB.open('pea-survey', 2);
    r.onupgradeneeded = e => { const d = e.target.result; /* v2: รูปแยกเก็บใน store photos — งานไม่ต้องเขียนรูปทั้งก้อนซ้ำทุกครั้งที่แก้ */
      if (!d.objectStoreNames.contains('jobs')) d.createObjectStore('jobs', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos', { keyPath: 'id' }) };
    r.onsuccess = e => { _db = e.target.result; res(_db) }; r.onerror = () => rej(r.error);
  });
}
async function dbPut(j) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('jobs', 'readwrite'); t.objectStore('jobs').put(j); t.oncomplete = res; t.onerror = () => rej(t.error) }) }
/* ---------- รูปหน้างาน: p.photos = รายการ id รูป, ตัวรูปอยู่ใน store photos, p.photoPaths = ไฟล์ที่อัปขึ้น Supabase แล้ว (ชื่อไฟล์ = id) ---------- */
const PHC = {};
const idOf = path => String(path).split('/').pop().replace(/\.jpg$/i, '');
async function phPut(id, data) { PHC[id] = data; const d = await db(); return new Promise((res, rej) => { const t = d.transaction('photos', 'readwrite'); t.objectStore('photos').put({ id, data }); t.oncomplete = res; t.onerror = () => rej(t.error) }) }
async function phGetLocal(id) {
  if (PHC[id]) return PHC[id];
  const d = await db(), r = await new Promise(res => { const q = d.transaction('photos').objectStore('photos').get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null) });
  if (r) PHC[id] = r.data; return r ? r.data : null;
}
async function phGet(p, id) { /* ในเครื่องก่อน ไม่มีค่อยโหลดจาก Supabase (รูปที่คนอื่นถ่าย) */
  let u = await phGetLocal(id); if (u) return u;
  const path = (p.photoPaths || []).find(x => idOf(x) === id);
  if (path && window.CLOUD && CLOUD.profile() && CLOUD.profile().approved) { try { u = await CLOUD.getPhoto(path); if (u) await phPut(id, u) } catch (e) { } }
  return u || null;
}
async function migratePhotos(j) { /* งานเก่าเก็บรูปเป็น data URL ในตัวงาน → ย้ายเข้า store photos */
  let ch = false;
  for (const p of j.points || []) { const ph = p.photos || [];
    for (let i = 0; i < ph.length; i++) if (typeof ph[i] === 'string' && ph[i].startsWith('data:')) {
      const id = (p.photoPaths || [])[i] ? idOf(p.photoPaths[i]) : uid(); await phPut(id, ph[i]); ph[i] = id; ch = true } }
  if (ch) await dbPut(j); return ch;
}
async function dbAll() { const d = await db(); return new Promise((res, rej) => { const r = d.transaction('jobs').objectStore('jobs').getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error) }) }

/* ---------- state ---------- */
let job = null, tab = 'map', mode = 'select', linkFrom = null, moveId = null, guyPick = null, curPid = null;
const profile = () => (window.CLOUD && CLOUD.profile()) || null;
const userName = () => (profile() && profile().name) || localStorage.getItem('pea2-user') || '';
const myOffice = () => (profile() && profile().office) || localStorage.getItem('pea2-office') || OFFICES[0];
/* หน่วยงาน: ค่าเริ่มต้น + ที่เพิ่มเองในเครื่อง + จาก Supabase (ตาราง offices) */
function officeList() {
  let local = []; try { local = JSON.parse(localStorage.getItem('pea2-offices') || '[]') } catch (e) { }
  const remote = (window.CLOUD && CLOUD.offices()) || [];
  return [...new Set([...OFFICES, ...remote, ...local, myOffice()].map(s => String(s || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th'));
}
function officeSelect(id, selected, onchg) {
  selected = selected || myOffice();
  return `<select id="${id}" onchange="${onchg || "if(this.value==='__new')addOffice(this)"}">${officeList().map(o => `<option ${o === selected ? 'selected' : ''}>${esc(o)}</option>`).join('')}<option value="__new">＋ เพิ่มหน่วยงานใหม่…</option></select>`;
}
async function addOffice(sel) {
  const prev = myOffice(), n = (await askText('ชื่อหน่วยงานใหม่', '', 'เช่น กฟส.นาแก')) || '';
  const name = n.replace(/\s+/g, ' ').trim();
  if (name.length < 2) { sel.value = prev; return null }
  let local = []; try { local = JSON.parse(localStorage.getItem('pea2-offices') || '[]') } catch (e) { }
  if (!local.includes(name)) { local.push(name); localStorage.setItem('pea2-offices', JSON.stringify(local)) }
  if (window.CLOUD && CLOUD.profile() && CLOUD.profile().approved) CLOUD.addOffice(name).catch(() => { });
  const opt = document.createElement('option'); opt.textContent = name; opt.selected = true; sel.insertBefore(opt, sel.lastElementChild);
  toast('เพิ่มหน่วยงาน "' + name + '" แล้ว');
  return name;
}
let _saveT = null;
function touch(o) { if (o) { o.ts = Date.now(); o.by = userName() } }
let _redrawT = 0;
/* แก้ในหน้าเสา/ช่วงสายที่เปิดค้างอยู่ (คอม = แผงขวา) → แผนที่ตามทันที ไม่ต้องรอปิด */
function redrawSoon() { clearTimeout(_redrawT); if (_sheetStack.length) _redrawT = setTimeout(() => { if (job && map && !moveId && mapVis()) drawFeatures() }, 120) }
function save(o) {
  if (!job) return; touch(o); job.updatedAt = Date.now(); job.by = userName(); undoTrack(); redrawSoon();
  const j = job; clearTimeout(_saveT);
  _saveT = setTimeout(() => { dbPut(j).catch(() => toast('บันทึกในเครื่องไม่สำเร็จ!')); if (window.CLOUD) CLOUD.queue(j) }, 250);
}
/* ---------- ย้อนกลับ (undo) — ทุกครั้งที่ save() เก็บสภาพงานก่อนหน้าไว้ กดย้อนได้ทีละขั้น สูงสุด 40 ขั้น ----------
   เก็บเฉพาะเนื้องาน (ไม่รวม ts/by/activeId) · ตอนย้อน: ของที่เปลี่ยน = แทนด้วยของเดิม + touch (ซิงก์ไปเครื่องอื่นด้วย),
   ของที่เพิ่งสร้าง = ทำเครื่องหมายลบ (ไม่ลบทิ้งจริง เพราะอาจซิงก์ไปแล้ว) */
let undoStack = [], _undoCur = null, _undoBusy = false;
const UNDO_KEYS = ['name', 'points', 'spans', 'presets', 'insLast', 'rules', 'counters', 'defWire', 'defGuy', 'autoSpan', 'flip', 'gis'];
const undoRep = (k, v) => (k === 'ts' || k === 'by') ? undefined : v;
function jobSnap() { const o = {}; UNDO_KEYS.forEach(k => { if (job[k] !== undefined) o[k] = job[k] }); return JSON.stringify(o, undoRep) }
function undoReset() { undoStack = []; _undoCur = job ? jobSnap() : null; updUndo() }
function undoTrack() {
  if (!job || _undoBusy) return; const now = jobSnap();
  if (_undoCur != null && now !== _undoCur) { undoStack.push(_undoCur); if (undoStack.length > 40) undoStack.shift() }
  _undoCur = now; updUndo();
}
function updUndo() { const b = $('#undo-btn'); if (b) b.classList.toggle('hidden', !job || !undoStack.length); document.querySelectorAll('.sheet-undo').forEach(x => x.classList.toggle('hidden', !undoStack.length)) }
function undoLast() {
  if (!job || !undoStack.length) return toast('ไม่มีอะไรให้ย้อนกลับ');
  const prev = JSON.parse(undoStack.pop()), made = [], changed = [];
  const fix = (arr, old, isPt) => {
    const byId = {}; (old || []).forEach(o => byId[o.id] = o);
    arr.forEach(x => { const o = byId[x.id];
      if (!o) { if (!x.del) { x.del = true; touch(x); if (isPt) made.push(x) } return }
      if (JSON.stringify(x, undoRep) !== JSON.stringify(o, undoRep)) {
        Object.keys(x).forEach(k => { if (!(k in o) && k !== 'ts' && k !== 'by') delete x[k] }); Object.assign(x, o); touch(x); if (isPt) changed.push(x) } });
    (old || []).forEach(o => { if (!arr.some(x => x.id === o.id)) { touch(o); arr.push(o); if (isPt) changed.push(o) } });
  };
  fix(job.points, prev.points, true); fix(job.spans, prev.spans, false);
  UNDO_KEYS.filter(k => k !== 'points' && k !== 'spans').forEach(k => { if (k in prev) job[k] = prev[k]; else delete job[k] });
  if (job.activeId && (!P(job.activeId) || P(job.activeId).del)) job.activeId = null;
  _undoBusy = true; save(); _undoBusy = false; _undoCur = jobSnap(); updUndo(); SFX.down();
  const pl = made.find(p => p.cat === 'pole');
  if (pl && isIns() && insD) { insD.label = pl.label; saveDraft() } /* ยกเลิกต้นที่เพิ่งปักในสำรวจด่วน → กลับไปเลขเดิม */
  if (curPid) { const p = P(curPid); if (!p || p.del) closeAllSheets(); else if ($('#pole-sheet')) renderPole() }
  if (curSid) { const s = curSpan(); if (!s || s.del) closeAllSheets(); else if ($('#span-sheet')) renderSpan() }
  refresh();
  toast(made.length ? 'ยกเลิก ' + made.map(p => p.label).join(', ') + ' แล้ว' : changed.length ? 'ย้อนการแก้ ' + [...new Set(changed.map(p => p.label))].slice(0, 3).join(', ') + ' แล้ว' : 'ย้อนกลับแล้ว');
}
const P = id => job.points.find(p => p.id === id);
const poles = () => job.points.filter(p => p.cat === 'pole' && !p.del);
const marks = () => job.points.filter(p => p.cat !== 'pole' && !p.del);
const spans = () => job.spans.filter(s => !s.del && P(s.a) && P(s.b) && !P(s.a).del && !P(s.b).del);
function spanLen(s) { if (s.lenManual) return s.lenManual; const a = P(s.a), b = P(s.b); return a && b && a.lat != null && b.lat != null ? Math.round(GEO.dist(a, b)) : 0 }
/* แรงสูง+แรงต่ำบนเสาคู่เดียวกัน = แนวเดียว (ใช้คิดระยะแนวสาย) */
const lineSpans = l => { const k = new Set(); return l.filter(s => { const x = [s.a, s.b].sort().join(); return !k.has(x) && k.add(x) }) };
function neighbors(p) { return [...new Set(spans().filter(s => s.a === p.id || s.b === p.id).map(s => P(s.a === p.id ? s.b : s.a)).filter(Boolean))] }
/* งานปรับปรุงลูกถ้วย = โหมดง่าย: ปักพิกัด + นับรื้อ/ติดตั้ง อย่างเดียว (แบบแอป Line Post Survey) */
const isIns = () => !!job && job.type === 'insulator';
const adv = () => !!window.ADV && !isIns();
function ctrQty(p, c) { const it = (p.items || []).find(x => x.code === c.code && x.st === c.st && x.t === c.t); return it ? +it.qty || 0 : 0 }

/* ---------- shell ---------- */
function applyTheme() { $('#theme-btn').innerHTML = ic(document.documentElement.classList.contains('dark') ? 'sun' : 'moon') }
function toggleTheme() { const dk = !document.documentElement.classList.contains('dark'); document.documentElement.classList.toggle('dark', dk); localStorage.setItem('pea2-theme', dk ? 'dark' : 'light'); applyTheme() }
const TABS = [['map', 'map', 'แผนที่'], ['list', 'list-details', 'รายการเสา'], ['bom', 'clipboard-list', 'สรุป BOM'], ['export', 'package-export', 'ส่งออก']];
const TABS_INS = [['survey', 'bolt', 'สำรวจด่วน'], ['map', 'map', 'แผนที่จุดงาน'], ['list', 'list-details', 'ตารางสรุป'], ['export', 'package-export', 'ส่งออก']];
/* จอคอม (กว้าง ≥ 1100px) — แบบ B + C ที่ผู้ใช้เลือก 2 ธ.ค. 2569:
   ในงาน = แผนที่ซ้ายตลอด + แผงขวา (รายการเสา / BOM / ส่งออก) · แผ่นเสา/สายเปิดเป็นแผงขวาแทนแผ่นเด้ง · ปุ่มซ่อนแผงให้แผนที่เต็มจอ
   หน้าแรก = การ์ด + ตัวกรองซ้าย หรือแผนที่รวมทุกงาน · มือถือเหมือนเดิมทุกอย่าง */
const DESK_MQ = window.matchMedia('(min-width:1100px)');
const desk = () => DESK_MQ.matches;
const mapVis = () => tab === 'map' || (desk() && !!job);
let panelTab = '';
function applyDesk() { document.body.classList.toggle('desk', desk()); document.body.classList.toggle('mapfull', desk() && localStorage.getItem('pea2-mapfull') === '1') }
function onDeskChange() { applyDesk(); closeAllSheets(); if (job) showTab(tab); else renderHome() }
function toggleMapFull() { localStorage.setItem('pea2-mapfull', document.body.classList.contains('mapfull') ? '0' : '1'); applyDesk(); renderMapUI(); if (map) setTimeout(() => map.invalidateSize(), 60) }
function renderTabs() { $('#tabs').innerHTML = (isIns() ? TABS_INS : TABS).filter(([k]) => !(desk() && k === 'map')).map(([k, i, n]) => `<button class="${tab === k ? 'on' : ''}" onclick="showTab('${k}')"><span class="pill">${ic(i)}</span>${n}</button>`).join('') }
function showView(v) { const dj = desk() && !!job && v !== 'home';
  ['home', 'map', 'survey', 'list', 'bom', 'export'].forEach(x => $('#view-' + x).classList.toggle('hidden', !(x === v || (dj && x === 'map'))));
  document.body.classList.toggle('in-map', v === 'map' && !dj); document.body.classList.toggle('injob', dj);
  const el = $('#view-' + v); if (v === 'map') return; el.classList.add('enter'); clearTimeout(el._en); el._en = setTimeout(() => el.classList.remove('enter'), 800) } /* การ์ดลอยขึ้นเฉพาะตอนเปลี่ยนหน้า ไม่ใช่ทุกครั้งที่วาดใหม่ */
let _barSub = '';
function setBar(title, sub) { $('#bar-title').textContent = title; _barSub = sub || ''; $('#bar-sub').innerHTML = esc(_barSub) + (job ? syncBadge() : '') }
/* สถานะซิงก์บนแถบบน (เห็นทุกหน้าในงาน) — แตะเพื่อซิงก์ทันที */
function syncBadge() {
  if (!window.CLOUD || !CLOUD.enabled) return '';
  const M = { pending: ['#e0a100', 'รอส่ง'], ok: ['var(--green)', 'ซิงก์แล้ว'], error: ['var(--red)', 'ซิงก์ไม่ได้'], offline: ['var(--muted)', 'ออฟไลน์'], idle: ['var(--muted)', 'ยังไม่ซิงก์'] }[CLOUD.state()];
  return M ? ` · <span style="cursor:pointer;white-space:nowrap" onclick="syncNow()"><span class="syncdot" style="background:${M[0]}"></span>${M[1]}</span>` : '';
}
function onSyncState() { if (job) $('#bar-sub').innerHTML = esc(_barSub) + syncBadge() }
const typing = () => { const a = document.activeElement; return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) };
function onSynced() { /* มีของใหม่จากคนอื่น → วาดใหม่ (ไม่วาดทับช่องที่กำลังพิมพ์) */
  if (!job) return renderHome();
  undoReset(); /* ของใหม่จากเครื่องอื่นเข้ามา → ล้างประวัติย้อนกลับ ไม่ให้ย้อนไปทับงานของคนอื่น */
  if (mapVis()) { drawFeatures(); renderMapUI() }
  if (tab === 'list' && !typing()) renderList(); else if (tab === 'bom') renderBom(); else if (tab === 'survey' && !typing()) renderSurvey();
  if (curPid && $('#pole-sheet') && !typing()) renderPole();
}
function goHome() {
  closeAllSheets(); if (window.ADV) ADV.closePop(); job = null; undoReset(); stopGPS(); keepAwake(false); $('#tabs').classList.add('hidden'); $('#wrap').classList.add('nomenu'); $('#bar-back').classList.add('hidden');
  $('#logo').classList.remove('hidden'); setBar('PEA Survey', myOffice()); showView('home'); renderHome(); history.replaceState(null, '', location.pathname);
}
/* จอไม่ดับระหว่างเปิดงาน — จอล็อกแล้ว GPS หยุด กลับมาต้องรอจับพิกัดใหม่ · ระบบปล่อยเองเมื่อสลับแอป → ขอใหม่ตอนกลับมา */
let _wl = null;
async function keepAwake(on) { try { if (on && !_wl && navigator.wakeLock) { _wl = await navigator.wakeLock.request('screen'); _wl.onrelease = () => { _wl = null } } else if (!on && _wl) { _wl.release(); _wl = null } } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && job) keepAwake(true) });
async function openJob(id) {
  const all = await dbAll(); job = all.find(j => j.id === id); if (!job) return goHome();
  migrateJob(job); await migratePhotos(job); undoReset();
  $('#tabs').classList.remove('hidden'); $('#wrap').classList.remove('nomenu'); $('#bar-back').classList.remove('hidden'); $('#logo').classList.add('hidden');
  setBar(job.name, JOB_TYPES[job.type].name + ' · ' + (job.office || '')); mode = job.type === 'expand' ? 'quick' : 'select'; linkFrom = null; keepAwake(true);
  insD = null; panelTab = ''; history.replaceState(null, '', '#job=' + id); showTab(isIns() ? 'survey' : 'map');
}
function showTab(t) {
  if (desk() && job && t === 'map') t = panelTab || (isIns() ? 'survey' : 'list'); /* จอคอม: แผนที่อยู่ซ้ายตลอด แท็บเลือกแค่แผงขวา */
  if (desk()) panelTab = t;
  tab = t; showView(t); renderTabs();
  if (mapVis()) renderMap();
  if (mapVis() || t === 'survey') startGPS(); else stopGPS();
  if (t === 'survey') renderSurvey();
  if (t === 'list') renderList(); if (t === 'bom') renderBom(); if (t === 'export') renderExport();
}
function migrateJob(j) {
  j.points = j.points || []; j.spans = j.spans || []; j.presets = j.presets || []; j.flip = j.flip || {}; /* ฝั่งสายที่ผู้ใช้สลับเอง (wires.js) */
  if (j.type === 'insulator' && !j.counters) j.counters = JSON.parse(JSON.stringify(DEF_COUNTERS));
  j.defWire = j.defWire || { volt: 'MV', wire: '50SAC', code: '', phases: 3, st: j.type === 'expand' ? 'cons' : 'exist' };
  j.defGuy = j.defGuy || DEF_GUY; if (j.autoSpan == null) j.autoSpan = JOB_TYPES[j.type].autoSpan;
}
function refresh() { if (!job) return; if (mapVis()) { drawFeatures(); renderMapUI() } if (tab === 'list') renderList(); if (tab === 'bom') renderBom(); if (tab === 'survey') renderSurvey() }

/* ---------- HOME ---------- */
let homeOffice = '';
async function renderHome() {
  const all = (await dbAll()).filter(j => !j.del).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const offs = [...new Set(all.map(j => j.office).filter(Boolean))];
  const list = homeOffice ? all.filter(j => j.office === homeOffice) : all;
  if (desk()) return renderHomeDesk(all, offs);
  if (hmap) { hmap.remove(); hmap = null }
  const pf = profile(), hr = new Date().getHours();
  /* แถบม่วงต่อจากแถบบน: ทักทาย + ตัวเลขรวม (เหลือง = เสร็จแล้ว) + ปุ่มเหลือง */
  const allPoles = all.flatMap(j => (j.points || []).filter(p => p.cat === 'pole' && !p.del));
  let h = `<div class="hero">
    <div class="big">${hr < 12 ? 'สวัสดีตอนเช้า' : hr < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น'}${userName() ? ' ' + esc(userName().split(' ')[0]) : ''}</div>
    <div class="hstats"><span><b>${all.length}</b>งาน</span><span><b>${allPoles.length}</b>เสา</span><span><b class="y">${allPoles.filter(p => p.done).length}</b>เสร็จ</span></div>
    <button class="btn" onclick="newJobSheet()">${ic('plus')} สร้างงานสำรวจใหม่</button></div>`;
  h += authBanner();
  if (offs.length > 1) h += `<div class="chips scroll" style="margin-bottom:10px"><button class="chip ${!homeOffice ? 'on' : ''}" onclick="homeOffice='';renderHome()">ทั้งหมด</button>
      ${offs.map(o => `<button class="chip ${homeOffice === o ? 'on' : ''}" data-o="${esc(o)}" onclick="homeOffice=this.dataset.o;renderHome()">${esc(o)}</button>`).join('')}</div>`;
  if (!list.length) h += `<div class="empty">${ic('map-pin')}<div class="t1" style="color:var(--ink)">ยังไม่มีงานสำรวจ</div>กด "สร้างงานสำรวจใหม่" แล้วเดินปักเสาบนแผนที่ได้เลย
    <button class="btn tonal" style="max-width:320px;margin:14px auto 0" onclick="openDemo()">${ic('map')} ดูงานตัวอย่างก่อน</button></div>`;
  else h += '<div class="lbl">งานล่าสุด</div>';
  list.forEach(j => h += jobCard(j));
  h += `<div class="lbl">ตัวอย่าง / นำเข้า</div>
    <div class="card tap" onclick="showLearn()"><div class="row">${ic('school')}<div class="grow"><div class="t1">สอนพาทำ</div><div class="t2">${LESSONS.length} บทสั้นๆ ครบทุกฟีเจอร์ แอปชี้ปุ่มให้ทำตามในงานฝึก</div></div></div></div>
    <div class="card tap" onclick="openDemo()"><div class="row">${ic('map')}<div class="grow"><div class="t1">ดูงานตัวอย่าง</div><div class="t2">แรงสูง หม้อแปลง แรงต่ำ ไฟสาธารณะ 14 ต้น — ลองกด แก้ ส่งออกได้ ไม่กระทบงานจริง</div></div>
      ${all.some(x => x.demo && !x.tutor) ? `<button class="btn sm ghost" onclick="event.stopPropagation();openDemo(true)">${ic('refresh', 's')} เริ่มใหม่</button>` : ''}</div></div>
    <div class="card tap" onclick="$('#imp-json').click()"><div class="row">${ic('device-floppy')}<div class="grow"><div class="t1">ไฟล์สำรองงาน (.json)</div><div class="t2">ไฟล์ที่ส่งออกจากแอปนี้</div></div></div></div>
    <div class="t2" style="text-align:center;margin-top:18px">PEA Survey เวอร์ชัน ${APP_VER}</div>
    ${creditBtn()}
    <input type="file" id="imp-json" accept=".json,application/json" class="hidden" onchange="importJSON(this)">`;
  $('#view-home').innerHTML = h;
}
/* การ์ดงานหน้าแรก: เห็นความคืบหน้า (เสาที่กดเสร็จ / เสาทั้งหมด) ได้โดยไม่ต้องเปิดงาน · แตะการ์ด = เข้างาน */
function jobProg(j) {
  const T = JOB_TYPES[j.type] || JOB_TYPES.expand, pts = (j.points || []).filter(p => !p.del), ps = pts.filter(p => p.cat === 'pole'), nd = ps.filter(p => p.done).length;
  const pct = ps.length ? Math.round(nd * 100 / ps.length) : 0, byId = {}; pts.forEach(p => byId[p.id] = p);
  const km = lineSpans((j.spans || []).filter(s => !s.del && byId[s.a] && byId[s.b])).reduce((t, s) => { const a = byId[s.a], b = byId[s.b];
    return t + (s.lenManual || (a.lat != null && b.lat != null ? GEO.dist(a, b) : 0)) }, 0) / 1000;
  const [stK, stC, stT] = !ps.length ? ['none', '', 'ยังไม่ปักเสา'] : nd === ps.length ? ['done', 'green', 'เสร็จแล้ว'] : nd ? ['doing', 'blue', 'กำลังสำรวจ'] : ['start', '', 'เริ่มแล้ว'];
  return { T, pts, ps, nd, pct, km, stK, stC, stT };
}
function jobCard(j) {
  const { T, pts, ps, nd, pct, km, stC, stT } = jobProg(j);
  const stats = [`<span><b>${ps.length}</b>เสา</span>`, `<span><b>${nd}</b>เสร็จ</span>`];
  if (j.type !== 'insulator' && km) stats.push(`<span><b>${km < 10 ? km.toFixed(2) : km.toFixed(1)}</b>กม.</span>`);
  if (pts.length > ps.length) stats.push(`<span><b>${pts.length - ps.length}</b>หมุดอื่น</span>`);
  return `<div class="card tap job" onclick="openJob('${j.id}')"><div class="row"><div class="ji ${j.type}">${ic(T.icon)}</div><div class="grow" style="min-width:0">
      <div class="t1">${j.demo ? '<span class="badge" style="background:#fff1d6;color:#a15c00">ตัวอย่าง</span> ' : ''}${esc(j.name)}</div>
      <div class="t2">${esc(T.name)} · ${esc(j.office || '')}${j.demo ? ' · อยู่ในเครื่องนี้เท่านั้น' : ''}</div></div>
      <div class="jpct${pct === 100 ? ' full' : ''}">${pct}<small>%</small></div>
      <button class="x" onclick="event.stopPropagation();jobMenu('${j.id}')" aria-label="เมนู">${ic('dots-vertical')}</button></div>
    <div class="prog"><i style="width:${pct}%"></i></div>
    <div class="jfoot"><span class="badge ${stC}">${stT}</span>${stats.join('')}</div>
    <div class="t2" style="margin-top:4px">แก้ล่าสุด ${new Date(j.updatedAt || j.created).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}${j.by ? ' · ' + esc(j.by) : ''}</div></div>`;
}
/* ---------- หน้าแรกบนจอคอม: แถบม่วงเต็มความกว้าง · ตัวกรองซ้าย · การ์ดหลายคอลัมน์ หรือ แผนที่รวมทุกงาน ---------- */
let homeStatus = '', homeType = '', homeQ = '', hmap = null;
const homeView = () => localStorage.getItem('pea2-homeview') === 'map' ? 'map' : 'cards';
function setHomeView(v) { localStorage.setItem('pea2-homeview', v); renderHome() }
function renderHomeDesk(all, offs) {
  const hr = new Date().getHours(), view = homeView(), q = homeQ.trim().toLowerCase();
  const pr = {}; all.forEach(j => pr[j.id] = jobProg(j));
  const list = all.filter(j => (!homeOffice || j.office === homeOffice) && (!homeType || j.type === homeType)
    && (!homeStatus || (homeStatus === 'done' ? pr[j.id].stK === 'done' : pr[j.id].stK !== 'done')) && (!q || (j.name || '').toLowerCase().includes(q)));
  const P_ = all.map(j => pr[j.id]), nPole = P_.reduce((t, x) => t + x.ps.length, 0), nDone = P_.reduce((t, x) => t + x.nd, 0), km = P_.reduce((t, x) => t + x.km, 0);
  const cnt = o => all.filter(j => j.office === o).length;
  const opt = (cur, v, label, fn, n) => `<button class="dh-opt ${cur === v ? 'on' : ''}" data-v="${esc(v)}" onclick="${fn}=this.dataset.v;renderHome()"><span>${esc(label)}</span>${n != null ? `<b>${n}</b>` : ''}</button>`;
  let h = `<div class="hero dh-hero"><div class="dh-in">
      <div class="grow"><div class="big">${hr < 12 ? 'สวัสดีตอนเช้า' : hr < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น'}${userName() ? ' ' + esc(userName().split(' ')[0]) : ''}</div>
        <div class="hstats"><span><b>${all.length}</b>งาน</span><span><b>${nPole}</b>เสา</span><span><b class="y">${nDone}</b>เสร็จ</span>${km ? `<span><b>${km < 10 ? km.toFixed(2) : km.toFixed(1)}</b>กม.</span>` : ''}</div></div>
      <div class="seg dh-seg"><button class="${view === 'cards' ? 'on' : ''}" onclick="setHomeView('cards')">${ic('layout-grid', 's')} การ์ด</button><button class="${view === 'map' ? 'on' : ''}" onclick="setHomeView('map')">${ic('map', 's')} แผนที่</button></div>
      <button class="btn" onclick="newJobSheet()">${ic('plus')} สร้างงานสำรวจใหม่</button></div></div>`;
  const filters = `<label class="dh-search">${ic('search', 's')}<input id="dh-q" placeholder="ค้นหาชื่องาน" value="${esc(homeQ)}" oninput="homeQ=this.value;clearTimeout(this._t);this._t=setTimeout(()=>{renderHome().then(()=>{const i=$('#dh-q');i.focus();i.setSelectionRange(i.value.length,i.value.length)})},250)"></label>
    ${offs.length > 1 ? `<div class="dh-lbl">หน่วยงาน</div>${opt(homeOffice, '', 'ทั้งหมด', 'homeOffice', all.length)}${offs.map(o => opt(homeOffice, o, o, 'homeOffice', cnt(o))).join('')}` : ''}
    <div class="dh-lbl">สถานะ</div>${opt(homeStatus, '', 'ทั้งหมด', 'homeStatus')}${opt(homeStatus, 'doing', 'ยังไม่เสร็จ', 'homeStatus')}${opt(homeStatus, 'done', 'เสร็จแล้ว', 'homeStatus')}
    <div class="dh-lbl">ประเภทงาน</div>${opt(homeType, '', 'ทั้งหมด', 'homeType')}${Object.entries(JOB_TYPES).map(([k, T]) => opt(homeType, k, T.name, 'homeType')).join('')}`;
  if (view === 'map') {
    h += `<div class="dh-mapwrap"><div id="hmap"></div><aside class="dh-float"><div class="dh-fhead">${filters}</div>
      <div class="dh-flist">${list.length ? list.map(j => { const x = pr[j.id];
        return `<div class="dh-row" data-id="${j.id}" onclick="openJob(this.dataset.id)" onmouseenter="hmapHi(this.dataset.id)"><i class="dh-bar ${j.type}"></i><div class="grow"><div class="t1">${esc(j.name)}</div>
          <div class="t2">${esc(j.office || '')} · ${x.ps.length} เสา${x.pts.some(p => p.lat != null) ? '' : ' · ยังไม่มีพิกัด'}</div><div class="prog"><i style="width:${x.pct}%"></i></div></div><b class="jpct${x.pct === 100 ? ' full' : ''}" style="font-size:16px">${x.pct}%</b></div>` }).join('')
        : '<div class="empty" style="padding:30px 10px">ไม่มีงานตามตัวกรอง</div>'}</div></aside></div>`;
    $('#view-home').innerHTML = h; drawHomeMap(list, pr); return;
  }
  if (hmap) { hmap.remove(); hmap = null }
  h += `<div class="dh-body"><aside class="dh-side"><div class="dh-sh">ตัวกรองงาน</div>${filters}
      <div class="dh-lbl">อื่น ๆ</div>
      <button class="dh-opt" onclick="showLearn()"><span>${ic('school', 's')} สอนพาทำ</span></button>
      <button class="dh-opt" onclick="openDemo()"><span>${ic('map', 's')} ดูงานตัวอย่าง</span></button>
      <button class="dh-opt" onclick="$('#imp-json').click()"><span>${ic('device-floppy', 's')} นำเข้าไฟล์สำรอง (.json)</span></button>
      <div class="t2" style="margin:16px 4px 0">PEA Survey เวอร์ชัน ${APP_VER}</div>${creditBtn()}
      <input type="file" id="imp-json" accept=".json,application/json" class="hidden" onchange="importJSON(this)"></aside>
    <main class="dh-main">${authBanner()}
      <div class="row" style="margin:4px 2px 12px"><div class="t1 grow" style="font-size:17px">${homeOffice || homeStatus || homeType || q ? 'งานตามตัวกรอง' : 'งานล่าสุด'} <span class="t2">(${list.length})</span></div></div>
      ${list.length ? `<div class="dh-grid">${list.map(jobCard).join('')}</div>` : `<div class="empty">${ic('map-pin')}<div class="t1" style="color:var(--ink)">${all.length ? 'ไม่มีงานตามตัวกรอง' : 'ยังไม่มีงานสำรวจ'}</div>${all.length ? '' : 'กด "สร้างงานสำรวจใหม่" แล้วปักเสาบนแผนที่ได้เลย'}</div>`}
    </main></div>`;
  $('#view-home').innerHTML = h;
}
/* แผนที่รวม: เสาของทุกงาน (จุดเล็ก) + ป้ายชื่องานที่กึ่งกลาง · คลิกป้าย = เปิดงาน */
let _hmMarks = {};
function drawHomeMap(list, pr) {
  if (hmap) { hmap.remove(); hmap = null } _hmMarks = {};
  if (!window.L) { $('#hmap').innerHTML = '<div class="empty">โหลดแผนที่ไม่ได้</div>'; return }
  hmap = L.map('hmap', { zoomControl: false, maxZoom: 21 }).setView([16.6, 104.45], 11);
  L.control.zoom({ position: 'bottomright' }).addTo(hmap);
  baseLayer(baseKey()).addTo(hmap);
  const all = [];
  list.forEach(j => { const x = pr[j.id], g = x.pts.filter(p => p.lat != null); if (!g.length) return;
    g.forEach(p => { all.push([p.lat, p.lng]); if (p.cat === 'pole') L.circleMarker([p.lat, p.lng], { radius: 4, weight: 1.5, color: '#fff', fillColor: p.done ? '#15803d' : '#3b1260', fillOpacity: 1, interactive: false }).addTo(hmap) });
    const c = [g.reduce((t, p) => t + p.lat, 0) / g.length, g.reduce((t, p) => t + p.lng, 0) / g.length];
    const m = L.marker(c, { icon: L.divIcon({ className: '', iconSize: null, iconAnchor: [0, 0], html: `<div class="hm-lab ${j.type}"><b>${esc(j.name)}</b><span>${x.pct}% · ${x.nd}/${x.ps.length} เสา</span></div>` }) }).addTo(hmap);
    m.on('click', () => openJob(j.id)); _hmMarks[j.id] = m });
  if (all.length) hmap.fitBounds(L.latLngBounds(all), { paddingTopLeft: [410, 60], paddingBottomRight: [60, 60], maxZoom: 17 }); /* เว้นที่ให้แผงรายการงานด้านซ้าย */
  setTimeout(() => hmap && hmap.invalidateSize(), 60);
}
function hmapHi(id) { Object.entries(_hmMarks).forEach(([k, m]) => { const el = m.getElement(); if (el) el.firstChild.classList.toggle('hi', k === id) }) }
/* เครดิตผู้พัฒนา — ปุ่มที่หน้าแรกและหน้าตั้งค่า */
const CREDITS = [['นายพชระ ปรีดากรณ์', 'วศก.กฟส.คำชะอี'], ['นายชัยศิริ บุญเชิด', 'วศก.กฟส.ศรีบุญเรือง']];
function creditBtn() { return `<div style="text-align:center;margin-top:8px"><button class="btn sm ghost" style="width:auto;display:inline-flex" onclick="showGuide()">${ic('help-circle', 's')} คู่มือ</button> <button class="btn sm ghost" style="width:auto;display:inline-flex" onclick="showChanges()">${ic('history', 's')} มีอะไรใหม่</button> <button class="btn sm ghost" style="width:auto;display:inline-flex" onclick="showCredits()">${ic('info-circle', 's')} ผู้พัฒนา</button></div>` }
/* มีอะไรใหม่ — ขึ้นเวอร์ชันใหม่ (APP_VER) ต้องเพิ่มรายการบนสุดที่นี่ด้วย · เปิดแอปครั้งแรกหลังอัปเดตเด้งให้เห็นเฉพาะเวอร์ชันที่ยังไม่เคยเห็น */
const CHANGES = [
  ['2.38', '29 ธ.ค. 2569', ['แพ็กเขียนแบบใหม่: แยกชั้น รหัส ข้อความ มุม และตำแหน่งแบบเดียวกับที่คนเขียนผังใน GIS กฟภ. (เสา สาย หม้อแปลง สวิตช์ โคมไฟ โยง ล่อฟ้า กราวด์ เส้น E-service)', 'หน้าส่งออกมี "ตรวจก่อนลง GIS" บอกว่าเสา/สายไหนข้อมูลยังไม่ครบ แตะแล้วไปแก้ได้เลย', 'ตั้งค่าที่ใช้ลง GIS ได้: 22/33 kV, เฟส, ชนิดโคม', 'ตัวเลือกขนาดสายใช้ชื่อตาม GIS — งานใหม่เริ่มที่แรงสูง 50SAC แรงต่ำ 50AW'], [
    ['package-export', 'แพ็กเขียนแบบสำหรับ GIS', 'แยกชั้นและใส่รหัสแบบงานออกแบบจริง ลดงานวาดซ้ำใน GIS'],
    ['circle-check', 'ตรวจก่อนลง GIS', 'บอกเสาและสายที่ข้อมูลยังไม่ครบ แตะแล้วไปแก้ได้เลย']]],
  ['2.37', '29 ธ.ค. 2569', ['แถบโหมดด้านบนบนมือถือเห็นครบทุกปุ่ม ไม่ล้นขอบจอ และข้อความแนะนำไม่โดนปุ่มด้านขวาบัง']],
  ['2.36', '29 ธ.ค. 2569', ['แนวสายวางแบบผัง กฟภ.: เส้นขนานไปข้างแนวเสา ไม่ลากผ่านกลางเสา — แรงสูงห่างเสา 4 ม. แรงต่ำห่างเสา 6 ม. คนละฝั่ง (วัดจากระบบจำหน่ายเดิม) ระยะห่างแต่ละเสายังโชว์เหมือนเดิม', 'เสาต้นเดียวพาดได้ทั้งแรงสูงและแรงต่ำ — เปิดที่ปุ่มชนิดสายในปักด่วน หรือแตะเส้นสายแล้วกด "พาดแรงต่ำบนเสาเดียวกัน"', 'สายขึ้นผิดฝั่งถนน กด "สลับฝั่ง" ที่แถบปักด่วน หรือในหน้าสาย (ทั้งแนว / ตั้งแต่ช่วงนี้ไป)', 'แผนที่โล่งขึ้น: ตัวหนังสือ เสา และสัญลักษณ์เล็กลง ขนาดสายเขียนครั้งเดียวต่อแนว ซูมเข้าใกล้แล้วขนาดเสา/หัวเสาขึ้นให้', 'สวิตช์อยู่บนเส้นสาย หม้อแปลงอยู่ข้างเสา และไฟล์ที่ส่งออกวางแนวสายแบบเดียวกัน'], [
    ['route', 'แนวสายแบบผัง กฟภ.', 'เส้นขนานข้างแนวเสา แรงสูงฝั่งถนน แรงต่ำอีกฝั่ง ระยะเสาโชว์เหมือนเดิม', 'ดูตัวอย่าง', 'openDemo()'],
    ['bolt', 'แรงสูง + แรงต่ำบนเสาเดียวกัน', 'เปิดที่ปุ่มชนิดสายในปักด่วน หรือในหน้าสาย'],
    ['arrows-exchange', 'ปุ่มสลับฝั่ง', 'สายขึ้นผิดฝั่งถนน กดทีเดียวย้ายไปอีกฝั่งทั้งแนว']]],
  ['2.35', '29 ธ.ค. 2569', ['ป้ายกำกับเสาออกแบบใหม่ อ่านชัดขึ้น: เลขเสาอยู่บนแถบสี (น้ำเงิน = ปักใหม่, แดง = รื้อ, ดำ = เสาเดิม) บรรทัดล่างเป็นขนาดเสาและหัวเสา', 'ป้ายหาที่ว่างวางเอง ไม่ทับสาย เสาต้นอื่น หรืออุปกรณ์ — ถ้าต้องวางห่างมีเส้นชี้กลับมาที่เสา ซูมออกจนที่ไม่พอป้ายจะซ่อน ซูมเข้าก็ขึ้น', 'ขนาดสายและระยะช่วงเสาย้ายไปวางข้างเส้น ไม่ทับแนวสาย']],
  ['2.34', '29 ธ.ค. 2569', ['เส้น E-service line (เส้นเชื่อมเสากับหม้อแปลง ล่อฟ้า กราวด์) เปลี่ยนเป็นเส้นประสีม่วง']],
  ['2.33', '29 ธ.ค. 2569', ['เพิ่มโคมไฟ หม้อแปลง ล่อฟ้า กราวด์ ดรอปเอาต์ สวิตช์ ฯลฯ ในรายการติดตั้ง / รื้อถอนแล้ว สัญลักษณ์ขึ้นบนแผนที่ให้เอง ไม่ต้องกดเพิ่มที่ "อุปกรณ์บนเสา" ซ้ำ — งานเก่าก็ขึ้นด้วย', 'แก้ข้อมูลในหน้าเสาแล้ว แผนที่เปลี่ยนตามทันที ไม่ต้องรอปิดหน้าเสา'], [
    ['bolt', 'สัญลักษณ์ขึ้นเอง', 'เพิ่มโคมไฟ หม้อแปลง ล่อฟ้า ในรายการติดตั้ง / รื้อถอน แล้วเห็นบนแผนที่ทันที งานเก่าก็ขึ้นด้วย'],
    ['map', 'งานตัวอย่างใหม่', 'มีครบทั้งแรงสูง หม้อแปลง แรงต่ำ ไฟสาธารณะ เปลี่ยนสาย และรื้อถอน', 'เปิดดู', 'openDemo()'],
    ['school', 'สอนพาทำแบบใหม่', 'แบ่งเป็นบทสั้นๆ ครบทุกฟีเจอร์ เลือกเรียนเฉพาะเรื่องที่อยากรู้ได้', 'เริ่มเรียน', 'showLearn()']]],
  ['2.32', '29 ธ.ค. 2569', ['ใช้บนคอม: กดเมาส์ค้างที่เสาแล้วลากไปวางที่ใหม่ได้เลย เหมือนในมือถือ (คลิกขวายังใช้ได้เหมือนเดิม)']],
  ['2.31', '29 ธ.ค. 2569', ['ดูระบบไฟฟ้าเดิมจาก GIS ซ้อนบนแผนที่ได้ (เสา สาย หม้อแปลง ยึดโยง) — กดปุ่มชั้นแผนที่ทางขวา แล้วเปิด "ระบบไฟฟ้าเดิม (GIS)"', 'สัญลักษณ์บนแผนที่เหมือนงานออกแบบใน GIS: เสา สาย หม้อแปลง ล่อฟ้า ยึดโยง — ติดตั้งน้ำเงิน รื้อแดง เปลี่ยนสายเขียว พร้อมขนาดสายตามแนวสาย', 'สัญลักษณ์อุปกรณ์วาดใหม่ตามแบบใน GIS — หม้อแปลง ล่อฟ้า กราวด์ โคมไฟ ดรอปเอาต์ และเส้น E-service line (เส้นทึบ = ต่อแรงสูง, เส้นประ = ต่อแรงต่ำ)', 'เสาที่เทโคนมีกรอบสี่เหลี่ยมสีม่วงรอบเสา — กดปุ่ม "เทโคนเสา" ในหน้าเสา เลือกดินปกติ / ดินแข็ง / หิน แอปใส่ชุดพัสดุให้ตามขนาดเสา', 'แผนที่เริ่มต้นเปลี่ยนเป็นภาพถ่าย กฟภ. ตัวเดียวกับใน GIS — อยากได้ภาพใหม่กว่า เลือก "ดาวเทียม Esri" ที่ปุ่มชั้นแผนที่', 'ใช้นอกสำนักงานได้ในเขต อ.คำชะอี หนองสูง ดงหลวง (ต้องเข้าสู่ระบบ) และกดเก็บพื้นที่งานไว้ใช้ตอนไม่มีเน็ตได้']],
  ['2.30', '18 ธ.ค. 2569', ['ปักด่วน: ตั้งระยะห่างเสาได้ (ปุ่ม "ระยะอิสระ" ที่แถบล่าง) เช่น 40 ม. แล้วแตะแผนที่ไปทางที่จะเดินสาย แอปปักเสาทุก 40 ม. ให้เอง — ทางตรงยาวๆ แตะไกลทีเดียวได้หลายต้น กดย้อนกลับทีเดียวยกเลิกทั้งชุด']],
  ['2.29', '17 ธ.ค. 2569', ['กดค้างที่เสาแล้วเห็นชัดขึ้น: เสาลอยขึ้นจากพื้น มีเงาใต้เสา เด้งขึ้นลงเบาๆ และมือถือสั่นตอนยก', 'ปุ่ม ลบเสา / ยกเลิก ตอนยกเสา (และยกเลิกตอนลากสาย / ตั้งทิศโยง) เป็นปุ่มใหญ่ กดง่ายขึ้น', 'แถบเลือกขนาดเสาเลื่อนลงมาชิดปุ่ม เสาตรงที่ยืน กดด้วยนิ้วโป้งง่ายขึ้น']],
  ['2.28', '17 ธ.ค. 2569', ['เอาปุ่มกล้องบนแผนที่ (ข้าง "ต่อจาก P-xx") ออก — ถ้าจะแนบรูป ยังทำได้ที่หน้าเสา หัวข้อ "รูปหน้างาน"']],
  ['2.27', '17 ธ.ค. 2569', ['คู่มือการใช้งาน อธิบายทุกปุ่มในแอป — ปุ่ม "คู่มือ" หน้าแรก / ตั้งค่า และปุ่ม ? บนแผนที่',
    'โหมด "สอนพาทำ" พาปักเสา แก้หน้าเสา ดู BOM และส่งออกทีละขั้นในงานฝึก ไม่กระทบงานจริง']],
  ['2.26', '14 ธ.ค. 2569', ['ตั้งชนิดสายครั้งเดียวที่แถบปักด่วน (ปุ่ม 3-50AW) ช่วงที่ปักต่อจากนี้ใช้สายนี้ — เปลี่ยนช่วงที่ปักไปแล้วพร้อมกันได้',
    'ปุ่มกล้องข้าง "ต่อจาก P-xx" ถ่ายแล้วแนบรูปกับเสาต้นนั้นเลย ไม่ต้องเปิดหน้าเสา', 'สร้างงานใหม่ไม่ต้องพิมพ์ชื่อ — เว้นว่างไว้ แอปตั้งชื่อจากวันที่ให้ (แก้ทีหลังได้)']],
  ['2.25', '14 ธ.ค. 2569', ['กดค้างที่เสาบนแผนที่ แล้วลากไปวางที่ใหม่ได้เลย (หรือแตะตำแหน่งใหม่) — ย้ายผิดกด "เลิกทำ" ได้ · มีปุ่มลบให้ตรงนั้นด้วย',
    'หน้าเสาสั้นลง: ปุ่ม "เหมือนต้นก่อน" / สูตรด่วน ขึ้นมาอยู่ใต้ขนาดเสา ส่วนคำแนะนำมาตรฐานพับเหลือบรรทัดเดียว แตะเพื่อดู']],
  ['2.24', '14 ธ.ค. 2569', ['แจ้งเตือนอัปเดตใหม่ตอนเปิดแอป และปุ่ม "มีอะไรใหม่" ที่หน้าแรก ดูย้อนหลังได้']],
  ['2.23', '14 ธ.ค. 2569', ['เปิดงานขยายเขตแล้วเข้าโหมดปักด่วนทันที', 'จอไม่ดับเองระหว่างเปิดงาน GPS ไม่หลุด', 'ซูมออกก็ยังเห็นขนาดเสาบนป้าย', 'ปุ่มเลือกขนาดเสาย้ายลงมาล่างจอ กดด้วยนิ้วโป้งได้',
    'GPS ยังไม่แม่น ไม่ต้องกดยืนยันแล้ว — ปุ่มโชว์ความแม่นยำ แล้วปักให้เองเมื่อแม่นพอ (กดซ้ำ = ปักเลย)']],
  ['2.22', '14 ธ.ค. 2569', ['โหมดใหม่ "ปักด่วน" (งานขยายเขต): เลือกขนาดเสา แตะแผนที่ปักไปเรื่อยๆ ต่อสายให้เอง ไม่ต้องกรอกอะไร — อุปกรณ์ค่อยเติมทีหลัง', 'ระยะแต่ละช่วงเสาโชว์บนเส้นสายตลอด']],
  ['2.21', '2 ธ.ค. 2569', ['จอคอม: แผนที่อยู่ซ้าย แผงข้อมูลอยู่ขวา', 'หน้าแรกดูงานแบบการ์ดหรือแผนที่ พร้อมตัวกรอง']],
  ['2.19', '2 ธ.ค. 2569', ['การ์ดงานโชว์ความคืบหน้า', 'เข้าสู่ระบบด้วยชื่อผู้ใช้ สมัครแล้วใช้ได้ทันที']],
  ['2.16', '1 ธ.ค. 2569', ['ปุ่มย้อนกลับ (เลิกทำ) ได้ทุกการกดในงาน']]
];
const verGt = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return (x[0] - y[0] || x[1] - y[1]) > 0 };
function showChanges(since) {
  const list = since ? CHANGES.filter(c => verGt(c[0], since)) : CHANGES;
  const ul = its => `<ul class="nw-ul">${its.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, [v0, d0, its0, hi] = CHANGES[0], old = list.slice(1);
  /* ล่าสุด = แถบหัว + จุดเด่น (ตัวที่ 4 ของแถว CHANGES: ไอคอน, หัวข้อ, คำอธิบาย, ปุ่ม, คำสั่ง) · เวอร์ชันก่อนหน้าพับไว้ */
  sheet(head(since ? 'อัปเดตใหม่' : 'มีอะไรใหม่') + `<div class="nw-hero"><b>${v0}</b><span>เวอร์ชันล่าสุด<br>${d0}</span></div>`
    + (hi ? hi.map(([i, t, s, b, go]) => `<div class="nw-row"><span class="li">${ic(i)}</span><div class="grow"><div class="t1">${esc(t)}</div><div class="t2">${esc(s)}</div></div>${b ? `<button class="btn sm tonal" onclick="closeAllSheets();${go}">${b}</button>` : ''}</div>`).join('') : ul(its0))
    + (hi ? `<details class="fold" style="margin-top:12px"><summary>รายละเอียด${ic('chevron-down', 's chev')}</summary>${ul(its0)}</details>` : '')
    + (old.length ? `<div class="lbl">${since ? 'ที่ยังไม่ได้อ่านก่อนหน้านี้' : 'เวอร์ชันก่อนหน้า'}</div>` : '') + old.map(([v, d, its]) => `<details class="fold"><summary>${v} <span class="t2">${d}</span>${ic('chevron-down', 's chev')}</summary>${ul(its)}</details>`).join('')
    + `<div class="stickbar"><button class="btn accent" onclick="closeSheet()">${ic('check')} รับทราบ</button></div>`);
  localStorage.setItem('pea2-seen', CHANGES[0][0]);
}
function checkChanges() { /* คนใช้อยู่แล้วแต่ยังไม่มีค่าจำ (ก่อนมีระบบนี้) → นับว่าเห็นถึง 2.21 · ติดตั้งใหม่ → ไม่ต้องเด้ง */
  const seen = localStorage.getItem('pea2-seen') || (userName() || localStorage.getItem('pea2-office') ? '2.21' : '');
  if (!seen) { localStorage.setItem('pea2-seen', CHANGES[0][0]); if (!job && !_sheetStack.length) offerTour(); return }
  if (verGt(CHANGES[0][0], seen) && !_sheetStack.length) showChanges(seen); /* มีหน้าอื่นเปิดอยู่ → ไว้เด้งครั้งหน้า */
}
function showCredits() {
  sheet(head('ผู้พัฒนา') + `<div class="t2" style="text-align:center;margin-bottom:12px">PEA Survey เวอร์ชัน ${APP_VER}</div>
    ${CREDITS.map(([n, r]) => `<div class="card" style="text-align:center"><div class="t1" style="font-size:18px">${n}</div><div class="t2">${r}</div></div>`).join('')}
    <button class="btn accent" onclick="closeSheet()">ปิด</button>`);
}
function authBanner() {
  if (!window.CLOUD || !CLOUD.enabled) return `<div class="card outline row" style="margin-bottom:12px">${ic('cloud-off')}<div class="grow t2">โหมดในเครื่อง — ข้อมูลอยู่ในมือถือเครื่องนี้ (ยังไม่ได้เชื่อมฐานข้อมูลออนไลน์)</div></div>`;
  const pf = profile();
  if (!pf) return `<div class="card row" style="margin-bottom:12px">${ic('cloud')}<div class="grow"><div class="t1">เข้าสู่ระบบเพื่อซิงก์งานกับทีม</div><div class="t2">ยังใช้งานในเครื่องได้ตามปกติ</div></div><button class="btn sm" onclick="openAuth('login')">เข้าสู่ระบบ</button></div>`;
  if (!pf.approved) return `<div class="card row" style="margin-bottom:12px;background:var(--red-c)">${ic('alert-triangle')}<div class="grow"><div class="t1">บัญชีถูกระงับ</div><div class="t2">${esc(pf.email || '')} · ติดต่อผู้ดูแล — ระหว่างนี้งานจะเก็บในเครื่องก่อน</div></div><button class="btn sm ghost" onclick="CLOUD.refreshProfile().then(renderHome)">${ic('refresh', 's')}</button></div>`;
  return `<div class="card row" style="margin-bottom:12px">${ic('cloud')}<div class="grow"><div class="t1">${pf.is_admin ? 'ผู้ดูแล — เห็นงานทุกหน่วยงาน' : 'ซิงก์กับทีม ' + esc(pf.office)}</div><div class="t2">${esc(CLOUD.status())}</div></div><button class="btn sm tonal" onclick="syncNow()">${ic('refresh', 's')} ซิงก์</button></div>`;
}
async function syncNow() { toast('กำลังซิงก์…'); await CLOUD.syncAll(); toast(CLOUD.status()); if (!job) renderHome() }
function newJobSheet() {
  let type = 'expand';
  const el = sheet(head('สร้างงานสำรวจใหม่') + `
    <div class="lbl">ชื่องาน <span class="t2">(เว้นว่างได้ — ตั้งจากวันที่ให้ แก้ทีหลังได้)</span></div><input id="nj-name" placeholder="เช่น ขยายเขต บ้านหนองแวง ม.5">
    <div class="lbl">ประเภทงาน</div><div id="nj-types"></div>
    <div class="lbl">หน่วยงาน</div>${officeSelect('nj-off')}
    <button class="btn" id="nj-ok">${ic('map')} สร้างงาน แล้วเปิดแผนที่</button>`);
  const draw = () => { el.querySelector('#nj-types').innerHTML = Object.entries(JOB_TYPES).map(([k, T]) =>
    `<div class="card tap job ${k === type ? '' : 'outline'}" data-k="${k}" style="${k === type ? 'outline:2px solid var(--primary)' : ''}"><div class="row"><div class="ji ${k}">${ic(T.icon)}</div><div class="grow"><div class="t1">${T.name}</div><div class="t2">${T.desc}</div></div>${k === type ? ic('circle-check') : ''}</div></div>`).join('');
    el.querySelectorAll('#nj-types .card').forEach(c => c.onclick = () => { type = c.dataset.k; draw() }) };
  draw(); /* ไม่โฟกัสช่องชื่อเอง — คีย์บอร์ดมือถือเด้งบังตัวเลือก */
  el.querySelector('#nj-ok').onclick = async () => {
    const d = new Date(), name = el.querySelector('#nj-name').value.trim()
      || JOB_TYPES[type].name + ' ' + d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) + ' ' + d.toTimeString().slice(0, 5);
    const office = el.querySelector('#nj-off').value; localStorage.setItem('pea2-office', office);
    const j = { id: uid(), name, type, office, created: Date.now(), updatedAt: Date.now(), by: userName(), points: [], spans: [], presets: [] };
    migrateJob(j); await dbPut(j); if (window.CLOUD) CLOUD.queue(j); closeAllSheets(); openJob(j.id);
  };
}
async function jobMenu(id) {
  const all = await dbAll(), j = all.find(x => x.id === id); if (!j) return;
  const el = sheet(head(esc(j.name)) + `
    <button class="btn tonal" id="jm-ren">${ic('pencil')} เปลี่ยนชื่องาน</button>
    <button class="btn tonal" id="jm-dup">${ic('copy')} ทำสำเนางาน</button>
    <button class="btn danger" id="jm-del">${ic('trash')} ลบงาน</button>`);
  el.querySelector('#jm-ren').onclick = async () => { const n = await askText('ชื่องาน', j.name); if (n) { j.name = n; j.updatedAt = Date.now(); await dbPut(j); if (window.CLOUD) CLOUD.queue(j); closeAllSheets(); renderHome() } };
  el.querySelector('#jm-dup').onclick = async () => { const c = JSON.parse(JSON.stringify(j)), map = {};
    c.id = uid(); c.name += ' (สำเนา)'; c.created = c.updatedAt = Date.now(); delete c._remote; delete c._pushedAt; delete c._pulledAt;
    c.points.forEach(p => { const n = uid(); map[p.id] = n; p.id = n; p.photoPaths = [] }); c.spans.forEach(s => { const n = uid(); map[s.id] = n; s.id = n; s.a = map[s.a]; s.b = map[s.b] }); WR.reFlip(c, map);
    await dbPut(c); if (window.CLOUD) CLOUD.queue(c); closeAllSheets(); renderHome(); toast('ทำสำเนาแล้ว') };
  el.querySelector('#jm-del').onclick = async () => {
    if (!await ask('ลบงาน "' + j.name + '" ? จุดสำรวจและรูปในงานนี้จะหายไป', 'ลบงาน', true)) return;
    j.del = true; j.updatedAt = Date.now(); await dbPut(j); if (window.CLOUD) CLOUD.queue(j); closeAllSheets(); renderHome();
    toast('ลบงานแล้ว', async () => { j.del = false; j.updatedAt = Date.now(); await dbPut(j); if (window.CLOUD) CLOUD.queue(j); renderHome() });
  };
}

/* ---------- MAP ---------- */
let map = null, baseLayers = {}, featLayer = null, meLayer = null, gpsWatch = null, lastFix = null, fitted = null, _hlSpan = null;
function initMap() {
  if (map || !window.L) return;
  map = L.map('map', { zoomControl: false, maxZoom: 21, attributionControl: true }).setView([16.6, 104.45], 13);
  Object.keys(BASES).forEach(k => baseLayers[k] = baseLayer(k)); /* แผนที่ฐาน + ชั้น GIS อยู่ใน gismap.js */
  baseLayers[baseKey()].addTo(map); gisInit(map);
  featLayer = L.layerGroup().addTo(map); meLayer = L.layerGroup().addTo(map);
  map.on('click', e => onMapTap(e.latlng));
  const lz = () => { $('#map').classList.toggle('lowzoom', map.getZoom() < 19); $('#map').dataset.far = map.getZoom() < 16 ? 2 : map.getZoom() < 18 ? 1 : 0; if (job && mapVis()) drawFeatures() }; /* ซูมออก: ป้ายเหลือแค่เลขเสา · จัดที่วางใหม่ทุกครั้งที่ซูม */
  map.on('zoomend', lz); lz();
}
function setBase(k) { Object.values(baseLayers).forEach(l => map.removeLayer(l)); baseLayers[k].addTo(map); localStorage.setItem(BASE_KEY, k); renderMapUI() }
function renderMap() {
  if (!window.L) { $('#map-ui').innerHTML = `<div class="empty" style="position:absolute;inset:0;background:var(--bg);padding-top:120px">${ic('cloud-off')}<div>โหลดแผนที่ไม่ได้ (ต้องเปิดแอปตอนมีเน็ตอย่างน้อย 1 ครั้ง)<br>ใช้แท็บ "รายการเสา" เพิ่มเสาด้วย GPS ได้</div></div>`; return }
  initMap(); setTimeout(() => map.invalidateSize(), 60);
  drawFeatures(); renderMapUI();
  if (fitted !== job.id) { fitted = job.id; const pts = job.points.filter(p => !p.del && p.lat != null);
    if (pts.length) fitAll(18);
    else if (lastFix) map.setView([lastFix.lat, lastFix.lng], 18); }
}
function workOf(p) {
  const its = p.items || [], g = [...(p.guys || []), ...(p.equip || [])];
  return { c: its.some(i => i.st === 'cons' && i.qty) || g.some(x => x.st === 'cons') || !!p.struct, r: its.some(i => i.st !== 'cons' && i.qty) || g.some(x => x.st === 'rem') || !!p.structRm };
}
/* เทโคนเสา: ดูจากชุด SET ในรายการติดตั้ง (ไม่มีช่องข้อมูลแยก — BOM/ซิงก์/ย้อนกลับจึงตรงกันเสมอ)
   CONC = คอนกรีตหุ้มโคนเสา Assembly 8201 [ดินปกติ, ดินแข็ง, หิน] ตามขนาดเสา · 14211-14213 = POLE FOUNDATION (CONCRETE) ก็นับว่าเทโคน */
const CONC = { '8': ['14214', '14215', '14216'], '9': ['14217', '14218', '14219'], '12': ['14230', '14231', '14232'], '12.2': ['14236', '14237', '14238'], '14': ['14233', '14234', '14235'], '14.3': ['14239', '14240', '14241'] };
const SOIL = ['ดินปกติ', 'ดินแข็ง', 'หิน'], CONC_ALL = new Set([...Object.values(CONC).flat(), '14211', '14212', '14213']);
const concItem = p => (p.items || []).find(i => i.t === 's' && i.st === 'cons' && i.qty > 0 && CONC_ALL.has(i.code));
const concSoil = p => { const i = concItem(p); return i ? Object.values(CONC).map(a => a.indexOf(i.code)).find(x => x >= 0) ?? -1 : -1 }; /* -1 = ไม่ได้เท หรือเป็นชุดที่ไม่แยกชนิดดิน */
function putConc(p, soil) { /* soil null = เอาออก · คืน false ถ้าไม่มีชุดของเสาขนาดนี้ */
  const a = CONC[p.height || '12.2']; if (soil != null && !a) { toast('ไม่มีชุดเทโคนของเสา ' + p.height + ' ม. — ถ้าต้องเท ให้เพิ่มเองที่ "ติดตั้ง"'); return false }
  p.items = (p.items || []).filter(i => !(i.t === 's' && i.st === 'cons' && CONC_ALL.has(i.code))); if (soil != null) p.items.push(mkItem('s', a[soil], 'cons', 1)); return true;
}
function setConc(soil) { const p = cur(); if (!putConc(p, soil)) return; SFX.pick(); save(p); renderPole(); drawFeatures(); if (soil != null && !p.height) toast('ยังไม่ได้ระบุขนาดเสา — ใช้ชุดของเสา 12.2 ม. ไว้ก่อน') }
function concHTML(p) { const it = concItem(p), s = concSoil(p); if (p.kind === 'remove' && !it) return '';
  return `<div class="chips" style="margin-bottom:12px"><button class="chip conc ${it ? 'on' : ''}" aria-pressed="${!!it}" onclick="setConc(${it ? 'null' : 0})">${ic(it ? 'square-check' : 'square', 's')} เทโคนเสา</button>
    ${it ? SOIL.map((n, i) => `<button class="chip ${s === i ? 'on' : ''}" onclick="setConc(${i})">${n}</button>`).join('') : ''}</div>` }
function poleStyle(p) { // แบบผัง กฟภ.: เสาใหม่ = สี่เหลี่ยมทึบน้ำเงิน, รื้อ = สี่เหลี่ยมขอบแดง, เดิม = สี่เหลี่ยมขาว
  if (p.kind === 'new') return { bg: GCOL.cons, bd: '#000', w: 2 };
  if (p.kind === 'remove') return { bg: '#fff', bd: GCOL.rem, w: 2.5 };
  if (!isIns()) return { bg: '#fff', bd: '#111', w: 1.5 }; /* เสาเดิมแบบ GIS — ขอบสีบอกงานใช้เฉพาะงานลูกถ้วย */
  const w = workOf(p); return { bg: '#fff', bd: w.c && w.r ? COLOR.both : w.c ? COLOR.cons : w.r ? COLOR.rem : '#26232e', w: w.c || w.r ? 3 : 2 };
}
/* มุมหมุนสัญลักษณ์เสาให้ขนานแนวสายแบบ GIS (−45..45°) */
function poleRot(p, ss) {
  const s = ss.find(x => x.a === p.id || x.b === p.id); if (!s) return 0; const o = P(s.a === p.id ? s.b : s.a); if (!o || o.lat == null) return 0;
  const r = ((GEO.bearing(p, o) % 90) + 90) % 90; return Math.round(r > 45 ? r - 90 : r);
}
function drawFeatures() {
  if (!map) return; featLayer.clearLayers(); LAB.reset(); const ss = spans();
  /* แนวสายแบบ กฟภ. (wires.js): เส้นขนานข้างแนวเสา แรงสูงฝั่งหนึ่ง แรงต่ำอีกฝั่ง · ระยะช่วงเสายังวัดเสาถึงเสา เขียนไว้กลางระหว่างเสา */
  const mpp = 156543.034 * Math.cos((ss.length && P(ss[0].a).lat || 16.5) * Math.PI / 180) / 2 ** map.getZoom(), W = WR.solve(mpp, map.getZoom()), seen = new Set(); W.ppm = 1 / mpp / (map.getZoom() < 18 ? .6 : 1); /* .6 = ย่ออุปกรณ์ตอนซูมออก (CSS data-far=1) */
  ss.forEach(s => {
    const a = P(s.a), b = P(s.b), w = W.line[s.id]; if (!w) return;
    const ends = w.map(q => [q.lat, q.lng]), mid = [(ends[0][0] + ends[1][0]) / 2, (ends[0][1] + ends[1][1]) / 2], axis = [(a.lat + b.lat) / 2, (a.lng + b.lng) / 2], ex = !GCOL[s.st] || s.st === 'exist', wt = s === _hlSpan ? 6 : ex ? 1.6 : 2.2;
    L.polyline(ends, { color: '#fff', weight: wt + 1.8, opacity: .5, interactive: false, lineCap: 'butt' }).addTo(featLayer);
    const ln = L.polyline(ends, { color: GCOL[s.st] || GCOL.exist, weight: wt, dashArray: s.volt === 'LV' ? '9 4' : '18 4 3 4', lineCap: 'butt' }).addTo(featLayer); /* แรงสูง = ขีด-จุด, แรงต่ำ = ขีด */
    L.polyline(ends, { weight: 18, opacity: 0 }).on('click', e => { L.DomEvent.stopPropagation(e); onSpanTap(s.id) }).addTo(featLayer); /* เส้นบาง — เผื่อที่แตะด้วยนิ้ว */
    LAB.seg(ends[0], ends[1]);
    const tx = (at, cls, html) => L.marker(at, { interactive: false, keyboard: false, zIndexOffset: -600, icon: L.divIcon({ className: 'wlab ' + cls, iconSize: [0, 0], html }) }).addTo(featLayer);
    const wl = (txt, col, row) => LAB.wire(ends[0], ends[1], tx(mid, '', `<span style="color:${col}">${txt}</span>`), axis, row);
    if (s.st === 'both') { wl(`${s.phases}-${esc(s.wire)}(IN)`, '#1f7a00', 0); wl(`${s.remPhases || s.phases}-${esc(s.remWire || s.wire)}(RM)`, GCOL.rem, 1) } else wl(esc(spanLabel(s)), GCOL[s.st] || GCOL.exist, 0);
    const pk = [s.a, s.b].sort().join(); if (!seen.has(pk)) { seen.add(pk); LAB.dist([a.lat, a.lng], [b.lat, b.lng], tx(axis, 'keep', `<span><em>${spanLen(s)} ม.</em></span>`)) } /* แรงสูง+แรงต่ำเสาคู่เดียวกัน = ระยะเดียว */
    ln.bindTooltip(esc(spanLabel(s)) + ' · ' + spanLen(s) + ' ม.', { sticky: true });
    ln.on('click', e => { L.DomEvent.stopPropagation(e); onSpanTap(s.id) });
  });
  if (isIns()) { const rt = poles().filter(p => p.lat != null).sort((a, b) => a.no - b.no).map(p => [p.lat, p.lng]); /* เส้นประเรียงตามลำดับเสา แบบแอปลูกถ้วย */
    if (rt.length > 1) L.polyline(rt, { color: '#f59e0b', weight: 2.5, dashArray: '6 6', interactive: false }).addTo(featLayer); rt.forEach((x, i) => { if (i) LAB.seg(rt[i - 1], x) }) }
  poles().forEach(p => { if (p.lat == null) return;
    const gs = []; (p.guys || []).forEach(g => { const m = gs.find(x => x.st === g.st && (x.kind === 'lv') === (g.kind === 'lv') && Math.abs(((x.brg - g.brg + 540) % 360) - 180) < 12); m ? m.n++ : gs.push({ st: g.st, kind: g.kind, brg: g.brg, n: 1 }) });
    gs.forEach(g => { LAB.ray(p, 0, 0, 23 * Math.sin(g.brg * Math.PI / 180), -23 * Math.cos(g.brg * Math.PI / 180)); /* สัญลักษณ์โยงแบบ GIS: ขีดจากเสาไปทางที่ดึง ปลายโค้ง = แรงสูง, ขีดขวาง = แรงต่ำ · จำนวนขีดซ้อน = จำนวนเส้นที่ดึงทางเดียวกัน (GIS มีถึง 3) */
      const col = GCOL[g.st] || GCOL.exist, k = Math.min(g.n, 3), gd = `<path d="M32 32V4${Array.from({ length: k }, (_, i) => g.kind === 'lv' ? `M24 ${4 + i * 4}H40` : `M22 ${8.5 + i * 4}Q32 ${-.5 + i * 4} 42 ${8.5 + i * 4}`).join('')}"/>`;
      L.marker([p.lat, p.lng], { interactive: false, zIndexOffset: -500, icon: L.divIcon({ className: '', iconSize: [46, 46], iconAnchor: [23, 23],
        html: `<svg width="46" height="46" viewBox="0 0 64 64" style="transform:rotate(${g.brg}deg);overflow:visible"><g fill="none" stroke="#fff" stroke-width="5" opacity=".85">${gd}</g><g fill="none" stroke="${col}" stroke-width="2">${gd}</g></svg>` }) }).addTo(featLayer);
    });
    LAB.box(p, 0, 0, concItem(p) ? 26 : 17, concItem(p) ? 26 : 17);
    const ed = equipDraw(p, ss, W); if (ed) ed.obs.forEach(o => o.length > 4 ? LAB.ray(p, ...o) : LAB.box(p, ...o, true));
    if (ed) L.marker([p.lat, p.lng], { interactive: false, keyboard: false, zIndexOffset: -400, icon: L.divIcon({ className: 'eqm', iconSize: [2, 2], iconAnchor: [1, 1], html: ed.svg }) }).addTo(featLayer);
  });
  job.points.filter(p => !p.del && p.lat != null).forEach(p => {
    let icon;
    if (p.cat === 'pole') { const s = poleStyle(p), act = job.activeId === p.id || linkFrom === p.id;
      const dr = p.id === _dropId && Date.now() - _dropAt < 1200; if (dr) _dropId = null; /* เล่นครั้งเดียว ไม่เล่นซ้ำตอนวาดใหม่ */
      const rt = poleRot(p, ss);
      icon = L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: [14, 14], /* ตัวเสาเล็กแต่พื้นที่แตะกว้าง */
        html: `${dr ? '<div class="pm-ripple"></div>' : ''}<div class="pm-icon ${concItem(p) ? 'conc' : ''} ${act ? 'active' : ''} ${p.done ? 'done' : ''} ${dr ? 'drop' : ''}" style="--r:${rt}deg;rotate:${rt}deg;width:12px;height:12px;margin:8px;background:${s.bg};border-color:${s.bd};border-width:${s.w}px"></div>` });
    } else icon = L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15], html: `<div class="mk-icon">${ic((MARKS[p.cat] || MARKS.note).i, 's')}</div>` });
    const m = L.marker([p.lat, p.lng], { icon, draggable: p.id === moveId }).addTo(featLayer);
    if (p.id === moveId) { m.getElement().classList.add('held'); _heldM = m }
    m.getElement().addEventListener('pointerdown', e => mouseHold(e, p.id));
    m.on('contextmenu', e => { L.DomEvent.stop(e); holdPoint(p.id) }); /* กดค้าง (Leaflet จำลองให้บน iPhone) */
    m.on('dragend', () => movePoint(P(p.id), m.getLatLng()));
    if (p.cat === 'pole') { const lb = LAB.pole(p, job.activeId === p.id || linkFrom === p.id || moveId === p.id); m.on('move', () => lb.setLatLng(m.getLatLng())) }
    m.on('click', e => { L.DomEvent.stopPropagation(e); onPointTap(p.id) });
    if (p.cat !== 'pole') LAB.box(p, 0, 0, 24, 24);
  });
  LAB.layout();
}
const MODES = [['quick', 'bolt', 'ปักด่วน'], ['select', 'pointer', 'เลือก'], ['place', 'map-pin', 'วางเสา'], ['link', 'route', 'ลากสาย'], ['mark', 'tree', 'หมุดอื่น']];
const QH = () => localStorage.getItem('pea2-qh') || '12'; /* ขนาดเสาที่เลือกไว้ในปักด่วน — ใช้เป็นค่าตั้งต้นเสาใหม่ด้วย */
function setQH(h) { localStorage.setItem('pea2-qh', h); SFX.pick(); renderMapUI() }
/* ระยะห่างเสาคงที่ในปักด่วน (0 = อิสระ) — แตะแผนที่แล้วปักทุก D ม. จากต้นที่ต่อไปทางจุดที่แตะ */
const QS = () => +localStorage.getItem('pea2-qs') || 0;
function spacingSheet() { const d = QS();
  sheet(head('ระยะห่างเสา') + `<div class="t2" style="margin-bottom:10px">ตั้งระยะแล้วแตะแผนที่ไปทางที่จะเดินสาย แอปจะปักเสาทุกๆ ระยะนี้จากต้นที่ต่อให้เอง แตะไกล = ปักหลายต้นทีเดียว</div>
    <div class="chips" style="margin-bottom:12px">${[0, 30, 35, 40, 45, 50].map(m => `<button class="chip ${d === m ? 'on' : ''}" onclick="setQS(${m})">${m ? m + ' ม.' : 'อิสระ (ตามที่แตะ)'}</button>`).join('')}</div>
    <div class="t1">กำหนดเอง (เมตร)</div><div style="display:flex;gap:8px;margin:6px 0 14px"><input id="qs-in" type="number" inputmode="numeric" min="5" max="200" value="${d || ''}" style="flex:1"><button class="btn accent" style="width:auto" onclick="setQS(+$('#qs-in').value)">${ic('check')} ใช้</button></div>`) }
function setQS(m) { if (m && (m < 5 || m > 200)) return toast('ใส่ระยะ 5–200 ม.'); localStorage.setItem('pea2-qs', m || ''); SFX.pick(); closeSheet(); renderMapUI(); toast(m ? 'ปักทุก ' + m + ' ม. จากต้นที่ต่อ' : 'ปักตรงจุดที่แตะ') }
/* ปักหลายต้นห่างเท่ากันจากต้นที่ต่อไปทาง ll · จำนวน = ระยะที่แตะ / D ปัดเศษ · save ครั้งเดียว = ย้อนกลับทีเดียวทั้งชุด */
function quickSpaced(ll, D) {
  const from = P(job.activeId), n = Math.max(1, Math.round(GEO.dist(from, ll) / D)), brg = GEO.bearing(from, ll);
  if (n > 50) return toast('ไกลเกินไป ' + n + ' ต้น — แตะใกล้ขึ้น (ไม่เกิน 50 ต้นต่อครั้ง)');
  const made = [];
  for (let i = 1; i <= n; i++) { const p = newPoint('pole', GEO.dest(from, brg, D * i), 'map'); autoSpan(p); insDefaults(p); made.push(p) }
  save(made[n - 1]); SFX.drop(); drawFeatures(); renderMapUI();
  if (n === 1) return quickToast(made[0]);
  toast('ปัก ' + made[0].label + '–' + made[n - 1].label + ' (' + n + ' ต้น) · ห่าง ' + D + ' ม.', undoLast);
}
/* สายที่จะพาด: ตั้งครั้งเดียวจากแถบปักด่วน — ช่วงที่ปักต่อจากนี้ใช้ค่านี้ (job.defWire) */
function wireSheet() { sheet('<div id="wire-sheet"></div>'); renderWire() }
function renderWire() { const d = job.defWire, h = $('#wire-sheet'), n = spans().length; if (!h) return;
  h.innerHTML = head('สายที่จะพาด') + `<div class="seg" style="margin-bottom:12px">${[['MV', 'แรงสูง 22/33kV'], ['LV', 'แรงต่ำ']].map(([k, t]) => `<button class="${d.volt === k ? 'on' : ''}" onclick="setDefWire('volt','${k}')">${t}</button>`).join('')}</div>
    <div class="chips" style="margin-bottom:12px">${WIRES[d.volt].map(w => `<button class="chip ${d.wire === w ? 'on' : ''}" onclick="setDefWire('wire','${w}')">${w}</button>`).join('')}</div>
    <div class="t1">จำนวนเส้น</div><div class="seg" style="margin:6px 0 14px">${[1, 2, 3, 4].map(k => `<button class="${d.phases === k ? 'on' : ''}" onclick="setDefWire('phases',${k})">${k}</button>`).join('')}</div>
    ${d.volt === 'MV' ? `<div class="card" style="margin-bottom:12px"><div class="row"><div class="grow"><div class="t1">พาดแรงต่ำบนเสาเดียวกันด้วย</div><div class="t2">แรงสูงอยู่ฝั่งหนึ่งของเสา แรงต่ำอีกฝั่ง แบบผัง กฟภ.</div></div>
      <button class="x" style="color:${d.lv ? 'var(--primary)' : 'var(--muted)'}" onclick="setDefLv()" aria-label="พาดแรงต่ำด้วย">${ic(d.lv ? 'square-check' : 'square', 'l')}</button></div>
      ${d.lv ? `<div class="chips" style="margin-top:8px">${WIRES.LV.map(w => `<button class="chip ${d.lv.wire === w ? 'on' : ''}" onclick="setDefLv('wire','${w}')">${w}</button>`).join('')}</div><div class="seg" style="margin-top:8px">${[1, 2, 3, 4].map(k => `<button class="${d.lv.phases === k ? 'on' : ''}" onclick="setDefLv('phases',${k})">${k}</button>`).join('')}</div>` : ''}</div>` : ''}
    ${n ? `<button class="btn tonal" onclick="wireAll()">${ic('route', 's')} ใช้กับ ${n} ช่วงที่ปักไปแล้วด้วย</button>` : ''}
    <button class="btn accent" onclick="closeSheet()">${ic('check')} ตกลง</button>` }
function setDefWire(k, v) { const d = job.defWire; d[k] = v; if (k === 'volt') d.wire = WIRES[v][0]; if (k !== 'phases') d.code = ''; SFX.pick(); save(); renderWire(); renderMapUI() }
function setDefLv(k, v) { const d = job.defWire; if (!k) { if (d.lv) delete d.lv; else d.lv = { wire: '50AW', phases: 4 } } else d.lv[k] = v; SFX.pick(); save(); renderWire(); renderMapUI() }
function wireAll() { const d = job.defWire; if (d.lv && d.volt === 'MV') spans().forEach(s => { if (s.volt === 'MV') { const t = WR.pair(s); if (t) { Object.assign(t, { wire: d.lv.wire, phases: d.lv.phases, code: '' }); touch(t) } else WR.addPair(s, d.lv) } });
  spans().filter(s => s.volt === d.volt || !WR.pair(s)).forEach(s => { Object.assign(s, { volt: d.volt, wire: d.wire, code: d.code, phases: d.phases }); touch(s) }); save(); closeSheet(); drawFeatures(); toast('เปลี่ยนสายทุกช่วงเป็น ' + spanLabel(d) + ' แล้ว', undoLast) }
const HINT = { quick: 'เลือกขนาดเสา แล้วแตะแผนที่ปักไปเรื่อยๆ · กดค้างที่เสาเพื่อย้าย', select: 'แตะเสาหรือเส้นสายเพื่อแก้ไข · กดค้างที่เสาเพื่อย้าย', place: 'แตะแผนที่เพื่อวางเสา — ต่อสายจากเสาที่ไฮไลต์ให้เอง', link: 'แตะเสาต้นแรก แล้วแตะเสาต้นที่สอง', mark: 'แตะแผนที่เพื่อปักหมุด ต้นไม้ / มิเตอร์ / หมายเหตุ' };
function renderMapUI() {
  if (!map || !job) return;
  const act = job.activeId && P(job.activeId);
  const ins = isIns(), modes = ins ? MODES.filter(m => m[0] === 'select' || m[0] === 'place') : job.type === 'expand' ? MODES : MODES.filter(m => m[0] !== 'quick');
  let hint = moveId ? 'ลาก ' + esc(P(moveId)?.label || '') + ' ไปวาง หรือแตะตำแหน่งใหม่' : guyPick ? 'แตะบนแผนที่ไปทางที่สายยึดโยงดึง'
    : ins ? (mode === 'place' ? 'แตะแผนที่เพื่อปักเสา แล้วใส่จำนวนรื้อ / ติดตั้ง' : 'แตะเสาเพื่อแก้จำนวนลูกถ้วย') : HINT[mode];
  if (mode === 'link' && linkFrom) hint = 'ต่อจาก ' + esc(P(linkFrom).label) + ' — แตะเสาปลายทาง';
  $('#map-ui').innerHTML = `
    <div class="maptop">
      <div class="toolbar">${modes.map(([k, i, n]) => `<button class="${mode === k ? 'on' : ''}" onclick="setMode('${k}')">${ic(i, 's')}${n}</button>`).join('')}</div>
      <div class="maphint">${hint}</div>
      ${(moveId || guyPick || (mode === 'link' && linkFrom)) ? `<div class="mapact">${moveId ? `<button class="del" onclick="delHeld()">${ic('trash', 's')} ลบเสา</button>` : ''}<button onclick="setMode(mode)">${ic('x', 's')} ยกเลิก</button></div>` : ''}
    </div>
    <div class="mapright">
      <button class="fab-s" onclick="layerSheet()" title="ชั้นแผนที่">${ic('layers-subtract')}</button>
      ${desk() ? `<button class="fab-s" onclick="toggleMapFull()" title="${document.body.classList.contains('mapfull') ? 'แสดงแผงข้อมูล' : 'แผนที่เต็มจอ'}">${ic('layout-sidebar-right')}</button>` : ''}
      <button class="fab-s" onclick="fitAll()" title="ดูทั้งงาน">${ic('arrows-maximize')}</button>
      <button class="fab-s" onclick="zoomToMe()" title="ตำแหน่งฉัน">${ic('current-location')}</button>
      <button class="fab-s" onclick="showGuide()" title="คู่มือ">${ic('help-circle')}</button>
    </div>
    <div class="mapbottom">
      ${act && !ins ? `<div style="width:100%;display:flex;justify-content:flex-end"><div class="fromchip">ต่อจาก <b>${esc(act.label)}</b><button class="x" style="padding:4px" onclick="job.activeId=null;save();drawFeatures();renderMapUI()">${ic('x', 's')}</button></div></div>` : ''}
      ${mode === 'quick' && !moveId ? `<div class="chips scroll qh"><button class="chip" onclick="wireSheet()">${ic('route', 's')} ${esc(spanLabel(job.defWire))}${job.defWire.lv && job.defWire.volt === 'MV' ? ' + LV' : ''}</button><button class="chip ${QS() ? 'on' : ''}" onclick="spacingSheet()">${ic('ruler-measure', 's')} ${QS() ? 'ห่าง ' + QS() + ' ม.' : 'ระยะอิสระ'}</button><button class="chip" onclick="swapLine()">${ic('arrows-exchange', 's')} สลับฝั่ง</button>${Object.keys(POLE_CODES).map(h => `<button class="chip blue ${QH() === h ? 'on' : ''}" onclick="setQH('${h}')">${h} ม.</button>`).join('')}</div>` : ''}
      <div class="gpschip" id="gpsbox">${gpsText()}</div>
      <div class="grow"></div>
      <button class="fab" id="gps-fab" onclick="addPoleGPS()">${fabText()}</button>
    </div>`;
}
function setMode(m) { mode = m; linkFrom = null; moveId = null; guyPick = null; drawFeatures(); renderMapUI() }
function panToPt(p) { if (desk() && map && p && p.lat != null && !map.getBounds().pad(-0.1).contains([p.lat, p.lng])) map.panTo([p.lat, p.lng]) }
function fitAll(z) { const pts = job.points.filter(p => !p.del && p.lat != null); if (pts.length) map.fitBounds(L.latLngBounds(pts.map(p => [p.lat, p.lng])), { maxZoom: z || 19, paddingTopLeft: [50, 180], paddingBottomRight: [80, 60] }) } /* เผื่อแถบบน/ล่างและป้ายเสา */
function zoomToMe() { if (lastFix) map.setView([lastFix.lat, lastFix.lng], Math.max(map.getZoom(), 18)); else toast('ยังไม่ได้พิกัด GPS') }
function gpsText() {
  if (!lastFix) return '<span class="dot"></span>กำลังหา GPS…';
  const bad = lastFix.acc > 15;
  return `<span class="dot" style="background:${bad ? 'var(--red)' : 'var(--green)'}"></span>GPS ±${Math.round(lastFix.acc)} ม.`;
}
function startGPS() {
  if (!navigator.geolocation || gpsWatch != null) return;
  gpsWatch = navigator.geolocation.watchPosition(pos => {
    lastFix = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy || 999, ts: Date.now() };
    if (map) { meLayer.clearLayers();
      L.circle([lastFix.lat, lastFix.lng], { radius: lastFix.acc, color: '#1e88e5', weight: 1, fillOpacity: .1, interactive: false }).addTo(meLayer);
      L.circleMarker([lastFix.lat, lastFix.lng], { radius: 7, color: '#fff', weight: 2.5, fillColor: '#1e88e5', fillOpacity: 1, interactive: false }).addTo(meLayer);
      if (job && fitted === job.id && !job.points.some(p => !p.del) && !lastFix._c) { lastFix._c = 1; map.setView([lastFix.lat, lastFix.lng], 18) } }
    const b = $('#gpsbox'); if (b) b.innerHTML = gpsText();
    const sv = $('#sv-gps'); if (sv) sv.innerHTML = svGpsText();
  }, err => { const b = $('#gpsbox'); if (b) b.innerHTML = '<span class="dot" style="background:var(--red)"></span>GPS ใช้ไม่ได้' + (err.code === 1 ? ' (ยังไม่อนุญาต)' : '') },
  { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
}
function stopGPS() { if (gpsWatch != null) { navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null } }
function getFix() {
  return new Promise(res => {
    if (lastFix && Date.now() - lastFix.ts < 10000) return res(lastFix);
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy || 999, ts: Date.now() }),
      () => res(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 });
  });
}

/* ---------- เพิ่ม / แก้ไขเสา ---------- */
function nextNo(cat) { const ns = job.points.filter(p => p.cat === cat).map(p => p.no || 0); return ns.length ? Math.max(...ns) + 1 : 1 }
/* ตัวเลขพลิก (เฉพาะช่องที่เพิ่งกด) / หมุดตกบนแผนที่ (เฉพาะเสาที่เพิ่งปัก) */
let _flip = null, _dropId = null, _dropAt = 0;
function markFlip(i) { _flip = { i, t: Date.now(), n: (_flip ? _flip.n : 0) + 1 } }
const flipCls = i => _flip && (_flip.i === i || _flip.i === -1) && Date.now() - _flip.t < 400 ? (_flip.n % 2 ? 'flipA' : 'flipB') : '';
function newPoint(cat, ll, src, acc) {
  const no = nextNo(cat);
  const p = { id: uid(), cat, no, label: (PREFIX[cat] || 'X-') + String(no).padStart(2, '0'), lat: ll ? +ll.lat.toFixed(7) : null, lng: ll ? +ll.lng.toFixed(7) : null,
    acc: acc == null ? null : Math.round(acc), src, items: [], guys: [], note: '', photos: [], done: false, created: Date.now() };
  if (cat === 'pole') { p.kind = JOB_TYPES[job.type].kind; p.height = job.type === 'expand' ? QH() : ''; p.struct = ''; p.structRm = '' }
  if (cat === 'pole') { _dropId = p.id; _dropAt = Date.now() }
  touch(p); job.points.push(p); return p;
}
function newSpan(a, b) { const d = job.defWire, s = { id: uid(), a, b, volt: d.volt, wire: d.wire, code: d.code || '', phases: d.phases, st: d.st, remWire: '', remPhases: d.phases }; touch(s); job.spans.push(s); return s }
function autoSpan(p) {
  const from = job.activeId && P(job.activeId);
  let linked = null;
  if (job.autoSpan && from && !from.del && from.id !== p.id && from.lat != null && p.lat != null) { const s = newSpan(from.id, p.id); if (s.volt === 'MV' && job.defWire.lv) WR.addPair(s, job.defWire.lv); linked = from.id }
  job.activeId = p.id;
  if (adv() && mode !== 'quick') setTimeout(() => ADV.check(linked ? [linked, p.id] : [p.id]), 350); // ต้นก่อนหน้ากลายเป็นเสาเลี้ยว/ต้นใหม่เป็นต้นปลาย
}
/* GPS ยังไม่แม่น (เกิน 15 ม.): ไม่ถามซ้ำทุกต้น — รอให้แม่นเองสูงสุด 20 วิ ปุ่มโชว์ความแม่นยำสด กดซ้ำ = ปักเลยด้วยพิกัดดีสุดตอนนั้น */
let _gw = null;
function fabText() { return _gw && _gw.best ? `${ic('current-location')} ±${Math.round(_gw.best.acc)} ม. · ปักเลย` : _gw ? `${ic('current-location')} กำลังจับ GPS…` : `${ic('plus')} เสาตรงที่ยืน` }
function gpsWait(best) { const t0 = Date.now(); return new Promise(res => {
  const done = () => { clearInterval(iv); res(best) };
  _gw = { best, now: done };
  const iv = setInterval(() => { if (lastFix && lastFix.ts >= t0 && lastFix.acc < best.acc) best = _gw.best = lastFix;
    if (best.acc <= 15 || Date.now() - t0 > 20000) done(); else { const b = $('#gps-fab'); if (b) b.innerHTML = fabText() } }, 700);
  const b = $('#gps-fab'); if (b) b.innerHTML = fabText() }) }
async function addPoleGPS() {
  if (_gw) { if (_gw.now) _gw.now(); return } /* กันกดซ้ำได้ 2 ต้น */
  _gw = {}; const b = $('#gps-fab'); if (b) b.innerHTML = fabText();
  const jid = job.id; let f = await getFix();
  if (f && f.acc > 15) f = await gpsWait(f);
  _gw = null; if (!job || job.id !== jid) return; renderMapUI();
  if (!f) { toast('จับ GPS ไม่ได้ — ใช้ "วางเสา" แตะบนแผนที่แทน'); return }
  const p = newPoint('pole', f, 'gps', f.acc); autoSpan(p); insDefaults(p); save(p); SFX.drop(); drawFeatures(); renderMapUI();
  if (map) map.panTo([p.lat, p.lng]); if (mode === 'quick') return quickToast(p); openPole(p.id);
}
function quickToast(p) { const s = spans().find(x => x.b === p.id); toast('ปัก ' + p.label + ' · ' + p.height + ' ม.' + (s ? ' · ห่าง ' + spanLen(s) + ' ม.' : '') + (p.acc > 15 ? ' · GPS ±' + p.acc + ' ม. ย้ายทีหลังได้' : '')) }
function onMapTap(ll) {
  if (!job) return;
  if (moveId) return movePoint(P(moveId), ll);
  if (guyPick) { const p = P(guyPick.pid), g = p.guys.find(x => x.id === guyPick.gid); if (g) { g.brg = Math.round(GEO.bearing(p, ll)); g.auto = false } guyPick = null; save(p); drawFeatures(); renderMapUI(); openPole(p.id); return }
  if (mode === 'quick' && QS() && job.activeId && P(job.activeId) && !P(job.activeId).del && P(job.activeId).lat != null) return quickSpaced(ll, QS());
  if (mode === 'place' || mode === 'quick') { const p = newPoint('pole', ll, 'map'); autoSpan(p); insDefaults(p); save(p); SFX.drop(); drawFeatures(); renderMapUI(); if (isIns()) return openPole(p.id); if (mode === 'quick') return quickToast(p); toast('วาง ' + p.label + ' แล้ว — แตะจุดถัดไปได้เลย'); return }
  if (mode === 'mark') { const p = newPoint('tree', ll, 'map'); save(p); drawFeatures(); openPole(p.id) }
}
function movePoint(p, ll) { p.lat = +ll.lat.toFixed(7); p.lng = +ll.lng.toFixed(7); p.src = 'map'; p.acc = null; moveId = null; save(p); drawFeatures(); renderMapUI(); toast('ย้าย ' + p.label + ' แล้ว', undoLast); if (adv() && mode !== 'quick') ADV.check([p.id, ...neighbors(p).map(n => n.id)]) }
/* กดค้างที่หมุด (หรือคลิกขวาบนคอม) → ยกหมุดขึ้น: ลากไปวาง หรือแตะตำแหน่งใหม่ · ไม่เปิดหน้าเสา */
function delHeld() { const id = moveId; setMode(mode); delPoint(id) }
function holdPoint(id) { if (mode === 'link' || guyPick) return; closeAllSheets(); moveId = id; SFX.pick(); if (SFX.on()) navigator.vibrate?.(40); drawFeatures(); renderMapUI() }
/* คอม: กดเมาส์ค้างที่หมุด → ยกขึ้น แล้วลากไปวางได้ในจังหวะเดียว (ขยับก่อนครบเวลา = เลื่อนแผนที่ตามปกติ) · มือถือใช้ contextmenu เหมือนเดิม */
let _heldM = null;
function mouseHold(e, id) {
  if (e.pointerType !== 'mouse' || e.button !== 0 || moveId) return;
  const x0 = e.clientX, y0 = e.clientY; let up = false, moved = false;
  const t = setTimeout(() => { holdPoint(id); if (moveId !== id) return end(); up = true; map.dragging.disable() }, 350);
  const mv = v => { const far = Math.hypot(v.clientX - x0, v.clientY - y0) > 5;
    if (!up) { if (far) end(); return }
    if (moveId !== id) return end();
    if (far || moved) { moved = true; const a = map.latLngToContainerPoint([P(id).lat, P(id).lng]); _heldM.setLatLng(map.containerPointToLatLng([a.x + v.clientX - x0, a.y + v.clientY - y0])) } };
  const end = () => { clearTimeout(t); document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', fin); document.removeEventListener('pointercancel', end); map.dragging.enable() };
  const fin = () => { const go = up && moved && moveId === id, ll = go && _heldM.getLatLng(); end();
    if (up) { const eat = c => { c.stopPropagation(); c.preventDefault() }; window.addEventListener('click', eat, true); setTimeout(() => window.removeEventListener('click', eat, true), 60) } /* คลิกที่ตามมาไม่นับเป็นแตะแผนที่ */
    if (go) movePoint(P(id), ll) };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', fin); document.addEventListener('pointercancel', end);
}
function onPointTap(id) {
  const p = P(id);
  if (moveId || guyPick) return onMapTap(L.latLng(p.lat, p.lng));
  if (p.cat !== 'pole') return openPole(id);
  if (mode === 'link') {
    if (!linkFrom) { linkFrom = id; drawFeatures(); renderMapUI(); return }
    if (linkFrom === id) { linkFrom = null; drawFeatures(); renderMapUI(); return }
    const exs = spans().filter(s => (s.a === linkFrom && s.b === id) || (s.a === id && s.b === linkFrom)), ex = exs.find(s => s.volt === job.defWire.volt) || (exs.length > 1 && exs[0]); /* มีแรงสูงอยู่แล้ว พาดแรงต่ำเพิ่มได้ (และกลับกัน) */
    if (ex) { linkFrom = null; renderMapUI(); return openSpan(ex.id) }
    const s = newSpan(linkFrom, id); linkFrom = id; job.activeId = id; save(s); drawFeatures(); renderMapUI(); openSpan(s.id); return;
  }
  if ((mode === 'place' || mode === 'quick') && !isIns()) { job.activeId = id; save(); drawFeatures(); renderMapUI(); toast('จะต่อสายจาก ' + p.label); return }
  openPole(id);
}

/* ---------- Pole / mark sheet ---------- */
function openPole(id) { closeAllSheets(); curPid = id; Object.keys(foldSt).forEach(k => delete foldSt[k]); foldSt.adv = false; /* ต้นใหม่: เปิดเฉพาะหัวข้อที่มีของ · คำแนะนำพับไว้เสมอ */ sheet('<div id="pole-sheet"></div>', () => { curPid = null; refresh() }).classList.add('side'); renderPole(); panToPt(P(id)) }
const cur = () => P(curPid);
function renderPole() {
  const p = cur(), host = $('#pole-sheet'); if (!p || !host) return;
  const isP = p.cat === 'pole', its = p.items || [], prev = isP ? prevPole(p) : null, C = isP ? (job.counters || []) : [];
  const isCounter = it => C.some(c => c.code === it.code && c.st === it.st && c.t === it.t);
  const cnt = C.map((c, i) => { const it = its.find(x => x.code === c.code && x.st === c.st && x.t === c.t), q = it ? it.qty : 0;
    return `<div class="counter ${c.st === 'cons' ? 'cons' : 'rem'}"><div class="cl">${c.st === 'cons' ? 'ติดตั้ง' : 'รื้อถอน'} ${esc(c.short)}</div><div class="cv ${flipCls(i)}">${q}</div>
      <div class="pm"><button onclick="bumpCounter(${i},-1)">−</button><button class="plus" onclick="bumpCounter(${i},1)">＋</button></div>
      <div class="qk">${[0, 1, 3, 6].map(n => `<button onclick="setCounter(${i},${n})">${n}</button>`).join('')}</div></div>` }).join('');
  const rows = rem => its.filter(it => !isCounter(it) && (rem ? it.st !== 'cons' : it.st === 'cons')).map(it => `<div class="item">
      <div class="grow"><div class="nm">${esc(itemName(it))}</div><div class="cd">${esc(it.code || 'กำหนดเอง')} · ${esc(unitOf(it))}${it.st !== 'cons' ? ` · <a style="color:var(--primary);font-weight:700;cursor:pointer" onclick="toggleReu('${it.id}')">${it.st === 'reu' ? '♻ นำกลับใช้' : 'รื้อทิ้ง'}</a>` : ''}</div></div>
      <div class="step"><button onclick="bumpItem('${it.id}',-1)">−</button><input type="number" inputmode="decimal" value="${it.qty}" onchange="setItem('${it.id}',this.value)"><button onclick="bumpItem('${it.id}',1)">＋</button></div>
      <button class="x" onclick="delItem('${it.id}')" aria-label="ลบ">${ic('x', 's')}</button></div>`).join('');
  const T = isP ? poleTexts(p) : null;
  if (isP && isIns()) return renderInsPole(p, host, cnt);
  host.innerHTML = head(`<span onclick="renamePoint()" style="cursor:pointer">${esc(p.label)} <span style="color:var(--muted)">${ic('pencil', 's')}</span></span>`, true) + `
    <div class="row t2" style="margin:-4px 0 12px">${ic('map-pin', 's')}<span class="grow">${p.lat != null ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}${p.acc != null ? ' · ±' + p.acc + ' ม.' : ''}` : 'ยังไม่มีพิกัด'}</span>
      <button class="btn sm tonal" onclick="regps()">${ic('current-location', 's')} GPS</button><button class="btn sm tonal" onclick="startMove()">${ic('arrows-move', 's')} ย้าย</button></div>
    ${isP ? `<div class="seg" style="margin-bottom:10px">${[['new', 'ปักเสาใหม่'], ['exist', 'เสาเดิม'], ['remove', 'รื้อเสาออก']].map(([k, n]) => `<button class="${p.kind === k ? 'on' : ''}" onclick="setPole('kind','${k}')">${n}</button>`).join('')}</div>
      ${p.kind !== 'exist' ? `<div class="chips scroll" style="margin-bottom:12px">${Object.keys(POLE_CODES).map(h => `<button class="chip ${p.kind === 'remove' ? 'red' : 'blue'} ${p.height === h ? 'on' : ''}" onclick="setPole('height','${h}')">${h} ม.</button>`).join('')}</div>` : ''}`
    : `<div class="chips" style="margin-bottom:12px">${Object.entries(MARKS).map(([k, m]) => `<button class="chip ${p.cat === k ? 'on' : ''}" onclick="setMarkCat('${k}')">${ic(m.i, 's')} ${m.n}</button>`).join('')}</div>`}
    ${isP ? concHTML(p) : ''}
    ${cnt ? `<div class="counters">${cnt}</div>` : ''}
    ${isP ? `<div class="chips scroll" style="margin-bottom:12px">
      ${prev ? `<button class="chip" onclick="copyFrom('${prev.id}')">${ic('history', 's')} เหมือน ${esc(prev.label)}</button>` : ''}
      ${job.presets.map(ps => `<button class="chip" onclick="applyPreset('${ps.id}')">${ic('bolt', 's')} ${esc(ps.name)}</button>`).join('')}
      <button class="chip" onclick="savePreset()">${ic('star', 's')} บันทึกเป็นสูตรด่วน</button></div>
    <div class="card"><div class="t1" style="margin-bottom:8px">ชุดหัวเสา / Rack</div>
      <div class="row"><input value="${esc(p.struct || '')}" placeholder="ติดตั้ง เช่น DE/DE" style="border-color:var(--blue);color:var(--blue);font-weight:700" onchange="setPole('struct',this.value.trim())">
      <input value="${esc(p.structRm || '')}" placeholder="รื้อ เช่น R1,R3" style="border-color:var(--red);color:var(--red);font-weight:700" onchange="setPole('structRm',this.value.trim())"></div>
      <div class="chips scroll" style="margin-top:10px">${[...STRUCTS_MV, ...STRUCTS_LV].map(s => `<button class="chip" onclick="addStruct('${s}')">${s}</button>`).join('')}
        ${p.struct ? `<button class="chip" onclick="setPole('struct','')">${ic('x', 's')} ล้าง</button>` : ''}</div></div>` : ''}
    ${isP && adv() ? advFold(p) : ''}
    <div class="work rem"><div class="wh">${ic('trash', 's')} รื้อถอน<span class="grow"></span><button class="btn sm red" onclick="openSearch({to:'item',st:'rem'})">${ic('plus', 's')} เพิ่ม</button></div>${rows(true) || '<div class="t2" style="padding:6px 0">แตะ "เพิ่ม" เพื่อค้นชุด SET / พัสดุ</div>'}</div>
    <div class="work cons"><div class="wh">${ic('tool', 's')} ติดตั้ง<span class="grow"></span><button class="btn sm blue" onclick="openSearch({to:'item',st:'cons'})">${ic('plus', 's')} เพิ่ม</button></div>${rows(false) || '<div class="t2" style="padding:6px 0">แตะ "เพิ่ม" เพื่อค้นชุด SET / พัสดุ</div>'}</div>
    ${isP ? fold('equip', 'อุปกรณ์บนเสา', allEquip(p).length, equipHTML(p)) : ''}
    ${isP ? fold('guys', 'สายยึดโยง', (p.guys || []).length, guysHTML(p)) : ''}
    ${T && (T.rem.length || T.cons.length) ? `<div class="card outline"><div class="t2" style="margin-bottom:4px">ข้อความที่จะลงผัง</div>${T.rem.map(x => `<div style="color:var(--red);font-weight:700">${esc(x)}</div>`).join('')}${T.cons.map(x => `<div style="color:var(--blue);font-weight:700">${esc(x)}</div>`).join('')}</div>` : ''}
    <div class="lbl">หมายเหตุ</div><textarea placeholder="รายละเอียดเพิ่มเติม…" onchange="setPole('note',this.value)">${esc(p.note || '')}</textarea>
    ${fold('photos', 'รูปหน้างาน', (p.photos || []).length, `<div class="card">${photosHTML(p)}</div>`)}
    ${isP ? `<div class="chips" style="margin-top:14px"><button class="chip ${p.done ? 'on' : ''}" onclick="setPole('done',${!p.done})">${ic(p.done ? 'square-check' : 'square', 's')} ก่อสร้างเสร็จแล้ว</button></div>` : ''}
    <div class="stickbar"><button class="btn accent" onclick="closeSheet()">${ic('check')} เสร็จ${isP ? 'ต้นนี้' : ''}</button></div>
    <button class="btn danger" onclick="delPoint('${p.id}')">${ic('trash', 's')} ลบ${isP ? 'เสา' : 'หมุด'}นี้</button>`;
  fillPhotos(host, p);
}
function advFold(p) { const l = ADV.analyze(p); if (!l.length) return ''; const w = l.some(x => x.level === 'warn');
  return fold('adv', `<span style="display:inline-flex;color:${w ? 'var(--red)' : '#b97a00'}">${ic(w ? 'alert-triangle' : 'info-circle', 's')}</span> คำแนะนำตามมาตรฐาน`, l.length, ADV.cardHTML(p, l)) }
/* หัวข้อพับได้ในหน้าเสา — จำว่าเปิด/ปิดไว้ระหว่างแก้ ไม่ให้ปิดเองทุกครั้งที่หน้ารีเฟรช */
const foldSt = {};
function fold(k, title, n, html) {
  const open = foldSt[k] != null ? foldSt[k] : n > 0;
  /* จำเฉพาะตอนผู้ใช้แตะเอง (ontoggle ยิงตอนวาดด้วย ทำให้หัวข้อเปิดค้างทุกต้น) */
  return `<details class="fold" data-k="${k}" ${open ? 'open' : ''}><summary onclick="foldSt['${k}']=!this.parentNode.open">${title}${n ? ` <span class="badge">${n}</span>` : ''}${ic('chevron-down', 's chev')}</summary>${html}</details>`;
}
function photosHTML(p) {
  return `<div class="photos">${(p.photos || []).map((id, i) => `<div class="ph"><img data-ph="${esc(id)}" onclick="viewPhoto(${i})" alt=""><button onclick="delPhoto(${i})" aria-label="ลบรูป">${ic('x', 's')}</button></div>`).join('')}
    <label class="ph add">${ic('camera', 'l')}<input type="file" accept="image/*" capture="environment" class="hidden" onchange="addPhoto(this)"></label></div>`;
}
function fillPhotos(host, p) {
  host.querySelectorAll('img[data-ph]').forEach(async im => { const u = await phGet(p, im.dataset.ph);
    if (u) im.src = u; else { const d = document.createElement('div'); d.className = 't2'; d.style.cssText = 'padding:22px 4px;font-size:11px;text-align:center'; d.textContent = 'ยังโหลดรูปไม่ได้'; im.replaceWith(d) } });
}
function renderInsPole(p, host, cnt) { /* งานลูกถ้วย: พิกัด + ตัวนับรื้อ/ติดตั้ง + หมายเหตุ/รูป เท่านั้น */
  host.innerHTML = head(`<span onclick="renamePoint()" style="cursor:pointer">${esc(p.label)} <span style="color:var(--muted)">${ic('pencil', 's')}</span></span>`, true) + `
    <div class="row t2" style="margin:-4px 0 12px">${ic('map-pin', 's')}<span class="grow">${p.lat != null ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}${p.acc != null ? ' · ±' + p.acc + ' ม.' : ''}` : 'ยังไม่มีพิกัด'}</span>
      <button class="btn sm tonal" onclick="regps()">${ic('current-location', 's')} GPS</button><button class="btn sm tonal" onclick="startMove()">${ic('arrows-move', 's')} ย้าย</button></div>
    <div class="counters">${cnt}</div>
    <div class="lbl">หมายเหตุ</div><textarea placeholder="รายละเอียดเพิ่มเติม…" onchange="setPole('note',this.value)">${esc(p.note || '')}</textarea>
    <div class="lbl">รูปหน้างาน</div>${photosHTML(p)}
    <div class="chips" style="margin-top:14px"><button class="chip ${p.done ? 'on' : ''}" onclick="setPole('done',${!p.done})">${ic(p.done ? 'square-check' : 'square', 's')} เปลี่ยนเสร็จแล้ว</button></div>
    <div class="stickbar"><button class="btn accent" onclick="closeSheet()">${ic('check')} เสร็จต้นนี้</button></div>
    <button class="btn danger" onclick="delPoint('${p.id}')">${ic('trash', 's')} ลบเสานี้</button>`;
  fillPhotos(host, p);
}
function guysHTML(p) {
  return `<div class="card"><div class="row"><div class="grow"><div class="t2">บอกว่ามีโยง และดึงไปทางไหน — ไม่ต้องหาพิกัดสมอ</div></div>
    <button class="btn sm tonal" onclick="addGuy()">${ic('plus', 's')} เพิ่มโยง</button></div>
    ${(p.guys || []).map(g => `<div class="item" style="flex-wrap:wrap">
      <div class="compass" style="color:${g.st === 'cons' ? 'var(--blue)' : g.st === 'rem' ? 'var(--red)' : 'var(--ink)'}"><span style="display:inline-flex;transform:rotate(${g.brg}deg)">${ic('arrow-up')}</span></div>
      <div class="grow"><div class="nm">${g.kind && window.ADV ? esc(ADV.GUYN[g.kind] || '') + ' · ' : ''}ดึงไปทาง ${dirName(g.brg)} (${g.brg}°)${g.auto ? ' · อัตโนมัติ' : ''}</div><div class="cd">${esc(catName(g.t || 's', g.code || DEF_GUY.code))}</div></div>
      <button class="x" onclick="delGuy('${g.id}')" aria-label="ลบโยง">${ic('trash', 's')}</button>
      <div class="seg" style="width:100%;margin-top:8px">${[['cons', 'ติดตั้งใหม่'], ['rem', 'รื้อถอน'], ['exist', 'มีอยู่เดิม']].map(([k, n]) => `<button class="${g.st === k ? 'on' : ''}" style="${g.st === k && k !== 'exist' ? `background:var(--${k === 'cons' ? 'blue' : 'red'});color:#fff` : ''}" onclick="setGuy('${g.id}','st','${k}')">${n}</button>`).join('')}</div>
      <div class="chips" style="margin-top:8px;width:100%">
        <button class="chip" onclick="pickGuyDir('${g.id}')">${ic('target', 's')} แตะทิศบนแผนที่</button>
        <button class="chip" onclick="setGuy('${g.id}','brg',${(g.brg + 345) % 360})">${ic('rotate', 's')} 15°</button>
        <button class="chip" onclick="setGuy('${g.id}','brg',${(g.brg + 15) % 360})">${ic('rotate-clockwise', 's')} 15°</button>
        <button class="chip" onclick="openSearch({to:'guy',gid:'${g.id}',q:'GUY'})">เปลี่ยนชุด</button></div></div>`).join('')}</div>`;
}
function equipHTML(p) {
  const col = st => st === 'cons' ? 'var(--blue)' : st === 'rem' ? 'var(--red)' : 'var(--ink)';
  return `<div class="card"><div class="t2">แตะสัญลักษณ์เพื่อเพิ่ม — วาดลงผังตามสัญลักษณ์ กฟภ. (ใส่ชุด SET ใน BOM แยกได้ที่ "เพิ่ม")</div>
    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:10px">${Object.entries(EQUIP).map(([k, E]) => `<button class="chip" style="flex-direction:column;gap:2px;padding:8px 2px;font-size:11px;min-height:58px;justify-content:center" onclick="addEquip('${k}')">${gisSvg(k, 'cons', 34)}<span style="white-space:normal;line-height:1.15;text-align:center">${E.n}</span></button>`).join('')}</div>
    ${allEquip(p).filter(e => e.auto).map(e => `<div class="item"><div class="compass">${gisSvg(e.k, e.st, 38)}</div><div class="grow"><div class="nm">${EQUIP[e.k].n}</div><div class="cd">วาดให้เองจากรายการ${e.st === 'cons' ? 'ติดตั้ง' : 'รื้อถอน'}</div></div></div>`).join('')}
    ${(p.equip || []).map(e => `<div class="item" style="flex-wrap:wrap">
      <div class="compass" style="color:${col(e.st)}">${gisSvg(e.k, e.st, 38)}</div>
      <div class="grow"><div class="nm">${EQUIP[e.k].n}</div><div class="cd" style="color:${col(e.st)};font-weight:700">${esc(eqText(e))}</div></div>
      <button class="x" onclick="delEquip('${e.id}')" aria-label="ลบ">${ic('trash', 's')}</button>
      <div class="seg" style="width:100%;margin-top:8px">${[['cons', 'ติดตั้งใหม่'], ['rem', 'รื้อถอน'], ['exist', 'มีอยู่เดิม']].map(([k, n]) => `<button class="${e.st === k ? 'on' : ''}" style="${e.st === k && k !== 'exist' ? `background:var(--${k === 'cons' ? 'blue' : 'red'});color:#fff` : ''}" onclick="setEquip('${e.id}','st','${k}')">${n}</button>`).join('')}</div>
      ${e.k === 'tr' ? `<div class="chips" style="width:100%;margin-top:8px">${[1, 3].map(n => `<button class="chip ${(e.ph || 1) === n ? 'on' : ''}" onclick="setEquip('${e.id}','ph',${n})">${n} เฟส</button>`).join('')}
        ${[30, 50, 100, 160, 250].map(n => `<button class="chip ${(e.kva || 30) === n ? 'on' : ''}" onclick="setEquip('${e.id}','kva',${n})">${n} kVA</button>`).join('')}</div>` : ''}
      ${EQUIP[e.k].lv ? `<div class="chips" style="width:100%;margin-top:8px"><button class="chip ${e.lv ? 'on' : ''}" onclick="setEquip('${e.id}','lv',true)">แรงต่ำ (LV)</button><button class="chip ${!e.lv ? 'on' : ''}" onclick="setEquip('${e.id}','lv',false)">แรงสูง</button></div>` : ''}
    </div>`).join('')}</div>`;
}
function addEquip(k) { const p = cur(); p.equip = p.equip || []; p.equip.push({ id: uid(), k, st: p.kind === 'exist' ? 'cons' : (p.kind === 'remove' ? 'rem' : 'cons'), lv: !!EQUIP[k].lv, ph: 1, kva: 30 }); save(p); renderPole() }
function setEquip(id, k, v) { const p = cur(), e = p.equip.find(x => x.id === id); e[k] = v; save(p); renderPole() }
function delEquip(id) { const p = cur(), i = p.equip.findIndex(x => x.id === id), e = p.equip[i]; p.equip.splice(i, 1); save(p); renderPole(); toast('ลบอุปกรณ์แล้ว', undoLast) }
function dirName(b) { return ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'ตะวันออกเฉียงใต้', 'ใต้', 'ตะวันตกเฉียงใต้', 'ตะวันตก', 'ตะวันตกเฉียงเหนือ'][Math.round(b / 45) % 8] }
function prevPole(p) { const ps = poles().filter(x => x.id !== p.id && (x.items.length || x.struct)).sort((a, b) => b.no - a.no); return ps.find(x => x.no < p.no) || ps[0] || null }
function setPole(k, v) { const p = cur(); p[k] = v; if (k === 'height' && concSoil(p) >= 0 && !putConc(p, concSoil(p))) putConc(p, null); /* เปลี่ยนขนาดเสา → เปลี่ยนชุดเทโคนตาม */ if (k === 'done' && v) SFX.done(); save(p); renderPole() }
function addStruct(s) { // DE + DE → DE/DE (ชุดเดียวกัน), R1 + DE → R1,DE (คนละระบบ)
  const p = cur(), fam = x => /^R\d/.test(x) ? 'LV' : 'MV';
  if (!p.struct) p.struct = s; else { const last = p.struct.split(/[,/]/).pop(); p.struct += (fam(last) === fam(s) ? '/' : ',') + s }
  save(p); renderPole();
}
function setMarkCat(k) { const p = cur(); if (p.cat === k) return; p.cat = k; p.no = nextNo(k); p.label = PREFIX[k] + String(p.no).padStart(2, '0'); save(p); renderPole() }
async function renamePoint() { const p = cur(); const n = await askText('ชื่อ / เลขเสา', p.label); if (n) { p.label = n; save(p); renderPole() } }
async function regps() { const f = await getFix(); if (!f) return toast('จับ GPS ไม่ได้'); const p = cur(); p.lat = +f.lat.toFixed(7); p.lng = +f.lng.toFixed(7); p.acc = Math.round(f.acc); p.src = 'gps'; save(p); renderPole(); toast('อัปเดตพิกัดแล้ว ±' + p.acc + ' ม.') }
function startMove() { moveId = curPid; closeAllSheets(); if (!mapVis()) showTab('map'); renderMapUI() }
function counterItem(i) { const c = job.counters[i], p = cur(); let it = p.items.find(x => x.code === c.code && x.st === c.st && x.t === c.t); if (!it) { it = mkItem(c.t, c.code, c.st, 0, { short: c.short }); p.items.push(it) } return it }
function bumpCounter(i, d) { markFlip(i); d > 0 ? SFX.up() : SFX.down(); const it = counterItem(i); it.qty = Math.max(0, (it.qty || 0) + d); save(cur()); renderPole() }
function setCounter(i, n) { markFlip(i); SFX.pick(); counterItem(i).qty = n; save(cur()); renderPole() }
function bumpItem(id, d) { const p = cur(), it = p.items.find(x => x.id === id); it.qty = Math.max(0, +(((+it.qty || 0) + d).toFixed(3))); save(p); renderPole() }
function setItem(id, v) { const p = cur(), it = p.items.find(x => x.id === id); it.qty = Math.max(0, parseFloat(v) || 0); save(p); renderPole() }
function toggleReu(id) { const p = cur(), it = p.items.find(x => x.id === id); it.st = it.st === 'reu' ? 'rem' : 'reu'; save(p); renderPole() }
function delItem(id) { const p = cur(), i = p.items.findIndex(x => x.id === id), it = p.items[i]; p.items.splice(i, 1); save(p); renderPole(); toast('ลบรายการแล้ว', undoLast) }
function snap(p) { return JSON.stringify([p.items, p.struct, p.structRm, p.height, p.guys, p.equip]) }
function restore(p, s) { const o = JSON.parse(s); [p.items, p.struct, p.structRm, p.height, p.guys, p.equip] = o; save(p); renderPole() }
function copyFrom(fid) { const p = cur(), f = P(fid), old = snap(p);
  p.items = f.items.map(it => Object.assign({}, it, { id: uid() })); p.struct = f.struct; p.structRm = f.structRm; p.equip = (f.equip || []).map(e => Object.assign({}, e, { id: uid() })); if (f.height) p.height = f.height;
  save(p); renderPole(); toast('คัดลอกจาก ' + f.label + ' แล้ว', undoLast) }
async function savePreset() { const p = cur(); if (!p.items.length && !p.struct) return toast('ใส่รายการในต้นนี้ก่อน แล้วค่อยบันทึกเป็นสูตร');
  const n = await askText('ชื่อสูตรด่วน', p.struct || '', 'เช่น เสาตั้งตรง 22kV 3 เฟส'); if (!n) return;
  job.presets.push({ id: uid(), name: n, items: p.items.map(it => Object.assign({}, it)), struct: p.struct || '', structRm: p.structRm || '', height: p.height || '', equip: (p.equip || []).map(e => Object.assign({}, e)) }); save(); renderPole(); toast('บันทึกสูตร "' + n + '" แล้ว') }
function applyPreset(id) { const ps = job.presets.find(x => x.id === id), p = cur(), old = snap(p);
  p.items = ps.items.map(it => Object.assign({}, it, { id: uid() })); p.struct = ps.struct; p.structRm = ps.structRm; p.equip = (ps.equip || []).map(e => Object.assign({}, e, { id: uid() })); if (ps.height) p.height = ps.height;
  save(p); renderPole(); toast('ใช้สูตร ' + ps.name, undoLast) }
function addGuy() { const p = cur(), nb = neighbors(p).filter(n => n.lat != null);
  const brg = p.lat != null && nb.length ? Math.round(GEO.guyBearing(p, nb)) : 0;
  p.guys = p.guys || []; p.guys.push({ id: uid(), brg, auto: !!nb.length, st: p.kind === 'exist' ? 'exist' : 'cons', t: job.defGuy.t, code: job.defGuy.code });
  save(p); renderPole(); if (!nb.length) toast('ยังไม่มีสายต่อกับเสานี้ — แตะทิศบนแผนที่เอง') }
function setGuy(gid, k, v) { const p = cur(), g = p.guys.find(x => x.id === gid); g[k] = v; if (k === 'brg') g.auto = false; save(p); renderPole() }
function delGuy(gid) { const p = cur(); p.guys = p.guys.filter(x => x.id !== gid); save(p); renderPole() }
function pickGuyDir(gid) { guyPick = { pid: curPid, gid }; closeAllSheets(); if (!mapVis()) showTab('map'); renderMapUI() }
async function addPhoto(inp, pp) {
  const f = inp.files[0]; if (!f) return; const p = pp || cur(); inp.value = '';
  try { const url = await compressImage(f, 1280, 0.7), id = uid(); await phPut(id, url); p.photos = p.photos || []; p.photos.push(id); save(p); renderPole() }
  catch (e) { toast('บันทึกรูปไม่สำเร็จ: ' + e.message) }
}
function delPhoto(i) { /* ลบทั้ง id รูปและไฟล์ที่ซิงก์แล้ว — เครื่องอื่นจะเห็นว่ารูปนี้ถูกลบ */
  const p = cur(), id = p.photos.splice(i, 1)[0], paths = (p.photoPaths || []).filter(x => idOf(x) === id);
  p.photoPaths = (p.photoPaths || []).filter(x => idOf(x) !== id); save(p); renderPole();
  toast('ลบรูปแล้ว', undoLast);
}
async function viewPhoto(i) { const p = cur(), u = await phGet(p, p.photos[i]); if (!u) return toast('ยังโหลดรูปไม่ได้ — ต้องมีเน็ตและเข้าสู่ระบบ');
  sheet(head('รูปหน้างาน') + `<img src="${u}" style="width:100%;border-radius:18px" alt="">`) }
function compressImage(file, maxPx, q) { return new Promise(res => { const img = new Image(); img.onload = () => {
  let w = img.width, h = img.height; const r = Math.min(1, maxPx / Math.max(w, h)); w = Math.round(w * r); h = Math.round(h * r);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); res(c.toDataURL('image/jpeg', q)) }; img.src = URL.createObjectURL(file) }) }
async function delPoint(id) {
  const p = P(id); if (!await ask('ลบ ' + p.label + ' ? สายที่ต่อกับจุดนี้จะถูกลบด้วย', 'ลบ', true)) return;
  const sp = job.spans.filter(s => !s.del && (s.a === id || s.b === id));
  SFX.del(); p.del = true; touch(p); sp.forEach(s => { s.del = true; touch(s) }); if (job.activeId === id) job.activeId = null;
  save(); closeAllSheets(); refresh();
  toast('ลบ ' + p.label + ' แล้ว', undoLast);
}

/* ---------- Span sheet ---------- */
let curSid = null;
const curSpan = () => job.spans.find(x => x.id === curSid);
function onSpanTap(id) { if (mode === 'link' && linkFrom) return; openSpan(id) }
function openSpan(id) { closeAllSheets(); curSid = id; _hlSpan = curSpan(); drawFeatures(); sheet('<div id="span-sheet"></div>', () => { curSid = null; _hlSpan = null; refresh() }).classList.add('side'); renderSpan() }
function renderSpan() {
  const s = curSpan(), host = $('#span-sheet'); if (!s || !host) return;
  const a = P(s.a), b = P(s.b), L = spanLen(s), auto = Math.round(GEO.dist(a, b));
  host.innerHTML = head(`สาย ${esc(a.label)} → ${esc(b.label)}`, true) + `
    <div class="seg" style="margin-bottom:12px">${[['MV', 'แรงสูง 22/33kV'], ['LV', 'แรงต่ำ']].map(([k, n]) => `<button class="${s.volt === k ? 'on' : ''}" onclick="setSpan('volt','${k}')">${n}</button>`).join('')}</div>
    <div class="card"><div class="t1" style="margin-bottom:8px">งานสาย</div><div class="chips">
      ${[['cons', 'พาดสายใหม่', 'blue'], ['rem', 'รื้อสายเดิม', 'red'], ['both', 'รื้อเดิม + พาดใหม่', ''], ['exist', 'สายเดิม ไม่มีงาน', '']].map(([k, n, c]) => `<button class="chip ${c} ${s.st === k ? 'on' : ''}" onclick="setSpan('st','${k}')">${n}</button>`).join('')}</div></div>
    <div class="card"><div class="t1">ชนิดสาย${s.st === 'both' ? ' (ใหม่)' : ''}</div>
      <div class="chips scroll" style="margin:8px -14px">${WIRES[s.volt].map(w => `<button class="chip ${s.wire === w ? 'on' : ''}" onclick="setWire('${w}')">${w}</button>`).join('')}</div>
      <input value="${esc(s.wire)}" placeholder="เช่น 50AW, 185SAC" onchange="setSpan('wire',this.value.trim())">
      <div class="row t2" style="margin-top:8px"><span class="grow">${s.code ? 'รหัส ' + esc(s.code) + ' · ' + esc(catName('m', s.code)) : 'ยังไม่ผูกรหัสพัสดุ'}</span><button class="btn sm tonal" onclick="openSearch({to:'wire',q:'${s.volt === 'MV' ? 'CONDUCTOR' : 'CABLE'}'})">${ic('search', 's')} ผูกรหัส</button></div>
      <div class="t1" style="margin-top:12px">จำนวนเส้น</div>
      <div class="seg" style="margin-top:6px">${[1, 2, 3, 4].map(n => `<button class="${s.phases === n ? 'on' : ''}" onclick="setSpan('phases',${n})">${n}</button>`).join('')}</div></div>
    ${s.st === 'both' ? `<div class="card"><div class="t1">สายเดิมที่รื้อ</div><input style="margin-top:6px" value="${esc(s.remWire || '')}" placeholder="เว้นว่าง = ชนิดเดียวกับสายใหม่" onchange="setSpan('remWire',this.value.trim())">
      <div class="seg" style="margin-top:8px">${[1, 2, 3, 4].map(n => `<button class="${(s.remPhases || s.phases) === n ? 'on' : ''}" onclick="setSpan('remPhases',${n})">${n}</button>`).join('')}</div></div>` : ''}
    <div class="card"><div class="row"><div class="grow"><div class="t1">ระยะช่วงเสา</div><div class="t2">คำนวณจากพิกัด ${auto} ม.</div></div>
      <input type="number" inputmode="decimal" style="width:110px;text-align:center" value="${s.lenManual || ''}" placeholder="${auto}" onchange="setSpan('lenManual',parseFloat(this.value)||0)"></div>
      <div style="margin-top:10px;font-weight:700">ข้อความบนผัง <span style="color:${COLOR[s.st] || '#222'}">${esc(spanLabel(s))}</span></div><div class="t2">ใช้สายรวม ${fmt(L * s.phases)} ม.</div></div>
    <div class="card" id="sp-side"><div class="t1">ฝั่งที่พาดสาย</div><div class="t2" style="margin:2px 0 8px">แบบผัง กฟภ.: แรงสูงฝั่งถนน แรงต่ำฝั่งบ้าน — ถ้าขึ้นผิดฝั่งกดสลับ</div><div class="row"><button class="btn sm tonal" onclick="swapSide(true)">${ic('arrows-exchange', 's')} สลับทั้งแนว</button><button class="btn sm tonal" onclick="swapSide()">ตั้งแต่ช่วงนี้ไป</button></div>
      ${WR.pair(s) ? `<button class="btn sm tonal" style="margin-top:8px" onclick="openSpan('${WR.pair(s).id}')">ดูสาย${s.volt === 'MV' ? 'แรงต่ำ' : 'แรงสูง'}บนเสาเดียวกัน</button>` : `<button class="btn sm tonal" style="margin-top:8px" onclick="pairSpan()">${ic('plus', 's')} พาด${s.volt === 'MV' ? 'แรงต่ำ' : 'แรงสูง'}บนเสาเดียวกัน</button>`}</div>
    <div class="row"><button class="btn tonal" onclick="flipSpan()">${ic('arrows-exchange', 's')} สลับต้น/ปลาย</button><button class="btn tonal" onclick="useAsDefault()">${ic('star', 's')} ใช้เป็นค่าเริ่มต้น</button></div>
    <button class="btn accent" onclick="closeSheet()">${ic('check')} เสร็จ</button>
    <button class="btn danger" onclick="delSpan()">${ic('trash', 's')} ลบเส้นนี้</button>`;
}
function spanLabel(s) {
  if (s.st === 'both') return `${s.phases}-${s.wire}(IN) / ${s.remPhases || s.phases}-${s.remWire || s.wire}(RM)`;
  return `${s.phases}-${s.wire}${s.st === 'cons' ? '(IN)' : s.st === 'rem' ? '(RM)' : ''}`;
}
function setSpan(k, v) { const s = curSpan(); s[k] = v; if (k === 'volt') { s.wire = WIRES[v][0]; s.code = '' } save(s); renderSpan(); drawFeatures() }
function setWire(w) { const s = curSpan(); s.wire = w; s.code = ''; save(s); renderSpan(); drawFeatures() }
function swapSide(all) { WR.flip(curSid, all); SFX.pick(); save(); renderSpan(); drawFeatures(); toast('สลับฝั่งสายแล้ว', undoLast) }
function pairSpan() { const s = curSpan(), n = WR.addPair(s, s.volt === 'MV' ? job.defWire.lv : null); save(n); openSpan(n.id); toast('เพิ่ม' + (n.volt === 'LV' ? 'แรงต่ำ' : 'แรงสูง') + 'บนเสาเดียวกันแล้ว', undoLast) }
/* ปุ่มสลับฝั่งในปักด่วน: ทั้งแนวที่กำลังปักอยู่ */
function swapLine() { const s = spans().filter(x => x.a === job.activeId || x.b === job.activeId).pop() || spans().pop(); if (!s) return toast('ปักเสาอย่างน้อย 2 ต้นก่อน'); WR.flip(s.id, true); SFX.pick(); save(); drawFeatures(); toast('สลับฝั่งสายทั้งแนวแล้ว', undoLast) }
function flipSpan() { const s = curSpan(); if ((job.flip || {})[s.id]) job.flip = { ...job.flip, [s.id]: -job.flip[s.id] }; /* กลับทิศแล้วเส้นยังอยู่ฝั่งเดิม */ [s.a, s.b] = [s.b, s.a]; save(s); renderSpan() }
function useAsDefault() { const s = curSpan(); job.defWire = { volt: s.volt, wire: s.wire, code: s.code, phases: s.phases, st: s.st, ...(s.volt === 'MV' && job.defWire.lv ? { lv: job.defWire.lv } : {}) }; save(); toast('เส้นถัดไปจะเป็น ' + spanLabel(s)) }
function delSpan() { const s = curSpan(); s.del = true; save(s); closeAllSheets(); refresh(); toast('ลบเส้นแล้ว', undoLast) }

/* ---------- Search (แคตตาล็อก) ---------- */
let srch = null;
const favs = () => { try { return JSON.parse(localStorage.getItem('pea2-fav') || '[]') } catch (e) { return [] } };
function toggleFav(t, c) { let f = favs(); const k = t + ':' + c; f = f.includes(k) ? f.filter(x => x !== k) : [k, ...f]; localStorage.setItem('pea2-fav', JSON.stringify(f.slice(0, 80))); runSearch() }
function openSearch(o) {
  srch = Object.assign({ q: '', type: o.to === 'wire' ? 'm' : o.to === 'guy' ? 's' : 'all' }, o);
  const ttl = o.to === 'wire' ? 'ผูกรหัสสาย' : o.to === 'guy' ? 'เลือกชุดยึดโยง' : o.st === 'cons' ? '<span style="color:var(--blue)">เพิ่มรายการติดตั้ง</span>' : '<span style="color:var(--red)">เพิ่มรายการรื้อถอน</span>';
  const el = sheet(head(ttl) + `
    <div style="position:relative"><span style="position:absolute;left:12px;top:12px;color:var(--muted)">${ic('search')}</span>
      <input id="sq" style="padding-left:42px" placeholder="ค้นไทยได้ เช่น ลูกถ้วย หม้อแปลง สายยึดโยง / รหัสพัสดุ" value="${esc(srch.q)}" oninput="srch.q=this.value;runSearch()"></div>
    <div class="row" style="margin:10px 0"><div class="seg grow">${[['all', 'ทั้งหมด'], ['s', 'ชุด SET'], ['m', 'พัสดุ']].map(([k, n]) => `<button class="${srch.type === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div>
      ${o.to === 'item' ? `<button class="btn sm tonal" id="s-custom">${ic('pencil', 's')} พิมพ์เอง</button>` : ''}</div>
    <div id="sres"></div>`);
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { srch.type = b.dataset.t; el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); runSearch() });
  const cu = el.querySelector('#s-custom'); if (cu) cu.onclick = addCustom;
  runSearch(); setTimeout(() => { const i = el.querySelector('#sq'); if (i && !srch.q) i.focus() }, 80);
}
/* คำค้นภาษาไทย → คำอังกฤษในฐานข้อมูลพัสดุ (ชื่อพัสดุ กฟภ. เกือบทั้งหมดเป็นภาษาอังกฤษ) */
const SYN = {
  'ลูกถ้วย': ['insulator'], 'ไลน์โพสต์': ['post'], 'ลูกถ้วยแขวน': ['suspension'], 'หม้อแปลง': ['transformer'], 'เสา': ['pole'],
  'สายยึดโยง': ['guy'], 'ยึดโยง': ['guy'], 'สมอ': ['anchor'], 'คอน': ['x-arm', 'crossarm'], 'คอนสาย': ['x-arm', 'crossarm'], 'แร็ค': ['rack'],
  'ล่อฟ้า': ['arrester'], 'กับดักฟ้า': ['arrester'], 'ฟิวส์': ['fuse'], 'ดรอปเอาท์': ['dropout', 'cut-out', 'cutout'], 'คัทเอาท์': ['cut-out', 'cutout'],
  'มิเตอร์': ['meter'], 'สาย': ['conductor', 'cable', 'wire'], 'สายไฟ': ['conductor', 'cable', 'wire'], 'เคเบิล': ['cable'], 'อลูมิเนียม': ['aluminium'],
  'แคลมป์': ['clamp'], 'น็อต': ['bolt', 'nut'], 'สลักเกลียว': ['bolt'], 'แหวน': ['washer'], 'คอนกรีต': ['concrete'], 'โคม': ['lamp', 'luminaire'], 'ไฟสาธารณะ': ['street light'], 'โคมไฟ': ['lamp', 'luminaire', 'street light'],
  'ไฟถนน': ['street light', 'lamp', 'luminaire'], 'สวิตช์': ['switch'], 'รีโคลสเซอร์': ['recloser'], 'คาปาซิเตอร์': ['capacitor'],
  'ต่อลงดิน': ['ground'], 'สายดิน': ['ground'], 'หลักดิน': ['ground rod'], 'ข้อต่อ': ['connector', 'splice'], 'เด็ดเอนด์': ['deadend', 'dead end'],
  'ขายึด': ['bracket'], 'ท่อ': ['pipe', 'conduit'], 'เทป': ['tape'], 'บูชชิ่ง': ['bushing'], 'ฝาครอบ': ['cover'], 'แผ่น': ['plate'], 'เบรกเกอร์': ['breaker']
};
/* ตรงคำไทยทั้งคำ หรือพิมพ์ต้นคำอย่างน้อย 2 ตัว เช่น "ยึด" → ยึดโยง · คำที่ไม่ใช่ไทยค้นตรงตามเดิม */
const synOf = w => { if (!/[฀-๿]/.test(w)) return [w];
  const ks = SYN[w] ? [w] : Object.keys(SYN).filter(k => w.length >= 2 && k.startsWith(w)); /* มีคำตรงตัวใช้คำนั้น ไม่งั้นใช้ต้นคำ */
  return [w, ...new Set(ks.flatMap(k => SYN[k]))] };
function runSearch() {
  const host = $('#sres'); if (!host) return;
  const words = srch.q.toLowerCase().split(/\s+/).filter(Boolean), F = favs(), alts = words.map(synOf);
  const res = !words.length ? F.map(k => CATIDX[k]).filter(e => e && (srch.type === 'all' || e.t === srch.type))
    : CAT.filter(e => (srch.type === 'all' || e.t === srch.type) && alts.every(a => a.some(w => e._s.includes(w)))).slice(0, 80);
  host.innerHTML = (!words.length ? `<div class="t2" style="margin:2px 4px 8px">${res.length ? 'รายการโปรด' : 'พิมพ์ค้นหา แล้วแตะ ☆ เพื่อเก็บรายการที่ใช้บ่อยไว้ตรงนี้'}</div>` : '') +
    res.map(e => `<div class="res"><div class="grow" onclick="pick('${e.t}','${esc(e.c)}')"><div style="font-size:14px;font-weight:600;line-height:1.3">${esc(e.n)}</div>
      <div class="t2"><span class="badge ${e.t === 's' ? 'blue' : ''}">${e.t === 's' ? 'ชุด SET' : 'พัสดุ'}</span> ${esc(e.c)}${e.t === 'm' ? ' · ' + esc(matInfo(e.c).u) : ''}</div></div>
      <button class="fav" onclick="toggleFav('${e.t}','${esc(e.c)}')" aria-label="รายการโปรด">${ic(F.includes(e.t + ':' + e.c) ? 'star-filled' : 'star')}</button></div>`).join('') +
    (words.length && !res.length ? '<div class="empty">ไม่พบ — ลองคำอื่น หรือกด "พิมพ์เอง"</div>' : '');
}
function pick(t, c) {
  if (srch.to === 'wire') { const s = curSpan(); s.code = c; save(s); closeSheet(); renderSpan(); return }
  if (srch.to === 'guy') { const p = cur(), g = p.guys.find(x => x.id === srch.gid); g.t = t; g.code = c; job.defGuy = { t, code: c }; save(p); closeSheet(); renderPole(); return }
  const p = cur(), ex = p.items.find(x => x.t === t && x.code === c && x.st === srch.st);
  if (ex) ex.qty += 1; else p.items.push(mkItem(t, c, srch.st, 1));
  save(p); closeSheet(); renderPole(); toast('เพิ่ม ' + catName(t, c).slice(0, 40));
}
async function addCustom() { const n = await askText('ชื่อรายการ', srch.q); if (!n) return; const u = await askText('หน่วย', 'ชุด'); const p = cur();
  p.items.push(mkItem('c', '', srch.st, 1, { name: n, unit: u || '', dept: 'แรงสูง' })); save(p); closeSheet(); renderPole() }

/* ---------- LIST ---------- */
let listF = 'all';
function renderList() {
  if (isIns()) return renderInsList();
  const ps = poles().sort((a, b) => a.no - b.no), ms = marks(), nd = ps.filter(p => p.done).length;
  const f = listF === 'todo' ? ps.filter(p => !p.done) : listF === 'done' ? ps.filter(p => p.done) : ps;
  let h = `<div class="h1">${ps.length} ต้น</div><div class="t2" style="margin:0 4px 12px">ก่อสร้างเสร็จ ${nd} ต้น${ps.length ? ` · ${Math.round(nd * 100 / ps.length)}%` : ''}</div>
    <div class="seg" style="margin-bottom:12px">${[['all', 'ทั้งหมด'], ['todo', 'รอทำ ' + (ps.length - nd)], ['done', 'เสร็จ ' + nd]].map(([k, n]) => `<button class="${listF === k ? 'on' : ''}" onclick="listF='${k}';renderList()">${n}</button>`).join('')}</div>`;
  if (!f.length) h += `<div class="empty">${ic('map-pin')}<div>ยังไม่มีเสา — ไปแท็บแผนที่ แล้วกด "เสาตรงที่ยืน"</div></div>`;
  f.forEach(p => { const t = poleTexts(p), s = poleStyle(p);
    h += `<div class="card tap" onclick="openPole('${p.id}')"><div class="row" style="align-items:flex-start">
      <div style="width:16px;height:16px;margin-top:4px;border:${s.w}px solid ${s.bd};background:${s.bg};flex:0 0 auto${concItem(p) ? ';box-shadow:0 0 0 2px var(--surface),0 0 0 4px var(--conc)' : ''}"></div>
      <div class="grow"><div class="row" style="gap:6px;flex-wrap:wrap"><span class="t1">${esc(p.label)}</span>${p.height ? `<span class="badge">${esc(p.height)} ม.</span>` : ''}
        ${p.kind === 'new' ? '<span class="badge blue">ปักใหม่</span>' : p.kind === 'remove' ? '<span class="badge red">รื้อเสา</span>' : ''}${(p.guys || []).length ? `<span class="badge">โยง ${p.guys.length}</span>` : ''}${concItem(p) ? '<span class="badge" style="background:#f1e3ff;color:#7a00cc">เทโคน</span>' : ''}${adv() && ADV.analyze(p).length ? `<span class="badge" style="background:#fff1d6;color:#a15c00">${ic('info-circle', 's')} แนะนำ ${ADV.analyze(p).length}</span>` : ''}${p.lat == null ? '<span class="badge red">ไม่มีพิกัด</span>' : ''}</div>
        ${t.rem.map(x => `<div style="color:var(--red);font-size:14px;font-weight:600">${esc(x)}</div>`).join('')}
        ${t.cons.map(x => `<div style="color:var(--blue);font-size:14px;font-weight:600">${esc(x)}</div>`).join('')}
        ${!t.rem.length && !t.cons.length ? '<div class="t2">ยังไม่มีรายการ</div>' : ''}${p.note ? `<div class="t2">${esc(p.note)}</div>` : ''}</div>
      <button class="x" style="color:${p.done ? 'var(--green)' : 'var(--muted)'}" onclick="event.stopPropagation();quickDone('${p.id}')" aria-label="ทำเสร็จ">${ic(p.done ? 'square-check' : 'square', 'l')}</button></div></div>` });
  if (ms.length) { h += '<div class="lbl">หมุดอื่น</div>'; ms.forEach(p => { const M = MARKS[p.cat] || MARKS.note; h += `<div class="card tap" onclick="openPole('${p.id}')"><div class="row"><div class="mk-icon">${ic(M.i, 's')}</div><div class="grow"><div class="t1">${esc(p.label)} · ${esc(M.n)}</div><div class="t2">${esc(p.note || '')}</div></div></div></div>` }) }
  h += `<button class="btn accent" onclick="addPoleNoMap()">${ic('plus')} เพิ่มเสาตรงที่ยืน</button>`;
  $('#view-list').innerHTML = h;
}
function quickDone(id) { const p = P(id); p.done = !p.done; if (p.done) SFX.done(); save(p); renderList() }
async function addPoleNoMap() { const f = await getFix(); const p = newPoint('pole', f, f ? 'gps' : 'none', f && f.acc); autoSpan(p); save(p); openPole(p.id); if (!f) toast('ยังไม่ได้พิกัด — กด GPS หรือ ย้าย ทีหลัง') }

/* ---------- ข้อความลงผัง (แบบผัง กฟภ.) ---------- */
function poleTexts(p) { // แดง = รื้อถอน, น้ำเงิน = ติดตั้ง
  const cons = [], rem = [];
  if (p.cat === 'pole') {
    if (p.kind === 'new' && p.height) cons.push(`${p.height}(IN)`);
    if (p.kind === 'remove') rem.push(`${p.height || 'เสา'}(RM)`);
    if (p.struct) cons.push(p.struct);
    if (p.structRm) rem.push('RM ' + p.structRm);
    (p.equip || []).forEach(e => { if (e.st === 'cons') cons.push(eqText(e)); if (e.st === 'rem') rem.push(eqText(e)) });
  }
  (p.items || []).filter(i => i.qty).forEach(i => (i.st === 'cons' ? cons : rem).push(`${i.st === 'cons' ? 'ติดตั้ง' : 'รื้อถอน'} ${shortName(i)} ${fmt(i.qty)}`));
  return { cons, rem };
}

/* ---------- BOM ---------- */
let bomExpand = false;
function aggregate() {
  const mat = {}, set = {};
  const addM = (dept, code, st, q, name, unit) => { if (!q) return; const k = dept + '|' + code;
    if (!mat[k]) { const i = name ? { n: name, u: unit || '' } : matInfo(code); mat[k] = { dept, code: name ? '' : code, n: i.n, u: i.u, cons: 0, rem: 0, reu: 0 } } mat[k][st] += q };
  const addIt = it => { if (!it.qty) return; const dept = it.dept || 'แรงสูง', k = dept + '|' + it.t + ':' + it.code + ':' + (it.t === 'c' ? it.name : '');
    if (!set[k]) set[k] = { dept, t: it.t, code: it.code, n: itemName(it), u: unitOf(it), cons: 0, rem: 0, reu: 0 }; set[k][it.st] += it.qty;
    if (it.t === 'm') addM(dept, it.code, it.st, it.qty);
    else if (it.t === 'c') addM(dept, 'c:' + it.name, it.st, it.qty, it.name + ' (กำหนดเอง)', it.unit);
    else compsOf(it).forEach(c => { const per = it.st === 'reu' ? c[2] : (it.st === 'rem' ? (c.length > 3 ? c[3] : c[1]) : c[1]); addM(dept, c[0], it.st, per * it.qty) }) };
  poles().forEach(p => {
    if ((p.kind === 'new' || p.kind === 'remove') && POLE_CODES[p.height]) addIt({ t: 'm', code: POLE_CODES[p.height], st: p.kind === 'new' ? 'cons' : 'rem', qty: 1, dept: 'แรงสูง' });
    (p.guys || []).forEach(g => { if (g.st !== 'exist') addIt({ t: g.t || 's', code: g.code || DEF_GUY.code, st: g.st, qty: 1, dept: 'แรงสูง' }) });
  });
  job.points.filter(p => !p.del).forEach(p => (p.items || []).forEach(addIt));
  spans().forEach(s => {
    const L = spanLen(s), dept = s.volt === 'LV' ? 'แรงต่ำ' : 'แรงสูง';
    const add = (st, wire, ph, code) => { const q = L * ph; if (!q) return;
      if (code) addIt({ t: 'm', code, st, qty: q, dept }); else addIt({ t: 'c', code: '', name: 'สาย ' + wire, unit: 'ม.', st, qty: q, dept }) };
    if (s.st === 'cons' || s.st === 'both') add('cons', s.wire, s.phases, s.code);
    if (s.st === 'rem') add('rem', s.wire, s.phases, s.code);
    if (s.st === 'both') add('rem', s.remWire || s.wire, s.remPhases || s.phases, s.remWire ? '' : s.code);
  });
  return { mat, set };
}
function renderBom() {
  const { mat, set } = aggregate(), rows = Object.values(bomExpand ? mat : set).filter(r => r.cons || r.rem || r.reu);
  const ps = poles(), sp = spans(), lenBy = st => lineSpans(sp.filter(s => s.st === st || s.st === 'both')).reduce((a, s) => a + spanLen(s), 0);
  const C = job.counters || [], sum = c => ps.reduce((a, p) => a + ctrQty(p, c), 0);
  let h = `<div class="h1">สรุปวัสดุ</div><div class="t2" style="margin:0 4px 12px">${esc(job.name)}</div>
    ${isIns() ? `<div class="stats"><div class="stat"><div class="v">${ps.length}</div><div class="l">เสาทั้งหมด</div></div>
    ${C.map(c => `<div class="stat"><div class="v" style="color:${COLOR[c.st]}">${fmt(sum(c))}</div><div class="l">${c.st === 'cons' ? 'ติดตั้ง' : 'รื้อถอน'} ${esc(c.short)}</div></div>`).join('')}
    <div class="stat"><div class="v" style="color:var(--green)">${ps.filter(p => p.done).length}</div><div class="l">เสร็จแล้ว</div></div></div>` : `<div class="stats">
    <div class="stat"><div class="v">${ps.length}</div><div class="l">เสาทั้งหมด</div></div>
    <div class="stat"><div class="v" style="color:var(--blue)">${ps.filter(p => p.kind === 'new').length}</div><div class="l">ปักใหม่</div></div>
    <div class="stat"><div class="v" style="color:var(--red)">${ps.filter(p => p.kind === 'remove').length}</div><div class="l">รื้อเสา</div></div>
    <div class="stat"><div class="v" style="color:var(--blue)">${fmt(lenBy('cons'))}</div><div class="l">ม. แนวสายใหม่</div></div>
    <div class="stat"><div class="v" style="color:var(--red)">${fmt(lenBy('rem'))}</div><div class="l">ม. แนวรื้อสาย</div></div>
    <div class="stat"><div class="v">${ps.reduce((a, p) => a + (p.guys || []).filter(g => g.st === 'cons').length, 0)}</div><div class="l">โยงใหม่</div></div></div>`}
    <div class="seg" style="margin-bottom:12px"><button class="${!bomExpand ? 'on' : ''}" onclick="bomExpand=false;renderBom()">แบบชุด SET</button><button class="${bomExpand ? 'on' : ''}" onclick="bomExpand=true;renderBom()">กระจายเป็นพัสดุ</button></div>`;
  if (!rows.length) h += `<div class="empty">${ic('clipboard-list')}<div>ยังไม่มีรายการ</div></div>`;
  DEPTS.forEach(d => { const r = rows.filter(x => x.dept === d).sort((a, b) => String(a.code).localeCompare(String(b.code))); if (!r.length) return;
    h += `<div class="lbl">แผนก${d}</div><table class="bom"><tr><th>รายการ</th><th>หน่วย</th><th style="color:var(--blue)">ติดตั้ง</th><th style="color:var(--red)">รื้อ</th><th>นำกลับ</th></tr>` +
      r.map(x => `<tr><td><div style="font-weight:600">${esc(x.n)}</div><div class="cd">${esc(x.code || '')}</div></td><td>${esc(x.u)}</td><td style="color:var(--blue);font-weight:700">${x.cons ? fmt(x.cons) : ''}</td><td style="color:var(--red);font-weight:700">${x.rem ? fmt(x.rem) : ''}</td><td>${x.reu ? fmt(x.reu) : ''}</td></tr>`).join('') + '</table>' });
  $('#view-bom').innerHTML = h;
}

/* ---------- EXPORT ---------- */
/* ตรวจก่อนส่งออก + ค่าที่ GIS ต้องใช้แต่ไม่ได้ถามตอนสำรวจ (job.gis) */
function gisCard() {
  const c = DFC.cfg(), w = DFC.build().warn, hard = w.filter(x => !x.soft).length, sg = (k, l) => `<div class="seg" style="margin:6px 0 12px">${l.map(([v, t]) => `<button class="${String(c[k]) === String(v) ? 'on' : ''}" onclick="setGis('${k}','${v}')">${t}</button>`).join('')}</div>`;
  return `<div class="card" id="gis-card"><div class="row" style="align-items:flex-start"><div class="grow"><div class="t1">${ic(w.length ? 'alert-triangle' : 'circle-check', 's')} ตรวจก่อนลง GIS</div><div class="t2">${w.length ? (hard ? `ควรแก้ ${hard} จุด` : 'ไม่มีจุดที่ต้องแก้') + (w.length > hard ? ` · ให้ดู ${w.length - hard} จุด` : '') : 'ข้อมูลครบ พร้อมส่งออก'}</div></div></div>
    ${w.slice(0, 12).map(x => `<div class="row tap" style="padding:7px 0;border-top:1px solid var(--line)" ${x.pid ? `data-x="${esc(x.pid)}" onclick="openPole(this.dataset.x)"` : x.sid ? `data-x="${esc(x.sid)}" onclick="openSpan(this.dataset.x)"` : ''}><div class="grow t2" style="${x.soft ? '' : 'color:var(--red)'}">${esc(x.t)}</div><span class="t2">›</span></div>`).join('')}${w.length > 12 ? `<div class="t2">และอีก ${w.length - 12} จุด (ดูครบใน drawing_plan.md)</div>` : ''}
    <details style="margin-top:10px"><summary class="t1">ค่าที่ใช้ลง GIS</summary><div style="margin-top:10px">
      <div class="t2">ระบบแรงสูง</div>${sg('kv', [['M2', '22 kV'], ['M1', '33 kV']])}<div class="t2">แรงสูง 2 เส้น และหม้อแปลง 1 เฟส ต่อเฟส</div>${sg('mv2', [[6, 'AB'], [3, 'BC'], [5, 'CA']])}
      <div class="t2">แรงต่ำ 1 เฟส ต่อเฟส</div>${sg('lv1', [[4, 'A'], [2, 'B'], [1, 'C']])}<div class="t2">โคมไฟสาธารณะ</div>${sg('lamp', Object.entries(DFC.LAMPS).map(([k, v]) => [k, v[0]]))}</div></details></div>`;
}
function setGis(k, v) { job.gis = Object.assign({}, job.gis, { [k]: v }); SFX.pick(); save(); const y = $('#gis-card details').open; renderExport(); $('#gis-card details').open = y }
function renderExport() {
  const card = (icon, t, d, btn) => `<div class="card"><div class="row" style="align-items:flex-start"><div class="ji job improve" style="width:42px;height:42px;border-radius:6px;display:grid;place-items:center;border:1px solid var(--line-2);color:var(--ink)">${ic(icon)}</div><div class="grow"><div class="t1">${t}</div><div class="t2">${d}</div></div></div>${btn}</div>`;
  $('#view-export').innerHTML = `<div class="h1">ส่งออก</div><div class="t2" style="margin:0 4px 12px">ไฟล์ทั้งหมดสร้างในเครื่อง ใช้ได้แม้ไม่มีเน็ต</div>
    ${isIns() ? '' : gisCard()}
    ${card('package-export', 'แพ็กเขียนแบบ (ZIP)', 'ชุดนำเข้างานออกแบบใน GIS (แยกชั้น รหัส ข้อความแบบผัง กฟภ.) · drawing_plan.md วิธีนำเข้า ให้คนหรือ Claude ทำตาม · BOM · รูปหน้างาน', `<button class="btn accent" onclick="exportPack()">${ic('download')} ดาวน์โหลดแพ็กเขียนแบบ</button>`)}
    ${card('file-spreadsheet', 'Excel ประมาณการ', 'BOM แยกแผนก ทั้งแบบชุด SET และกระจายเป็นพัสดุ + รายเสา + ช่วงสาย', `<button class="btn tonal" onclick="exportXls()">${ic('download', 's')} ดาวน์โหลด .xls</button>`)}
    ${card('world', 'KML', 'เปิดใน Google Earth / Google My Maps', `<button class="btn tonal" onclick="exportKml()">${ic('download', 's')} ดาวน์โหลด .kml</button>`)}
    ${card('file-text', 'CSV รายเสา', 'พิกัด ข้อความรื้อ/ติดตั้ง โยง หมายเหตุ ลิงก์ Google Maps', `<button class="btn tonal" onclick="exportPolesCsv()">${ic('download', 's')} ดาวน์โหลด .csv</button>`)}
    ${isIns() ? `<div class="lbl">ตั้งค่างานนี้</div><div class="card"><div class="t2">ตัวนับ: ${(job.counters || []).map(c => (c.st === 'cons' ? 'ติดตั้ง ' : 'รื้อถอน ') + esc(c.short) + ' = ' + esc(catName(c.t, c.code))).join(' · ')}</div></div>` : `<div class="lbl">ตั้งค่างานนี้</div>
    <div class="card"><div class="row"><div class="grow"><div class="t1">ลากสายต่อจากเสาต้นก่อนอัตโนมัติ</div><div class="t2">สายเริ่มต้น ${esc(spanLabel(job.defWire))}</div></div>
      <button class="x" style="color:${job.autoSpan ? 'var(--primary)' : 'var(--muted)'}" onclick="job.autoSpan=!job.autoSpan;save();renderExport()">${ic(job.autoSpan ? 'square-check' : 'square', 'l')}</button></div>
      <div class="t2" style="margin-top:8px">ชุดโยงเริ่มต้น: ${esc(catName(job.defGuy.t, job.defGuy.code))}</div>
      ${job.counters ? `<div class="t2" style="margin-top:6px">ตัวนับ: ${job.counters.map(c => (c.st === 'cons' ? 'ติดตั้ง ' : 'รื้อถอน ') + esc(c.short) + ' = ' + esc(catName(c.t, c.code))).join(' · ')}</div>` : ''}
      <div class="chips" style="margin-top:10px">${job.presets.map(p => `<span class="chip">${ic('bolt', 's')} ${esc(p.name)} <span style="cursor:pointer;display:inline-flex" onclick="delPreset('${p.id}')">${ic('x', 's')}</span></span>`).join('') || '<span class="t2">ยังไม่มีสูตรด่วน — บันทึกได้จากหน้าเสา</span>'}</div></div>
    ${rulesCard()}`}
    <button class="btn ghost" onclick="backupJob()">${ic('device-floppy', 's')} สำรองงานนี้ (.json)</button>`;
}
function rulesCard() {
  const R = ADV.rules(), inp = (k, v, unit) => `<input type="number" inputmode="numeric" value="${v}" style="width:90px;text-align:center" onchange="setRule('${k}',parseFloat(this.value)||${ADV.DEF[k]})"> <span class="t2">${unit}</span>`;
  return `<div class="lbl">คำแนะนำตามมาตรฐาน (ป๊อปอัปตอนปักเสา)</div><div class="card">
    <div class="row"><div class="grow"><div class="t1">แสดงคำแนะนำอัตโนมัติ</div><div class="t2">ไม่บังคับ — กด "ไม่ใช้" ได้ทุกครั้ง</div></div>
      <button class="x" style="color:${R.on ? 'var(--primary)' : 'var(--muted)'}" onclick="setRule('on',${!R.on})">${ic(R.on ? 'square-check' : 'square', 'l')}</button></div>
    <div class="item"><div class="grow nm">ช่วงเสาแรงสูงไม่เกิน</div>${inp('mvMax', R.mvMax, 'ม.')}</div>
    <div class="item"><div class="grow nm">ช่วงเสาแรงต่ำไม่เกิน</div>${inp('lvMax', R.lvMax, 'ม.')}</div>
    <div class="item" style="flex-wrap:wrap"><div class="grow nm">Storm Guy (นับระยะทางตามแนวสาย)</div>
      <div class="seg" style="width:100%;margin-top:6px"><button class="${R.area !== 'open' ? 'on' : ''}" onclick="setRule('area','normal')">พื้นที่ทั่วไป ${R.stormMin}-${R.stormMax} ม.</button><button class="${R.area === 'open' ? 'on' : ''}" onclick="setRule('area','open')">พื้นที่โล่ง ${R.openMin}-${R.openMax} ม.</button></div></div>
    <div class="item"><div class="grow nm">ทั่วไป ตั้งแต่ / ไม่เกิน</div>${inp('stormMin', R.stormMin, '')}${inp('stormMax', R.stormMax, 'ม.')}</div>
    <div class="item"><div class="grow nm">โล่ง ตั้งแต่ / ไม่เกิน</div>${inp('openMin', R.openMin, '')}${inp('openMax', R.openMax, 'ม.')}</div>
    <div class="t2" style="margin-top:8px">มุมเลี้ยว → หัวเสา ตามรหัสชุด SET กฟภ.: SP 0-5° · DP 5-30° · DDE 30-60° · DE/DE เกิน 60° · เสาต้นปลาย DE + โยงต้นปลาย (GY-21)<br>
      ช่วงเสาเกินระยะที่ตั้ง = แจ้งเตือนอย่างเดียว ไม่บังคับ</div></div>`;
}
function setRule(k, v) { job.rules = Object.assign({}, job.rules || {}, { [k]: v }); save(); renderExport() }
function delPreset(id) { job.presets = job.presets.filter(p => p.id !== id); save(); renderExport() }
async function jobPhotoData(j) { /* รูปทั้งหมดของงาน {id: dataURL} — ใส่ในไฟล์สำรองให้กู้คืนได้ครบ */
  const out = {}; for (const p of j.points.filter(p => !p.del)) for (const id of p.photos || []) { const u = await phGet(p, id); if (u) out[id] = u } return out;
}
async function backupJob() { toast('กำลังเตรียมไฟล์สำรอง…'); const photoData = await jobPhotoData(job);
  EXP.download(new Blob([JSON.stringify(Object.assign({}, job, { photoData }))], { type: 'application/json' }), safeName(job.name) + '_backup_' + today() + '.json'); toast('ดาวน์โหลดไฟล์สำรองแล้ว') }
function featureData() {
  const Z = 47;
  const ps = poles().filter(p => p.lat != null).sort((a, b) => a.no - b.no);
  const poleRows = ps.map(p => { const t = poleTexts(p), u = GEO.utm(p.lat, p.lng, Z);
    return { p, u, attrs: { PID: p.label, NO: p.no, KIND: p.kind, HEIGHT: p.height || '', STRUCT_IN: p.struct || '', STRUCT_RM: p.structRm || '',
      EQUIP: allEquip(p).map(eqText).join(', '), TXT_IN: t.cons.join(' / '), TXT_RM: t.rem.join(' / '), GUYS: (p.guys || []).length, DONE: p.done ? 1 : 0, NOTE: p.note || '',
      LAT: p.lat, LON: p.lng, X47: u.x, Y47: u.y } } });
  const wl = WR.solve(0, 99).line; /* แนวเส้นจริงแบบผัง กฟภ. (แรงสูงห่างเสา 4 ม. แรงต่ำ 6 ม.) */
  const spanRows = spans().filter(s => P(s.a).lat != null && P(s.b).lat != null).map(s => { const a = P(s.a), b = P(s.b), w = wl[s.id] || [a, b];
    return { s, a, b, w, attrs: { FROM_P: a.label, TO_P: b.label, VOLT: s.volt, WIRE: s.wire, PHASES: s.phases, STATUS: s.st, LEN_M: spanLen(s), TOTAL_M: spanLen(s) * s.phases,
      LABEL: spanLabel(s), COLOR: s.st === 'cons' ? 'blue' : s.st === 'rem' ? 'red' : s.st === 'both' ? 'purple' : 'black', CODE: s.code || '' } } });
  const guyRows = []; ps.forEach(p => (p.guys || []).forEach((g, i) => { const end = GEO.dest(p, g.brg, 9);
    guyRows.push({ p, end, attrs: { PID: p.label, NO: i + 1, STATUS: g.st, BRG: g.brg, DIR_TH: dirName(g.brg), CODE: g.code || '', SET_NAME: catName(g.t || 's', g.code || DEF_GUY.code), COLOR: g.st === 'cons' ? 'blue' : g.st === 'rem' ? 'red' : 'black' } }) }));
  const labelRows = []; ps.forEach(p => { const t = poleTexts(p); let i = 0;
    [...t.rem.map(x => [x, 'red', 'RM']), ...t.cons.map(x => [x, 'blue', 'IN'])].forEach(([txt, col, tag]) => {
      const at = GEO.dest(p, 0, 6 + i * 5); i++; // เรียงข้อความขึ้นไปทางเหนือ ห่างกัน 5 ม. ไม่ให้ทับกัน
      labelRows.push({ at, attrs: { PID: p.label, TEXT: txt, COLOR: col, TAG: tag, ROW: i, LAT: p.lat, LON: p.lng } }) }) });
  const markRows = marks().filter(p => p.lat != null).map(p => { const t = poleTexts(p); return { p, attrs: { MID: p.label, CAT: p.cat, CAT_TH: (MARKS[p.cat] || MARKS.note).n, NOTE: p.note || '', TXT: [...t.rem, ...t.cons].join(' / ') } } });
  return { Z, poleRows, spanRows, guyRows, labelRows, markRows };
}
const FLD = {
  poles: [{ n: 'PID', t: 'C', l: 20 }, { n: 'NO', t: 'N', l: 5 }, { n: 'KIND', t: 'C', l: 8 }, { n: 'HEIGHT', t: 'C', l: 6 }, { n: 'STRUCT_IN', t: 'C', l: 40 }, { n: 'STRUCT_RM', t: 'C', l: 40 },
    { n: 'EQUIP', t: 'C', l: 200 }, { n: 'TXT_IN', t: 'C', l: 254 }, { n: 'TXT_RM', t: 'C', l: 254 }, { n: 'GUYS', t: 'N', l: 3 }, { n: 'DONE', t: 'N', l: 1 }, { n: 'NOTE', t: 'C', l: 254 },
    { n: 'LAT', t: 'N', l: 12, d: 7 }, { n: 'LON', t: 'N', l: 12, d: 7 }, { n: 'X47', t: 'N', l: 12, d: 2 }, { n: 'Y47', t: 'N', l: 12, d: 2 }],
  spans: [{ n: 'FROM_P', t: 'C', l: 20 }, { n: 'TO_P', t: 'C', l: 20 }, { n: 'VOLT', t: 'C', l: 3 }, { n: 'WIRE', t: 'C', l: 30 }, { n: 'PHASES', t: 'N', l: 2 }, { n: 'STATUS', t: 'C', l: 6 },
    { n: 'LEN_M', t: 'N', l: 8, d: 1 }, { n: 'TOTAL_M', t: 'N', l: 9, d: 1 }, { n: 'LABEL', t: 'C', l: 80 }, { n: 'COLOR', t: 'C', l: 8 }, { n: 'CODE', t: 'C', l: 12 }],
  guys: [{ n: 'PID', t: 'C', l: 20 }, { n: 'NO', t: 'N', l: 2 }, { n: 'STATUS', t: 'C', l: 6 }, { n: 'BRG', t: 'N', l: 4 }, { n: 'DIR_TH', t: 'C', l: 60 }, { n: 'CODE', t: 'C', l: 12 }, { n: 'SET_NAME', t: 'C', l: 200 }, { n: 'COLOR', t: 'C', l: 8 }],
  labels: [{ n: 'PID', t: 'C', l: 20 }, { n: 'TEXT', t: 'C', l: 200 }, { n: 'COLOR', t: 'C', l: 8 }, { n: 'TAG', t: 'C', l: 2 }, { n: 'ROW', t: 'N', l: 2 }, { n: 'LAT', t: 'N', l: 12, d: 7 }, { n: 'LON', t: 'N', l: 12, d: 7 }],
  marks: [{ n: 'MID', t: 'C', l: 20 }, { n: 'CAT', t: 'C', l: 8 }, { n: 'CAT_TH', t: 'C', l: 40 }, { n: 'NOTE', t: 'C', l: 254 }, { n: 'TXT', t: 'C', l: 254 }]
};
function gisFiles(fd, crs) { // crs: 'wgs84' | 'utm47'
  const c = crs === 'utm47' ? (ll => { const u = GEO.utm(ll.lat, ll.lng, fd.Z); return [u.x, u.y] }) : (ll => [ll.lng, ll.lat]);
  const prj = crs === 'utm47' ? GEO.prjUTM(fd.Z) : GEO.PRJ_WGS84, out = [], dir = 'gis_' + crs + '/';
  const put = (name, sf) => { ['shp', 'shx', 'dbf', 'cpg'].forEach(e => out.push({ name: dir + name + '.' + e, data: sf[e] })); out.push({ name: dir + name + '.prj', data: prj }) };
  put('poles', EXP.shapefile('point', fd.poleRows.map(r => ({ coords: [c(r.p)], attrs: r.attrs })), FLD.poles));
  put('spans', EXP.shapefile('line', fd.spanRows.map(r => ({ coords: r.w.map(c), attrs: r.attrs })), FLD.spans));
  if (fd.guyRows.length) put('guys', EXP.shapefile('line', fd.guyRows.map(r => ({ coords: [c(r.p), c(r.end)], attrs: r.attrs })), FLD.guys));
  put('labels', EXP.shapefile('point', fd.labelRows.map(r => ({ coords: [c(r.at)], attrs: r.attrs })), FLD.labels));
  if (fd.markRows.length) put('marks', EXP.shapefile('point', fd.markRows.map(r => ({ coords: [c(r.p)], attrs: r.attrs })), FLD.marks));
  return out;
}
function geojson(fd) {
  const f = [], pt = (ll, props) => f.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [ll.lng, ll.lat] } }),
    ln = (a, b, props) => f.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] } });
  fd.poleRows.forEach(r => pt(r.p, Object.assign({ layer: 'pole' }, r.attrs)));
  fd.spanRows.forEach(r => ln(r.w[0], r.w[1], Object.assign({ layer: 'span' }, r.attrs)));
  fd.guyRows.forEach(r => ln(r.p, r.end, Object.assign({ layer: 'guy' }, r.attrs)));
  fd.labelRows.forEach(r => pt(r.at, Object.assign({ layer: 'label' }, r.attrs)));
  fd.markRows.forEach(r => pt(r.p, Object.assign({ layer: 'mark' }, r.attrs)));
  return JSON.stringify({ type: 'FeatureCollection', name: job.name, features: f }, null, 1);
}
function drawingPlan(fd, D) {
  const T = JOB_TYPES[job.type], f2 = n => Number(n).toFixed(2);
  let m = `# แผนเขียนแบบ: ${job.name}\n\n` +
    `- ประเภทงาน: ${T.name} · หน่วยงาน: ${job.office || '-'} · ส่งออก ${new Date().toLocaleString('th-TH')} โดย ${userName() || '-'}\n` +
    `- เสา ${fd.poleRows.length} ต้น · ช่วงสาย ${fd.spanRows.length} ช่วง · สายยึดโยง ${fd.guyRows.length} ชุด · หมุดอื่น ${fd.markRows.length}\n` +
    `- ระบบพิกัดผัง กฟภ.: **WGS84 / UTM โซน 47N (บังคับโซน 47 ทั้งประเทศ, EPSG:32647)** — ค่า X47/Y47 ใช้วางตำแหน่งในผังได้ตรง\n\n` +
    `## ไฟล์ที่ใช้\n\n` +
    `- \`gis_design/\` — ชุดที่จัดหน้าตาเดียวกับงานออกแบบใน GIS (ชั้น DFC_*): ฟิลด์ รหัส ข้อความ มุม ตำแหน่ง แยกชั้นแล้ว ข้างในมี \`shp/\` (ชื่อฟิลด์ตัดเหลือ 10 ตัว ดู \`field_map.csv\`), \`json/\` (ชื่อฟิลด์เต็ม) และ \`import_arcmap.py\`\n` +
    `- \`gis_utm47/\` — แบบร่างเดิม (เสา สาย โยง ข้อความทุกบรรทัด หมุด) ใช้ดูประกอบ\n` +
    `- ชุด \`gis_design\` มีเฉพาะของที่มีงาน (ติดตั้ง/รื้อ/เปลี่ยน) เสาและสายเดิมที่ไม่มีงานไม่ใส่ เพราะมีใน GIS แล้ว\n\n` +
    `| ชั้น | จำนวน | คืออะไร |\n|---|---|---|\n` + Object.keys(DFC.LAYERS).filter(k => D.out[k].length).map(k => `| ${k} | ${D.out[k].length} | ${DFC.LAYERS[k][1]} |\n`).join('') +
    (D.warn.length ? `\n## ต้องตรวจก่อนนำเข้า\n\n` + D.warn.map(w => `- ☐ ${w.t}\n`).join('') : '') +
    `\n## วิธีนำเข้า (คน หรือ Claude คุมหน้าจอ)\n\n` +
    `> ขั้น 1–3 สร้างฐานข้อมูลใหม่แยกต่างหาก ไม่แตะข้อมูล กฟภ. · ตั้งแต่ขั้น 5 เป็นการแก้งานออกแบบจริง — Claude ต้องถามผู้ใช้ก่อนวาง ก่อนบันทึก (Save) และก่อนลบทุกครั้ง\n\n` +
    `1. คัดลอกโฟลเดอร์ \`gis_design\` เข้าเครื่อง Citrix ไว้ในที่ที่ชื่อเป็นอังกฤษ เช่น \`C:\\temp\\survey\\\`\n` +
    `2. ArcMap → Geoprocessing → Python แล้วพิมพ์ \`execfile(r"C:\\temp\\survey\\gis_design\\import_arcmap.py")\` → ได้ \`survey_....gdb\` ที่ชื่อฟิลด์ครบ\n` +
    `   - ใช้ Python ไม่ได้ → เครื่องมือ JSON To Features ทีละไฟล์จาก \`json/\` · ไม่ได้อีก → เปิดจาก \`shp/\`\n` +
    `3. เปิดชั้น SVY_DFC_* ทับแผนที่ เช็กว่าเสาตรงแนวและแรงสูงอยู่ฝั่งถนน ถ้าไม่ตรงให้แก้ในแอปแล้วส่งออกใหม่ (อย่าย้ายเองโดยไม่ถาม)\n` +
    `4. เปิดงานออกแบบ (Design) ของงานนี้ใน Designer ให้พร้อมแก้ไข\n` +
    `5. **ลองก่อน 1 ชิ้น:** เลือกเสา 1 ต้นจาก SVY_DFC_Pole → Copy → Paste โดยเลือกชั้นปลายทาง DFC_Pole แล้วเปิด Attributes ดูว่า SUBTYPECODE, HEIGHT, WORKFUNCTION, DESIGNTEXT, ANGLE ตามมาครบ และเสาขึ้นถูกสี ถ้าไม่ครบให้หยุดและแจ้งผู้ใช้\n` +
    `6. วางทีละชั้นตามลำดับ: Pole → MVConductor → LVConductor → Transformer → Switch → Guy → Streetlight → PointMiscellaneous → PointMiscellaneousEservice → EserviceLine (เปิด snapping ไว้)\n` +
    `7. ข้อความหัวเสา (DE, R4 ฯลฯ) อยู่ใน LABEL_Struct — แสดงด้วย Label ฟิลด์ TEXT สีตาม COLOR แล้วแปลงเป็นข้อความ\n` +
    `8. ไล่ตรวจกับตารางด้านล่าง ติ๊ก ☐ → ☑ ทีละต้น · ช่อง SVY_ID บอกว่าเป็นเสาไหนในแอป\n` +
    `9. ให้คนเติมเอง: เลข PEANO หม้อแปลง (ใส่ 77-777777 ไว้ก่อนแบบที่ใช้กัน), สายป้อน, เส้นหลัก/แยก (ใส่ L = แยก ให้ก่อน), OHGW, เลขงาน/WBS\n\n` +
    `## สัญลักษณ์และรหัส\n\n- WORKFUNCTION: 1 = ติดตั้ง, 2 = รื้อถอน, -10 = เปลี่ยน (ข้อความ 2 บรรทัด)\n- แรงสูงห่างเสา 4 ม. ฝั่งถนน · แรงต่ำ 6 ม. อีกฝั่ง · ความยาวจริงอยู่ที่ MEASURELENGTH (วัดเสาถึงเสา)\n- ANGLE หมุนทวนเข็มนาฬิกา\n\n` +
    `## รายการเสา\n\n| ✓ | เสา | X47 | Y47 | Lat, Lng | ข้อความสีแดง (รื้อ) | ข้อความสีน้ำเงิน (ติดตั้ง) | โยง (ทิศ) |\n|---|---|---|---|---|---|---|---|\n`;
  fd.poleRows.forEach(({ p, u }) => { const t = poleTexts(p);
    m += `| ☐ | ${p.label} | ${f2(u.x)} | ${f2(u.y)} | ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)} | ${t.rem.join('<br>')} | ${t.cons.join('<br>')} | ${(p.guys || []).map(g => (g.st === 'cons' ? 'ใหม่ ' : g.st === 'rem' ? 'รื้อ ' : 'เดิม ') + g.brg + '° ' + dirName(g.brg)).join('<br>')} |\n` });
  m += `\n## ช่วงสาย\n\n| ✓ | จาก | ถึง | ข้อความ | แรงดัน | ระยะ (ม.) | สายรวม (ม.) |\n|---|---|---|---|---|---|---|\n`;
  fd.spanRows.forEach(({ s, a, b }) => { m += `| ☐ | ${a.label} | ${b.label} | ${spanLabel(s)} | ${s.volt === 'MV' ? 'แรงสูง' : 'แรงต่ำ'} | ${spanLen(s)} | ${spanLen(s) * s.phases} |\n` });
  if (fd.markRows.length) { m += `\n## หมุดอื่น\n\n| จุด | ชนิด | Lat, Lng | หมายเหตุ |\n|---|---|---|---|\n`; fd.markRows.forEach(({ p, attrs }) => { m += `| ${p.label} | ${attrs.CAT_TH} | ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)} | ${(p.note || '').replace(/\n/g, ' ')} |\n` }) }
  return m;
}
const num = v => v ? Number(Number(v).toFixed(3)) : '';
function bomRows(expand) {
  const { mat, set } = aggregate(), rows = Object.values(expand ? mat : set).filter(r => r.cons || r.rem || r.reu), out = [];
  DEPTS.forEach(d => rows.filter(r => r.dept === d).forEach(r => out.push([d, r.code || '', r.n, r.u, num(r.cons), num(r.rem), num(r.reu)])));
  return out;
}
function poleCsvRows() {
  const rows = [['เสา', 'ชนิด', 'สูง(ม.)', 'Lat', 'Lng', 'X47', 'Y47', 'ชุดหัวเสา IN', 'รื้อ RM', 'ข้อความรื้อถอน', 'ข้อความติดตั้ง', 'โยง', 'เสร็จ', 'หมายเหตุ', 'Google Maps']];
  poles().sort((a, b) => a.no - b.no).forEach(p => { const t = poleTexts(p), u = p.lat != null ? GEO.utm(p.lat, p.lng, 47) : null;
    rows.push([p.label, p.kind, p.height || '', p.lat ?? '', p.lng ?? '', u ? u.x.toFixed(2) : '', u ? u.y.toFixed(2) : '', p.struct || '', p.structRm || '', t.rem.join(' / '), t.cons.join(' / '),
      (p.guys || []).map(g => g.st + ' ' + g.brg + '°').join(', '), p.done ? '✓' : '', p.note || '', p.lat != null ? `https://www.google.com/maps?q=${p.lat},${p.lng}` : '']) });
  return rows;
}
function xlsText() {
  const H = ['แผนก', 'รหัส', 'รายการ', 'หน่วย', 'ติดตั้ง', 'รื้อถอน', 'นำกลับใช้'];
  return EXP.xls([
    { name: 'BOM ชุด SET', rows: [['BOM (แบบชุด SET): ' + job.name], H, ...bomRows(false)], head: 1 },
    { name: 'BOM พัสดุ', rows: [['BOM (กระจายเป็นพัสดุ): ' + job.name], H, ...bomRows(true)], head: 1 },
    { name: 'รายเสา', rows: [['รายเสา: ' + job.name], ...poleCsvRows()], head: 1 },
    { name: 'ช่วงสาย', rows: [['ช่วงสาย: ' + job.name], ['จาก', 'ถึง', 'ข้อความ', 'แรงดัน', 'ระยะ(ม.)', 'เส้น', 'สายรวม(ม.)', 'รหัส'],
      ...spans().map(s => [P(s.a).label, P(s.b).label, spanLabel(s), s.volt, spanLen(s), s.phases, spanLen(s) * s.phases, s.code || ''])], head: 1 }
  ]);
}
function exportXls() { EXP.download(new Blob([xlsText()], { type: 'application/vnd.ms-excel' }), 'ประมาณการ_' + safeName(job.name) + '_' + today() + '.xls'); toast('ดาวน์โหลด Excel แล้ว') }
function exportPolesCsv() { EXP.download(new Blob([EXP.csv(poleCsvRows())], { type: 'text/csv' }), 'รายเสา_' + safeName(job.name) + '_' + today() + '.csv') }
function kmlText(fd) {
  const pm = [];
  fd.spanRows.forEach(r => pm.push({ name: r.attrs.LABEL, desc: r.attrs.LEN_M + ' ม.', color: r.s.st === 'cons' ? 'ffeb6f1f' : r.s.st === 'rem' ? 'ff452dd9' : r.s.st === 'both' ? 'ffea3393' : 'ff2e2326', line: r.w.map(q => [q.lng, q.lat]) }));
  fd.guyRows.forEach(r => pm.push({ name: 'โยง ' + r.attrs.PID, desc: r.attrs.SET_NAME, color: r.attrs.COLOR === 'blue' ? 'ffeb6f1f' : r.attrs.COLOR === 'red' ? 'ff452dd9' : 'ff2e2326', line: [[r.p.lng, r.p.lat], [r.end.lng, r.end.lat]] }));
  fd.poleRows.forEach(r => { const t = poleTexts(r.p); pm.push({ name: r.p.label, desc: [...t.rem, ...t.cons].join('\n'), color: r.p.kind === 'new' ? 'ffeb6f1f' : r.p.kind === 'remove' ? 'ff452dd9' : 'ffffffff', point: [r.p.lng, r.p.lat] }) });
  fd.markRows.forEach(r => pm.push({ name: r.p.label + ' ' + r.attrs.CAT_TH, desc: r.p.note || '', color: 'ff3da316', point: [r.p.lng, r.p.lat] }));
  return EXP.kml(job.name, pm);
}
function exportKml() { const fd = featureData(); if (!fd.poleRows.length) return toast('ยังไม่มีเสาที่มีพิกัด'); EXP.download(new Blob([kmlText(fd)], { type: 'application/vnd.google-earth.kml+xml' }), safeName(job.name) + '.kml') }
async function exportPack() {
  try {
    const fd = featureData(); if (!fd.poleRows.length) return toast('ยังไม่มีเสาที่มีพิกัด');
    toast('กำลังสร้างแพ็ก…'); const phd = await jobPhotoData(job);
    const H = ['แผนก', 'รหัส', 'รายการ', 'หน่วย', 'ติดตั้ง', 'รื้อถอน', 'นำกลับใช้'];
    const D = DFC.build(), files = [...DFC.files(D), ...gisFiles(fd, 'utm47'),
      { name: 'drawing_plan.md', data: drawingPlan(fd, D) },
      { name: 'drawing_plan.json', data: JSON.stringify({ job: { id: job.id, name: job.name, type: job.type, office: job.office }, crs: 'WGS84 / UTM zone 47N (EPSG:32647)',
        poles: fd.poleRows.map(r => r.attrs), spans: fd.spanRows.map(r => r.attrs), guys: fd.guyRows.map(r => Object.assign({ LAT: r.p.lat, LON: r.p.lng }, r.attrs)),
        labels: fd.labelRows.map(r => Object.assign({ AT_LAT: r.at.lat, AT_LON: r.at.lng }, r.attrs)), marks: fd.markRows.map(r => Object.assign({ LAT: r.p.lat, LON: r.p.lng }, r.attrs)) }, null, 1) },
      { name: 'survey.geojson', data: geojson(fd) }, { name: 'survey.kml', data: kmlText(fd) },
      { name: 'BOM_ชุดSET.csv', data: EXP.csv([H, ...bomRows(false)]) }, { name: 'BOM_พัสดุ.csv', data: EXP.csv([H, ...bomRows(true)]) },
      { name: 'รายเสา.csv', data: EXP.csv(poleCsvRows()) }, { name: 'ประมาณการ.xls', data: xlsText() }, { name: 'backup.json', data: JSON.stringify(job) }];
    job.points.filter(p => !p.del).forEach(p => (p.photos || []).forEach((id, i) => { if (phd[id]) files.push({ name: `photos/${safeName(p.label)}_${i + 1}.jpg`, data: EXP.dataURLBytes(phd[id]) }) }));
    EXP.download(EXP.zip(files), 'แพ็กเขียนแบบ_' + safeName(job.name) + '_' + today() + '.zip');
    toast('ดาวน์โหลดแพ็กเขียนแบบแล้ว (' + files.length + ' ไฟล์)');
  } catch (e) { console.error(e); toast('สร้างแพ็กไม่สำเร็จ: ' + e.message) }
}

/* ---------- งานลูกถ้วย: สำรวจด่วน + ตารางสรุป (ขั้นตอนเดียวกับแอป Line Post Survey) ---------- */
let insD = null, insQ = '', insF = 'all';
const insNo = l => parseInt(String(l || '').replace(/\D/g, '')) || 0;
function insNextLabel() { const n = Math.max(0, ...poles().map(p => insNo(p.label))) + 1; return 'P-' + String(n).padStart(2, '0') }
function insDefaults(p) { /* เสาที่ปักจากแผนที่ในงานลูกถ้วย: ใช้จำนวนเท่าต้นก่อน เหมือนหน้าสำรวจด่วน */
  if (!isIns() || !job.counters) return; const q = (job.insLast || { q: [3, 3] }).q; job.counters.forEach((c, i) => { if (q[i]) ctrSet(p, i, q[i]) }) }
function ctrSet(p, i, q) { const c = job.counters[i]; let it = p.items.find(x => x.code === c.code && x.st === c.st && x.t === c.t);
  if (!it) { it = mkItem(c.t, c.code, c.st, 0, { short: c.short }); p.items.push(it) } it.qty = Math.max(0, q) }
function svGpsText() { return lastFix ? `${lastFix.lat.toFixed(5)}, ${lastFix.lng.toFixed(5)} · <b style="color:${lastFix.acc > 15 ? 'var(--red)' : 'var(--green)'}">±${Math.round(lastFix.acc)} ม.</b>` : 'กำลังหา GPS…' }
function renderSurvey() {
  if (!job || !isIns()) return;
  const lp = job.insLast || { q: [3, 3] };
  if (!insD) { try { insD = JSON.parse(localStorage.getItem(draftKey()) || 'null') } catch (e) { } } /* ร่างที่ค้างไว้ (เช่น แอปรีโหลดเองตอนขึ้นเวอร์ชันใหม่) */
  if (!insD || !Array.isArray(insD.q)) insD = { label: insNextLabel(), q: lp.q.slice(), note: '' };
  if (poles().some(p => p.label === insD.label)) insD.label = insNextLabel();
  saveDraft();
  const C = job.counters, d = insD;
  const cnt = C.map((c, i) => `<div class="counter ${c.st === 'cons' ? 'cons' : 'rem'}"><div class="cl">${c.st === 'cons' ? 'ใส่ใหม่' : 'ถอดออก'} ${esc(c.short)}</div><div class="cv ${flipCls(i)}">${d.q[i] || 0}</div><div class="t2">ลูก</div>
      <div class="pm"><button onclick="svBump(${i},-1)" aria-label="ลด">−</button><button class="plus" onclick="svBump(${i},1)" aria-label="เพิ่ม">＋</button></div>
      <div class="qk">${[1, 3, 6].map(n => `<button onclick="svSet(${i},${n})">${n}</button>`).join('')}</div></div>`).join('');
  const recent = poles().sort((a, b) => (b.created || 0) - (a.created || 0))[0];
  $('#view-survey').innerHTML = `${svMapHTML()}
    <div class="row" style="margin-bottom:2px"><span class="t2">ต้นถัดไป</span><input class="sv-lab" value="${esc(d.label)}" onchange="insD.label=this.value.trim()||insNextLabel();renderSurvey()">
      <span class="grow"></span><button class="btn sm tonal" onclick="svRefreshGps()">${ic('current-location', 's')} GPS</button></div>
    <div class="row t2" style="margin:4px 2px 12px">${ic('map-pin', 's')}<span class="grow mono" id="sv-gps">${svGpsText()}</span><a style="color:var(--primary);font-weight:700;cursor:pointer" onclick="showTab('map')">ดูแผนที่</a></div>
    <div class="counters">${cnt}</div>
    <div class="row" style="margin:4px 2px 0"><span class="t1 grow">${ic('bolt', 's')} สูตรจัดชุดด่วน</span><a class="t2" style="cursor:pointer" onclick="svPreset(0)">${ic('refresh', 's')} ล้างเป็น 0</a></div>
    <div class="sv-quick">${[[3, '1 วงจร 3 เฟส'], [6, '2 วงจร 3 เฟส'], [1, '1 เฟส']].map(([n, t]) =>
      `<button class="chip ${d.q.every(x => x === n) ? 'on' : ''}" onclick="svPreset(${n})"><b>${n} / ${n}</b><span style="font-size:11px">${t}</span></button>`).join('')}</div>
    <div class="lbl">หมายเหตุ</div><textarea placeholder="พิมพ์รายละเอียดเพิ่มเติม…" oninput="insD.note=this.value;saveDraft()">${esc(d.note)}</textarea>
    ${recent ? `<div class="t2" style="text-align:center;margin-top:10px">ปักล่าสุด ${esc(recent.label)} · <a style="color:var(--primary);cursor:pointer" onclick="openPole('${recent.id}')">แก้ไข</a> · ทั้งหมด ${poles().length} ต้น</div>` : ''}
    <div class="stickbar"><button class="btn accent" onclick="svRecord()">${ic('map-pin')} ปักหมุด ${esc(d.label)}</button></div>`;
}
/* แผนที่เล็กบนหน้าสำรวจด่วน: 7 ต้นล่าสุดจากพิกัดจริง + ตำแหน่งเรา · ต้นที่เพิ่งปักตกลงมาเด้ง (เล่นครั้งเดียว) */
let _svDrop = null;
function svMapHTML() {
  const ps = poles().filter(p => p.lat != null).sort((a, b) => a.no - b.no).slice(-7), me = lastFix && lastFix.acc < 1000 ? lastFix : null;
  const all = poles(), nd = all.filter(p => p.done).length;
  const corner = nd ? `<div class="ring"><svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="5"/><circle cx="26" cy="26" r="22" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round" stroke-dasharray="138.2" stroke-dashoffset="${(138.2 * (1 - nd / all.length)).toFixed(1)}" transform="rotate(-90 26 26)"/></svg><div>${Math.round(nd * 100 / all.length)}%</div></div>`
    : `<div class="cnt">ปักแล้ว <b>${all.length}</b> ต้น</div>`;
  const acc = me ? `<div class="acc">GPS ±${Math.round(me.acc)} ม.</div>` : '';
  const pts = [...ps, ...(me ? [me] : [])];
  if (!ps.length) return `<div class="svmap">${corner}<div class="nomap">กด "ปักหมุด" ที่เสาต้นแรก แล้วหมุดจะขึ้นตรงนี้</div>${acc}</div>`;
  const W = Math.min(innerWidth || 390, 720), H = 140, lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
  const xs = pts.map(p => p.lng * kx), ys = pts.map(p => -p.lat * ky), minX = Math.min(...xs), minY = Math.min(...ys);
  /* แถบกว้างแต่เตี้ย: ยืดแกนแยกกันได้ไม่เกิน 3 เท่า ให้หมุดกระจายเต็มแถบ (เป็นแผนผังคร่าว ๆ ไม่ใช่มาตราส่วนจริง) */
  const dx = Math.max(...xs) - minX, dy = Math.max(...ys) - minY;
  let sx = Math.min((W - 130) / (dx || 1), 6), sy = Math.min((H - 64) / (dy || 1), 6);
  sx = Math.min(sx, sy * 3); sy = Math.min(sy, sx * 3);
  const ox = 30 + (W - 130 - dx * sx) / 2, oy = 36 + (H - 52 - dy * sy) / 2; /* เว้นขวา ~100px ให้วงแหวนความคืบหน้า */
  const at = p => ({ x: ox + (p.lng * kx - minX) * sx, y: oy + (-p.lat * ky - minY) * sy });
  const fresh = _svDrop && Date.now() - _svDrop.t < 1200 ? _svDrop.id : null; if (fresh) _svDrop = null;
  const route = ps.map(p => { const q = at(p); return q.x.toFixed(1) + ',' + q.y.toFixed(1) }).join(' ');
  const pin = (p, k) => { const q = at(p), nw = p.id === fresh, lab = k === 0 || k >= ps.length - 3; /* ป้ายเฉพาะต้นแรก + 3 ต้นล่าสุด กันป้ายเบียด */
    return `${nw ? `<div class="rip" style="left:${q.x}px;top:${q.y}px"></div>` : ''}<div class="pin ${nw ? 'new' : ''}" style="left:${q.x}px;top:${q.y}px">${lab ? `<b>${esc(p.label)}</b><span class="st"></span>` : ''}<span class="dt"></span></div>` };
  const m = me ? at(me) : null;
  return `<div class="svmap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet" aria-hidden="true"><polyline points="${route}" fill="none" stroke="#ffc93c" stroke-width="2.5" stroke-dasharray="6 6" opacity=".8"/></svg>
    ${m ? `<div class="me" style="left:${m.x}px;top:${m.y}px"></div>` : ''}${ps.map(pin).join('')}${corner}${acc}</div>`;
}
const draftKey = () => 'pea2-draft-' + job.id;
function saveDraft() { if (job && insD) try { localStorage.setItem(draftKey(), JSON.stringify(insD)) } catch (e) { } }
function svBump(i, dl) { if (dl < 0 && !insD.q[i]) return; markFlip(i); dl > 0 ? SFX.up() : SFX.down(); insD.q[i] = Math.max(0, (insD.q[i] || 0) + dl); renderSurvey() }
function svSet(i, n) { markFlip(i); SFX.pick(); insD.q[i] = n; renderSurvey() }
function svPreset(n) { markFlip(-1); SFX.pick(); insD.q = insD.q.map(() => n); renderSurvey() }
async function svRefreshGps() { lastFix = null; toast('กำลังจับพิกัด GPS…'); const f = await getFix(); if (!f) return toast('จับ GPS ไม่ได้'); lastFix = f; const s = $('#sv-gps'); if (s) s.innerHTML = svGpsText() }
let svBusy = false;
async function svRecord() { /* กันกดซ้ำระหว่างรอ GPS — เคยได้เสาเลขเดียวกัน 2 ต้น */
  if (svBusy) return; svBusy = true;
  try { await svRecord1() } finally { svBusy = false }
}
async function svRecord1() {
  const d = insD; if (!d.label) d.label = insNextLabel();
  if (poles().some(p => p.label === d.label)) return toast('มีเสา ' + d.label + ' อยู่แล้ว — เปลี่ยนเลขเสา หรือแก้จากตารางสรุป');
  const f = await getFix();
  if (!f && !await ask('ยังจับ GPS ไม่ได้ — บันทึก ' + d.label + ' แบบไม่มีพิกัดไหม? ใส่พิกัดทีหลังได้ในแผนที่', 'บันทึก')) return;
  if (f && f.acc > 15 && !await ask('GPS คลาดเคลื่อน ±' + Math.round(f.acc) + ' ม. (เกิน 15 ม.) บันทึกเลยไหม? ย้ายทีหลังได้', 'บันทึก')) return;
  if (poles().some(p => p.label === d.label)) return toast('มีเสา ' + d.label + ' อยู่แล้ว');
  const p = newPoint('pole', f, f ? 'gps' : 'none', f && f.acc);
  p.label = d.label; p.no = insNo(d.label) || p.no; p.note = d.note.trim();
  job.counters.forEach((c, i) => { if (d.q[i]) ctrSet(p, i, d.q[i]) });
  job.insLast = { q: d.q.slice() }; save(p);
  SFX.drop(); _svDrop = { id: p.id, t: Date.now() };
  toast('ปักหมุด ' + p.label + ' แล้ว (−' + (d.q[0] || 0) + ' / +' + (d.q[1] || 0) + ')');
  insD = { label: insNextLabel(), q: d.q.slice(), note: '' }; renderSurvey();
}
function renderInsList() {
  const ps = poles(), nd = ps.filter(p => p.done).length, C = job.counters || [], sum = i => ps.reduce((a, p) => a + ctrQty(p, C[i]), 0);
  $('#view-list').innerHTML = `<div class="h1">${esc(job.name)}</div><div class="t2" style="margin:0 4px 12px">${esc(job.office || '')}</div>
    <div class="stats two">
      <div class="stat"><div class="v" style="color:var(--green)">${ps.length ? Math.round(nd * 100 / ps.length) : 0}%</div><div class="l">ความคืบหน้า · เสร็จ ${nd}/${ps.length} ต้น</div></div>
      <div class="stat"><div class="v">${ps.length}</div><div class="l">เสาทั้งหมด · คงเหลือ ${ps.length - nd} ต้น</div></div>
      ${C.map((c, i) => `<div class="stat"><div class="v" style="color:${COLOR[c.st]}">${fmt(sum(i))}</div><div class="l">${c.st === 'cons' ? 'IN ' : 'RM '}${esc(c.short)} · ลูก (${c.st === 'cons' ? 'ใส่ใหม่' : 'ถอดออก'})</div></div>`).join('')}</div>
    <div style="position:relative;margin-bottom:10px"><span style="position:absolute;left:12px;top:12px;color:var(--muted)">${ic('search')}</span>
      <input style="padding-left:42px" placeholder="ค้นหาหมายเลขเสา / ข้อความหมายเหตุ…" value="${esc(insQ)}" oninput="insQ=this.value;insRows()"></div>
    <div class="row" style="margin-bottom:10px"><div class="seg grow" id="ins-f"></div><button class="btn sm tonal" onclick="exportInsCsv()">${ic('download', 's')} CSV</button></div>
    <div class="card" style="padding:4px 10px"><table class="instab"><tbody id="ins-rows"></tbody></table></div>`;
  insRows();
}
function insRows() {
  const ps = poles(), nd = ps.filter(p => p.done).length, C = job.counters || [], q = insQ.trim().toLowerCase();
  $('#ins-f').innerHTML = [['all', 'ทั้งหมด ' + ps.length], ['todo', 'รอทำ ' + (ps.length - nd)], ['done', 'เสร็จ ' + nd]].map(([k, n]) => `<button class="${insF === k ? 'on' : ''}" onclick="insF='${k}';insRows()">${n}</button>`).join('');
  const f = ps.filter(p => (insF === 'all' || (insF === 'done') === !!p.done) && (!q || (p.label + ' ' + (p.note || '')).toLowerCase().includes(q))).sort((a, b) => b.no - a.no);
  $('#ins-rows').innerHTML = f.map(p => `<tr>
      <td><div class="t1" style="cursor:pointer" onclick="openPole('${p.id}')">${esc(p.label)}</div>
        <div class="t2" style="font-size:12px">${p.lat != null ? `<a href="https://www.google.com/maps?q=${p.lat},${p.lng}" target="_blank" rel="noopener" style="color:var(--primary)">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</a>` : '<span style="color:var(--red)">ไม่มีพิกัด</span>'}</div>
        ${p.note ? `<div class="t2" style="font-size:12px">${esc(p.note)}</div>` : ''}</td>
      <td><span class="badge ${p.done ? 'green' : ''}" style="cursor:pointer;white-space:nowrap" onclick="quickDone('${p.id}')">${p.done ? 'ดำเนินการแล้ว' : 'รอดำเนินการ'}</span></td>
      ${C.map(c => `<td class="n ${c.st === 'cons' ? 'in' : 'rm'}">${ctrQty(p, c)}</td>`).join('')}
      <td style="white-space:nowrap;text-align:right"><button class="x" onclick="openPole('${p.id}')" aria-label="แก้ไข">${ic('pencil', 's')}</button><button class="x" style="color:var(--red)" onclick="delPoint('${p.id}')" aria-label="ลบ">${ic('trash', 's')}</button></td></tr>`).join('')
    || `<tr><td colspan="5"><div class="empty">${ic('map-pin')}<div>${ps.length ? 'ไม่พบเสาที่ค้นหา' : 'ยังไม่มีเสา — ไปแท็บ "สำรวจด่วน" แล้วกดบันทึก'}</div></div></td></tr>`;
}
function exportInsCsv() { /* คอลัมน์แบบแอป Line Post Survey เดิม: ลำดับ, งาน, เสา, สถานะ, พิกัด, RM, IN, ..., หมายเหตุ */
  const C = job.counters, rows = [['ลำดับ', 'ชื่องาน', 'เสาที่', 'สถานะ', 'Lat', 'Lng', 'ความแม่นยำ(ม.)', 'RM ' + C[0].short, 'IN ' + C[1].short, 'วันที่บันทึก', 'ผู้สำรวจ', 'หมายเหตุ', 'Google Maps']];
  poles().sort((a, b) => a.no - b.no).forEach((p, i) => rows.push([i + 1, job.name, p.label, p.done ? 'ดำเนินการแล้ว' : 'รอดำเนินการ', p.lat ?? '', p.lng ?? '', p.acc ?? '',
    ctrQty(p, C[0]), ctrQty(p, C[1]), new Date(p.created || Date.now()).toLocaleString('th-TH'), p.by || '', p.note || '', p.lat != null ? `https://www.google.com/maps?q=${p.lat},${p.lng}` : '']));
  const ps = poles(), nd = ps.filter(p => p.done).length, sum = c => ps.reduce((a, p) => a + ctrQty(p, c), 0);
  /* แถวรวมท้ายไฟล์ */
  rows.push(['รวม', job.name, ps.length + ' ต้น', 'เสร็จ ' + nd + '/' + ps.length + ' ต้น', '', '', '', sum(C[0]), sum(C[1]), '', '', '', '']);
  EXP.download(new Blob([EXP.csv(rows)], { type: 'text/csv' }), 'ลูกถ้วย_' + safeName(job.name) + '_' + today() + '.csv');
}

/* ---------- IMPORT ---------- */
async function importJSON(inp) {
  const f = inp.files[0]; inp.value = ''; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (!(j.spans && j.points && j.type)) throw new Error('ไม่ใช่ไฟล์สำรองของแอปนี้');
    j.id = uid(); j.name += ' (นำเข้า)'; j.updatedAt = Date.now(); delete j._remote; delete j._pushedAt; delete j._pulledAt;
    const map = {}; j.points.forEach(p => { const n = uid(); map[p.id] = n; p.id = n; p.photoPaths = [] }); j.spans.forEach(s => { const n = uid(); map[s.id] = n; s.id = n; s.a = map[s.a]; s.b = map[s.b] }); WR.reFlip(j, map);
    for (const [id, u] of Object.entries(j.photoData || {})) if (u) await phPut(id, u); delete j.photoData;
    await migratePhotos(j); /* ไฟล์สำรองรุ่นเก่า: รูปอยู่ในตัวงาน */
    await dbPut(j); if (window.CLOUD) CLOUD.queue(j); renderHome(); toast('นำเข้า "' + j.name + '" แล้ว');
  } catch (e) { toast('นำเข้าไม่สำเร็จ: ' + e.message) }
}

/* ---------- สมาชิก (Supabase Auth) ---------- */
const LOGIN_DOMAIN = '@pea-survey.local'; /* บัญชีที่ผู้ดูแลสร้างใน Supabase โดยไม่มีอีเมลจริง */
function openAuth(tabName) {
  let t = tabName || 'login';
  const el = sheet('<div id="auth"></div>');
  const draw = () => {
    el.querySelector('#auth').innerHTML = head(t === 'login' ? 'เข้าสู่ระบบ' : t === 'signup' ? 'สมัครสมาชิก' : 'ลืมรหัสผ่าน') + `
      ${t !== 'forgot' ? `<div class="seg" style="margin-bottom:14px"><button class="${t === 'login' ? 'on' : ''}" data-t="login">เข้าสู่ระบบ</button><button class="${t === 'signup' ? 'on' : ''}" data-t="signup">สมัครสมาชิก</button></div>` : ''}
      ${t === 'signup' ? `<div class="lbl">ชื่อ-สกุล</div><input id="a-name" autocomplete="name">
        <div class="lbl">หน่วยงาน</div>${officeSelect('a-off')}` : ''}
      <div class="lbl">อีเมล${t === 'login' ? ' หรือชื่อผู้ใช้' : ''}</div><input id="a-email" type="${t === 'login' ? 'text' : 'email'}" autocapitalize="none" autocomplete="${t === 'login' ? 'username' : 'email'}" inputmode="email">
      ${t !== 'forgot' ? `<div class="lbl">รหัสผ่าน ${t === 'signup' ? '(อย่างน้อย 6 ตัว)' : ''}</div><input id="a-pw" type="password" autocomplete="${t === 'signup' ? 'new-password' : 'current-password'}">` : ''}
      ${t === 'signup' ? '<div class="lbl">ยืนยันรหัสผ่าน</div><input id="a-pw2" type="password" autocomplete="new-password">' : ''}
      <div id="a-err" class="t2" style="color:var(--red);margin-top:8px"></div>
      <button class="btn" id="a-ok">${t === 'login' ? 'เข้าสู่ระบบ' : t === 'signup' ? 'สมัครสมาชิก' : 'ส่งลิงก์ตั้งรหัสใหม่'}</button>
      ${t === 'login' ? '<button class="btn ghost" data-t="forgot">ลืมรหัสผ่าน</button>' : ''}${t === 'forgot' ? '<button class="btn ghost" data-t="login">กลับไปเข้าสู่ระบบ</button>' : ''}
      ${t === 'signup' ? '<div class="t2" style="margin-top:10px">สมัครแล้วใช้งานได้ทันที — เห็นงานของหน่วยงานที่เลือก</div>' : ''}`;
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { t = b.dataset.t; draw() });
    const err = m => el.querySelector('#a-err').textContent = m, v = id => (el.querySelector(id) || {}).value || '';
    el.querySelector('#a-ok').onclick = async () => {
      let email = v('#a-email').trim(); if (t === 'login' && /^[a-z0-9._-]+$/i.test(email)) email = email.toLowerCase() + LOGIN_DOMAIN; /* ชื่อผู้ใช้ไม่มี @ เช่น admin = บัญชีผู้ดูแลกลาง */
      if (!/^\S+@\S+\.\S+$/.test(email)) return err('อีเมลไม่ถูกต้อง');
      try {
        if (t === 'forgot') { await CLOUD.recover(email); err(''); toast('ส่งลิงก์ไปที่อีเมลแล้ว'); t = 'login'; return draw() }
        const pw = v('#a-pw'); if (pw.length < (t === 'signup' ? 6 : 1)) return err(t === 'signup' ? 'รหัสผ่านอย่างน้อย 6 ตัว' : 'ใส่รหัสผ่าน');
        if (t === 'signup') {
          const name = v('#a-name').trim(); if (!name) return err('ใส่ชื่อ-สกุล'); if (pw !== v('#a-pw2')) return err('รหัสผ่านไม่ตรงกัน');
          const r = await CLOUD.signUp(email, pw, name, v('#a-off'));
          closeAllSheets(); toast(r.needConfirm ? 'สมัครแล้ว — เปิดลิงก์ยืนยันในอีเมล แล้วเข้าสู่ระบบได้เลย' : 'สมัครแล้ว — ใช้งานได้เลย');
        } else { await CLOUD.signIn(email, pw); closeAllSheets(); toast('เข้าสู่ระบบแล้ว'); CLOUD.syncAll().then(() => { if (!job) renderHome() }) }
        if (!job) renderHome();
      } catch (e) { err(e.message) }
    };
  };
  draw();
}

/* ---------- Settings ---------- */
function openSettings() {
  const pf = profile(), cloud = window.CLOUD && CLOUD.enabled;
  const el = sheet(head('ตั้งค่า') + `
    ${cloud ? (pf ? `<div class="card row">${ic('cloud')}<div class="grow"><div class="t1">${esc(pf.name || pf.email)}</div><div class="t2">${esc(pf.email || '')} · ${esc(pf.office || '')} · ${pf.approved ? 'ใช้งานได้' : 'ถูกระงับ'}</div></div><button class="btn sm ghost" id="st-out">ออกจากระบบ</button></div>`
      : `<div class="card row">${ic('cloud-off')}<div class="grow t2">ยังไม่ได้เข้าสู่ระบบ</div><button class="btn sm" id="st-in">เข้าสู่ระบบ / สมัคร</button></div>`)
      : `<div class="card row">${ic('cloud-off')}<div class="grow t2">โหมดในเครื่อง — ยังไม่ได้เชื่อม Supabase (ผู้ดูแลใส่ค่าใน config.js)</div></div>`}
    ${pf && pf.is_admin ? `<button class="btn tonal" onclick="closeSheet();openMembers()">${ic('settings', 's')} จัดการสมาชิก / หน่วยงาน (ผู้ดูแล)</button>` : ''}
    ${!pf ? `<div class="lbl">ชื่อผู้สำรวจ (แสดงในไฟล์ส่งออก)</div><input id="st-user" value="${esc(userName())}" placeholder="ชื่อ-สกุล">
      <div class="lbl">หน่วยงาน</div>${officeSelect('st-off')}
      <button class="btn" id="st-ok">บันทึก</button>` : ''}
    <div class="card row" style="margin-top:12px"><div class="grow"><div class="t1">เสียงและการสั่นตอนกด</div><div class="t2">ปิดได้ถ้าทำงานในที่ที่ต้องเงียบ</div></div>
      <button class="x" id="st-snd" style="color:${SFX.on() ? 'var(--primary)' : 'var(--muted)'}" aria-label="เปิด/ปิดเสียง">${ic(SFX.on() ? 'square-check' : 'square', 'l')}</button></div>
    <div class="t2" style="margin-top:14px;text-align:center">PEA Survey เวอร์ชัน ${APP_VER}<br>ฐานข้อมูลพัสดุ ${CAT.length.toLocaleString()} รายการ · ชุด SET ${Object.keys(SETS).length.toLocaleString()} ชุด<br>ไอคอน Tabler Icons (MIT) · ฟอนต์ IBM Plex Sans Thai (OFL)</div>
    ${creditBtn()}`);
  const q = s => el.querySelector(s);
  if (q('#st-ok')) q('#st-ok').onclick = () => { localStorage.setItem('pea2-user', q('#st-user').value.trim()); localStorage.setItem('pea2-office', q('#st-off').value); closeSheet(); toast('บันทึกแล้ว'); if (!job) renderHome() };
  q('#st-snd').onclick = () => { const v = !SFX.on(); SFX.set(v); if (v) SFX.done(); const b = q('#st-snd'); b.style.color = v ? 'var(--primary)' : 'var(--muted)'; b.innerHTML = ic(v ? 'square-check' : 'square', 'l') };
  if (q('#st-in')) q('#st-in').onclick = () => { closeSheet(); openAuth('login') };
  if (q('#st-out')) q('#st-out').onclick = async () => { await CLOUD.signOut(); closeSheet(); toast('ออกจากระบบแล้ว — งานในเครื่องยังอยู่'); if (!job) renderHome() };
}

/* ---------- ผู้ดูแล: อนุมัติสมาชิก / กำหนดหน่วยงาน / จัดการหน่วยงาน ---------- */
let _members = [];
async function openMembers() {
  const el = sheet('<div id="mem"></div>');
  el.querySelector('#mem').innerHTML = head('จัดการสมาชิก') + '<div class="empty">กำลังโหลด…</div>';
  try { [_members] = await Promise.all([CLOUD.listProfiles(), CLOUD.loadOffices()]) } catch (e) { el.querySelector('#mem').innerHTML = head('จัดการสมาชิก') + `<div class="card">โหลดไม่สำเร็จ: ${esc(e.message)}</div>`; return }
  renderMembers();
}
function renderMembers() {
  const host = $('#mem'); if (!host) return; const me = CLOUD.myId(), wait = _members.filter(m => !m.approved).length;
  host.innerHTML = head('จัดการสมาชิก') + `
    <div class="t2" style="margin:-4px 4px 12px">${_members.length} คน${wait ? ` · <b style="color:var(--red)">ถูกระงับ ${wait}</b>` : ''} · สมาชิกเห็นเฉพาะงานของหน่วยงานตัวเอง · ผู้ดูแลเห็นงานทุกหน่วยงาน</div>
    ${_members.map(m => `<div class="card" style="${!m.approved ? 'border:1.5px solid var(--accent)' : ''}">
      <div class="row"><div class="grow"><div class="t1">${esc(m.name || '(ไม่ระบุชื่อ)')} ${m.is_admin ? '<span class="badge blue">ผู้ดูแล</span>' : ''} ${m.id === me ? '<span class="badge">คุณ</span>' : ''}</div>
        <div class="t2">${esc(m.email || '')} · สมัคร ${new Date(m.created_at).toLocaleDateString('th-TH')}</div></div>
        ${m.approved ? '<span class="badge green">อนุมัติแล้ว</span>' : '<span class="badge red">ระงับ</span>'}</div>
      <div class="lbl" style="margin-top:10px">หน่วยงาน</div>${officeSelect('mo-' + m.id, m.office, `memberOffice('${m.id}',this)`)}
      ${m.id !== me ? `<div class="chips" style="margin-top:10px">
        <button class="chip ${m.approved ? '' : 'on'}" onclick="memberSet('${m.id}',{approved:${!m.approved}})">${ic(m.approved ? 'x' : 'check', 's')} ${m.approved ? 'ยกเลิกอนุมัติ' : 'อนุมัติ'}</button>
        <button class="chip" onclick="memberSet('${m.id}',{is_admin:${!m.is_admin}})">${m.is_admin ? 'ถอดผู้ดูแล' : 'ตั้งเป็นผู้ดูแล'}</button></div>` : ''}
    </div>`).join('')}
    <div class="lbl">หน่วยงานทั้งหมด (${CLOUD.offices().length})</div>
    <div class="card"><div class="chips">${CLOUD.offices().map(o => `<span class="chip">${esc(o)}${_members.some(m => m.office === o) ? '' : ` <span style="cursor:pointer;display:inline-flex;color:var(--muted)" data-o="${esc(o)}" onclick="officeDelete(this.dataset.o)">${ic('x', 's')}</span>`}</span>`).join('')}</div>
      <button class="btn tonal" onclick="officeAddAdmin()">${ic('plus', 's')} เพิ่มหน่วยงาน</button>
      <div class="t2" style="margin-top:6px">ลบได้เฉพาะหน่วยงานที่ยังไม่มีสมาชิก · สมาชิกเพิ่มหน่วยงานเองได้ตอนเลือก · สมัครแล้วใช้งานได้ทันที (กด "ยกเลิกอนุมัติ" เพื่อระงับบัญชี)</div></div>`;
}
async function memberSet(id, patch) {
  try { await CLOUD.updateProfile(id, patch); Object.assign(_members.find(m => m.id === id), patch); renderMembers(); toast('บันทึกแล้ว') }
  catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message) }
}
async function memberOffice(id, sel) {
  let v = sel.value; if (v === '__new') { v = await addOffice(sel); if (!v) return }
  await memberSet(id, { office: v });
  if (id === CLOUD.myId()) CLOUD.refreshProfile();
}
async function officeAddAdmin() {
  const n = ((await askText('ชื่อหน่วยงานใหม่', '', 'เช่น กฟส.นาแก')) || '').replace(/\s+/g, ' ').trim(); if (n.length < 2) return;
  try { await CLOUD.addOffice(n); renderMembers(); toast('เพิ่มหน่วยงาน "' + n + '" แล้ว') } catch (e) { toast('เพิ่มไม่สำเร็จ: ' + e.message) }
}
async function officeDelete(n) {
  if (!await ask('ลบหน่วยงาน "' + n + '" ?', 'ลบ', true)) return;
  try { await CLOUD.delOffice(n); renderMembers(); toast('ลบแล้ว') } catch (e) { toast('ลบไม่สำเร็จ: ' + e.message) }
}

/* ---------- boot ---------- */
window.addEventListener('DOMContentLoaded', async () => {
  $('#bar-back').innerHTML = ic('chevron-left'); $('#set-btn').innerHTML = ic('settings'); $('#undo-btn').innerHTML = ic('arrow-back-up');
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && job && !typing()) { e.preventDefault(); undoLast() } }); /* Ctrl+Z บนคอม */
  applyTheme(); loadCatalog(); applyDesk(); DESK_MQ.addEventListener('change', onDeskChange);
  if (window.CLOUD && CLOUD.enabled) CLOUD.loadOffices().then(() => { if (!job) renderHome() }).catch(() => { });
  if (window.CLOUD) await CLOUD.init().catch(() => { });
  const m = location.hash.match(/job=([\w-]+)/);
  if (/[?&]demo\b/.test(location.search)) { history.replaceState(null, '', location.pathname); openDemo() } // ลิงก์ ?demo เปิดงานตัวอย่างทันที
  else if (m) openJob(m[1]); else goHome();
  if (!userName() && !(window.CLOUD && CLOUD.enabled)) setTimeout(openSettings, 500);
  setTimeout(checkChanges, 1200);
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
    // มีเวอร์ชันใหม่ → service worker ตัวใหม่เข้าคุมหน้า → โหลดหน้าใหม่ 1 ครั้งให้ได้โค้ดล่าสุดทันที (แก้มือถือค้างเวอร์ชันเก่า)
    const hadCtl = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtl && !reloaded && !_sheetStack.length) { reloaded = true; location.reload() } });
    navigator.serviceWorker.register('sw.js').then(r => { r.update().catch(() => { }); setInterval(() => r.update().catch(() => { }), 30 * 60 * 1000) }).catch(() => { });
  }
});
