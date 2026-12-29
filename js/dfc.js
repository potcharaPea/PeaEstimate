/* dfc.js — แปลงงานในแอปเป็นชุดข้อมูลหน้าตาเดียวกับงานออกแบบใน GIS กฟภ. (ชั้น DFC_* ของ PEA_PRJ_EXP_DESIGN)
   ชื่อฟิลด์ รหัส ข้อความ มุม และตำแหน่ง ถอดจากงานที่คนเขียนจริงแถวคำชะอี (29 ธ.ค. 2569: เสา 13,564 / สาย 4,511 / โยง 4,870)
   - WORKFUNCTION 1 ติดตั้ง, 2 รื้อ, -10 เปลี่ยน (จุดเดียว ข้อความ 2 บรรทัด) = ตัวกำหนดสี/สัญลักษณ์ใน GIS
   - ANGLE หมุนทวนเข็ม: เสา/สวิตช์/หม้อแปลง/ปลายสาย = -ทิศสาย, โคม = 90-ทิศสาย, โยง = 180-ทิศที่ดึง, LA/GR = 90
   - ฟิลด์ที่ Designer เติมเอง (TAG, WORKREQUESTID, DESIGNID, WORKFLOWSTATUS ฯลฯ) ไม่ส่ง · ของเดิมที่ไม่มีงาน ไม่ส่ง (มีใน GIS แล้ว วางซ้ำจะซ้อน) */
'use strict';
const DFC = (() => {
  const KY = 110600, KX = 111320 * Math.cos(16.5 * Math.PI / 180), WF = { cons: 1, rem: 2, both: -10 };
  const S = (n, l) => ({ n, t: 'C', l }), I = n => ({ n, t: 'N', l: 6 }), D = n => ({ n, t: 'N', l: 12, d: 2 });
  const END = [S('DESIGNTEXT', 100), S('GRAPHICDESIGN', 10), I('WORKFUNCTION'), S('SVY_ID', 30)]; /* SVY_ID = ชื่อเสาในแอป ใช้ตรวจทาน — ไม่มีในชั้นปลายทาง */
  const LAYERS = {
    DFC_Pole: ['point', 'เสาไฟฟ้า', [I('SUBTYPECODE'), S('OP_VOLT', 2), D('HEIGHT'), I('STUBCOUNT'), I('GUYCOUNT'), S('STREETLIGHT', 1), D('ANGLE'), S('LABELTEXT', 60), S('OVERHEADGROUNDWIRE', 1), S('HVTOPASSEMBLIES', 15),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => S('MVTOPASSEMBLIES' + i, 45)), ...[1, 2, 3, 4].map(i => S('LVRACK' + i, 33)), S('CONCRETE', 2), S('FOUNDATION', 50), ...END]],
    DFC_MVConductor: ['line', 'สายไฟ 22-33 kV', [I('SUBTYPECODE'), S('OP_VOLT', 2), I('NUMBERCONDUCTORSPERCKT'), S('CONDUCTORTYPE', 7), I('CONDUCTORSIZE'), I('PHASEDESIGNATION'), ...[1, 2, 3, 4, 5].map(i => I('CIRCUITTYPE' + i)), S('CONSTRUCTION_STATUS', 1), S('MAINORLATERAL', 1), D('MEASURELENGTH'), ...END]],
    DFC_LVConductor: ['line', 'สายไฟแรงต่ำ', [I('SUBTYPECODE'), I('NUMBERCONDUCTORSPERCKT'), S('CONDUCTORTYPE', 4), I('CONDUCTORSIZE'), I('PHASEDESIGNATION'), I('NUMBERNEUTRALPERCKT'), I('NEUTRALSIZE'), S('NEUTRALMATERIAL', 4), S('CONSTRUCTION_STATUS', 1), S('LABELTEXT', 30), S('LABELTEXTNEUTRAL', 30), D('MEASURELENGTH'), ...END]],
    DFC_Switch: ['point', 'สวิตช์และฟิวส์', [I('SUBTYPECODE'), S('OP_VOLT', 2), S('OPERATIONTYPE', 1), I('PRESENTPOSITION'), I('NORMALSTATUS'), I('PHASEDESIGNATION'), S('CONSTRUCTION_STATUS', 1), D('ANGLE'), ...END]],
    DFC_Transformer: ['point', 'หม้อแปลง', [I('SUBTYPECODE'), S('OP_VOLT', 2), I('PHASEDESIGNATION'), D('RATEKVA'), S('CONSTRUCTION_STATUS', 1), D('ANGLE'), S('LABELTEXT', 60), I('INSTALLATIONTYPE'), ...END]],
    DFC_Capacitor: ['point', 'คาปาซิเตอร์', [I('SUBTYPECODE'), D('ANGLE'), S('OP_VOLT', 2), ...END]], DFC_Recloser: ['point', 'รีโคลสเซอร์', [D('ANGLE'), S('OP_VOLT', 2), ...END.filter(f => f.n !== 'DESIGNTEXT')]],
    DFC_Streetlight: ['point', 'โคมไฟสาธารณะ', [I('SUBTYPECODE'), I('LAMPSIZE'), I('QUANTITY'), S('CONNECTIONTYPE', 50), D('ANGLE'), ...END.filter(f => f.n !== 'GRAPHICDESIGN')]],
    DFC_Guy: ['point', 'สายยึดโยง', [I('SUBTYPECODE'), S('OP_VOLT', 2), D('ANGLE'), S('GUYCOUNT', 1), ...END]],
    DFC_PointMiscellaneous: ['point', 'ปลายสายและเครื่องหมายเฟส', [I('SUBTYPECODE'), S('OP_VOLT', 2), S('CONSTRUCTION_STATUS', 1), D('ANGLE'), I('CONNECTEDCODE'), ...END]],
    DFC_PointMiscellaneousEservice: ['point', 'ล่อฟ้าและกราวด์', [I('SUBTYPECODE'), S('OP_VOLT', 2), S('CONSTRUCTION_STATUS', 1), D('ANGLE'), I('CONNECTEDCODE'), ...END]],
    DFC_EserviceLine: ['line', 'เส้น E-service', [I('SUBTYPECODE'), S('OP_VOLT', 2), I('CONNECTEDCODE'), S('GRAPHICDESIGN', 10), I('WORKFUNCTION'), S('SVY_ID', 30)]],
    LABEL_Struct: ['point', 'ข้อความหัวเสา (ไม่มีชั้นปลายทาง ใช้ทำข้อความ)', [S('TEXT', 100), S('COLOR', 8), S('SVY_ID', 30)]]
  };
  const TOPS = new Set('SP,SP.AL,DP,DP.AL,DE,2DE,DE.AL,DE-CON,DDE,2DDE,DDE.AL,DDE.BL,BA,CSC,CTB,CCB'.split(',')); /* รายการหัวเสาแรงสูงใน GIS */
  const MVT = ['A', 'AA', 'ACSR', 'PIC', 'SAC', 'TAC'], LVT = ['A', 'ACSR', 'AW', 'PVC', 'THW'], MVS = [35, 50, 70, 95, 120, 150, 185, 240, 380, 400, 625], LVS = [10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300];
  const KVA = [7.5, 10, 20, 30, 50, 100, 160, 200, 250, 315, 400, 500, 630, 750, 800, 1000, 1250, 1500, 2000, 2500];
  const LAMPS = { L20: ['LED 20 W', 4, 'L', 20], L36: ['LED 36 W', 4, 'L', 36], F36: ['ฟลูออเรสเซนต์ 36 W', 1, 'F', 36], H70: ['โซเดียม 70 W', 3, 'H', 70] };
  const SW = { dof: [2, 'Fuse'], ds: [3, 'Dis'], lbs: [5, 'SF6'], ab: [1, 'AB'], lb: [4, 'LB'] };
  const cfg = () => Object.assign({ kv: 'M2', mv2: 6, lv1: 4, lamp: 'L20' }, job.gis);
  /* "50AW" / "185SAC" / "2x50 THW-A" → ขนาด + ชนิดตามรหัส GIS */
  function wire(txt, volt) {
    const m = String(txt || '').toUpperCase().replace(/\s/g, '').match(/^(?:\d+X)?(\d+)([A-Z]+)/); if (!m) return { size: 0, type: '', bad: 1 };
    const size = +m[1], T = volt === 'LV' ? LVT : MVT, type = volt === 'MV' && m[2] === 'AW' ? 'A' : m[2];
    return { size, type, txt: size + type, bad: !T.includes(type) || !(volt === 'LV' ? LVS : MVS).includes(size), swap: type !== m[2] };
  }
  const split = n => n >= 2 ? [n - 1, 1] : [n, 0]; /* แรงต่ำ: จำนวนเส้นรวม → เฟส + นิวตรอน (เส้นเดียว = สายไฟสาธารณะ ใช้นิวตรอนร่วม) */
  const lvTxt = (w, n, tag) => { const [h, c] = split(n); return `${h}-${w.txt}(${tag})\r\n${c ? `1-${w.txt}(${tag})` : '-'}` };
  function tops(str) { /* "R1,DE/DE" → หัวเสาแรงสูง + แร็คแรงต่ำ */
    const mv = [], lv = [], bad = []; String(str || '').toUpperCase().split(/[,\s]+/).filter(Boolean).forEach(g => { const r = g.match(/^R([1-4])(\/R[1-4])*$/);
      if (r) return g.split('/').forEach(x => lv.push(x[1])); const k = g === 'DE/DE' ? ['DDE'] : TOPS.has(g) ? [g] : g.split('/'); k.forEach(x => (x[0] === 'R' && /^R[1-4]$/.test(x) ? lv.push(x[1]) : (mv.push(x), TOPS.has(x) || bad.push(x)))) });
    return { mv, lv, bad };
  }
  const oldPole = p => { const it = (p.items || []).find(i => i.st !== 'cons' && i.qty > 0 && /^POLE,(CONCRETE|WOOD)/.test(itemName(i).toUpperCase())); if (!it) return null; const m = itemName(it).match(/([\d.]+)(?:-\d+)? *M/i); return m ? String(+m[1]) : '' };

  function build() {
    const C = cfg(), out = {}, warn = [], kvO = C.kv, W = WR.solve(0, 99), ss = spans().filter(s => W.line[s.id]);
    Object.keys(LAYERS).forEach(k => out[k] = []);
    const U = ll => { const u = GEO.utm(ll.lat, ll.lng, 47); return [u.x, u.y] }, off = (p, e, n) => U({ lat: p.lat + n / KY, lng: p.lng + e / KX });
    const az = (a, b) => (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360, r1 = v => Math.round((((v % 360) + 360) % 360) * 10) / 10 % 360;
    const add = (ly, coords, attrs) => out[ly].push({ coords, attrs: Object.assign({ GRAPHICDESIGN: '0' }, attrs) });
    const say = (t, o) => warn.push(Object.assign({ t }, o));

    /* ---- สาย: ช่วงที่ชนิดเดียวกันต่อกันตรงๆ = เส้นเดียว ---- */
    const key = s => [s.volt, s.wire, s.phases, s.st, s.st === 'both' ? (s.remWire || s.wire) + (s.remPhases || s.phases) : ''].join('|'), at = {};
    ss.forEach(s => [s.a, s.b].forEach(k => (at[k] = at[k] || []).push(s)));
    const endAt = (s, pid) => U(W.line[s.id][s.a === pid ? 0 : 1]), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .1, used = new Set();
    ss.filter(s => s.st !== 'exist').forEach(s0 => {
      if (used.has(s0.id)) return; used.add(s0.id); const k = key(s0), run = [s0]; let head = s0.a, tail = s0.b; const pts = [endAt(s0, head), endAt(s0, tail)];
      const grow = pid => { const l = at[pid].filter(x => key(x) === k); if (l.length !== 2) return null; const n = l.find(x => !used.has(x.id)); if (!n) return null; const o = l.find(x => x !== n); return near(endAt(n, pid), endAt(o, pid)) ? n : null };
      for (let n; (n = grow(tail));) { used.add(n.id); run.push(n); tail = n.a === tail ? n.b : n.a; pts.push(endAt(n, tail)) }
      for (let n; (n = grow(head));) { used.add(n.id); run.push(n); head = n.a === head ? n.b : n.a; pts.unshift(endAt(n, head)) }
      const mv = s0.volt === 'MV', w = wire(s0.wire, s0.volt), ow = wire(s0.remWire || s0.wire, s0.volt), on = s0.remPhases || s0.phases, wf = WF[s0.st], id = P(head).label + '>' + P(tail).label, n = s0.phases;
      if (w.bad || s0.st === 'both' && ow.bad) say(`สาย ${id}: "${s0.wire}" ไม่มีในรายการ${mv ? 'แรงสูง' : 'แรงต่ำ'}ของ GIS`, { sid: s0.id });
      else if (w.swap) say(`สาย ${id}: แรงสูงใน GIS ไม่มีชนิด AW — ส่งเป็น ${w.txt} (อะลูมิเนียมเปลือย) ให้`, { sid: s0.id, soft: 1 });
      const L = Math.round(run.reduce((t, x) => t + spanLen(x), 0)), tag = s0.st === 'rem' ? 'RM' : 'IN', ph3 = n >= 3;
      if (mv) {
        if (n > 3) say(`สาย ${id}: แรงสูง ${n} เส้น — GIS มี 1–3 เส้นต่อวงจร`, { sid: s0.id });
        add('DFC_MVConductor', pts, { SUBTYPECODE: 1, OP_VOLT: kvO, NUMBERCONDUCTORSPERCKT: n, CONDUCTORTYPE: w.type, CONDUCTORSIZE: w.size, PHASEDESIGNATION: ph3 ? 7 : n === 2 ? +C.mv2 : 4, CIRCUITTYPE1: 0, CIRCUITTYPE2: 1, CIRCUITTYPE3: 1, CIRCUITTYPE4: ph3 ? 3 : 1, CIRCUITTYPE5: 0,
          CONSTRUCTION_STATUS: 'I', MAINORLATERAL: 'L', MEASURELENGTH: L, WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: s0.st === 'both' ? `${on}-${ow.txt}(RM)\r\n${n}-${w.txt}(IN)` : `${n}-${w.txt}(${tag})` });
      } else { const [h, c] = split(n);
        add('DFC_LVConductor', pts, { SUBTYPECODE: c ? 1 : 2, NUMBERCONDUCTORSPERCKT: h, CONDUCTORTYPE: w.type, CONDUCTORSIZE: w.size, PHASEDESIGNATION: h >= 3 ? 7 : h === 2 ? 6 : +C.lv1, NUMBERNEUTRALPERCKT: c, NEUTRALSIZE: c ? w.size : 0, NEUTRALMATERIAL: c ? w.type : 'X',
          CONSTRUCTION_STATUS: 'I', LABELTEXT: `${h}-${w.txt}`, LABELTEXTNEUTRAL: c ? `1-${w.txt}` : '', MEASURELENGTH: L, WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: s0.st === 'both' ? lvTxt(ow, on, 'RM') + '\r\n' + lvTxt(w, n, 'IN') : lvTxt(w, n, tag) });
      }
      /* ปลายสาย (Terminator) = ปลายที่ไม่มีสายระบบเดียวกันต่อ · เครื่องหมายเฟส 1 จุดต่อเส้น บนช่วงแรกห่างเสา ~16 ม. */
      const pm = (sub, xy, a, wf2) => add('DFC_PointMiscellaneous', [xy], { SUBTYPECODE: sub, OP_VOLT: s0.volt, CONSTRUCTION_STATUS: 'I', ANGLE: r1(-a), CONNECTEDCODE: 7, WORKFUNCTION: wf2, SVY_ID: id, DESIGNTEXT: '' }), m = pts.length - 1;
      if (wf !== -10) [[head, 0, 1], [tail, m, m - 1]].forEach(([pid, i, j]) => { if (at[pid].filter(x => x.volt === s0.volt).length === 1) pm(mv ? 6 : 8, pts[i], az(pts[i], pts[j]), wf) });
      const d = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), t = Math.min(16, d / 2) / d;
      if (wf === 1) pm(mv ? (ph3 ? 5 : n === 2 ? 4 : 3) : (split(n)[0] >= 3 ? 12 : split(n)[0] === 2 ? 11 : 10), [pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t], az(pts[0], pts[1]), 1);
    });

    /* ---- เสาและของบนเสา ---- */
    poles().sort((a, b) => a.no - b.no).forEach(p => {
      if (p.lat == null) return say(`${p.label}: ยังไม่มีพิกัด — ไม่ถูกส่งออก`, { pid: p.id });
      const id = p.label, F = W.feet[p.id] || {}, main = F.MV || F.LV, o = main ? main.o[0] : [0, 1], bk = main && main.o[1] ? main.o[1] : [-o[0], -o[1]], me = U(p);
      const la = main ? az(me, off(p, o[0] * 20, o[1] * 20)) : 0, eq = allEquip(p).filter(e => WF[e.st]), T = tops(p.struct), work = p.kind !== 'exist';
      if (work) {
        const old = p.kind === 'new' ? oldPole(p) : null, y = concItem(p) ? '-Y' : '', wf = p.kind === 'remove' ? 2 : old != null ? -10 : 1, h = p.height || '';
        if (!h) say(`${id}: ยังไม่ได้เลือกขนาดเสา`, { pid: p.id }); if (old === '') say(`${id}: ไม่รู้ขนาดเสาเดิมที่รื้อ`, { pid: p.id });
        if (T.bad.length) say(`${id}: หัวเสา "${T.bad.join(', ')}" ไม่มีในรายการ GIS`, { pid: p.id });
        const hasMv = !!F.MV || T.mv.length > 0, R = p.kind === 'remove' ? tops(p.structRm) : T, a = { SUBTYPECODE: hasMv ? 2 : 3, OP_VOLT: hasMv ? 'MV' : 'LV', HEIGHT: +h || '', STUBCOUNT: 0, GUYCOUNT: 0, STREETLIGHT: eq.some(e => e.k === 'light' && e.st === 'cons') ? 'Y' : 'N', ANGLE: Math.round(r1(-la) % 90 * 10) / 10,
          LABELTEXT: h + y, OVERHEADGROUNDWIRE: 'N', HVTOPASSEMBLIES: 'X', CONCRETE: y ? 'Y' : 'N', FOUNDATION: 'NONE', WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: wf === -10 ? `${old || '?'}(RM)\r\n${h}${y}(IN)` : `${h}${y}(${wf === 2 ? 'RM' : 'IN'})` };
        for (let i = 1; i <= 8; i++) a['MVTOPASSEMBLIES' + i] = R.mv[i - 1] || 'X'; for (let i = 1; i <= 4; i++) a['LVRACK' + i] = R.lv[i - 1] || '0';
        add('DFC_Pole', [me], a);
      }
      [[p.structRm && 'RM ' + p.structRm, 'red'], [p.struct, 'blue']].filter(x => x[0]).forEach(([t, c], i) => add('LABEL_Struct', [off(p, 3, 5 + i * 4)], { TEXT: t, COLOR: c, SVY_ID: id }));
      /* โยง: จุดอยู่ที่เสา หมุนไปทางที่ดึง · ทิศเดียวกันหลายเส้น = GUYCOUNT */
      const gs = []; (p.guys || []).filter(g => WF[g.st]).forEach(g => { const v = g.kind === 'lv' ? 'LV' : 'MV', m = gs.find(x => x.st === g.st && x.v === v && Math.abs(((x.brg - g.brg + 540) % 360) - 180) < 12); m ? m.n++ : gs.push({ st: g.st, v, brg: g.brg, n: 1 }) });
      gs.forEach(g => add('DFC_Guy', [me], { SUBTYPECODE: 1, OP_VOLT: g.v, ANGLE: r1(180 - az(me, U(GEO.dest(p, g.brg, 20)))), GUYCOUNT: String(Math.min(g.n, 3)), WORKFUNCTION: WF[g.st], SVY_ID: id, DESIGNTEXT: '' }));

      /* อุปกรณ์: ชนิดเดียวกันทั้งรื้อและติดตั้ง = เปลี่ยน (-10) */
      const grp = []; eq.forEach(e => { const m = grp.find(x => x.k === e.k && !!x.lv === !!e.lv && !x[e.st]); m ? m[e.st] = e : grp.push({ k: e.k, lv: e.lv, [e.st]: e }) });
      const pair = (g, f) => g.cons && g.rem ? [-10, f(g.rem, '(RM)', 1) + '\r\n' + f(g.cons, '(IN)', 1)] : g.cons ? [1, f(g.cons, '(IN)')] : [2, f(g.rem, '(RM)')];
      const foot = f => f ? off(p, f.x, f.y) : me, mvF = foot(F.MV), lvF = foot(F.LV), kv = kvO; let nSw = 0, nTr = 0; const nSh = { MV: 0, LV: 0 };
      const need = (f, v, g) => { if (!f) say(`${id}: มี${EQUIP[g.k].n}แต่ไม่มีสาย${v}มาถึงเสานี้ — เส้นต่อจะออกจากเสาแทน`, { pid: p.id, soft: 1 }) };
      const esl = (sub, a, b, wf) => add('DFC_EserviceLine', [a, b], { SUBTYPECODE: sub, OP_VOLT: sub === 1 || sub === 3 ? kv : 'LV', CONNECTEDCODE: 7, WORKFUNCTION: wf === -10 ? 1 : wf, SVY_ID: id });
      grp.forEach(g => { const st = g.cons || g.rem;
        if (g.k === 'light') { const x = LAMPS[C.lamp] || LAMPS.L20, f = (e, t) => `ST ${x[2]} ${x[3]}W [${t.slice(1, 3)}]`, [wf, t] = pair(g, f);
          add('DFC_Streetlight', [me], { SUBTYPECODE: x[1], LAMPSIZE: x[3], QUANTITY: 1, CONNECTIONTYPE: 'DS', ANGLE: r1(90 - la), WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: t }) }
        else if (g.k === 'tr') { const kva = +st.kva || 30, ph = +st.ph === 3 ? 3 : 1, [wf, t] = pair(g, (e, tag, two) => `${+e.ph === 3 ? 3 : 1}-P,${+e.kva || 30} kVA${tag}`), d = 5.2 + nTr++ * 6, xy = off(p, bk[0] * d, bk[1] * d);
          if (!st.kva) say(`${id}: หม้อแปลงยังไม่ระบุขนาด — ใส่ 30 kVA ให้ก่อน`, { pid: p.id }); else if (!KVA.includes(kva)) say(`${id}: หม้อแปลง ${kva} kVA ไม่มีในรายการ GIS`, { pid: p.id });
          need(F.MV, 'แรงสูง', g); add('DFC_Transformer', [xy], { SUBTYPECODE: ph, OP_VOLT: kv, PHASEDESIGNATION: ph === 3 ? 7 : +C.mv2, RATEKVA: kva, CONSTRUCTION_STATUS: 'I', ANGLE: r1(-la), LABELTEXT: `<UND>77-777777</UND>\r\n${kva} kVA`, INSTALLATIONTYPE: ph === 3 && kva >= 100 ? 2 : 1, WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: t });
          esl(1, mvF, xy, wf); if (F.LV) esl(2, xy, lvF, wf) }
        else if (SW[g.k]) { const [sub, nm] = SW[g.k], [wf, t] = pair(g, (e, tag, two) => nm + (two ? ' ' : '') + tag), d = 4 + nSw++ * 5, f = F.MV, u = f ? f.o[0] : o, n = f && (at[p.id].find(s => s.volt === 'MV' && s.phases < 3)) ? +C.mv2 : 7; need(f, 'แรงสูง', g);
          if (g.k === 'ab' || g.k === 'lb') say(`${id}: ${EQUIP[g.k].n} — ไม่มีตัวอย่างข้อความใน GIS แถวนี้ ตรวจข้อความ "${t.replace('\r\n', ' / ')}" ก่อนใช้`, { pid: p.id, soft: 1 });
          add('DFC_Switch', [off(p, (f ? f.x : 0) + u[0] * d, (f ? f.y : 0) + u[1] * d)], { SUBTYPECODE: sub, OP_VOLT: kv, OPERATIONTYPE: 'M', PRESENTPOSITION: 1, NORMALSTATUS: 1, PHASEDESIGNATION: n, CONSTRUCTION_STATUS: 'I', ANGLE: r1(-la), WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: t }) }
        else if (g.k === 'la' || g.k === 'gr') { const v = g.lv ? 'LV' : 'MV', f = F[v], h = f ? [f.x, f.y] : F.MV ? [-F.MV.x, -F.MV.y] : F.LV ? [-F.LV.x, -F.LV.y] : [bk[1], -bk[0]], q = Math.hypot(...h) || 1, i = nSh[v]++; need(f, v === 'LV' ? 'แรงต่ำ' : 'แรงสูง', g);
          const [wf, t] = pair(g, (e, tag, two) => `${v} ${g.k.toUpperCase()}${two ? ' ' : ''}${tag}`), a = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9 : 0, xy = off(p, h[0] / q * 22 + o[0] * (4 + a), h[1] / q * 22 + o[1] * (4 + a));
          add('DFC_PointMiscellaneousEservice', [xy], { SUBTYPECODE: (v === 'LV' ? 3 : 1) + (g.k === 'gr' ? 1 : 0), OP_VOLT: v, CONSTRUCTION_STATUS: 'I', ANGLE: 90, CONNECTEDCODE: 7, WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: t }); esl(v === 'LV' ? 4 : 3, foot(f), xy, wf) }
        else { const cap = g.k === 'cap', [wf, t] = pair(g, (e, tag, two) => (cap ? '3x100kVAR' : 'REC') + (two ? ' ' : '') + tag); say(`${id}: ${EQUIP[g.k].n} — ตรวจข้อความ "${t.replace('\r\n', ' / ')}" ก่อนใช้`, { pid: p.id, soft: 1 });
          add(cap ? 'DFC_Capacitor' : 'DFC_Recloser', [cap ? off(p, bk[0] * 6, bk[1] * 6) : off(p, (F.MV ? F.MV.x : 0) + o[0] * 4, (F.MV ? F.MV.y : 0) + o[1] * 4)], { SUBTYPECODE: 1, ANGLE: r1(-la), OP_VOLT: kv, WORKFUNCTION: wf, SVY_ID: id, DESIGNTEXT: t }) }
      });
    });
    return { out, warn };
  }

  /* ชื่อฟิลด์ใน shapefile ยาวได้ 10 ตัว → ตัด (ชนกัน = เติมเลขท้าย) */
  function shorts(fields) { const seen = new Set(); return fields.map(f => { let s = f.n.slice(0, 10); const d = f.n.match(/\d$/); if (f.n.length > 10 && d) s = f.n.slice(0, 9) + d[0]; for (let i = 1; seen.has(s); i++) s = f.n.slice(0, 9) + i; seen.add(s); return s }) }
  const ET = f => f.t === 'C' ? 'esriFieldTypeString' : f.d ? 'esriFieldTypeDouble' : 'esriFieldTypeInteger';
  const esriJson = (k, feats) => { const [g, th, F] = LAYERS[k], pt = g === 'point';
    return JSON.stringify({ displayFieldName: 'SVY_ID', fieldAliases: Object.fromEntries(F.map(f => [f.n, f.n])), geometryType: pt ? 'esriGeometryPoint' : 'esriGeometryPolyline', spatialReference: { wkid: 32647 }, fields: F.map(f => Object.assign({ name: f.n, type: ET(f), alias: f.n }, f.t === 'C' ? { length: f.l } : {})),
      features: feats.map(x => ({ attributes: Object.fromEntries(F.map(f => { const v = x.attrs[f.n]; return [f.n, v == null || v === '' ? null : f.t === 'C' ? String(v) : +v] })), geometry: pt ? { x: x.coords[0][0], y: x.coords[0][1] } : { paths: [x.coords] } })) }) };
  const PY = `# -*- coding: utf-8 -*-
# PEA Survey -> File Geodatabase (full field names). Run in ArcMap Python window:
#   execfile(r"C:\\temp\\survey\\gis_design\\import_arcmap.py")
# Creates a NEW geodatabase next to this file. It does not touch the PEA database.
import arcpy, os, glob, time, inspect
here = os.path.dirname(os.path.abspath(inspect.getfile(inspect.currentframe())))
gdb = os.path.join(here, "survey_%s.gdb" % time.strftime("%Y%m%d_%H%M%S"))
arcpy.CreateFileGDB_management(here, os.path.basename(gdb))
for f in sorted(glob.glob(os.path.join(here, "json", "*.json"))):
    name = "SVY_" + os.path.splitext(os.path.basename(f))[0]
    fc = os.path.join(gdb, name)
    arcpy.JSONToFeatures_conversion(f, fc)
    print("%s: %s" % (name, arcpy.GetCount_management(fc).getOutput(0)))
print("Done: " + gdb)
`;
  function files(b) {
    const out = [], prj = GEO.prjUTM(47), dir = 'gis_design/', map = [['ชั้น', 'ชื่อใน shapefile', 'ชื่อฟิลด์ใน GIS']];
    Object.keys(LAYERS).forEach(k => { const f = b.out[k]; if (!f.length) return; const [g, , F] = LAYERS[k], sn = shorts(F);
      const sf = EXP.shapefile(g, f.map(x => ({ coords: x.coords, attrs: Object.fromEntries(F.map((d, i) => [sn[i], x.attrs[d.n]])) })), F.map((d, i) => Object.assign({}, d, { n: sn[i] })));
      ['shp', 'shx', 'dbf', 'cpg'].forEach(e => out.push({ name: `${dir}shp/${k}.${e}`, data: sf[e] })); out.push({ name: `${dir}shp/${k}.prj`, data: prj }, { name: `${dir}json/${k}.json`, data: esriJson(k, f) });
      F.forEach((d, i) => { if (sn[i] !== d.n) map.push([k, sn[i], d.n]) }) });
    out.push({ name: dir + 'field_map.csv', data: EXP.csv(map) }, { name: dir + 'import_arcmap.py', data: PY });
    return out;
  }
  return { build, files, cfg, LAYERS, LAMPS, wire, tops };
})();
window.DFC = DFC;
