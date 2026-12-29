/* advisor.js — คำแนะนำตามมาตรฐานตอนปักเสา (ไม่บังคับ — ผู้ใช้เลือกใช้หรือข้ามได้)
   ที่มาของเกณฑ์:
   - มุมเลี้ยว → หัวเสา: ชื่อชุด SET กฟภ. "X-ARM-C, 3-P, SP 0-5" / "DP 5-30" / ชุด OHGW "30-60" (คีย์อินพุทแผนกแรงสูง)
     30-60° = DDE, >60° = DE/DE  ← แนวปฏิบัติที่ใช้กันในผัง (ยังไม่พบในระเบียบ ให้ผู้ใช้ยืนยัน)
   - สายยึดโยง: ชุด SET สายยึดโยง 22 kV — GY-21 Deadend/Side Guy, GY-23 Storm Guy / Line Guy (เสา 12.2 / 14.3 ม.)
   - เสาคู่แทน Line/Fix Point/Storm Guy (แบบการประกอบ 8259-8262), คอนกรีตหุ้มโคนเสา (Assembly 8201)
   - Storm Guy: นับเป็น "ระยะทางตามแนวสาย" (ไม่ใช่จำนวนต้น) — พื้นที่ทั่วไป 400-500 ม., พื้นที่โล่ง 200-300 ม. (ผู้ใช้กำหนด 1 ธ.ค. 2569)
   - ระยะช่วงเสาสูงสุด: แรงสูง 80 ม. / แรงต่ำ 40 ม. (ผู้ใช้ยืนยัน 1 ธ.ค. 2569) — เกินแล้วแจ้งเตือนอย่างเดียว ไม่มีปุ่มแก้ */
'use strict';
const ADV = (() => {
  const DEF = { on: true, mvMax: 80, lvMax: 40, area: 'normal', stormMin: 400, stormMax: 500, openMin: 200, openMax: 300 };
  const rules = () => Object.assign({}, DEF, job.rules || {});
  const H = p => (parseFloat(p.height) >= 14 ? '14.3' : '12.2');
  const has = (t, c) => !!CATIDX[t + ':' + c];
  const SETC = { // ชุด SET ที่แนะนำ (ตรวจแล้วว่ามีในแคตตาล็อก)
    xarm: { 3: { SP: '20201', DP: '20202', DDE: '20203', DE: '20206' }, 1: { SP: '20101', DP: '20102', DDE: '20103', DE: '20106' } },
    guy: { de: { '12.2': '23005', '14.3': '23006' }, side: { '12.2': '23005', '14.3': '23006' }, storm: { '12.2': '23066', '14.3': '23067' }, line: { '12.2': '23068', '14.3': '23069' }, lv: { '12.2': '13033', '14.3': '13033' } }
  };
  const GUYN = { de: 'โยงเสาต้นปลาย (Deadend Guy)', side: 'โยงด้านข้าง (Side Guy)', storm: 'โยงกันพายุ (Storm Guy)', line: 'โยงตามแนวสาย (Line Guy)', lv: 'โยงแรงต่ำ' };

  function adj(p) { /* ช่วงสายที่ต่อกับเสานี้ + เสาอีกฝั่ง · แรงสูง+แรงต่ำไปเสาต้นเดียวกันนับเป็นทางเดียว (ใช้แรงสูง) */
    const l = adjAll(p); return l.filter(x => !l.some(y => y !== x && y.o === x.o && (y.s.volt === 'MV' && x.s.volt !== 'MV' || y.s.volt === x.s.volt && y.s.id < x.s.id)));
  }
  function adjAll(p) {
    return spans().filter(s => (s.a === p.id || s.b === p.id)).map(s => ({ s, o: P(s.a === p.id ? s.b : s.a) })).filter(x => x.o && x.o.lat != null);
  }
  function deflection(p, A) { // มุมเลี้ยว (องศา) ของเสาที่มีสาย 2 ด้าน
    const b1 = GEO.bearing(p, A[0].o), b2 = GEO.bearing(p, A[1].o);
    let d = Math.abs(b1 - b2) % 360; if (d > 180) d = 360 - d;
    return Math.round(180 - d);
  }
  const hasStruct = (p, k) => (p.struct || '').split(/[,/]/).includes(k);
  const hasGuy = (p, kind) => (p.guys || []).some(g => g.st !== 'rem' && (!kind || g.kind === kind));

  function analyze(p) {
    if (!p || p.cat !== 'pole' || p.lat == null || p.kind === 'remove') return [];
    const R = rules(), A = adj(p), work = A.filter(x => x.s.st !== 'exist');
    if (!work.length && p.kind !== 'new') return [];
    const out = [], mv = A.some(x => x.s.volt === 'MV'), ph = Math.max(1, ...A.filter(x => x.s.volt === 'MV').map(x => x.s.phases || 3)) >= 3 ? 3 : 1;
    const xarm = k => SETC.xarm[ph][k], h = H(p);
    const struct = (k, why) => ({ label: `ตั้งหัวเสา ${k}`, run: () => setStructSet(p, k, xarm(k)) });
    const guyAct = (kind, brg) => ({ label: `เพิ่ม${GUYN[kind]}`, run: () => addGuyKind(p, mv ? kind : 'lv', brg) });
    const cover = { label: 'ลงสมอไม่ได้ → เทคอนกรีตหุ้มโคนเสา', run: () => { if (putConc(p, 0)) { save(p); toast('เพิ่มเทโคนเสา (ดินปกติ) แล้ว') } } };

    if (A.length === 1) { // เสาต้นปลาย
      const brg = Math.round(GEO.bearing(A[0].o, p));
      if (!(mv ? hasStruct(p, 'DE') : true) || !hasGuy(p))
        out.push({ key: 'end', level: 'warn', title: 'เสาต้นปลายสาย', detail: `${mv ? 'ใช้หัวเสา DE และ' : 'ควร'}ลงสายยึดโยงเสาต้นปลาย ดึงไปทาง${dirName(brg)} (ตรงข้ามกับแนวสาย)`,
          acts: [...(mv && !hasStruct(p, 'DE') ? [struct('DE')] : []), ...(!hasGuy(p) ? [guyAct('de', brg)] : []), cover] });
    } else if (A.length === 2) {
      const d = deflection(p, A), brg = Math.round(GEO.guyBearing(p, A.map(x => x.o)));
      if (mv) {
        if (d <= 5 && !p.struct) out.push({ key: 'ang:SP', level: 'info', title: `แนวตรง (เลี้ยว ${d}°)`, detail: 'หัวเสา SP ใช้กับมุม 0-5°', acts: [struct('SP')] });
        else if (d > 5 && d <= 30 && !hasStruct(p, 'DP') && !hasStruct(p, 'DDE')) out.push({ key: 'ang:DP', level: 'info', title: `เสาเลี้ยว ${d}°`, detail: `หัวเสา DP ใช้กับมุม 5-30°${d > 15 ? ' · มุมค่อนข้างมาก พิจารณาโยงด้านข้าง ดึงไปทาง' + dirName(brg) : ''}`, acts: [struct('DP'), ...(d > 15 && !hasGuy(p) ? [guyAct('side', brg)] : [])] });
        else if (d > 30 && d <= 60 && !(hasStruct(p, 'DDE') && hasGuy(p))) out.push({ key: 'ang:DDE', level: 'warn', title: `เสาเลี้ยว ${d}° (เกิน 30°)`, detail: `เกินช่วง DP (5-30°) แนะนำหัวเสา DDE + โยงด้านข้าง ดึงไปทาง${dirName(brg)}`, acts: [...(!hasStruct(p, 'DDE') ? [struct('DDE')] : []), ...(!hasGuy(p) ? [guyAct('side', brg)] : []), cover] });
        else if (d > 60 && !(hasStruct(p, 'DE') && (p.guys || []).length >= 2)) {
          const b1 = Math.round(GEO.bearing(A[0].o, p)), b2 = Math.round(GEO.bearing(A[1].o, p));
          out.push({ key: 'ang:DEDE', level: 'warn', title: `เสาเลี้ยว ${d}° (เกิน 60°)`, detail: `แนะนำ DE/DE (เด็ดเอนด์ 2 ทาง) + โยงต้นปลาย 2 ชุด ดึงไปทาง${dirName(b1)} และ${dirName(b2)}`,
            acts: [{ label: 'ตั้งหัวเสา DE/DE', run: () => setStructSet(p, 'DE/DE', xarm('DE'), 2) }, { label: 'เพิ่มโยงต้นปลาย 2 ชุด', run: () => { addGuyKind(p, 'de', b1, true); addGuyKind(p, 'de', b2) } }, cover] });
        }
      } else if (d > 30 && !hasGuy(p)) out.push({ key: 'ang:LV', level: 'warn', title: `เสาแรงต่ำเลี้ยว ${d}°`, detail: `ควรลงโยงดึงไปทาง${dirName(brg)}`, acts: [guyAct('lv', brg), cover] });
      // แนวตรงยาว → Storm Guy / เสาคู่ (นับระยะทางตามแนวสายจากจุดยึดล่าสุด)
      if (d <= 5 && mv && !hasGuy(p)) { const sp = stormPlan(p, R); if (sp)
        out.push({ key: 'storm', level: 'info', title: `แนวตรงยาว ${sp.acc} ม. จากจุดยึดล่าสุด`, detail: `ควรมี Storm Guy (GY-23) หรือเสาคู่แทนโยง ทุก ${sp.min}-${sp.max} ม. (${R.area === 'open' ? 'พื้นที่โล่ง' : 'พื้นที่ทั่วไป'}) — แนะนำที่ต้นนี้ (นับจาก ${sp.from})`,
          acts: [{ label: 'เพิ่ม Storm Guy (2 ด้าน)', run: () => { const b = GEO.bearing(p, A[0].o); addGuyKind(p, 'storm', Math.round((b + 90) % 360), true); addGuyKind(p, 'storm', Math.round((b + 270) % 360)) } }] }) }
    } else if (A.length >= 3 && !hasGuy(p)) {
      out.push({ key: 'tap', level: 'info', title: `จุดแยกสาย (${A.length} ทาง)`, detail: 'ด้านสายแยกใช้ชุดเด็ดเอนด์ + โยงต้นปลายดึงตรงข้ามกับสายแยก — แตะทิศโยงบนแผนที่เอง', acts: [] });
    }
    // ช่วงเสายาว
    adjAll(p).forEach(({ s, o }) => { const L = spanLen(s), max = s.volt === 'LV' ? R.lvMax : R.mvMax;
      if (s.st !== 'exist' && L > max && (o.no || 0) < (p.no || 0)) /* แสดงที่เสาต้นหลังของช่วงเท่านั้น ไม่ซ้ำ 2 ต้น */ out.push({ key: 'long:' + s.id, level: 'warn', title: `ช่วงเสา ${p.label}–${o.label} ยาว ${L} ม.`, detail: `เกินระยะที่ตั้งไว้ ${max} ม. (${s.volt === 'LV' ? 'แรงต่ำ' : 'แรงสูง'}) — แจ้งเตือนเท่านั้น ไม่บังคับ`,
        acts: [] }) }); /* ผู้ใช้กำหนด: ช่วงเสาเกินระยะ = แจ้งเตือนอย่างเดียว */
    const dis = p.dismiss || {};
    return out.filter(x => !dis[x.key]);
  }
  const isStraight = q => { const A = adj(q); return A.length === 2 && deflection(q, A) <= 5 };
  function chainFrom(start, prev) { // เดินจาก start ไปทางที่ไม่ใช่ prev จนเจอจุดยึด (ต้นปลาย/เสาเลี้ยว/จุดแยก) — คืนรายการเรียงตามแนว รวมจุดยึดปลาย
    const out = []; let cur = start, pv = prev, n = 0;
    while (cur && n++ < 500) { out.push(cur); if (!isStraight(cur) || cur === prev) break;
      const nx = adj(cur).find(x => x.o.id !== pv.id); pv = cur; cur = nx && nx.o; if (cur && out.includes(cur)) break }
    return out;
  }
  function stormPlan(p, R) {
    const A = adj(p); if (A.length !== 2) return null;
    const left = chainFrom(A[0].o, p).reverse(), right = chainFrom(A[1].o, p);
    const line = [...left, p, ...right]; // ปลายทั้งสองเป็นจุดยึด (เสาต้นปลาย/เลี้ยว มีโยงอยู่แล้วตามคำแนะนำ)
    const min = R.area === 'open' ? R.openMin : R.stormMin, max = R.area === 'open' ? R.openMax : R.stormMax;
    const total = line.slice(1).reduce((a, q, i) => a + GEO.dist(line[i], q), 0);
    let acc = 0, pos = 0, from = line[0].label, hit = null;
    for (let i = 1; i < line.length - 1; i++) {
      const seg = GEO.dist(line[i - 1], line[i]); acc += seg; pos += seg; const q = line[i];
      if (hasGuy(q)) { acc = 0; from = q.label; continue }
      if (acc >= min && total - pos >= min / 2) { // ถึงระยะแล้ว และยังเหลือแนวอีกพอสมควรก่อนถึงจุดยึดปลาย
        if (q.id === p.id) { hit = { acc: Math.round(acc), min, max, from }; break }
        acc = 0; from = q.label; // ต้นนี้คือจุดที่ควรลงโยง (จะแนะนำที่ต้นนั้น) → นับใหม่
      }
    }
    return hit;
  }

  /* ---------- actions ---------- */
  function setStructSet(p, k, code, qty) {
    p.struct = k; if (code && has('s', code) && !p.items.some(i => i.code === code && i.st === 'cons')) p.items.push(mkItem('s', code, 'cons', qty || 1));
    save(p);
  }
  function addGuyKind(p, kind, brg, noSave) {
    const code = SETC.guy[kind][H(p)]; p.guys = p.guys || [];
    p.guys.push({ id: uid(), kind, brg: Math.round((brg + 360) % 360), auto: true, st: p.kind === 'exist' ? 'cons' : 'cons', t: 's', code: has('s', code) ? code : job.defGuy.code });
    if (!noSave) save(p);
  }
  function splitSpan(s, parts) {
    const a = P(s.a), b = P(s.b); let prev = a; const keep = Object.assign({}, s);
    s.del = true; touch(s);
    for (let i = 1; i < parts; i++) {
      const f = i / parts, ll = { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
      const np = newPoint('pole', ll, 'map'); np.kind = 'new'; np.height = a.height || '12.2';
      const ns = Object.assign({}, keep, { id: uid(), a: prev.id, b: np.id, lenManual: 0, del: false }); touch(ns); job.spans.push(ns); prev = np;
    }
    const last = Object.assign({}, keep, { id: uid(), a: prev.id, b: b.id, lenManual: 0, del: false }); touch(last); job.spans.push(last);
    save(); toast('เพิ่มเสากลางช่วง ' + (parts - 1) + ' ต้น');
  }

  /* ---------- UI ---------- */
  function cardHTML(p, list) {
    if (!list.length) return '';
    return `<div class="card" style="border-left:4px solid var(--hl)"><div class="row"><span style="color:#b97a00">${ic('info-circle')}</span><div class="grow t1">คำแนะนำตามมาตรฐาน <span class="t2">(ไม่บังคับ)</span></div></div>
      ${list.map((x, i) => `<div class="item" style="flex-wrap:wrap"><div class="grow"><div class="nm" style="color:${x.level === 'warn' ? 'var(--red)' : 'var(--ink)'}">${esc(x.title)}</div><div class="cd" style="font-size:13px">${esc(x.detail)}</div></div>
        <button class="x" onclick="ADV.dismiss('${p.id}','${x.key}')" aria-label="ไม่ใช้">${ic('x', 's')}</button>
        <div class="chips" style="width:100%;margin-top:6px">${x.acts.map((a, j) => `<button class="chip" onclick="ADV.apply('${p.id}',${i},${j})">${ic('check', 's')} ${esc(a.label)}</button>`).join('')}</div></div>`).join('')}</div>`;
  }
  let _last = {};
  function apply(pid, i, j) { const p = P(pid), x = analyze(p)[i]; if (!x || !x.acts[j]) return; x.acts[j].run(); afterChange(pid) }
  function dismiss(pid, key) { const p = P(pid); p.dismiss = p.dismiss || {}; p.dismiss[key] = true; save(p); afterChange(pid) }
  function afterChange(pid) { closePop(); if (curPid === pid && $('#pole-sheet')) renderPole(); if (typeof refresh === 'function') refresh() }
  // ป๊อปอัปหลังวาง/ย้ายเสา — ดูเสาที่เพิ่งวางและต้นก่อนหน้า
  function check(ids) {
    if (!rules().on) return;
    const fresh = []; // เรื่องใหม่จากทุกต้นที่เกี่ยวข้อง
    for (const id of ids) { const p = P(id); if (!p) continue;
      const all = analyze(p); all.filter(x => !(_last[id] || []).includes(x.key)).forEach(x => fresh.push({ p, x }));
      _last[id] = all.map(x => x.key);
    }
    const rank = v => v.x.key.startsWith('long') ? 0 : v.x.level === 'warn' ? 1 : 2; // ช่วงเสายาวก่อน → คำเตือน → ข้อแนะนำ
    const best = fresh.sort((a, b) => rank(a) - rank(b))[0];
    if (best) pop(best.p, best.x);
  }
  function pop(p, x) {
    closePop();
    const el = document.createElement('div'); el.id = 'adv-pop';
    el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + var(--safe-b));z-index:1500;max-width:560px;margin:0 auto;background:var(--surface);border-radius:8px;border:1px solid var(--line);box-shadow:var(--sh-3);padding:14px;border-left:6px solid ' + (x.level === 'warn' ? 'var(--red)' : 'var(--hl)') + ';animation:up .22s';
    el.innerHTML = `<div class="row" style="align-items:flex-start"><span style="color:${x.level === 'warn' ? 'var(--red)' : '#b97a00'}">${ic(x.level === 'warn' ? 'alert-triangle' : 'info-circle')}</span>
      <div class="grow"><div class="t1">${esc(p.label)} · ${esc(x.title)}</div><div class="t2" style="color:var(--ink)">${esc(x.detail)}</div></div>
      <button class="x" onclick="ADV.closePop()" aria-label="ปิด">${ic('x', 's')}</button></div>
      <div class="chips" style="margin-top:10px">${x.acts.map((a, j) => `<button class="chip ${j === 0 ? 'on' : ''}" data-j="${j}">${esc(a.label)}</button>`).join('')}
      <button class="chip ${x.acts.length ? '' : 'on'}" data-skip="1">${x.acts.length ? 'ไม่ใช้' : 'รับทราบ'}</button><button class="chip" data-open="1">เปิดเสานี้</button></div>`;
    document.body.appendChild(el);
    el.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
      x.acts[+b.dataset.j].run(); toast('ทำตามคำแนะนำแล้ว'); afterChange(p.id);
      const nx = analyze(p).find(v => v.key === x.key); if (nx && nx.acts.length) pop(p, nx); // ยังเหลือข้อแนะนำในเรื่องเดียวกัน → ค้างไว้ให้กดต่อ
    });
    el.querySelector('[data-skip]').onclick = () => dismiss(p.id, x.key);
    el.querySelector('[data-open]').onclick = () => { closePop(); openPole(p.id) };
    clearTimeout(pop._t); pop._t = setTimeout(closePop, 15000);
  }
  function closePop() { const e = document.getElementById('adv-pop'); if (e) e.remove() }
  function count() { return poles().reduce((n, p) => n + analyze(p).length, 0) }
  return { analyze, cardHTML, apply, dismiss, check, closePop, count, rules, DEF, GUYN };
})();
window.ADV = ADV;
